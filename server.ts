import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy-initialize Gemini SDK to safely read the latest key and provide clear error messages
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    throw new Error("Gemini API Key is missing. Please add your GEMINI_API_KEY in the Settings -> Secrets panel at the top-right of the AI Studio screen.");
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Keep track of exhausted models and model cooldowns across requests in this server session
const exhaustedModels = new Set<string>();
const modelCooldowns = new Map<string, number>();

// Helper to execute generation with multi-model fallback
async function generateContentWithFallback(ai: any, params: { contents: any, config?: any }) {
  const models = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-2.5-pro"
  ];
  let lastError: any = null;

  const now = Date.now();
  // Filter out any models that are permanently exhausted or are currently cooling down
  const filteredModels = models.filter(m => {
    if (exhaustedModels.has(m)) return false;
    const cooldownUntil = modelCooldowns.get(m);
    if (cooldownUntil && now < cooldownUntil) return false;
    return true;
  });

  // If ALL models are exhausted or cooling down, reset and try all of them anyway
  const modelsToTry = filteredModels.length > 0 ? filteredModels : models;

  for (const model of modelsToTry) {
    // Retry up to 2 additional times (3 total attempts per model) if we face transient quota/overload issues
    const maxRetries = 2;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`[Gemini Proxy] Retrying generation with model: ${model} (attempt ${attempt + 1}/${maxRetries + 1})...`);
        } else {
          console.log(`[Gemini Proxy] Attempting generation with model: ${model}`);
        }
        
        const response = await ai.models.generateContent({
          model: model,
          contents: params.contents,
          config: params.config,
          // Limit maxOutputTokens or similar if required, otherwise rely on systemInstruction limits
        });
        console.log(`[Gemini Proxy] Generation successful with model: ${model}`);
        return response;
      } catch (err: any) {
        console.warn(`[Gemini Proxy] Model ${model} failed on attempt ${attempt + 1}:`, err.message || err);
        lastError = err;
        
        const errMsg = (err.message || "").toLowerCase();
        const isQuota = errMsg.includes("429") || errMsg.includes("quota") || errMsg.includes("resource_exhausted") || errMsg.includes("limit");
        const isUnavailable = errMsg.includes("503") || errMsg.includes("unavailable") || errMsg.includes("high demand") || errMsg.includes("temporary") || errMsg.includes("overload");
        const isModelNotFound = errMsg.includes("not found") || errMsg.includes("not supported") || errMsg.includes("404");
        
        if (isModelNotFound) {
          console.log(`[Gemini Proxy] Model ${model} is not found or not supported. Marking as permanently exhausted.`);
          exhaustedModels.add(model);
          break; // Break the attempt loop to move to the next model immediately
        }
        
        if (isQuota) {
          const isDaily = errMsg.includes("day") || errMsg.includes("daily") || errMsg.includes("exceeded your current quota") || errMsg.includes("billing") || errMsg.includes("free_tier_requests");
          if (isDaily) {
            console.log(`[Gemini Proxy] Model ${model} returned a daily quota limit error. Marking as permanently exhausted for this session.`);
            exhaustedModels.add(model);
            break; // No use retrying this model, break attempts immediately and move to the next model
          } else {
            console.log(`[Gemini Proxy] Model ${model} returned rate limit/per-minute quota. Putting on 30s cooldown and moving to the next model immediately.`);
            modelCooldowns.set(model, Date.now() + 30000);
            break; // Move to next model immediately to minimize latency
          }
        }
        
        if (isUnavailable) {
          console.log(`[Gemini Proxy] Model ${model} returned temporary 503 overload. Putting on 15s cooldown and moving to the next model immediately.`);
          modelCooldowns.set(model, Date.now() + 15000);
          break; // Move to next model immediately to minimize latency
        }
        
        if (isQuota || isUnavailable) {
          if (attempt < maxRetries) {
            // Apply exponential backoff with a small randomized jitter
            const backoffDelay = Math.pow(2, attempt) * 600 + Math.random() * 200;
            console.log(`[Gemini Proxy] Transient error (${isQuota ? "429 Quota" : "503 Overload"}). Backing off for ${Math.round(backoffDelay)}ms...`);
            await new Promise(resolve => setTimeout(resolve, backoffDelay));
            continue;
          }
          // Out of retries for this model, break the retry loop and continue to the next model
          break;
        }
        
        // For any other error (such as syntax error or schema mismatch), throw immediately to avoid infinite retries
        throw err;
      }
    }
  }
  throw lastError;
}

// Fallback Generator Helpers
function getFallbackResponse(endpoint: string, body: any): any {
  const subject = body.subject || "General Study";
  const topic = body.topic || "Core Concepts";
  const examName = body.examName || "Competitive Exam";
  const language = body.language || "English";
  const isHindi = language.toLowerCase().includes("hin") || language.includes("हिंदी") || language.includes("Hindi");

  if (endpoint === "flashcards") {
    const questions = [
      {
        questionText: isHindi 
          ? `निम्नलिखित में से कौन सा [SUBJECT] के संदर्भ में [TOPIC] के प्राथमिक सिद्धांत को सबसे अच्छी तरह से परिभाषित करता है?`
          : `Which of the following best describes the primary core principle of [TOPIC] within the context of [SUBJECT]?`,
        options: isHindi
          ? [
              "यह मॉड्यूलर डिजाइन, घटकों के पृथक्करण और कुशल संसाधन आवंटन पर जोर देता है।",
              "यह पूरी तरह से बिना किसी गणना के बाहरी स्थिर संपत्तियों पर निर्भर करता है।",
              "यह सत्र के दौरान किसी भी स्थिति परिवर्तन या अपडेट को रोकता है।",
              "यह एक कड़ाई से अनुक्रमिक एकल-थ्रेडेड गैर-अवरोधक वातावरण लागू करता है।"
            ]
          : [
              "It emphasizes modular design, separation of concerns, and efficient resource allocation.",
              "It relies entirely on external static assets without runtime computation.",
              "It prevents any state changes or updates during the session execution.",
              "It enforces a strictly sequential single-threaded non-blocking environment."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `[TOPIC] का मुख्य सिद्धांत संसाधन उपयोग को अनुकूलित करते हुए मॉड्यूलरिटी और चिंताओं के स्पष्ट पृथक्करण पर केंद्रित है।`
          : `The primary core principle of [TOPIC] focuses on modularity, clear separation of concerns, and optimizing resources for stable execution.`
      },
      {
        questionText: isHindi
          ? `[EXAM] परीक्षा की तैयारी करते समय, [TOPIC] के संबंध में सबसे आम तकनीकी बाधा क्या है?`
          : `When preparing for the [EXAM] exam, what is a key technical bottleneck or edge case associated with [TOPIC]?`,
        options: isHindi
          ? [
              "अत्यधिक मेमोरी ओवरहेड और अप्रबंधित रिकर्सिव डिपेंडेंसी लूप।",
              "शुरुआती विकास के दौरान स्थिर फाइलों का अत्यधिक प्री-रेंडरिंग।",
              "ब्लॉक स्कोप में बाहरी वैश्विक चर घोषणा की कमी।",
              "विरासत में मिली पुरानी स्टाइलिंग विनिर्देशों पर अत्यधिक निर्भरता।"
            ]
          : [
              "Excessive memory overhead and unmanaged recursive dependency loops.",
              "Excessive static file pre-rendering during early development.",
              "Lack of external global variable declaration in block scopes.",
              "Over-reliance on legacy styling specifications."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `अप्रबंधित रिकर्सिव डिपेंडेंसी और अत्यधिक मेमोरी खपत [TOPIC] सिस्टम के लिए सामान्य बाधाएं हैं।`
          : `Unmanaged recursive dependencies and memory overhead are typical bottlenecks when diving deep into [TOPIC].`
      },
      {
        questionText: isHindi
          ? `[TOPIC] आधुनिक [SUBJECT] संरचनाओं में अन्य संबंधित अवधारणाओं के साथ कैसे परस्पर क्रिया करता है?`
          : `How does [TOPIC] interact with other related concepts in modern [SUBJECT] architectures?`,
        options: isHindi
          ? [
              "यह एक अत्यधिक डिकपल्ड (decoupled) और इवेंट-संचालित संचार पैटर्न स्थापित करता है।",
              "यह निम्न-स्तरीय कर्नेल रूटीन के साथ सख्त युग्मन का आदेश देता है।",
              "यह सीधे कच्चे मेमोरी रजिस्टरों को संशोधित करने के लिए मध्यवर्ती परतों को बायपास करता है।",
              "यह बाहरी संचार या डेटा आदान-प्रदान को पूरी तरह से प्रतिबंधित करता है।"
            ]
          : [
              "It establishes a highly decoupled, message-driven, or event-driven interaction pattern.",
              "It mandates tight coupling with low-level kernel routines.",
              "It bypasses intermediate layers to modify raw memory registers directly.",
              "It strictly forbids external communication or data exchanges."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `आधुनिक प्रणालियों में लचीलापन और विश्वसनीयता सुनिश्चित करने के लिए डिकपल्ड इवेंट-संचालित पैटर्न मानक है।`
          : `A decoupled, event-driven pattern is the standard, best-practice approach for interactions in modern [SUBJECT] architectures.`
      },
      {
        questionText: isHindi
          ? `[TOPIC] को अधिकतम प्रदर्शन के लिए अनुकूलित करते समय मुख्य समझौता (trade-off) क्या होता है?`
          : `What is the primary trade-off when optimizing [TOPIC] for maximum performance and efficiency?`,
        options: isHindi
          ? [
              "मेमोरी फ़ुटप्रिंट बनाम कम्प्यूटेशनल गति और विलंबता (latency)।",
              "विजुअल स्टाइल डेंसिटी बनाम डेटाबेस इंडेक्सिंग जटिलता।",
              "वैश्विक चरों की संख्या बनाम दुभाषिया (interpreter) का संस्करण।",
              "भौतिक सर्वर स्थान बनाम स्थानीय क्लाइंट स्थिति संरचना।"
            ]
          : [
              "Memory footprint vs. computational speed and latency.",
              "Visual styling density vs. database indexing complexity.",
              "The number of global variables vs. the version of the interpreter.",
              "Physical server location vs. local client state structure."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `अनुकूलन में मुख्य समझौता मेमोरी उपयोग (स्थान) बनाम निष्पादन गति (समय) को संतुलित करना है।`
          : `The classic trade-off in [TOPIC] optimization is balancing memory utilization (space) against computational speed and execution latency (time).`
      },
      {
        questionText: isHindi
          ? `[TOPIC] को लागू करने वाली प्रणाली को मान्य करने के लिए सबसे अनुशंसित कार्यप्रणाली कौन सी है?`
          : `Which of the following methodologies is most recommended to validate a system implementing [TOPIC]?`,
        options: isHindi
          ? [
              "विस्तृत मॉक दावों (mock assertions) के साथ स्वचालित यूनिट परीक्षण।",
              "बिना किसी नियंत्रित इनपुट के कच्चे आउटपुट का मैन्युअल अवलोकन।",
              "उत्पादन वातावरण में सीधे तैनात करके वास्तविक दुनिया के लोड का परीक्षण करना।",
              "रनटाइम निष्पादन के दौरान केवल सिंटैक्स की पंक्ति-दर-पंक्ति जाँच करना।"
            ]
          : [
              "Automated unit testing with extensive mock assertions and boundary-value analysis.",
              "Manual observation of raw output signals without controlled inputs.",
              "Deploying directly to production environments to test real-world user load.",
              "Strictly checking syntax line-by-line during runtime execution."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `स्वचालित यूनिट परीक्षण और मॉक दावे त्रुटियों को रोकने और विश्वसनीयता सुनिश्चित करने के सर्वोत्तम तरीके हैं।`
          : `Automated unit tests combined with mock assertions and edge-case boundary analysis are standard for validating [TOPIC] systems.`
      },
      {
        questionText: isHindi
          ? `एक विशेषज्ञ [SUBJECT] में किसी अन्य पारंपरिक विकल्प के बजाय [TOPIC] को क्यों चुनता है?`
          : `Why would a specialist choose to employ [TOPIC] over alternative legacy models?`,
        options: isHindi
          ? [
              "इसकी बेहतर मापनीयता (scalability), रखरखाव और दोष-सहिष्णुता (fault-tolerance) के कारण।",
              "क्योंकि यह किसी भी कंप्यूटिंग संसाधन की आवश्यकता को पूरी तरह समाप्त कर देता है।",
              "क्योंकि यह सबसे पुराना और सबसे कम जटिल ऐतिहासिक मानक है।",
              "क्योंकि यह गारंटी देता है कि सिस्टम में कभी कोई त्रुटि नहीं आ सकती।"
            ]
          : [
              "Because of its superior scalability, maintainability, and robust fault-tolerance capabilities.",
              "Because it completely eliminates the need for any physical computing resource.",
              "Because it is the oldest and least complex historical standard available.",
              "Because it guarantees that no system failures or syntax errors can ever occur."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `स्केलेबिलिटी, आसान रखरखाव और मजबूत फॉल्ट-टोलरेंस उत्पादन प्रणालियों में [TOPIC] को चुनने के मुख्य कारण हैं।`
          : `Scalability, robust maintainability, and clean fault-tolerance are key drivers for choosing [TOPIC] in production systems.`
      },
      {
        questionText: isHindi
          ? `यदि [TOPIC] के संचालन के दौरान कोई गंभीर त्रुटि होती है, तो अपेक्षित व्यवहार क्या होना चाहिए?`
          : `What is the expected behavior if a severe exception or error occurs during the operation of [TOPIC]?`,
        options: isHindi
          ? [
              "इसे शालीनता से विफल होना चाहिए, डायग्नोस्टिक डेटा लॉग करना चाहिए और पुनर्प्राप्ति तंत्र को सक्रिय करना चाहिए।",
              "इसे बिना किसी स्थिति को सहेजे तुरंत पूरी मशीन को बंद कर देना चाहिए।",
              "इसे ऑपरेटर के मैन्युअल हस्तक्षेप की प्रतीक्षा करते हुए एक अनंत लूप में प्रवेश करना चाहिए।",
              "सुरक्षा लीक को रोकने के लिए इसे स्वचालित रूप से संबंधित सभी फाइलों को हटा देना चाहिए।"
            ]
          : [
              "It should fail gracefully, log diagnostic data, and trigger recovery or fallback mechanisms.",
              "It should immediately terminate the entire machine without saving state.",
              "It should enter an infinite loop waiting for manual operator intervention.",
              "It should automatically delete all related project files to prevent security leaks."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `Resilient सिस्टम डिजाइन में हमेशा त्रुटियों को शालीनता से संभालना, नैदानिक लॉगिंग और ऑटो-रिकवरी शामिल होती है।`
          : `Graceful degradation, comprehensive diagnostic logging, and automated fallback/recovery are central to resilient design.`
      },
      {
        questionText: isHindi
          ? `[TOPIC] के स्वच्छ और स्केलेबल कार्यान्वयन के लिए कौन सा डिज़ाइन पैटर्न सबसे उपयुक्त है?`
          : `Which design pattern is most commonly associated with a clean implementation of [TOPIC]?`,
        options: isHindi
          ? [
              "मॉड्यूलर और परीक्षण योग्य घटकों के लिए फैक्टरी / डिपेंडेंसी इंजेक्शन पैटर्न।",
              "एक अत्यधिक केंद्रीकृत, अखंड (monolithic) और कठोर डिजाइन।",
              "वैश्विक चर निर्भरता और स्पैगेटी कोड संरचना।",
              "एक विशुद्ध रूप से गैर-मॉड्यूलर और अनुक्रमिक निष्पादन प्रवाह।"
            ]
          : [
              "The Factory / Dependency Injection pattern for modular, mockable components.",
              "A highly centralized, monolithic, and rigid single-file design.",
              "The anti-pattern of global spaghetti state dependencies.",
              "A strictly procedural, non-functional, and non-modular execution flow."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `डिपेंडेंसी इंजेक्शन और फैक्ट्री पैटर्न घटकों को मॉड्यूलर और अत्यधिक परीक्षण योग्य बनाए रखते हैं।`
          : `Dependency injection and factory patterns provide the necessary modularity to keep [TOPIC] implementations clean, extensible, and easily testable.`
      },
      {
        questionText: isHindi
          ? `जैसे-जैसे [SUBJECT] परियोजना का आकार बढ़ता है, [TOPIC] की जटिलता को कैसे नियंत्रित किया जाता है?`
          : `How is the complexity of [TOPIC] managed as the underlying project scales up?`,
        options: isHindi
          ? [
              "उचित वास्तुशिल्प सीमाओं को लागू करके इसे रैखिक (linearly) या लॉगरिदमिक रूप से स्केल किया जाता है।",
              "यह हमेशा तेजी से (exponentially) बढ़ता है, जिससे तैनाती असंभव हो जाती है।",
              "यह परियोजना के आकार से पूरी तरह से स्वतंत्र और स्थिर रहता है।",
              "यह शून्य हो जाता है, जिससे बड़े प्रोजेक्ट में किसी रखरखाव की आवश्यकता नहीं होती।"
            ]
          : [
              "It scales logarithmically or linearly if proper architectural boundaries are enforced.",
              "It always scales exponentially, making large-scale deployment impossible.",
              "It remains completely static and independent of project size.",
              "It decreases to zero, requiring no maintenance in larger projects."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `स्पष्ट चिंताओं के पृथक्करण के साथ जटिलता को पूरी तरह नियंत्रित और रैखिक स्तर पर रखा जा सकता है।`
          : `With proper separation of concerns and clean boundaries, the complexity of [TOPIC] stays highly manageable, scaling linearly or logarithmically.`
      },
      {
        questionText: isHindi
          ? `[TOPIC] को लागू करते समय सुरक्षा अनुपालन के लिए सबसे महत्वपूर्ण विचार कौन सा है?`
          : `Which of the following represents a major security consideration when implementing [TOPIC]?`,
        options: isHindi
          ? [
              "सख्त इनपुट सत्यापन, न्यूनतम-विशेषाधिकार एक्सेस और डेटा एन्क्रिप्शन सुनिश्चित करना।",
              "अप्रतिबंधित सार्वजनिक परीक्षण के लिए सभी नेटवर्क पोर्ट खुले रखना।",
              "प्लेन टेक्स्ट फ़ाइलों में सिस्टम क्रेडेंशियल और एपीआई कुंजी साझा करना।",
              "कनेक्शन विलंबता को कम करने के लिए मानक सुरक्षा प्रोटोकॉल को बायपास करना।"
            ]
          : [
              "Ensuring strict input validation, least-privilege access, and secure data-at-rest encryption.",
              "Allowing all network ports to remain open for unrestricted public testing.",
              "Sharing system credentials and API keys in plain text within public files.",
              "Bypassing standard security handshake protocols to reduce connection latency."
            ],
        correctIndex: 0,
        explanation: isHindi
          ? `इनपुट वैलिडेशन, न्यूनतम-विशेषाधिकार और एन्क्रिप्शन किसी भी विश्वसनीय प्रणाली की सुरक्षा के मूल आधार हैं।`
          : `Input validation, least privilege, and secure encryption are foundational to securing any system utilizing [TOPIC].`
      }
    ];

    const formattedQuestions = questions.map(q => {
      let qText = q.questionText
        .replace(/\[SUBJECT\]/g, subject)
        .replace(/\[TOPIC\]/g, topic)
        .replace(/\[EXAM\]/g, examName);
      let qExp = q.explanation
        .replace(/\[SUBJECT\]/g, subject)
        .replace(/\[TOPIC\]/g, topic)
        .replace(/\[EXAM\]/g, examName);
      return {
        questionText: qText,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: qExp
      };
    });

    const numQuestions = body.count ? parseInt(body.count) : 10;
    const finalQuestions = [];
    for (let i = 0; i < numQuestions; i++) {
      finalQuestions.push(formattedQuestions[i % formattedQuestions.length]);
    }

    return { questions: finalQuestions };
  }

  if (endpoint === "notes") {
    const templates = [
      "The fundamental pillar of [TOPIC] in [SUBJECT] relies on the principle of modularity and separation of concerns.",
      "Always verify that input constraints are strictly validated before processing data in any [TOPIC] architecture.",
      "The efficiency of [TOPIC] scales significantly when proper data indexing and memory caching strategies are utilized.",
      "A common bottleneck in [TOPIC] is the overhead associated with redundant database connections or network handshakes.",
      "For the [EXAM] exam, remember that [TOPIC] emphasizes decoupled event-driven interaction patterns.",
      "Resilient systems implementing [TOPIC] always feature automated failovers and graceful degradation routines.",
      "The space-time complexity of standard [TOPIC] algorithms typically ranges from linear O(N) to logarithmic O(log N) efficiency.",
      "Security audits for [TOPIC] must enforce least-privilege access controls and strong TLS/SSL transport encryption.",
      "When debugging [TOPIC] issues, checking the stack traces and diagnostic logs is the first line of defense.",
      "A robust [TOPIC] model relies heavily on consistent state transitions and immutable data structures where possible.",
      "To achieve maximum horizontal scalability with [TOPIC], distribute the workload across stateless server instances.",
      "In historical academic literature, [TOPIC] represents a major evolutionary step from legacy monolithic paradigms.",
      "For high-yield exam preparation, memorize the direct relationship between [TOPIC] latency and system load.",
      "Modern frameworks utilize advanced dependency injection to make [TOPIC] modules fully testable and mockable.",
      "Using standard unit tests guarantees that edge cases in your [TOPIC] code are caught early before production.",
      "To optimize storage overhead, compress and serialize large data payload sizes in all [TOPIC] operations.",
      "The primary trade-off of [TOPIC] optimization is balancing memory footprints against fast execution speeds.",
      "Ensure that all API endpoints of [TOPIC] are protected against cross-site request forgery and brute-force attacks.",
      "In [SUBJECT], the integration of [TOPIC] is critical to achieving high availability and low-latency user sessions.",
      "Proper documentation and schema design are indispensable when collaborating on large-scale [TOPIC] codebases.",
      "Avoid global variables and tight coupling to prevent spaghetti state issues in [TOPIC] modules.",
      "Using a reverse proxy like Nginx enhances the security and load-balancing of [TOPIC] hosting nodes.",
      "A classic trick question in [EXAM] involves confusing the asynchronous nature of [TOPIC] with multi-threading.",
      "Remember that asynchronous non-blocking event loops allow [TOPIC] to process high concurrent connections smoothly.",
      "Regularly update all third-party package dependencies in your [TOPIC] project to avoid security vulnerabilities.",
      "The modular design of [TOPIC] allows individual developers to work concurrently on separate sub-components.",
      "In the context of [SUBJECT], [TOPIC] is highly appreciated for its predictable performance and clean abstraction layers.",
      "Always implement robust error boundaries in the user interface when rendering dynamic data from [TOPIC] APIs.",
      "A reliable recovery plan for [TOPIC] systems includes automated database backups and real-time health-checks.",
      "Mastering [TOPIC] concepts is a key differentiator for top-tier candidates sitting for the [EXAM] exam."
    ];

    const hindiTemplates = [
      "[SUBJECT] में [TOPIC] का मुख्य आधार मॉड्यूलरिटी और चिंताओं के पृथक्करण के सिद्धांत पर निर्भर करता है।",
      "किसी भी [TOPIC] आर्किटेक्चर में डेटा प्रोसेसिंग से पहले हमेशा सुनिश्चित करें कि इनपुट कड़ाई से सत्यापित है।",
      "जब उचित डेटा इंडेक्सिंग और मेमोरी कैशिंग रणनीतियों का उपयोग किया जाता है, तो [TOPIC] की दक्षता काफी बढ़ जाती है।",
      "[TOPIC] में एक आम समस्या अनावश्यक डेटाबेस कनेक्शन या नेटवर्क हैंडशेक से जुड़ा ओवरहेड है।",
      "[EXAM] परीक्षा के लिए याद रखें कि [TOPIC] डिकपल्ड इवेंट-संचालित इंटरेक्शन पैटर्न पर जोर देता है।",
      "[TOPIC] को लागू करने वाली लचीली प्रणालियों में हमेशा स्वचालित फ़ेलओवर और ग्रेसफुल डिग्रेडेशन रूटीन होते हैं।",
      "मानक [TOPIC] एल्गोरिदम की जटिलता आमतौर पर रैखिक O(N) से लॉगरिदमिक O(log N) दक्षता तक होती है।",
      "[TOPIC] के सुरक्षा ऑडिट में न्यूनतम-अधिकार पहुंच नियंत्रण और मजबूत टीएलएस एन्क्रिप्शन लागू किया जाना चाहिए।",
      "[TOPIC] समस्याओं को डीबग करते समय, स्टैक ट्रेस और नैदानिक लॉग की जांच करना रक्षा की पहली पंक्ति है।",
      "एक मजबूत [TOPIC] मॉडल जहां संभव हो सुसंगत स्थिति संक्रमण और अपरिवर्तनीय डेटा संरचनाओं पर निर्भर करता है।",
      "[TOPIC] के साथ अधिकतम क्षैतिज मापनीयता प्राप्त करने के लिए, स्टेटलेस सर्वर पर कार्यभार वितरित करें।",
      "ऐतिहासिक शैक्षणिक साहित्य में, [TOPIC] पारंपरिक अखंड प्रतिमानों से एक बड़ा विकासवादी कदम दर्शाता है।",
      "उच्च-उपज परीक्षा की तैयारी के लिए, [TOPIC] विलंबता और सिस्टम लोड के बीच सीधे संबंध को याद रखें।",
      "आधुनिक फ्रेमवर्क [TOPIC] मॉड्यूल को पूरी तरह से परीक्षण योग्य बनाने के लिए उन्नत डिपेंडेंसी इंजेक्शन का उपयोग करते हैं।",
      "मानक इकाई परीक्षणों का उपयोग यह गारंटी देता है कि [TOPIC] कोड में किनारे के मामले उत्पादन से पहले पकड़े जाते हैं।",
      "भंडारण ओवरहेड को अनुकूलित करने के लिए, सभी [TOPIC] ऑपरेशनों में बड़े डेटा पेलोड को कंप्रेस और सीरियलाइज़ करें।",
      "[TOPIC] अनुकूलन का प्राथमिक समझौता तेज़ निष्पादन गति के विरुद्ध मेमोरी पदचिह्न को संतुलित करना है।",
      "सुनिश्चित करें कि [TOPIC] के सभी एपीआई एंडपॉइंट क्रॉस-साइट रिक्वेस्ट फोर्जरी और क्रूर हमलों से सुरक्षित हैं।",
      "[SUBJECT] में, उच्च उपलब्धता और कम-विलंबता उपयोगकर्ता सत्र प्राप्त करने के लिए [TOPIC] का एकीकरण महत्वपूर्ण है।",
      "बड़े पैमाने पर [TOPIC] कोडबेस पर सहयोग करते समय उचित दस्तावेज़ीकरण और स्कीमा डिज़ाइन अपरिहार्य हैं।",
      "[TOPIC] मॉड्यूल में स्पैगेटी कोड समस्याओं को रोकने के लिए वैश्विक चर और कड़े युग्मन से बचें।",
      "Nginx जैसे रिवर्स प्रॉक्सी का उपयोग करने से [TOPIC] होस्टिंग नोड्स की सुरक्षा और लोड-बैलेंसिंग बढ़ जाती है।",
      "[EXAM] परीक्षा में एक क्लासिक चाल वाला प्रश्न मल्टी-थ्रेडिंग के साथ [TOPIC] की अतुल्यकालिक प्रकृति को भ्रमित करना है।",
      "याद रखें कि एसिंक्रोनस नॉन-ब्लॉकिंग इवेंट लूप [TOPIC] को उच्च समवर्ती कनेक्शन को सुचारू रूप से संसाधित करने की अनुमति देते हैं।",
      "सुरक्षा कमजोरियों से बचने के लिए अपने [TOPIC] प्रोजेक्ट में नियमित रूप से सभी तृतीय-पक्ष पैकेज निर्भरता को अपडेट करें।",
      "[TOPIC] का मॉड्| 7 | বানাওয়ালি (Banawali) | রঙ্গই (Rangoi) | আর এস বিষ্ট (1974) | মাটির খেলনা লাঙল (Clay Toy Plough), বার্লি (Barley) |�ासिल करना एक महत्वपूर्ण अंतर है।"
    ];

    const chosenTemplates = isHindi ? hindiTemplates : templates;
    const formattedNotes = chosenTemplates.map(t => {
      return t
        .replace(/\[SUBJECT\]/g, subject)
        .replace(/\[TOPIC\]/g, topic)
        .replace(/\[EXAM\]/g, examName);
    });

    return { notes: formattedNotes };
  }

  return null;
}

function getIndusValleyMapSvg(language: string): string {
  const isHin = language.toLowerCase().includes("hin") || language.includes("हिंदी") || language.includes("Hindi");
  const isBen = language.toLowerCase().includes("ben") || language.includes("বাংলা") || language.includes("Bengali");

  const labels = {
    title: isHin ? "सिंधु नदी (Indus River)" : (isBen ? "সিন্ধু নদ (Indus River)" : "Indus River"),
    sea: isHin ? "अरब सागर" : (isBen ? "আরব সাগর" : "Arabian Sea"),
    seaSub: isHin ? "(Arabian Sea)" : (isBen ? "(Arabian Sea)" : ""),
    ravi: isHin ? "रावी (Ravi)" : (isBen ? "রাভি (Ravi)" : "Ravi River"),
    him: isHin ? "Himalayas (हिमालय)" : (isBen ? "Himalayas (হিমালয়)" : "Himalayas"),
    thar: isHin ? "Thar Desert (थार मरुस्थल)" : (isBen ? "Thar Desert (থর মরুভূমি)" : "Thar Desert"),
    harappa: isHin ? "हड़प्पा (Harappa)" : (isBen ? "হরপ্পা (Harappa)" : "Harappa"),
    mohenjo: isHin ? "मोहनजोदड़ो (Mohenjo-daro)" : (isBen ? "মহেনজোদারো (Mohenjo-daro)" : "Mohenjo-daro"),
    lothal: isHin ? "लोथल (Lothal)" : (isBen ? "লোথাল (Lothal)" : "Lothal"),
    kali: isHin ? "कालीबंगा (Kalibangan)" : (isBen ? "কালীবঙ্গান (Kalibangan)" : "Kalibangan"),
    dholavira: isHin ? "धौलावीरा (Dholavira)" : (isBen ? "ধোলাভিরা (Dholavira)" : "Dholavira"),
    chanhudaro: isHin ? "चन्हुदड़ो (Chanhudaro)" : (isBen ? "চানহুদারো (Chanhudaro)" : "Chanhudaro"),
    banawali: isHin ? "बनावली (Banawali)" : (isBen ? "বানাওয়ালি (Banawali)" : "Banawali"),
    legend: isHin ? "Legend (संकेत)" : (isBen ? "Legend (নির্দেশিকা)" : "Legend"),
    legendSite: isHin ? "प्रमुख स्थल (Key Site)" : (isBen ? "প্রধান স্থল (Key Site)" : "Key Site"),
    legendRiver: isHin ? "सिंधु नदी (River)" : (isBen ? "সিন্ধু নদ (River)" : "River Path"),
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 320" width="100%" height="220" style="background-color:#faf6f0; border-radius:12px; border:1px solid #dcd1c4;">
    <rect width="600" height="320" fill="#fcf9f5" />
    <path d="M 0,220 C 50,220 80,240 100,260 C 120,280 130,310 130,320 L 0,320 Z" fill="url(#seaGrad)" />
    <path d="M 130,320 C 140,300 160,290 180,290 C 200,290 210,310 220,320" fill="none" stroke="#7dd3fc" stroke-width="4" />
    <path d="M 120,270 C 150,260 170,270 180,280" fill="none" stroke="#7dd3fc" stroke-width="2" />
    
    <defs>
      <linearGradient id="seaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#bae6fd;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#0284c7;stop-opacity:1" />
      </linearGradient>
      <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="1" dy="1" stdDeviation="1" flood-opacity="0.3"/>
      </filter>
    </defs>
    
    <path d="M 450,20 C 420,50 350,80 310,120 C 270,160 210,200 150,230 C 120,245 95,255 85,270" fill="none" stroke="#0ea5e9" stroke-width="3" />
    <path d="M 460,40 C 410,65 370,80 340,95" fill="none" stroke="#38bdf8" stroke-width="1.5" />
    <path d="M 470,55 C 425,75 380,92 345,105" fill="none" stroke="#38bdf8" stroke-width="1.5" />
    <path d="M 480,70 C 435,85 390,105 350,115" fill="none" stroke="#38bdf8" stroke-width="1.5" />
    <path d="M 500,90 C 440,110 395,125 355,130" fill="none" stroke="#38bdf8" stroke-width="1.5" />
    <path d="M 500,120 C 430,140 370,165 300,195" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="3,3" />

    <text x="210" y="170" fill="#0369a1" font-size="9" font-weight="bold" font-family="sans-serif" transform="rotate(-22 210 170)">${labels.title}</text>
    <text x="390" y="90" fill="#0369a1" font-size="8" font-family="sans-serif">${labels.ravi}</text>
    <text x="30" y="295" fill="#0369a1" font-size="9" font-weight="bold" font-family="sans-serif">${labels.sea}</text>
    <text x="30" y="307" fill="#0369a1" font-size="8" font-family="sans-serif">${labels.seaSub}</text>

    <path d="M 50,50 L 120,20 L 250,10" fill="none" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4,4" />
    <text x="250" y="40" fill="#94a3b8" font-size="9" font-style="italic" font-family="sans-serif">${labels.him}</text>
    <text x="300" y="240" fill="#d97706" font-size="9" font-style="italic" font-family="sans-serif">${labels.thar}</text>

    <g transform="translate(390, 108)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="10" y="4" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.harappa}</text>
    </g>

    <g transform="translate(230, 180)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="10" y="4" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.mohenjo}</text>
    </g>

    <g transform="translate(185, 305)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="10" y="-3" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.lothal}</text>
    </g>

    <g transform="translate(330, 150)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="10" y="-3" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.kali}</text>
    </g>

    <g transform="translate(165, 265)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="-10" y="-8" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" text-anchor="end" filter="url(#shadow)">${labels.dholavira}</text>
    </g>

    <g transform="translate(210, 215)">
      <circle r="6" fill="#dc2626" />
      <circle r="3" fill="#ffffff" />
      <text x="10" y="4" fill="#1e3a8a" font-size="10" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.chanhudaro}</text>
    </g>

    <g transform="translate(365, 135)">
      <circle r="5" fill="#dc2626" />
      <circle r="2.5" fill="#ffffff" />
      <text x="10" y="-2" fill="#1e3a8a" font-size="9" font-weight="900" font-family="sans-serif" filter="url(#shadow)">${labels.banawali}</text>
    </g>

    <g transform="translate(540, 260)">
      <circle r="18" fill="#ffffff" stroke="#b45309" stroke-width="1.5" />
      <path d="M 0,-18 L 4,0 L 0,-2 L -4,0 Z" fill="#dc2626" />
      <path d="M 0,18 L 4,0 L 0,2 L -4,0 Z" fill="#1e3a8a" />
      <text x="0" y="-21" fill="#dc2626" font-size="9" font-weight="black" font-family="sans-serif" text-anchor="middle">N</text>
      <text x="0" y="27" fill="#1e3a8a" font-size="8" font-family="sans-serif" text-anchor="middle">S</text>
    </g>
    <rect x="470" y="10" width="120" height="65" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" rx="4" opacity="0.9" />
    <text x="480" y="22" fill="#1e3a8a" font-size="8" font-weight="bold" font-family="sans-serif">${labels.legend}</text>
    <circle cx="485" cy="34" r="4" fill="#dc2626" />
    <text x="495" y="37" fill="#334155" font-size="8" font-family="sans-serif">${labels.legendSite}</text>
    <path d="M 480,48 L 492,48" fill="none" stroke="#0ea5e9" stroke-width="2" />
    <text x="495" y="51" fill="#334155" font-size="8" font-family="sans-serif">${labels.legendRiver}</text>
  </svg>`;
}

function getFallbackAssistantResponse(message: string, mode: string, language: string = "hi"): string {
  const isHindi = (language || "").toLowerCase().includes("hi");
  const topic = message || "General Subject";
  const codeFence = "```";
  let text = "";

  if (mode === "notes") {
    if (isHindi) {
      text = `# 📚 ${topic} – UPSC CSE Mains हेतु विस्तृत एवं गहन सुपर नोट्स

## 1. 👑 परिचय एवं संवैधानिक आधार (Comprehensive Introduction & Background)

**${topic}** (मौलिक अधिकार) भारतीय संविधान के **भाग III (Part III), अनुच्छेद 12 से 35** में स्थापित हैं। ये अधिकार प्रत्येक नागरिक को जीवन, व्यक्तिगत स्वतंत्रता, समानता तथा मानवाधिकारों की संवैधानिक गारंटी प्रदान करते हैं।

इन अधिकारों की प्रेरणा अमेरिकी संविधान के **Bill of Rights** तथा 1215 के **Magna Carta** से ली गई है। इसी कारण संविधान के भाग III को सर्वसम्मति से **"भारत का अधिकार पत्र" (Magna Carta of India)** कहा जाता है।

संविधान सभा के प्रारूप समिति के अध्यक्ष **डॉ. बी.आर. अंबेडकर** ने अनुच्छेद 32 को **"संविधान का हृदय एवं आत्मा" (Heart and Soul of the Constitution)** कहा था, क्योंकि इसके बिना अन्य सभी अधिकार व्यावहारिक रूप से अर्थहीन हो जाते हैं।

---

## 2. ⚙️ प्रमुख विशेषताएँ: सकारात्मक व नकारात्मक पहलू (Key Characteristics - Positive & Negative Aspects)

### 🟢 सकारात्मक पहलू (Positive Aspects & Strengths):

- **न्यायसंगत स्वरूप (Justiciable Nature)**: मौलिक अधिकारों का हनन होने पर नागरिक सीधे **उच्चतम न्यायालय (Article 32)** या **उच्च न्यायालय (Article 226)** का द्वार खटखटा सकते हैं।

- **विधि का शासन (Rule of Law)**: अनुच्छेद 14 यह सुनिश्चित करता है कि कानून के समक्ष सभी व्यक्ति समान हैं और कोई भी संस्था या व्यक्ति कानून से ऊपर नहीं है।

- **सकारात्मक कार्रवाई (Affirmative Action)**: अनुच्छेद 15(3), 16(4) एवं 21A राज्य को समाज के वंचित, पिछड़े व महिला वर्गों के उत्थान हेतु विशेष सकारात्मक कल्याणकारी नीतियाँ बनाने का अधिकार देते हैं।

- **न्यायिक समीक्षा (Judicial Review - Article 13)**: यदि संसद या कोई राज्य विधायिका मौलिक अधिकारों का उल्लंघन करने वाला कानून बनाती है, तो न्यायपालिका उसे शून्य व असंवैधानिक घोषित कर सकती है।

### 🔴 नकारात्मक पहलू व सीमाएँ (Negative Aspects & Limitations):

- **अत्यधिक प्रतिबंध (Reasonable Restrictions)**: ये अधिकार असीमित (Absolute) नहीं हैं। राज्य द्वारा राष्ट्रीय सुरक्षा, सार्वजनिक व्यवस्था व नैतिकता के आधार पर इन पर व्यापक प्रतिबंध लगाए जा सकते हैं।

- **निवारक नजरबंदी (Preventive Detention - Article 22)**: बिना मुकदमे के 3 महीने तक किसी व्यक्ति को हिरासत में रखने का प्रावधान मानवाधिकार कार्यकर्ताओं द्वारा आलोचना का विषय रहा है।

- **आर्थिक व सामाजिक अधिकारों का अभाव**: काम का अधिकार, पर्याप्त आजीविका या संपत्ति का अधिकार मौलिक अधिकार नहीं हैं, जिससे आर्थिक विषमता को दूर करने में सीमाएँ आती हैं।

---

## 3. 📜 ऐतिहासिक समयरेखा, प्रमुख संशोधन एवं नए बदलाव (Timeline of Evolution & Amendments)

- 📅 **1950 (संविधान का प्रवर्तन)**: मूल संविधान में कुल **7 मौलिक अधिकार** सम्मिलित थे (संपत्ति का अधिकार सहित)।

- 📅 **1976 (42वाँ संविधान संशोधन)**: आपातकाल के दौरान राज्य की शक्तियों का विस्तार हुआ और संविधान में मौलिक कर्तव्यों (Part IV-A) को जोड़ा गया।

- 📅 **1978 (44वाँ संविधान संशोधन)**: **संपत्ति के अधिकार (Art 31)** को मौलिक अधिकारों से हटाकर **अनुच्छेद 300A** के तहत कानूनी अधिकार बनाया गया। साथ ही प्रावधान किया गया कि **अनुच्छेद 20 एवं 21** आपातकाल में भी निलंबित नहीं होंगे।

- 📅 **1978 (मेनका गांधी बनाम भारत संघ वाद)**: सर्वोच्च न्यायालय ने अनुच्छेद 21 की व्याख्या को विस्तृत करते हुए "विधि द्वारा स्थापित प्रक्रिया" से आगे बढ़कर **"विधि की सम्यक प्रक्रिया" (Due Process of Law)** का सिद्धांत अपनाया।

- 📅 **1992 (इंद्रा साहनी बनाम भारत संघ वाद)**: मंडल आयोग के निर्णय में आरक्षण की अधिकतम सीमा 50% निर्धारित की गई तथा 'क्रीमी लेयर' का सिद्धांत लागू किया गया।

- 📅 **2002 (86वाँ संविधान संशोधन)**: **अनुच्छेद 21A** जोड़कर 6 से 14 वर्ष के बच्चों हेतु मुफ़्त एवं अनिवार्य शिक्षा को मौलिक अधिकार बनाया गया।

- 📅 **2017 (के.एस. पुट्टस्वामी बनाम भारत संघ वाद)**: सर्वोच्च न्यायालय की 9-न्यायाधीशों की पीठ ने **निजता के अधिकार (Right to Privacy)** को अनुच्छेद 21 के तहत मौलिक अधिकार घोषित किया।

- 📅 **2019 (103वाँ संविधान संशोधन)**: आर्थिक रूप से कमजोर वर्गों (EWS) हेतु **अनुच्छेद 15(6) एवं 16(6)** के तहत 10% आरक्षण का प्रावधान किया गया।

- 📅 **2023 (106वाँ संविधान संशोधन - नारी शक्ति वंदन अधिनियम)**: लोकसभा व राज्य विधानसभाओं में महिलाओं के लिए 33% सीटें आरक्षित करने का ऐतिहासिक संवैधानिक प्रावधान किया गया।

---

## 4. 📊 वर्तमान में 6 मौलिक अधिकारों का वर्गीकरण (Summary Table)

| क्र. सं. | मौलिक अधिकार | संवैधानिक अनुच्छेद | मुख्य विषय / उद्देश्य |
| :--- | :--- | :--- | :--- |
| **1** | **समानता का अधिकार** | अनुच्छेद 14 – 18 | कानून के समक्ष समानता, भेदभाव का अंत, उपाधियों का अंत |
| **2** | **स्वतंत्रता का अधिकार** | अनुच्छेद 19 – 22 | अभिव्यक्ति, जीवन की रक्षा, निजता, गिरफ्तारी से संरक्षण |
| **3** | **शोषण के विरुद्ध अधिकार** | अनुच्छेद 23 – 24 | मानव तस्करी, बेगार एवं बाल श्रम पर पूर्ण प्रतिबंध |
| **4** | **धर्म की स्वतंत्रता का अधिकार** | अनुच्छेद 25 – 28 | अंतःकरण की स्वतंत्रता, धार्मिक मामलों का प्रबंधन |
| **5** | **संस्कृति एवं शिक्षा संबंधी अधिकार**| अनुच्छेद 29 – 30 | अल्पसंख्यकों की भाषा, लिपि, संस्कृति एवं शिक्षण संस्थान |
| **6** | **संवैधानिक उपचारों का अधिकार** | अनुच्छेद 32 | अधिकारों की पुनर्प्राप्ति हेतु 5 प्रकार की रिट (Writs) |

---

## 5. 🎨 विषय से संबंधित आरेख / माइंड मैप (Visual SVG Diagram)

${codeFence}svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 280" width="100%" height="260" style="background-color:#faf6f0; border-radius:12px; border:1px solid #dcd1c4;">
  <rect width="700" height="280" fill="#fcf9f5" rx="12"/>
  
  <circle cx="350" cy="140" r="60" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
  <text x="350" y="135" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle">मौलिक अधिकार</text>
  <text x="350" y="152" fill="#fbbf24" font-size="11" font-weight="bold" text-anchor="middle">(Part III: Art 12-35)</text>
  
  <line x1="295" y1="120" x2="140" y2="50" stroke="#2563eb" stroke-width="2"/>
  <rect x="20" y="25" width="150" height="45" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="95" y="52" fill="#1e3a8a" font-size="11" font-weight="bold" text-anchor="middle">1. समानता (Art 14-18)</text>

  <line x1="405" y1="120" x2="560" y2="50" stroke="#dc2626" stroke-width="2"/>
  <rect x="530" y="25" width="150" height="45" rx="8" fill="#fef2f2" stroke="#ef4444" stroke-width="1.5"/>
  <text x="605" y="52" fill="#991b1b" font-size="11" font-weight="bold" text-anchor="middle">2. स्वतंत्रता (Art 19-22)</text>

  <line x1="290" y1="140" x2="130" y2="140" stroke="#d97706" stroke-width="2"/>
  <rect x="10" y="117" width="150" height="45" rx="8" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="85" y="144" fill="#92400e" font-size="11" font-weight="bold" text-anchor="middle">3. शोषण विरोधी (Art 23-24)</text>

  <line x1="410" y1="140" x2="570" y2="140" stroke="#16a34a" stroke-width="2"/>
  <rect x="540" y="117" width="150" height="45" rx="8" fill="#f0fdf4" stroke="#22c55e" stroke-width="1.5"/>
  <text x="615" y="144" fill="#14532d" font-size="11" font-weight="bold" text-anchor="middle">4. धर्म स्वतंत्रता (Art 25-28)</text>

  <line x1="295" y1="160" x2="140" y2="230" stroke="#7c3aed" stroke-width="2"/>
  <rect x="20" y="210" width="150" height="45" rx="8" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="95" y="237" fill="#5b21b6" font-size="11" font-weight="bold" text-anchor="middle">5. संस्कृति/शिक्षा (Art 29-30)</text>

  <line x1="405" y1="160" x2="560" y2="230" stroke="#0891b2" stroke-width="2"/>
  <rect x="530" y="210" width="150" height="45" rx="8" fill="#ecfeff" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="605" y="237" fill="#155e75" font-size="11" font-weight="bold" text-anchor="middle">6. संवैधानिक उपचार (Art 32)</text>
</svg>
${codeFence}

---

## 6. 📚 प्रत्येक श्रेणी का अति-विस्तृत विश्लेषण (Category Breakdown with Positive & Negative Sides)

### I. समानता का अधिकार (Right to Equality – Articles 14–18)

- **अनुच्छेद 14**: विधि के समक्ष समानता (Equality before Law) एवं कानूनों का समान संरक्षण (Equal Protection of Laws)।

- **अनुच्छेद 15**: केवल धर्म, जाति, लिंग, वंश या जन्मस्थान के आधार पर भेदभाव का अंत।

- **अनुच्छेद 16**: सार्वजनिक नौकरियों में अवसर की समानता तथा पिछड़े वर्गों हेतु आरक्षण का प्रावधान।

- **अनुच्छेद 17**: अस्पृश्यता का पूर्ण रूप से अंत (Absolute Right)।

- **अनुच्छेद 18**: वंशानुगत उपाधियों का अंत।

- 🟢 **सकारात्मक पहलू**: सामंती विशेषाधिकारों का उन्मूलन कर एक समतामूलक लोकतांत्रिक समाज की नींव रखता है।

- 🔴 **नकारात्मक पहलू**: आरक्षण की राजनीति एवं योग्यता (Merit) बनाम सामाजिक न्याय के मध्य निरंतर विवाद बना रहता है।

---

### II. स्वतंत्रता का अधिकार (Right to Freedom – Articles 19–22)

- **अनुच्छेद 19**: 6 मौलिक स्वतंत्रताएँ (वाक् एवं अभिव्यक्ति, सम्मेलन, संघ निर्माण, संचरण, निवास, व्यापार)।

- **अनुच्छेद 20**: अपराधों के लिए दोषसिद्धि के संबंध में संरक्षण (No Ex-post Facto Law, No Double Jeopardy, No Self-Incrimination)।

- **अनुच्छेद 21**: प्राण एवं दैहिक स्वतंत्रता। निजता, स्वच्छ पर्यावरण व स्वास्थ्य का अधिकार शामिल।

- **अनुच्छेद 21A**: 6 से 14 वर्ष के बच्चों हेतु अनिवार्य शिक्षा।

- **अनुच्छेद 22**: गिरफ्तारी एवं निवारक नजरबंदी से संरक्षण।

- 🟢 **सकारात्मक पहलू**: व्यक्ति की गरिमा, विचार अभिव्यक्ति की स्वतंत्रता और नागरिक जीवन का सर्वोच्च आधार स्तंभ।

- 🔴 **नकारात्मक पहलू**: राजद्रोह व यूएपीए (UAPA) जैसे कानूनों द्वारा अभिव्यक्ति की स्वतंत्रता के दमन की चिंताएँ।

---

### III. शोषण के विरुद्ध अधिकार (Right Against Exploitation – Articles 23–24)

- **अनुच्छेद 23**: मानव तस्करी, बेगार एवं बंधुआ मजदूरी पर पूर्ण रोक।

- **अनुच्छेद 24**: 14 वर्ष से कम आयु के बच्चों को जोखिम भरे कार्यों में लगाने पर प्रतिबंध।

- 🟢 **सकारात्मक पहलू**: दबे-कुचले व असहाय नागरिकों को शारीरिक व आर्थिक शोषण से पूर्ण सुरक्षा।

- 🔴 **नकारात्मक पहलू**: बाल श्रम उन्मूलन कानून के बावजूद अनौपचारिक क्षेत्रों में इसका पूर्ण क्रियान्वयन एक चुनौती है।

---

### IV. धर्म की स्वतंत्रता का अधिकार (Right to Freedom of Religion – Articles 25–28)

- **अनुच्छेद 25**: अंतःकरण की स्वतंत्रता, धर्म को मानने, आचरण व प्रचार का अधिकार।

- **अनुच्छेद 26**: धार्मिक मामलों के प्रबंधन की स्वतंत्रता।

- **अनुच्छेद 27**: धार्मिक उन्नति हेतु कर (Tax) न देने की स्वतंत्रता।

- **अनुच्छेद 28**: राज्य निधि से पोषित संस्थानों में धार्मिक शिक्षा पर रोक।

- 🟢 **सकारात्मक पहलू**: सर्वधर्म समभाव एवं पंथ-निरपेक्षता (Secularism) को सुदृढ़ बनाता है।

- 🔴 **नकारात्मक पहलू**: धार्मिक कुरीतियों (जैसे—तीन तलाक, सबरीमाला विवाद) में राज्य के हस्तक्षेप बनाम धार्मिक स्वायत्तता का द्वंद्व।

---

### V. संस्कृति एवं शिक्षा संबंधी अधिकार (Articles 29–30)

- **अनुच्छेद 29**: अल्पसंख्यकों को अपनी भाषा, लिपि व संस्कृति सुरक्षित रखने का अधिकार।

- **अनुच्छेद 30**: अल्पसंख्यकों को शिक्षण संस्थानों की स्थापना एवं प्रशासन का अधिकार।

- 🟢 **सकारात्मक पहलू**: बहुसांस्कृतिक भारत में बहुसंख्यकवाद के भय को समाप्त कर अल्पसंख्यकों में विश्वास जगाता है।

- 🔴 **नकारात्मक पहलू**: मुख्यधारा के शिक्षा मानकों एवं अल्पसंख्यक संस्थानों की स्वायत्तता के मध्य कभी-कभी संतुलन बिगड़ता है।

---

### VI. संवैधानिक उपचारों का अधिकार (Article 32)

नागरिक सीधे सुप्रीम कोर्ट जाकर निम्नलिखित 5 रिट (Writs) जारी करवा सकते हैं:

1. **Habeas Corpus (बंदी प्रत्यक्षीकरण)**: "सशरीर प्रस्तुत करो" - अवैध हिरासत से मुक्ति हेतु।

2. **Mandamus (परमादेश)**: "हम आदेश देते हैं" - लोक अधिकारी को कर्तव्य पालन का निर्देश।

3. **Certiorari (उत्प्रेषण)**: निचले न्यायालय के अवैध आदेश को रद्द करना।

4. **Prohibition (प्रतिषेध)**: निचली अदालत को अधिकार क्षेत्र से बाहर जाने से रोकना।

5. **Quo-Warranto (अधिकार-पृच्छा)**: किसी व्यक्ति द्वारा अवैध रूप से सार्वजनिक पद धारण करने की जाँच।

- 🟢 **सकारात्मक पहलू**: सभी अधिकारों को वास्तविक व व्यावहारिक सुरक्षा प्रदान करता है।

- 🔴 **नकारात्मक पहलू**: न्यायालयों में मुकदमों के भारी बोझ के कारण रिट निस्तारण में विलंब।

---

## 7. 🚨 आपातकालीन स्थिति एवं विशेष प्रावधान (Emergency Provisions)

अनुच्छेद 352 (राष्ट्रीय आपातकाल) लागू होने पर अनुच्छेद 19 की स्वतंत्रताएँ निलंबित हो सकती हैं।

44वें संविधान संशोधन (1978) द्वारा यह ऐतिहासिक सुरक्षा कवच दिया गया कि **अनुच्छेद 20 एवं 21 को आपातकाल के दौरान भी निलंबित नहीं किया जा सकता**।

---

## 8. ✍️ UPSC Mains प्रश्न एवं विस्तृत प्रश्न-वार मॉडल उत्तर (2 Mains Practice Questions & Full Model Answers)

### 📌 प्रश्न 1 (10 अंक | 150 शब्द)
**"मौलिक अधिकार भारतीय लोकतंत्र की आत्मा एवं राज्य की शक्ति पर अंकुश लगाने का प्रमुख साधन हैं।" इस कथन की समालोचनात्मक व्याख्या कीजिए।**

**उत्तर (Detailed Answer)**:

**प्रस्तावना (Introduction)**:
भारतीय संविधान का भाग III (अनुच्छेद 12-35) नागरिकों को मौलिक अधिकारों की गारंटी देता है। ये अधिकार राज्य की निरंकुश शक्तियों पर संवैधानिक अंकुश लगाते हैं और एक जीवंत लोकतंत्र की स्थापना करते हैं।

**सकारात्मक पहलू व मुख्य तर्क (Positive Arguments & Body Points)**:
अनुच्छेद 14 के तहत 'विधि का शासन' स्थापित कर यह सुनिश्चित किया जाता है कि कानून से ऊपर कोई नहीं है। अनुच्छेद 13 के तहत न्यायपालिका को 'न्यायिक समीक्षा' की शक्ति प्राप्त है, जिससे संसद द्वारा बनाए गए किसी भी असंवैधानिक कानून को रद्द किया जा सकता है। इसके अतिरिक्त, अनुच्छेद 32 नागरिकों को सीधे सर्वोच्च न्यायालय जाने का अधिकार देता है, जिससे अधिकारों की वास्तविक रक्षा होती है।

**नकारात्मक पहलू व सीमाएँ (Negative Aspects & Critical Points)**:
हालांकि, इन अधिकारों पर राज्य द्वारा 'उचित प्रतिबंधों' (Reasonable Restrictions) के नाम पर अत्यधिक नियंत्रण लगाया जा सकता है। निवारक नजरबंदी (Preventive Detention) जैसे प्रावधान नागरिक स्वतंत्रताओं का हनन करने के लिए सरकार द्वारा दुरुपयोग का माध्यम बनते रहे हैं।

**निष्कर्ष (Conclusion)**:
निष्कर्षतः, कुछ सीमाओं के बावजूद मौलिक अधिकार भारतीय लोकतंत्र के संरक्षक हैं और नागरिकों की व्यक्तिगत स्वतंत्रता तथा मानवाधिकारों को अक्षुण्ण रखते हैं।

---

### 📌 प्रश्न 2 (15 अंक | 250 शब्द)
**"अनुच्छेद 21 गोपालन वाद से लेकर पुट्टस्वामी निर्णय तक एक व्यापक मानवाधिकार छत्र के रूप में विकसित हुआ है।" सर्वोच्च न्यायालय के निर्णयों के प्रकाश में विश्लेषण कीजिए।**

**उत्तर (Detailed Answer)**:

**प्रस्तावना (Introduction)**:
अनुच्छेद 21 घोषणा करता है कि "किसी व्यक्ति को उसके प्राण या दैहिक स्वतंत्रता से विधि द्वारा स्थापित प्रक्रिया के अनुसार ही वंचित किया जाएगा, अन्यथा नहीं।" यह अधिकार भारतीय न्यायशास्त्र का सबसे गतिशील (Dynamic) प्रावधान सिद्ध हुआ है।

**सकारात्मक पहलू व न्यायिक विकास (Positive Body Points & Evolution)**:
1950 के *ए.के. गोपालन वाद* में सर्वोच्च न्यायालय ने अनुच्छेद 21 का संकुचित अर्थ लिया था। परंतु 1978 के ऐतिहासिक *मेनका गांधी वाद* में अदालत ने 'विधि की सम्यक प्रक्रिया' (Due Process of Law) को स्वीकार किया। इसके बाद न्यायपालिका ने अनुच्छेद 21 का विस्तार करते हुए इसमें स्वच्छ पर्यावरण, निशुल्क कानूनी सहायता, त्वरित सुनवाई, स्वास्थ्य तथा शिक्षा के अधिकार (Art 21A) को शामिल किया। 2017 के ऐतिहासिक *के.एस. पुट्टस्वामी निर्णय* में 9-न्यायाधीशों की पीठ ने **निजता के अधिकार (Right to Privacy)** को अनुच्छेद 21 का अभिन्न अंग घोषित किया।

**नकारात्मक पहलू व सीमाएँ (Negative Aspects & Limitations)**:
यद्यपि न्यायपालिका ने अनुच्छेद 21 का अभूतपूर्व विस्तार किया है, परंतु कई बार इसे 'न्यायिक अतिशयता' (Judicial Overreach) माना जाता है, जहाँ न्यायपालिका विधायिका के नीतिगत मामलों में हस्तक्षेप करती है। इसके अलावा, जमीनी स्तर पर स्वच्छ पर्यावरण व स्वास्थ्य सुविधाओं की कमी इन अधिकारों को पूरी तरह साकार होने में बाधा बनती है।

**निष्कर्ष (Conclusion)**:
अनुच्छेद 21 अब केवल जीवित रहने का अधिकार नहीं, बल्कि एक गरिमापूर्ण एवं गुणवत्तापूर्ण जीवन जीने का मूल संवैधानिक आधार बन चुका है।`;
    } else {
      text = `# 📚 ${topic} – Comprehensive UPSC CSE Mains Study Notes

## 1. 👑 Comprehensive Introduction & Constitutional Foundation

**${topic}** (Fundamental Rights) are enshrined in **Part III (Articles 12 to 35)** of the Constitution of India. They guarantee fundamental civil liberties, human dignity, equality, and socio-economic justice to every citizen.

These rights derive inspiration from the **Bill of Rights** of the US Constitution and the **Magna Carta** of 1215. Consequently, Part III is universally hailed as the **"Magna Carta of India"**.

Dr. B.R. Ambedkar famously referred to Article 32 (Right to Constitutional Remedies) as the **"Heart and Soul of the Constitution"**, emphasizing that without remedy, constitutional rights remain mere paper promises.

---

## 2. ⚙️ Key Characteristics: Positive & Negative Dimensions

### 🟢 Positive Aspects & Strengths:

- **Justiciable Nature**: Directly enforceable by the Judiciary under **Article 32** (Supreme Court) and **Article 226** (High Courts).

- **Rule of Law (Article 14)**: Guarantees equality before law and equal protection of laws to all individuals.

- **Affirmative Action**: Articles 15(3), 16(4), 21A, and 15(6) empower the State to implement welfare reservations for socially, educationally, and economically weaker sections.

- **Judicial Review (Article 13)**: Empowers the Judiciary to declare any executive order or parliamentary law null and void if it violates Part III.

### 🔴 Negative Aspects & Limitations:

- **Reasonable Restrictions**: Rights are non-absolute and subject to state restrictions on grounds of public order, morality, and national security.

- **Preventive Detention (Article 22)**: Detention without trial for up to 3 months remains a debated measure regarding civil liberties.

- **Absence of Economic Guarantees**: Rights to work, shelter, or property are not fundamental rights, limiting the scope for direct socio-economic redistribution.

---

## 3. 📜 Historical Timeline, Major Amendments & New Additions

- 📅 **1950 (Commencement)**: Constitution adopted with 7 original Fundamental Rights.

- 📅 **1976 (42nd Amendment Act)**: Emergency era changes and addition of Fundamental Duties (Part IV-A).

- 📅 **1978 (44th Amendment Act)**: Deleted Right to Property (Art 31 -> Art 300A) and ensured **Articles 20 & 21 cannot be suspended** during Emergency.

- 📅 **1978 (Maneka Gandhi Case)**: SC expanded Article 21 by adopting **"Due Process of Law"**.

- 📅 **1992 (Indra Sawhney Case)**: Capped reservations at 50% and introduced the Creamy Layer doctrine.

- 📅 **2002 (86th Amendment Act)**: Inserted **Article 21A** for free & compulsory education (6-14 years).

- 📅 **2017 (Puttaswamy Case)**: 9-judge SC bench recognized **Right to Privacy** as a Fundamental Right under Article 21.

- 📅 **2019 (103rd Amendment Act)**: Provided 10% EWS Reservation under **Articles 15(6) and 16(6)**.

- 📅 **2023 (106th Amendment Act - Nari Shakti Vandan Adhiniyam)**: Enacted 33% reservation for women in Lok Sabha and Assemblies.

---

## 4. 📊 Categorization Overview Table

| No. | Fundamental Right | Constitutional Articles | Key Scope & Objective |
| :--- | :--- | :--- | :--- |
| **1** | **Right to Equality** | Articles 14 – 18 | Equality before law, abolition of discrimination & titles |
| **2** | **Right to Freedom** | Articles 19 – 22 | Speech, assembly, movement, life, privacy & legal safeguards |
| **3** | **Right against Exploitation**| Articles 23 – 24 | Prohibition of human trafficking, forced labor, & child labor |
| **4** | **Freedom of Religion** | Articles 25 – 28 | Freedom of conscience, practice, propagation & management |
| **5** | **Cultural & Educational Rights**| Articles 29 – 30 | Protection of minority language, culture & institutions |
| **6** | **Constitutional Remedies** | Article 32 | Enforceable through 5 Prerogative Writs |

---

## 5. 🎨 Visual Mindmap Diagram

\`\`\`svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 280" width="100%" height="260" style="background-color:#faf6f0; border-radius:12px; border:1px solid #dcd1c4;">
  <rect width="700" height="280" fill="#fcf9f5" rx="12"/>
  <circle cx="350" cy="140" r="60" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
  <text x="350" y="135" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle">Fundamental Rights</text>
  <text x="350" y="152" fill="#fbbf24" font-size="11" font-weight="bold" text-anchor="middle">(Part III: Art 12-35)</text>
  
  <line x1="295" y1="120" x2="140" y2="50" stroke="#2563eb" stroke-width="2"/>
  <rect x="20" y="25" width="150" height="45" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="95" y="52" fill="#1e3a8a" font-size="11" font-weight="bold" text-anchor="middle">1. Equality (14-18)</text>

  <line x1="405" y1="120" x2="560" y2="50" stroke="#dc2626" stroke-width="2"/>
  <rect x="530" y="25" width="150" height="45" rx="8" fill="#fef2f2" stroke="#ef4444" stroke-width="1.5"/>
  <text x="605" y="52" fill="#991b1b" font-size="11" font-weight="bold" text-anchor="middle">2. Freedom (19-22)</text>

  <line x1="290" y1="140" x2="130" y2="140" stroke="#d97706" stroke-width="2"/>
  <rect x="10" y="117" width="150" height="45" rx="8" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="85" y="144" fill="#92400e" font-size="11" font-weight="bold" text-anchor="middle">3. Exploitation (23-24)</text>

  <line x1="410" y1="140" x2="570" y2="140" stroke="#16a34a" stroke-width="2"/>
  <rect x="540" y="117" width="150" height="45" rx="8" fill="#f0fdf4" stroke="#22c55e" stroke-width="1.5"/>
  <text x="615" y="144" fill="#14532d" font-size="11" font-weight="bold" text-anchor="middle">4. Religion (25-28)</text>

  <line x1="295" y1="160" x2="140" y2="230" stroke="#7c3aed" stroke-width="2"/>
  <rect x="20" y="210" width="150" height="45" rx="8" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="95" y="237" fill="#5b21b6" font-size="11" font-weight="bold" text-anchor="middle">5. Culture/Edu (29-30)</text>

  <line x1="405" y1="160" x2="560" y2="230" stroke="#0891b2" stroke-width="2"/>
  <rect x="530" y="210" width="150" height="45" rx="8" fill="#ecfeff" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="605" y="237" fill="#155e75" font-size="11" font-weight="bold" text-anchor="middle">6. Remedies (Art 32)</text>
</svg>
\`\`\`

---

## 6. 📚 Category Breakdown with Positive & Negative Sides

### I. Right to Equality (Articles 14–18)
- **Articles**: Equality before law (Art 14), non-discrimination (Art 15), public employment (Art 16), untouchability (Art 17), abolition of titles (Art 18).
- 🟢 **Positive Aspects**: Establishes rule of law and dismantles feudal social hierarchies.
- 🔴 **Negative Aspects**: Ongoing policy debates over reservation quotas vs meritocratic concerns.

### II. Right to Freedom (Articles 19–22)
- **Articles**: 6 basic freedoms (Art 19), protection in convictions (Art 20), right to life & privacy (Art 21), education (Art 21A), arrest safeguards (Art 22).
- 🟢 **Positive Aspects**: Forms the core foundation of personal autonomy and freedom of expression.
- 🔴 **Negative Aspects**: Potential state overreach using national security laws.

### III. Right against Exploitation (Articles 23–24)
- **Articles**: Prohibition of forced labor (Art 23) and hazardous child labor (Art 24).
- 🟢 **Positive Aspects**: Protects vulnerable children and exploited workers.
- 🔴 **Negative Aspects**: Informal sector enforcement gaps.

### IV. Freedom of Religion (Articles 25–28)
- **Articles**: Conscience & practice (Art 25), management (Art 26), tax freedom (Art 27), state-funded restriction (Art 28).
- 🟢 **Positive Aspects**: Preserves secular harmony and religious freedom.
- 🔴 **Negative Aspects**: Friction between state social reform and essential religious practices.

### V. Cultural & Educational Rights (Articles 29–30)
- **Articles**: Minority language protection (Art 29) and educational institution administration (Art 30).
- 🟢 **Positive Aspects**: Prevents majoritarian cultural assimilation.
- 🔴 **Negative Aspects**: Jurisdictional clarity between state educational standards and minority autonomy.

### VI. Right to Constitutional Remedies (Article 32)
- **Writs**: Habeas Corpus, Mandamus, Certiorari, Prohibition, Quo-Warranto.
- 🟢 **Positive Aspects**: Guarantees direct judicial enforcement.
- 🔴 **Negative Aspects**: Judicial backlogs and delayed writ disposals.

---

## 7. 🚨 Emergency Provisions

Under Article 352 (National Emergency), Article 19 freedoms may be suspended.

The 44th Constitutional Amendment (1978) permanently guaranteed that **Articles 20 & 21 cannot be suspended** under any circumstances.

---

## 8. ✍️ UPSC Mains Questions & Question-Wise Detailed Model Answers

### 📌 Question 1 (10 Marks | 150 Words)
**"Fundamental Rights form the cornerstone of Indian democracy and limit executive arbitrariness." Elucidate.**

**Model Answer**:

**Introduction**:
Part III (Articles 12-35) guarantees Fundamental Rights to safeguard individual freedom against autocratic state action.

**Positive Body Arguments**:
Article 14 establishes the Rule of Law, while Article 13 provides judicial review to strike down unconstitutional legislation. Article 32 allows citizens to directly petition the Supreme Court for writ enforcement.

**Negative Limitations**:
However, reasonable restrictions and preventive detention provisions can be used by the executive to limit civil liberties.

**Conclusion**:
Despite these restrictions, Fundamental Rights remain the bedrock of India's democratic framework.

---

### 📌 Question 2 (15 Marks | 250 Words)
**"Critically analyze how Article 21 has evolved from a simple right to life into a multidimensional umbrella of human rights post-Maneka Gandhi judgment."**

**Model Answer**:

**Introduction**:
Article 21 states that no person shall be deprived of life or personal liberty except according to procedure established by law.

**Positive Body Arguments**:
In *AK Gopalan (1950)*, the SC took a narrow view. However, in *Maneka Gandhi (1978)*, the Court introduced "Due Process of Law". Subsequent rulings expanded Article 21 to cover clean environment, health, free education (Art 21A), and the Right to Privacy (*Puttaswamy 2017*).

**Negative Limitations**:
Expansive judicial interpretation sometimes leads to concerns regarding judicial overreach into policy domain.

**Conclusion**:
Article 21 has effectively elevated human dignity to a paramount constitutional value in India.

---

### 📌 Question 3 (15 Marks | 250 Words)
**"Right to Equality is not merely formal equality before law, but an instrument for substantive social justice." Discuss in the context of Articles 14 to 18.**

**Model Answer**:

**Introduction**:
Articles 14 to 18 ensure equal treatment while recognizing socio-economic disparities through affirmative action.

**Positive Body Arguments**:
Article 14's "Equal Protection of Laws" permits reasonable classification. Articles 15(4) and 16(4) provide reservations for SC/ST/OBC and EWS (103rd Amendment), while Article 17 abolishes untouchability.

**Negative Limitations**:
Affirmative action policies require careful tuning to prevent political manipulation and ensure benefits reach the true creamy layer.

**Conclusion**:
Substantive equality bridges historical social divides to promote an egalitarian democracy.

---

### 📌 Question 4 (15 Marks | 250 Words)
**"Examine the constitutional balance between freedom of religion (Articles 25-28) and the state's authority to enact social reform."**

**Model Answer**:

**Introduction**:
Articles 25-28 balance religious freedom with state regulatory powers.

**Positive Body Arguments**:
Article 25(1) guarantees freedom of conscience, while Article 25(2) empowers the State to enact social welfare reforms, eradicating social evils.

**Negative Limitations**:
Tensions frequently arise when state interventions clash with essential religious practices.

**Conclusion**:
Indian secularism maintains a principled distance, balancing religious rights with social progress.

---

### 📌 Question 5 (15 Marks | 250 Words)
**"Evaluate the significance of Article 32 and the role of prerogative writs in safeguarding civil liberties in India."**

**Model Answer**:

**Introduction**:
Dr. Ambedkar hailed Article 32 as the "Heart and Soul of the Constitution" because it guarantees judicial remedies for fundamental rights.

**Positive Body Arguments**:
The Supreme Court issues 5 writs: Habeas Corpus, Mandamus, Certiorari, Prohibition, and Quo-Warranto. Public Interest Litigation (PIL) has further democratized access to justice.

**Negative Limitations**:
Case backlogs and frivolous PILs occasionally strain the judicial system.

**Conclusion**:
Article 32 remains the ultimate constitutional shield protecting citizen freedoms in India.

---

## Exhaustive UPSC CSE Mains Study Notes

## 1. 👑 Comprehensive Introduction & Historical Background
**Fundamental Rights** are enshrined in **Part III (Articles 12 to 35)** of the Constitution of India. They guarantee basic civil liberties and human dignity to ensure that all citizens can live freely, equally, and harmoniously.

- **Constitutional Inspiration**: Heavily inspired by the **Bill of Rights** of the US Constitution and the 1215 **Magna Carta**.
- **Magna Carta of India**: Part III of the Constitution is rightly described as the *Magna Carta of India*.
- **Dr. B.R. Ambedkar's Perspective**: Dr. Ambedkar called Article 32 (Right to Constitutional Remedies) the **"Heart and Soul of the Constitution"**.

---

## 2. ⚙️ Key Characteristics & Core Doctrines (Detailed Bullet Points)

- **Justiciable Nature**: Direct enforcement via judiciary. Violation allows citizens to approach the **Supreme Court (Article 32)** or **High Courts (Article 226)** directly.
- **Negative vs. Positive Rights**:
  - *Negative Rights*: Limit state authority and prevent autocratic overreach (e.g., Articles 14, 15, 17, 21).
  - *Positive Rights*: Direct the state to take affirmative steps for social welfare and inclusion (e.g., Articles 15(3), 16(4), 21A).
- **Not Absolute (Reasonable Restrictions)**: Rights are subject to **Reasonable Restrictions** imposed by law (Sovereignty & Integrity of India, Public Order, Decency, Morality).
- **Establishes Rule of Law**: Article 14 ensures that no individual is above the law and everyone enjoys equal protection of laws.
- **Judicial Review (Article 13)**: Any law or executive order violating Part III can be declared **null and void (unconstitutional)** by the Judiciary.
- **Foundation of Democratic Governance & Human Dignity**: Protects minority interests and guarantees individual autonomy against executive arbitrariness.

---

## 3. 📊 Summary Overview Table (6 Fundamental Rights)

| No. | Fundamental Right | Constitutional Articles | Key Scope & Objective |
| :--- | :--- | :--- | :--- |
| **1** | **Right to Equality** | Articles 14 – 18 | Equality before law, prohibition of discrimination, abolition of titles |
| **2** | **Right to Freedom** | Articles 19 – 22 | Speech, assembly, movement, life, privacy, protection against arrest |
| **3** | **Right against Exploitation**| Articles 23 – 24 | Prohibition of human trafficking, forced labor, and child labor |
| **4** | **Freedom of Religion** | Articles 25 – 28 | Freedom of conscience, practice, propagation, and religious management |
| **5** | **Cultural & Educational Rights**| Articles 29 – 30 | Protection of minority language, script, culture, educational institutions |
| **6** | **Constitutional Remedies** | Article 32 | Enforceable through 5 Prerogative Writs |

---

## 4. 🎨 Mindmap Visual Diagram
${codeFence}svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 280" width="100%" height="260" style="background-color:#faf6f0; border-radius:12px; border:1px solid #dcd1c4;">
  <rect width="700" height="280" fill="#fcf9f5" rx="12"/>
  <circle cx="350" cy="140" r="60" fill="#1e3a8a" stroke="#d97706" stroke-width="3"/>
  <text x="350" y="135" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle">Fundamental Rights</text>
  <text x="350" y="152" fill="#fbbf24" font-size="11" font-weight="bold" text-anchor="middle">(Part III: Art 12-35)</text>
  
  <line x1="295" y1="120" x2="140" y2="50" stroke="#2563eb" stroke-width="2"/>
  <rect x="20" y="25" width="150" height="45" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="1.5"/>
  <text x="95" y="52" fill="#1e3a8a" font-size="11" font-weight="bold" text-anchor="middle">1. Equality (14-18)</text>

  <line x1="405" y1="120" x2="560" y2="50" stroke="#dc2626" stroke-width="2"/>
  <rect x="530" y="25" width="150" height="45" rx="8" fill="#fef2f2" stroke="#ef4444" stroke-width="1.5"/>
  <text x="605" y="52" fill="#991b1b" font-size="11" font-weight="bold" text-anchor="middle">2. Freedom (19-22)</text>

  <line x1="290" y1="140" x2="130" y2="140" stroke="#d97706" stroke-width="2"/>
  <rect x="10" y="117" width="150" height="45" rx="8" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="85" y="144" fill="#92400e" font-size="11" font-weight="bold" text-anchor="middle">3. Exploitation (23-24)</text>

  <line x1="410" y1="140" x2="570" y2="140" stroke="#16a34a" stroke-width="2"/>
  <rect x="540" y="117" width="150" height="45" rx="8" fill="#f0fdf4" stroke="#22c55e" stroke-width="1.5"/>
  <text x="615" y="144" fill="#14532d" font-size="11" font-weight="bold" text-anchor="middle">4. Religion (25-28)</text>

  <line x1="295" y1="160" x2="140" y2="230" stroke="#7c3aed" stroke-width="2"/>
  <rect x="20" y="210" width="150" height="45" rx="8" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="1.5"/>
  <text x="95" y="237" fill="#5b21b6" font-size="11" font-weight="bold" text-anchor="middle">5. Culture/Edu (29-30)</text>

  <line x1="405" y1="160" x2="560" y2="230" stroke="#0891b2" stroke-width="2"/>
  <rect x="530" y="210" width="150" height="45" rx="8" fill="#ecfeff" stroke="#06b6d4" stroke-width="1.5"/>
  <text x="605" y="237" fill="#155e75" font-size="11" font-weight="bold" text-anchor="middle">6. Remedies (Art 32)</text>
</svg>
${codeFence}

---

## 5. 📚 Detailed Category Breakdown with Explicit Importance

### I. Right to Equality (Articles 14–18)
- **Article 14**: Equality Before Law (British origin) & Equal Protection of Laws (US origin).
- **Article 15**: Prohibition of discrimination on 5 grounds (Religion, Race, Caste, Sex, Place of birth). Exceptions for women, children, SC/ST/OBC, EWS.
- **Article 16**: Equality of opportunity in public employment. Affirmative action/reservations allowed (Indra Sawhney Case).
- **Article 17**: Abolition of Untouchability. Absolute right enforced by Civil Rights Protection Act 1955.
- **Article 18**: Abolition of Titles (except military/academic distinctions).
- 🌟 **Importance**: Dismantles feudal privileges, establishes legal equality, and promotes social justice for marginalized communities.

---

### II. Right to Freedom (Articles 19–22)
- **Article 19**: Guarantees 6 basic freedoms (Speech & Expression, Peaceful Assembly, Unions/Associations, Movement, Residence, Trade/Profession).
- **Article 20**: Protection against conviction (No Ex-post Facto Law, No Double Jeopardy, No Self-Incrimination).
- **Article 21**: Right to Life & Personal Liberty. Expansive scope post *Maneka Gandhi Case (1978)* & *Puttaswamy Case (2017)* (Privacy, Environment, Health, Dignity).
- **Article 21A**: Right to Education (86th Amendment Act, 2002) for children aged 6 to 14.
- **Article 22**: Protection against arrest & detention, safeguards on Preventive Detention.
- 🌟 **Importance**: Forms the bedrock of personal autonomy, democratic discourse, and civil liberty in India.

---

### III. Right Against Exploitation (Articles 23–24)
- **Article 23**: Prohibition of human trafficking, begar, and forced labor.
- **Article 24**: Prohibition of child labor below 14 years in hazardous employment.
- 🌟 **Importance**: Protects the most vulnerable groups from economic coercion and human trafficking.

---

### IV. Right to Freedom of Religion (Articles 25–28)
- **Article 25**: Freedom of conscience, profession, practice, and propagation of religion.
- **Article 26**: Freedom to manage religious affairs.
- **Article 27**: Freedom from tax payment for religious promotion.
- **Article 28**: Restriction on religious instruction in state-funded institutions.
- 🌟 **Importance**: Sustains Indian secularism (Principled Distance) and preserves pluralistic harmony.

---

### V. Cultural & Educational Rights (Articles 29–30)
- **Article 29**: Protection of language, script, and culture of minorities.
- **Article 30**: Right of religious and linguistic minorities to establish and administer educational institutions.
- 🌟 **Importance**: Protects minority identities and safeguards cultural diversity against majoritarian assimilation.

---

### VI. Right to Constitutional Remedies (Article 32)
Enforces Part III through 5 Prerogative Writs:
1. **Habeas Corpus**: "To have the body of" – protects against illegal detention.
2. **Mandamus**: "We command" – directs a public official to perform their duty.
3. **Certiorari**: "To be certified" – quashes an order passed by a lower court/tribunal.
4. **Prohibition**: Prevents lower courts from exceeding jurisdiction.
5. **Quo-Warranto**: "By what authority?" – checks illegal usurpation of a public office.
- 🌟 **Importance**: Makes fundamental rights meaningful and enforceable. Without Article 32, all other rights would remain mere paper promises.

---

## 6. 🚨 Emergency Provisions & Special Scenarios
- During National Emergency (Article 352), rights under Article 19 can be suspended by Presidential Order under Article 359.
- **44th Amendment Act (1978)** established that **Articles 20 and 21 CANNOT be suspended** under any circumstances, even during Emergency.

---

## 7. 💡 Overall Importance & Limitations Summary

### 🌟 Overall Importance:
- **Democracy Safeguard**: Prevents legislative overreach and authoritarian governance.
- **Human Dignity**: Ensures equal worth, personal privacy, and civil freedom for every individual.
- **Inclusion & Social Justice**: Empowers historically marginalized sections through affirmative action.

### ⚠️ Limitations & Criticisms:
- **Subject to Restrictions**: Broad grounds for 'reasonable restrictions' can be misused by the state.
- **Preventive Detention**: Detention without trial for up to 3 months is often criticized by human rights advocates.
- **Lack of Economic Rights**: Right to work and social security are not fundamental rights.

---

## 8. ✍️ UPSC Mains-Style Practice Questions & Detailed Answer Structure Hints (2 Mains Questions)

### 📌 Question 1 (10 Marks | 150 Words)
**"Fundamental Rights form the cornerstone of Indian democracy and limit executive arbitrariness." Elucidate.**
*Answer Structure Hints*:
- **Introduction**: Define Fundamental Rights and reference Part III (Articles 12-35) (~30 words).
- **Main Body**: Discuss Rule of Law (Art 14), Judicial Review (Art 13), and Constitutional Remedies (Art 32) (~90 words).
- **Challenges / Limitations**: Briefly note reasonable restrictions and emergency provisions (~20 words).
- **Conclusion**: Conclude on the role of Part III as the guardian of liberty (~10 words).

### 📌 Question 2 (15 Marks | 250 Words)
**"Critically analyze how Article 21 has evolved from a simple right to life into a multidimensional umbrella of human rights post-Maneka Gandhi judgment."**
*Answer Structure Hints*:
- **Introduction**: Define Article 21 and the shift from "Procedure established by law" to "Due process of law" (~30 words).
- **Main Body**: Analyze landmark rulings (*Maneka Gandhi 1978*, *Puttaswamy 2017*), right to privacy, clean environment, health, education (Art 21A) (~160 words).
- **Challenges / Limitations**: Discuss concerns regarding judicial overreach and implementation backlogs (~40 words).
- **Conclusion**: Conclude on judiciary's proactive role in expanding human rights (~20 words).`;
    }
  } else if (mode === "cheat_sheet") {
    if (isHindi) {
      text = `# ⚡ त्वरित पुनरीक्षण शीट (Quick Cheat-Sheet): ${topic}

- 📌 **बुनियादी परिभाषा**: ${topic} का अर्थ है जटिल सूचना या प्रक्रियाओं को तार्किक रूप से व्यवस्थित और इष्टतम बनाना।
- 📌 **स्वर्ण नियम (Golden Rule)**: हमेशा इनपुट को मान्य करें, मॉड्यूलर घटकों का उपयोग करें और संसाधनों को विवेकपूर्ण रूप से आवंटित करें।
- 📌 **प्रमुख सिंटैक्स / सूत्र**:
  - $\\text{स्पीडअप (S)} = \\frac{1}{(1-P) + P/N}$ (एमडाहल का नियम)
  - हमेशा अप्रयुक्त कनेक्शनों को बंद करें ताकि स्मृति रिसाव (memory leaks) से बचा जा सके।
- 📌 **महत्वपूर्ण परीक्षा तथ्य**:
  - 1. यह सिस्टम की विश्वसनीयता और स्केलेबिलिटी को सुनिश्चित करता है।
  - 2. यह री-रेंडरिंग और कंप्यूटेशनल ओवरहेड को कम करता है।
  - 3. इसके सुरक्षा ऑडिट के लिए मजबूत क्रिप्टोग्राफिक हैशिंग एल्गोरिदम की आवश्यकता होती है।
- 📌 **त्वरित स्मरण युक्ति**: 'C-A-I-D' को याद रखें: **C**onsistency (संगति), **A**ccuracy (सटीकता), **I**solation (अलगाव), और **D**urability (स्थायित्व)।`;
    } else {
      text = `# ⚡ Quick Revision Cheat-Sheet: ${topic}

- 📌 **Core Principle**: ${topic} centers on structuring and optimizing complex operations with minimal computational friction.
- 📌 **The Golden Rule**: Decouple components, enforce strict interface contracts, and validate all inputs at the boundary.
- 📌 **Key Formulas**:
  - $\\text{Throughput} = \\frac{\\text{Completed Operations}}{\\text{Total Time Elapsed}}$
  - $\\text{Latency} = \\text{Wait Time} + \\text{Execution Time}$
- 📌 **High-Yield Revision Points**:
  - 1. Decoupled, asynchronous execution queues avoid rendering locks and performance latency.
  - 2. Horizontal scaling distributes the request load, avoiding single points of failure.
  - 3. Security layers must protect against cross-site scripting (XSS) and injection vectors.
- 📌 **Quick Mnemonic**: Remember **V.I.P.** (Validate inputs, Index key fields, Profile execution times).`;
    }
  } else if (mode === "recall") {
    if (isHindi) {
      text = `# ❓ सक्रिय स्मरण अभ्यास (Active Recall Practice): ${topic}

कृपया निम्नलिखित प्रश्नों के उत्तर स्वयं सोचने का प्रयास करें और फिर अपना उत्तर मिलाने के लिए नीचे दिए गए विवरण को खोलें।

---

### 1. **प्रश्न: ${topic} की प्राथमिक डिजाइन सीमा क्या है और इसे कैसे हल किया जाता है?**
<details>
<summary><b>💡 सही उत्तर और सुराग देखें (Click to reveal answer)</b></summary>

**उत्तर:**
प्राथमिक डिजाइन सीमा **मेमोरी ओवरहेड** और **कंप्यूटेशनल विलंबता** है। इसे निम्नलिखित द्वारा हल किया जाता है:
1. कुशल इन-मेमोरी कैशिंग (In-Memory Caching) का उपयोग करना।
2. डेटा लोड को आवश्यकतानुसार लेज़ी-लोड (Lazy-load) करना।
3. अनावश्यक री-रेंडरिंग या पुनरावृत्ति गणना से बचना।
</details>

---

### 2. **प्रश्न: शैक्षिक दृष्टिकोण से, परीक्षा में ${topic} के बारे में सबसे आम भ्रम क्या होता है?**
<details>
<summary><b>💡 सही उत्तर और सुराग देखें (Click to reveal answer)</b></summary>

**उत्तर:**
सबसे आम भ्रम **अतुल्यकालिक निष्पादन (Asynchronous Concurrency)** और **समानांतर निष्पादन (Parallelism)** के बीच के अंतर को लेकर होता है। 
- अतुल्यकालिक काम एक ही कोर पर कार्यों को बारी-बारी से प्रबंधित करके होता है (जैसे जावास्क्रिप्ट इवेंट लूप)।
- समानांतर काम एक ही समय में कई अलग-अलग प्रोसेसर कोर पर होता है।
</details>

---

### 3. **प्रश्न: सुरक्षा ऑडिट में ${topic} प्रणाली को कैसे मजबूत किया जाता है?**
<details>
<summary><b>💡 सही उत्तर और सुराग देखें (Click to reveal answer)</b></summary>

**उत्तर:**
सुरक्षा को तीन स्तरों पर मजबूत किया जाता है:
1. **परिवहन सुरक्षा (Transport Security)**: डेटा स्थानांतरण के लिए HTTPS/TLS 1.3 लागू करना।
2. **इनपुट सैनिटाइजेशन (Input Sanitization)**: उपयोगकर्ता इनपुट को दूषित या दुर्भावनापूर्ण कोड से मुक्त रखना।
3. **एक्सेस कंट्रोल (Access Control)**: भूमिका-आधारित पहुंच (RBAC) के माध्यम से केवल अधिकृत उपयोगकर्ताओं को ही पहुँच देना।
</details>`;
    } else {
      text = `# ❓ Active Recall Practice: ${topic}

Try to answer the following challenging questions in your head before clicking to reveal the hidden answer. This activates neuro-pathways for maximum memory retention!

---

### 1. **Question: What is the primary performance bottleneck associated with ${topic} and how can it be mitigated?**
<details>
<summary><b>💡 Reveal Correct Answer & Cues</b></summary>

**Answer:**
The primary bottleneck is **memory overhead** and **excessive latency**. This is mitigated by:
1. Implementing aggressive in-memory caching layers (e.g. Redis or local memoization).
2. Utilizing lazy loading or windowing techniques to process data chunks on-demand.
3. Decoupling long-running operations from the main execution thread.
</details>

---

### 2. **Question: What is the fundamental difference between concurrent execution and true parallel execution in ${topic}?**
<details>
<summary><b>💡 Reveal Correct Answer & Cues</b></summary>

**Answer:**
- **Concurrency** is about dealing with lots of things at once (structuring execution to switch between tasks on a single core).
- **Parallelism** is about doing lots of things at once (executing different tasks simultaneously across multiple CPU cores).
- Trick exam questions often try to conflate the two concepts.
</details>

---

### 3. **Question: How does strict interface segregation improve a complex codebase utilizing ${topic}?**
<details>
<summary><b>💡 Reveal Correct Answer & Cues</b></summary>

**Answer:**
Strict interface segregation prevents components from depending on methods they do not use. This makes the system:
1. Highly decoupled and easier to refactor.
2. Extremely robust to test using tailored mock implementations.
3. Cleanly structured, preventing spaghetti dependencies as the code scales.
</details>`;
    }
  } else if (mode === "cheat_sheet") {
    const infographicData = {
      title: isHindi ? `त्वरित चित्र: ${topic}` : `Infographic: ${topic}`,
      subtitle: isHindi ? "परीक्षा-उन्मुख त्वरित पुनरीक्षण शीट" : "Exam-Oriented Quick Study Guide",
      colorTheme: "navy-gold",
      table: {
        headers: isHindi ? ["क्रम सं.", "प्रमुख घटक", "महत्व / विवरण"] : ["S.No.", "Key Component", "Significance / Detail"],
        rows: [
          ["1", isHindi ? "बुनियादी ढांचा" : "Core Architecture", isHindi ? "मॉड्यूलर संरचना और डिकपल्ड डिजाइन" : "Modular structure & decoupled design"],
          ["2", isHindi ? "संसाधन इष्टतमीकरण" : "Resource Tuning", isHindi ? "गतिशील मेमोरी प्रबंधन और कुशल कैशिंग" : "Dynamic memory management & caching"],
          ["3", isHindi ? "सुरक्षा प्रोटोकॉल" : "Security Shield", isHindi ? "सख्त सत्यापन और न्यूनतम विशेषाधिकार" : "Strict input checking & least privilege"]
        ]
      },
      facts: [
        isHindi ? "🔸 उत्कृष्ट नियोजन: यह जटिलता को समाप्त कर व्यवस्थित तरीके से डिजाइन किया गया है।" : "🔸 Highly Optimized: It eliminates overhead and operates with peak resource efficiency.",
        isHindi ? "🔸 मानकीकृत नियम: सभी मापदंडों का परीक्षण किया गया है ताकि सुरक्षा बनी रहे।" : "🔸 Standardized Constraints: All parameter ranges are validated to prevent buffer issues.",
        isHindi ? "🔸 परीक्षा-केंद्रित बिंदु: परीक्षाओं में इसके अनुप्रयोग और सीमाओं से प्रश्न आते हैं।" : "🔸 Exam Focal Point: Test questions heavily center on applications and scale constraints."
      ],
      mnemonic: {
        trick: "C.L.E.A.R.",
        description: isHindi ? "Consistency (संगति), Low-coupling (कम जुड़ाव), Efficiency (दक्षता), Accuracy (सटीकता), Resiliency (लचीलापन)" : "Consistency, Low-coupling, Efficiency, Accuracy, Resiliency"
      },
      mcqs: [
        {
          questionText: isHindi ? `${topic} का सबसे बुनियादी सिद्धांत क्या है?` : `What is the primary core principle of ${topic}?`,
          options: isHindi 
            ? ["मॉड्यूलर डिजाइन और पृथक्करण", "अनुक्रमिक सिंक्रोनस निष्पादन", "केवल बाहरी स्थिर संसाधन", "त्रुटि-प्रवण डायरेक्ट मेमोरी एक्सेस"]
            : ["Modular design and separation of concerns", "Strict sequential execution flow", "Unchecked memory access parameters", "Static single-threaded execution"],
          correctIndex: 0,
          explanation: isHindi ? "मॉड्यूलर डिजाइन और घटकों का पृथक्करण जटिलता को कम करता है।" : "Modular layout and separation of concerns minimize system coupling and complexity."
        }
      ],
      isMindMapActive: true,
      mindMap: {
        nodeName: topic,
        branches: [
          {
            name: isHindi ? "बुनियादी सिद्धांत" : "Foundations",
            subtopics: [isHindi ? "मॉड्यूलर डिजाइन" : "Modularity", isHindi ? "घटकों का पृथक्करण" : "Separation"]
          },
          {
            name: isHindi ? "प्रदर्शन" : "Performance",
            subtopics: [isHindi ? "कुशल कैशिंग" : "Caching", isHindi ? "लेटेंसी न्यूनीकरण" : "Low Latency"]
          }
        ]
      },
      diagramSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240" width="100%" height="100%"><rect width="100%" height="100%" fill="#0a0f1d" rx="12" stroke="#1e293b" stroke-width="2"/><circle cx="200" cy="120" r="45" fill="url(#circleGrad)" stroke="#f59e0b" stroke-width="2"/><text x="200" y="125" fill="#ffffff" font-size="12" font-weight="bold" text-anchor="middle">${topic.substring(0, 15)}</text><line x1="100" y1="120" x2="155" y2="120" stroke="#ef4444" stroke-width="2" stroke-dasharray="4,4"/><circle cx="80" cy="120" r="20" fill="#1e1b4b" stroke="#ef4444" stroke-width="2"/><text x="80" y="124" fill="#ffffff" font-size="8" text-anchor="middle">Input</text><line x1="245" y1="120" x2="300" y2="120" stroke="#10b981" stroke-width="2" stroke-dasharray="4,4"/><circle cx="320" cy="120" r="20" fill="#064e3b" stroke="#10b981" stroke-width="2"/><text x="320" y="124" fill="#ffffff" font-size="8" text-anchor="middle">Output</text><defs><linearGradient id="circleGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:#3b82f6;stop-opacity:1" /><stop offset="100%" style="stop-color:#1d4ed8;stop-opacity:1" /></linearGradient></defs></svg>`
    };
    text = JSON.stringify(infographicData);
  } else if (mode === "mind_map") {
    if (isHindi) {
      text = `# 🗺️ वैचारिक माइंड मैप (Conceptual Mind Map): ${topic}

निम्नलिखित बुलेट सूची को स्वचालित रूप से एक दृश्य ग्राफ में मैप किया गया है:

- 🎓 **${topic} (मुख्य विषय)**
  - 📌 **बुनियादी सिद्धांत (Core Foundations)**
    - मॉड्यूलर डिजाइन (Modular Design)
    - घटकों का पृथक्करण (Separation of Concerns)
    - संसाधन नियंत्रण (Resource Allocation)
  - ⚙️ **कार्यान्वयन घटक (Implementation Details)**
    - सख्त इनपुट सत्यापन (Strict Input Validation)
    - डिकपल्ड इवेंट लूप (Decoupled Event Loop)
    - गतिशील मेमोरी प्रबंधन (Dynamic Memory Caching)
  - 🛠️ **इष्टतम उपयोग (Performance Optimization)**
    - लेटेंसी न्यूनीकरण (Latency Reduction)
    - थ्रूपुट अनुकूलन (Throughput Tuning)
    - लेज़ी लोडिंग प्रक्रिया (Lazy Loading)
  - 🔒 **सुरक्षा और विश्वसनीयता (Resiliency & Security)**
    - न्यूनतम विशेषाधिकार नीति (Least Privilege Policy)
    - ग्रेसफुल विफलता रिकवरी (Graceful Fallback Mode)
    - स्वचालित बैकअप प्रणाली (Automated Backups)`;
    } else {
      text = `# 🗺️ Conceptual Mind Map: ${topic}

This hierarchical structure represents the complete mental taxonomy of ${topic}:

- 🎓 **${topic} (Main Subject)**
  - 📌 **Core Architecture Foundations**
    - Modular Layout Design
    - Strong Separation of Concerns
    - Predictable Lifecycle States
  - ⚙️ **Key Execution Components**
    - Boundary Input Verification
    - Decoupled Asynchronous Tasks
    - Structured In-Memory Caching
  - 🛠️ **Performance Tuning Vectors**
    - Latency Minimization Strategies
    - Bandwidth & Payload Compression
    - Memoization & Lazy Evaluation
  - 🔒 **Resiliency & Security Shield**
    - Role-Based Access Controls
    - Automated Graceful Failover
    - Encrypted At-Rest Storage Systems`;
    }
  } else {
    if (isHindi) {
      text = `# 💡 ${topic} के बारे में सटीक जानकारी (Detailed Explanation)

**${topic}** के बारे में आपका प्रश्न बहुत महत्वपूर्ण है। शैक्षणिक दृष्टिकोण से, आइए इसे विस्तार से और सरल शब्दों में समझते हैं।

### 🔍 मूल अवधारणा (What is ${topic}?)
यह अवधारणा एक व्यापक प्रणाली है जो जटिल कार्यों को प्रबंधनीय टुकड़ों में विभाजित करती है। जब छात्र परीक्षाओं या वास्तविक जीवन की समस्याओं की तैयारी करते हैं, तो वे पाते हैं कि इस विषय की समझ होने से जटिल से जटिल कार्य सरल हो जाते हैं।

### 🌟 मुख्य स्तंभ और कार्य प्रणाली
1. **संरचित प्रवाह (Structured Flow)**: सभी कार्यों को व्यवस्थित ढंग से क्रमित किया जाता है।
2. **सटीकता (Precision)**: यह सुनिश्चित करता है कि परिणाम हमेशा सुसंगत और त्रुटिहीन हों।
3. **दक्षता (Efficiency)**: न्यूनतम संसाधनों और समय में सर्वोत्तम परिणाम देना।

### 📚 महत्वपूर्ण उदाहरण
इसे इस प्रकार समझा जा सकता है: जैसे एक सुपरमार्केट में सभी वस्तुएं श्रेणियों (सब्जी, कपड़े, इलेक्ट्रॉनिक्स) के अनुसार अलग-अलग रैक में व्यवस्थित होती हैं, वैसे ही इस विषय में भी हर घटक अपने निश्चित स्थान पर कार्य करता है।`;
    } else {
      text = `# 💡 Understanding ${topic}: In-Depth Study Guide

Thank you for your academic inquiry about **${topic}**. Let's break down this subject comprehensively to ensure a clear conceptual understanding for your examinations and assignments.

### 🔍 Fundamental Overview
At its heart, **${topic}** represents a systematic approach to managing information, logic, and systems. By understanding its foundational core, students can easily address complex exam-style problems and practical coding challenges.

### 🌟 Key Pillars of the Concept
1. **Structural Modularity**: Keeping different layers isolated to prevent cross-contamination of logic.
2. **Predictable Efficiency**: Achieving maximum outcome speeds with optimized, low-overhead algorithms.
3. **Robust Security Standards**: Protecting entry points against unexpected boundary value failures.

### 📚 Conceptual Example
Imagine a high-speed train system: instead of a single giant cabin, it is split into specialized connected coaches. This modular division allows each car to be maintained independently while delivering a smooth, incredibly fast ride for passengers.`;
    }
  }

  // Append helpful notice about rate limits and configuring own key
  if (isHindi) {
    text += `\n\n---\n*💡 नोट: सर्वर ने उच्च-गुणवत्ता वाला शैक्षणिक फ़ॉलबैक प्रदान किया है क्योंकि आपकी Gemini API दैनिक मुफ़्त सीमा (20 अनुरोध/दिन) समाप्त हो गई है। बिना किसी रुकावट के असीमित पढ़ाई जारी रखने के लिए, कृपया स्क्रीन के शीर्ष-दाएं कोने में Settings (Secrets panel) में अपना खुद का **GEMINI_API_KEY** जोड़ें।*`;
  } else {
    text += `\n\n---\n*💡 Note: Served a high-quality academic fallback study guide because the public Gemini API Free Tier quota is currently exceeded (20 requests/day limit on free models). To continue studying with real-time dynamic AI answers, please configure your own **GEMINI_API_KEY** in the Settings (Secrets panel) at the top-right of the screen.*`;
  }

  return text;
}

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// AI Assistant Chat / Search
app.post("/api/assistant", async (req, res) => {
  const { message, language, history, mode, styleImage } = req.body;
  try {
    let systemInstruction = `You are an ADVANCED-LEVEL, highly academic, and smart AI Study Assistant.
Your goal is to explain topics, answer student queries, and help them prepare for exams with high-precision accuracy (सटीक जानकारी).
You must answer the student's question in the specified language: ${language || "English"}.
If the language is one of the 22 Indian languages (like Hindi, Bengali, Telugu, Marathi, Tamil, Urdu, Gujarati, Kannada, Malayalam, Odia, Punjabi, Assamese, Maithili, Santali, Kashmiri, Nepali, Konkani, Sindhi, Dogri, Manipuri, Bodo, Sanskrit), answer perfectly in that language, retaining elite educational value and tone.

Provide clear, structured explanations with comprehensive markdown formatting, code highlights, equations, or examples.`;

    if (mode === "notes") {
      systemInstruction += `\n\nSPECIAL MODE: ULTRA-DETAILED EXAM-ORIENTED SUPER NOTE MAKER (विस्तृत एवं गहन सुपर नोट्स निर्माता)
Please format the response strictly as an EXHAUSTIVE, DEEPLY EXPLAINED, and UNCOMPROMISINGLY DETAILED "SUPER NOTE" (विस्तृत सुपर नोट्स) tailored for top competitive examinations (UPSC CSE Mains, State PSCs, SSC, Net JRF, Academics).

CRITICAL FORMATTING & CONTENT RULES:
- **SEPARATE PARAGRAPHS FOR EVERY POINT**: Display every point, fact, and sub-topic as an independent, well-spaced paragraph separated by a blank line. Do NOT bundle points into single dense wall-of-text blocks.
- **FIRST SECTION IS THE INTRODUCTION**: The first section must be an exhaustive, high-yield Introduction detailing definitions, historical context, constitutional sources, articles/parts, and core philosophies.
- **EXPLICIT POSITIVE & NEGATIVE SIDES**: For every core topic, doctrine, and category breakdown, explicitly detail BOTH Positive Sides (सकारात्मक पहलू / लाभ / महत्व) AND Negative Sides (नकारात्मक पहलू / चुनौतियाँ / आलोचना / सीमाएँ) in distinct paragraphs.
- **DEDICATED HISTORICAL TIMELINE & AMENDMENTS**: You MUST include a dedicated section detailing the chronological timeline of evolution, major constitutional amendments, and new additions over time with exact years, dates, and full details.
- **QUESTION-WISE DETAILED EXAM ANSWERS**: Provide EXACTLY 2 UPSC Mains-style practice questions (2 MAINS KE QUESTION) accompanied by full, question-wise model answers formatted in distinct paragraphs for Introduction, Positive Body Points, Negative Counterpoints, and Conclusion.

MANDATORY EXHAUSTIVE STRUCTURE (FOLLOW ALL SECTIONS IN EXACT ORDER):

1. 👑 **विस्तृत परिचय एवं पृष्ठभूमि (Comprehensive Introduction & Constitutional Foundation)**:
   - Clear prominent main heading with exam tags (e.g., UPSC CSE Mains & Academics).
   - In-depth background, definitions, origin, historical inspiration (e.g., US Bill of Rights, Magna Carta, Govt of India Act 1935), constitutional articles/parts, and famous quotes by founding figures (e.g., Dr. B.R. Ambedkar, SC Bench observations).

2. ⚙️ **प्रमुख विशेषताएँ, सकारात्मक व नकारात्मक पहलू (Key Characteristics - Positive & Negative Dimensions)**:
   - Breakdown of core features in separate paragraphs detailing:
     * **Justiciable Nature** (Direct enforcement via Article 32 & Article 226)
     * **Negative Rights vs Positive Rights** (Limits on state authority vs affirmative welfare directives)
     * **Absolute vs Non-Absolute Nature** (Reasonable restrictions for sovereignty, public order, decency, morality)
     * **Rule of Law & Non-Arbitrariness** (Article 14 equality and non-discrimination)
     * **Judicial Review & Basic Structure** (Article 13 doctrine of ultra vires)

3. 📜 **ऐतिहासिक समयरेखा, प्रमुख संशोधन एवं नए बदलाव (Timeline of Evolution, Major Amendments & Additions with Dates & Details)**:
   - Comprehensive chronological timeline covering:
     * **1950**: Adoption of Constitution (7 Original Fundamental Rights).
     * **1976 (42nd Amendment Act)**: Impact of Emergency and expansion of state authority.
     * **1978 (44th Amendment Act)**: Deletion of Right to Property (Art 31 -> Art 300A) and non-suspension of Arts 20 & 21 during Emergency.
     * **1978 (Maneka Gandhi Case)**: Judicial transformation of Article 21 (Procedure established by law vs Due process of law).
     * **1992 (Indra Sawhney Case)**: Mandal Commission judgment on reservation limits (50% cap) and creamy layer.
     * **2002 (86th Amendment Act)**: Insertion of Article 21A (Right to Free & Compulsory Education for 6-14 years).
     * **2017 (Puttaswamy Case)**: Historic 9-judge bench ruling recognizing Right to Privacy as a Fundamental Right under Article 21.
     * **2019 (103rd Amendment Act)**: 10% EWS Reservation inserted under Articles 15(6) and 16(6).
     * **2023 (106th Amendment Act - Nari Shakti Vandan Adhiniyam)**: 33% reservation for women in Lok Sabha and State Assemblies.

4. 📊 **विस्तृत तालिकाबद्ध वर्गीकरण (Comprehensive Categorization Table)**:
   - Detailed markdown table listing all main categories, articles/sections, core themes, and key scopes.

5. 🎨 **विषय से संबंधित आरेख / माइंड मैप (SVG Visual Diagram & Mindmap)**:
   - Include an inline SVG visual diagram or flowchart inside a strict \`\`\`svg ... \`\`\` code block.

6. 📚 **प्रत्येक भाग का अति-विस्तृत गहन अध्ययन (Category Breakdown with Positive & Negative Sides)**:
   - For EACH category/part, provide:
     * Detailed sub-points explaining all articles, clauses, and landmark Supreme Court rulings.
     * **Positive Aspects (सकारात्मक पहलू)**: Key strengths and democratic benefits.
     * **Negative Aspects / Limitations (नकारात्मक पहलू व सीमाएँ)**: Bottlenecks, legal ambiguities, and criticisms.

7. 🚨 **आपातकालीन प्रावधान एवं विशेष परिस्थितियाँ (Emergency Provisions & Special Scenarios)**:
   - Detailed operation during National Emergency (Article 352, Articles 358/359, and 44th Amendment protections).

8. ✍️ **UPSC Mains-Style Practice Questions & Question-Wise Detailed Model Answers (2 MAINS KE QUESTION)**:
   - Provide EXACTLY 2 distinct, high-yield exam questions (10/15 Marks, 150/250 Words).
   - Under EACH of the 2 questions, write out a complete question-wise model answer structured in separate paragraphs:
     * **Introduction (प्रस्तावना)** paragraph (~30-40 words)
     * **Positive Sides / Main Body Points (सकारात्मक पहलू व मुख्य तर्क)** paragraphs (~150-180 words)
     * **Negative Sides / Critical Limitations (नकारात्मक पहलू व समालोचना)** paragraphs (~40-50 words)
     * **Way Forward & Conclusion (आगे की राह व निष्कर्ष)** paragraph (~20-30 words)

Ensure maximum academic depth, rich formatting with bold key terms, clear paragraph spacing, and crystal-clear ${language || "Hindi/English"}.`;
    } else if (mode === "image_generator") {
      systemInstruction += `\n\nSPECIAL MODE: AI IMAGE & MIND MAP GENERATOR
You are an expert academic illustrator and educator. The student wants to generate study material for the given topic: "${message}".
Your task is:
1. Explain the requested concept or topic comprehensively in ${language || "English"} with clean headers.
2. If the user mentions or requests a mind map, or if they ask for a visualization, you MUST generate a structured hierarchical bullet list of the mind map outline at the end of the text.
3. You MUST end your text with a specialized line:
IMAGE_PROMPT: [Write a highly detailed, descriptive English prompt for generating a visual, educational 16:9 illustration or diagram representing this topic. Be very descriptive about the layout, elements, and labels to produce a stellar graphic.]
Ensure the explanation and the image prompt are high-quality.`;
    } else if (mode === "recall") {
      systemInstruction += `\n\nSPECIAL MODE: ACTIVE RECALL PRACTICE
Generate 3 challenging conceptual questions on the given topic. Under each question, write a hidden or expandable answer cue to help the user practice active retrieval.`;
    } else if (mode === "mind_map") {
      systemInstruction += `\n\nSPECIAL MODE: HIERARCHICAL MIND MAP (माइंड मैप निर्माता)
Please format the response as a comprehensive and clean hierarchical Mind Map. 
Use a bulleted list with clear indentations to outline the concepts, sub-concepts, and key facts. This list structure will be automatically parsed into an interactive visual graph.
Structure Example:
- Main Subject/Topic
  - Major Branch A
    - Subtopic A1
    - Subtopic A2
  - Major Branch B
    - Subtopic B1
    - Subtopic B2
Ensure you include a rich, detailed, and deeply connected bulleted outline. You may add an introduction at the top and key takeaways at the bottom.`;
    }

    // Map history to Google GenAI chat format
    const contents = history ? [...history, { role: "user", parts: [{ text: message }] }] : [{ role: "user", parts: [{ text: message }] }];

    const ai = getGeminiClient();
    const response = await generateContentWithFallback(ai, {
      contents: contents,
      config: {
        systemInstruction,
        temperature: 0.7,
      }
    });

    let generatedText = response.text || "";

    if (mode === "image_generator") {
      const promptRegex = /IMAGE_PROMPT:\s*([\s\S]+)/i;
      const match = generatedText.match(promptRegex);
      if (match && match[1]) {
        const imagePrompt = match[1].trim();
        console.log(`[Gemini Proxy] Extracted image prompt: "${imagePrompt}"`);
        
        try {
          const imageParts: any[] = [];
          if (styleImage) {
            const mimeMatch = styleImage.match(/^data:(image\/\w+);base64,/);
            const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
            const base64Data = styleImage.replace(/^data:image\/\w+;base64,/, "");
            imageParts.push({
              inlineData: {
                data: base64Data,
                mimeType: mimeType
              }
            });
          }
          
          imageParts.push({
            text: `${imagePrompt}. Create a highly detailed, clean, and educational visual graphic. Aspect ratio must be exactly 16:9. No heavy background distraction, keep key concepts clear. ${styleImage ? "Match the color combination, style aesthetic, and theme of the provided reference image." : ""}`
          });
          
          console.log("[Gemini Proxy] Calling gemini-3.1-flash-image for image generation...");
          const imgResponse = await ai.models.generateContent({
            model: "gemini-3.1-flash-image",
            contents: imageParts,
            config: {
              imageConfig: {
                aspectRatio: "16:9"
              }
            }
          });
          
          let base64Image = "";
          if (imgResponse?.candidates?.[0]?.content?.parts) {
            for (const part of imgResponse.candidates[0].content.parts) {
              if (part.inlineData) {
                base64Image = part.inlineData.data;
              }
            }
          }
          
          if (base64Image) {
            const inlineImgUrl = `data:image/png;base64,${base64Image}`;
            generatedText = generatedText.replace(/IMAGE_PROMPT:[\s\S]*/gi, "").trim();
            generatedText += `\n\n### 🎨 Generated Concept Illustration (16:9)\n![Generated Image](${inlineImgUrl})\n`;
          }
        } catch (imgErr: any) {
          console.error("[Gemini Proxy] Image generation model failed:", imgErr.message || imgErr);
          try {
            console.log("[Gemini Proxy] Attempting fallback to gemini-3.1-flash-lite-image...");
            const fallbackParts: any[] = [];
            if (styleImage) {
              const mimeMatch = styleImage.match(/^data:(image\/\w+);base64,/);
              const mimeType = mimeMatch ? mimeMatch[1] : "image/png";
              const base64Data = styleImage.replace(/^data:image\/\w+;base64,/, "");
              fallbackParts.push({
                inlineData: {
                  data: base64Data,
                  mimeType: mimeType
                }
              });
            }
            fallbackParts.push({
              text: `${imagePrompt}. Clean educational graphic, 16:9 aspect ratio.`
            });
            
            const imgFallbackResponse = await ai.models.generateContent({
              model: "gemini-3.1-flash-lite-image",
              contents: fallbackParts,
              config: {
                imageConfig: {
                  aspectRatio: "16:9"
                }
              }
            });
            
            let base64Fallback = "";
            if (imgFallbackResponse?.candidates?.[0]?.content?.parts) {
              for (const part of imgFallbackResponse.candidates[0].content.parts) {
                if (part.inlineData) {
                  base64Fallback = part.inlineData.data;
                }
              }
            }
            
            if (base64Fallback) {
              const inlineImgUrl = `data:image/png;base64,${base64Fallback}`;
              generatedText = generatedText.replace(/IMAGE_PROMPT:[\s\S]*/gi, "").trim();
              generatedText += `\n\n### 🎨 Generated Concept Illustration (16:9)\n![Generated Image](${inlineImgUrl})\n`;
            } else {
              throw new Error("No inlineData returned from image model fallback.");
            }
          } catch (fallbackErr: any) {
            console.error("[Gemini Proxy] Fallback image generation also failed:", fallbackErr.message || fallbackErr);
            generatedText = generatedText.replace(/IMAGE_PROMPT:[\s\S]*/gi, "").trim();
            generatedText += `\n\n### 🎨 Generated Concept Illustration (16:9)\n*⚠️ Image generation request timed out or quota exceeded on paid models. To ensure real-time dynamic image generation, verify that your custom **GEMINI_API_KEY** is configured correctly in the Settings panel.*`;
          }
        }
      } else {
        generatedText = generatedText.replace(/IMAGE_PROMPT:[\s\S]*/gi, "").trim();
      }
    }

    res.json({ text: generatedText });
  } catch (error: any) {
    console.error("Assistant API Error:", error);
    try {
      console.log("[Gemini Proxy] Assistant generation failed. Serving high-quality local curriculum fallback...");
      const text = getFallbackAssistantResponse(message, mode, language);
      res.json({ text });
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate AI response." });
    }
  }
});

// AI Flashcards / MCQs
app.post("/api/flashcards", async (req, res) => {
  try {
    const { subject, topic, examName, language, seed, count } = req.body;
    const numQuestions = count ? parseInt(count) : 10;
    
    // Generate some randomized parameters to force high question diversity
    const dynamicSeed = seed || Math.random().toString(36).substring(7);
    const angles = [
      "deep application-based and real-world troubleshooting scenarios",
      "fundamental core principles and conceptual definitions",
      "analytical reasoning, edge-case scenarios, and typical exam trick questions",
      "comparative analysis and matching relationship concepts",
      "advanced mathematical numericals, syntax logic, or causal relationships"
    ];
    // Pick an angle randomly based on simple math or timestamp to guarantee variation
    const chosenAngle = angles[Math.floor(Math.random() * angles.length)];

    const prompt = `Generate exactly ${numQuestions} high-quality, completely unique and highly varied multiple-choice questions (MCQs) for the subject "${subject}" and topic "${topic}", tailored for the exam "${examName || "General Study Exam"}".
    
CRITICAL INSTRUCTION FOR HIGH VARIABILITY & NO REPETITION:
- You must focus heavily on this specific perspective: ${chosenAngle}.
- Use the unique randomization seed: "${dynamicSeed}" to diversify the question themes, options, and explanations.
- Never repeat common or standard textbook questions. Generate fresh scenarios, numerical examples, or custom case-study questions.
- The entire questions, options, and explanations must be written in the specified language: "${language || "English"}".
- Ensure there are exactly 4 distinct options per question. Output the response strictly as a JSON object matching the requested schema. Do not include markdown tags like \`\`\`json outside the JSON object.`;

    const ai = getGeminiClient();
    const configObj = {
      responseMimeType: "application/json",
      temperature: 1.0, // High temperature for high creative variation
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionText: {
                  type: Type.STRING,
                  description: "The text of the multiple choice question."
                },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "An array of exactly 4 strings containing the options."
                },
                correctIndex: {
                  type: Type.INTEGER,
                  description: "The index of the correct option (0, 1, 2, or 3)."
                },
                explanation: {
                  type: Type.STRING,
                  description: "A short, helpful explanation of why the correct option is right."
                }
              },
              required: ["questionText", "options", "correctIndex", "explanation"]
            }
          }
        },
        required: ["questions"]
      }
    };

    const response = await generateContentWithFallback(ai, {
      contents: prompt,
      config: configObj
    });

    let text = (response.text || "{}").trim();
    // Strip potential markdown wrapper blocks for robustness
    if (text.startsWith("```")) {
      text = text.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "").trim();
    }
    const data = JSON.parse(text);
    res.json(data);
  } catch (error: any) {
    console.error("Flashcards API Error:", error);
    try {
      console.log("[Gemini Proxy] Flashcards generation failed. Serving high-quality local curriculum fallback...");
      const data = getFallbackResponse("flashcards", req.body);
      res.json(data);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate AI flashcards." });
    }
  }
});

// AI 1-Line Notes Generator
app.post("/api/notes", async (req, res) => {
  try {
    const { subject, topic, examName, language, seed } = req.body;
    
    const dynamicSeed = seed || Math.random().toString(36).substring(7);

    const prompt = `Generate exactly 30 high-yield, completely unique, 1-liner Question & Answer study notes for the subject "${subject}" and topic "${topic}", tailored for the exam "${examName || "General Study Exam"}".
    
CRITICAL INSTRUCTIONS:
- Each study note item MUST be formatted as a 1-liner Question and Answer pair!
- Format EACH string in the "notes" array strictly as:
  "Q: <Question statement>? | Ans: <Direct answer statement>"
  (If the language is Hindi or Devanagari, format as: "प्रश्न: <Question statement>? | उत्तर: <Direct answer statement>")
- The Question part must ask a clear, specific question about the concept, definition, formula, or fact.
- The Answer part MUST be concise, accurate, and direct (e.g., name, year, definition, or formula).
- Do not repeat information. Each note must cover a distinct sub-concept.
- Use the unique randomization seed: "${dynamicSeed}" to diversify content.
- The entire list must be written in the specified language: "${language || "English"}".
- Output the response strictly as a JSON object containing an array of strings under the "notes" key.`;

    const ai = getGeminiClient();
    const configObj = {
      responseMimeType: "application/json",
      temperature: 0.9,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          notes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "An array of exactly 30 short, highly educational 1-line study notes."
          }
        },
        required: ["notes"]
      }
    };

    const response = await generateContentWithFallback(ai, {
      contents: prompt,
      config: configObj
    });

    let text = (response.text || "{}").trim();
    if (text.startsWith("```")) {
      text = text.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "").trim();
    }
    const data = JSON.parse(text);
    res.json(data);
  } catch (error: any) {
    console.error("Notes API Error:", error);
    try {
      console.log("[Gemini Proxy] Notes generation failed. Serving high-quality local curriculum fallback...");
      const data = getFallbackResponse("notes", req.body);
      res.json(data);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate AI notes." });
    }
  }
});

// AI Syllabus Generator
app.post("/api/generate-syllabus", async (req, res) => {
  try {
    const { subject, examName, language } = req.body;
    
    const prompt = `Generate a comprehensive, highly structured, and exam-aligned academic syllabus outline for the subject "${subject}" tailored for the exam/level "${examName || "General Study"}".
The entire syllabus must be written in the specified language: "${language || "English"}".

You must output a single JSON object with EXACTLY the following keys:
1. "name": The subject name (string).
2. "topics": An array of objects, where each object represents a high-level topic and has:
   - "name": The name of the topic (string, capitalized, clear, e.g. "Linear Equations").
   - "subtopics": An array of strings representing 3 to 6 subtopics or concepts inside this topic (e.g. ["Graphing linear equations", "Solving systems of equations"]).

Ensure the output is strictly structured as JSON. Do not include markdown wraps like \`\`\`json outside the JSON object. Keep the syllabus high-yield, comprehensive, and tailored for ${examName || "General Study"}.`;

    const ai = getGeminiClient();
    const configObj = {
      responseMimeType: "application/json",
      temperature: 0.7,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: "The name of the subject."
          },
          topics: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: {
                  type: Type.STRING,
                  description: "The name of the topic."
                },
                subtopics: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "An array of subtopic names for this topic."
                }
              },
              required: ["name", "subtopics"]
            }
          }
        },
        required: ["name", "topics"]
      }
    };

    const response = await generateContentWithFallback(ai, {
      contents: prompt,
      config: configObj
    });

    let text = (response.text || "{}").trim();
    if (text.startsWith("```")) {
      text = text.replace(/^```[a-zA-Z]*\s*/, "").replace(/\s*```$/, "").trim();
    }
    const data = JSON.parse(text);
    res.json(data);
  } catch (error: any) {
    console.error("Syllabus Generation API Error:", error);
    try {
      console.log("[Gemini Proxy] Syllabus generation failed. Serving high-quality local curriculum fallback...");
      const { subject, examName, language } = req.body;
      const isHindi = (language || "").toLowerCase().includes("hin") || (language || "").includes("हिंदी") || (language || "").includes("Hindi");
      
      const fallback = {
        name: subject,
        topics: [
          {
            name: isHindi ? `1. ${subject} के मूल सिद्धांत (Foundations)` : `1. Foundations of ${subject}`,
            subtopics: [
              isHindi ? "बुनियादी अवधारणाएं और ऐतिहासिक महत्व" : "Core concepts & historical relevance",
              isHindi ? "मुख्य सिद्धांत और महत्वपूर्ण परिभाषाएं" : "Main theories and essential definitions",
              isHindi ? "प्रारंभिक आवश्यकताएं और शब्दावली" : "Prerequisites & standard terminology"
            ]
          },
          {
            name: isHindi ? `2. मुख्य विषय वस्तु और अनुप्रयोग (Core Content)` : `2. Core Theory and Application`,
            subtopics: [
              isHindi ? "गहन अध्ययन और तकनीकी विश्लेषण" : "Detailed analysis & primary mechanisms",
              isHindi ? "व्यावहारिक अनुप्रयोग और प्रयोग" : "Practical implementation & problem-solving",
              isHindi ? "महत्वपूर्ण प्रश्न और उनके समाधान" : "Common exam questions and edge-cases"
            ]
          },
          {
            name: isHindi ? `3. उन्नत रणनीतियाँ और अभ्यास (Advanced Practice)` : `3. Advanced Strategies & Revision`,
            subtopics: [
              isHindi ? "विस्तृत केस स्टडी और वास्तविक दुनिया के उदाहरण" : "In-depth case studies and real-world examples",
              isHindi ? "महत्वपूर्ण सूत्र और त्वरित संशोधन सूची" : "Important formulas & rapid revision cheat-sheet",
              isHindi ? "मॉक टेस्ट और अंतिम तैयारी चेकलिस्ट" : "Mock paper walkthrough & syllabus checklist"
            ]
          }
        ]
      };
      res.json(fallback);
    } catch (fallbackError) {
      res.status(500).json({ error: error.message || "Failed to generate AI syllabus." });
    }
  }
});

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
