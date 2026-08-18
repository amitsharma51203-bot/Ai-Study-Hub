import { Subject, CalendarTask, AppConfig } from "./types";

// Generate standard date string for today (YYYY-MM-DD)
export const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const todayStr = getTodayDateString();

// Initial subjects is empty by default on new installation
export const initialSubjects: Subject[] = [];

// Default Scheduled Calendar Tasks is empty by default on new installation
export const initialTasks: CalendarTask[] = [];

export const defaultAppConfig: AppConfig = {
  themeColor: "indigo",
  language: "English",
  sectographView: "12H",
  themeMode: "dark",
  lightPreset: "slate",
  alarmSound: "tutu"
};

export interface AlarmSoundInfo {
  id: string;
  name: string;
  icon: string;
  category: string;
}

export const alarmSoundsList: AlarmSoundInfo[] = [
  // --- CLASSIC ALARMS ---
  { id: "tutu", name: "Classic Tu Tu Alarm", icon: "🔊", category: "Classic" },
  { id: "digital_blip", name: "Digital Tech Blip", icon: "📟", category: "Classic" },
  { id: "fire_alarm", name: "Industrial Fire Siren", icon: "🚨", category: "Classic" },
  { id: "dial_tone", name: "Vintage Phone Ring", icon: "📞", category: "Classic" },
  { id: "clock_tick", name: "Futuristic Clock Tik", icon: "⏱️", category: "Classic" },
  { id: "morse_sos", name: "Morse Code S.O.S", icon: "💬", category: "Classic" },
  { id: "fast_panic", name: "Fast Panic Alert", icon: "⚠️", category: "Classic" },
  { id: "electric_buzz", name: "High Voltage Buzz", icon: "⚡", category: "Classic" },
  { id: "heartbeat", name: "Continuous Heartbeat", icon: "❤️", category: "Classic" },
  { id: "metallic_clang", name: "Steel Anvil Clang", icon: "🔨", category: "Classic" },

  // --- CALM & MINDFUL ---
  { id: "chime", name: "Gentle Wind Chime", icon: "🔔", category: "Calm" },
  { id: "resonance", name: "Deep Bell Resonance", icon: "⛪", category: "Calm" },
  { id: "sub_gong", name: "Tibetan Singing Bowl", icon: "🧘", category: "Calm" },
  { id: "zen_ting", name: "Zen Meditation Ring", icon: "☯️", category: "Calm" },
  { id: "morning", name: "Morning Dew Drop", icon: "💧", category: "Calm" },
  { id: "water_drop", name: "Cave Water Dripping", icon: "☔", category: "Calm" },
  { id: "breeze", name: "Ethereal Breeze Sweep", icon: "🍃", category: "Calm" },
  { id: "woodblock", name: "Hollow Woodblock", icon: "🪵", category: "Calm" },
  { id: "harmonic_bell", name: "Pure Harmonic Bell", icon: "🎐", category: "Calm" },
  { id: "wind_chime", name: "Soft Garden Chimes", icon: "🌬️", category: "Calm" },

  // --- SCI-FI & CYBER ---
  { id: "radar", name: "Cyber Radar Ping", icon: "📡", category: "Sci-Fi" },
  { id: "pulsar", name: "Cosmic Pulsar Wave", icon: "🌌", category: "Sci-Fi" },
  { id: "space_sweep", name: "Interstellar Sweep", icon: "🚀", category: "Sci-Fi" },
  { id: "laser_zap", name: "Futuristic Laser Zap", icon: "🔫", category: "Sci-Fi" },
  { id: "sonar", name: "Submarine Sonar Ping", icon: "🚢", category: "Sci-Fi" },
  { id: "computer_glitch", name: "Sci-Fi Glitch Matrix", icon: "👾", category: "Sci-Fi" },
  { id: "cosmic_whistle", name: "UFO Whistling Beam", icon: "🛸", category: "Sci-Fi" },
  { id: "supernova", name: "Supernova Explosion", icon: "💥", category: "Sci-Fi" },
  { id: "echo_ping", name: "Deep Abyssal Echo", icon: "🕳️", category: "Sci-Fi" },
  { id: "sub_bass_drop", name: "Cinematic Bass Drop", icon: "🔉", category: "Sci-Fi" },
  { id: "vibrato_whine", name: "Theremin Wave", icon: "🎻", category: "Sci-Fi" },
  { id: "ufo_beam", name: "UFO Tractor Ray", icon: "🪐", category: "Sci-Fi" },
  { id: "frequency_scanner", name: "Telemetry Scanner", icon: "📈", category: "Sci-Fi" },

  // --- RETRO GAMING ---
  { id: "retro", name: "Retro Arcade Coin", icon: "🎮", category: "Retro" },
  { id: "game_jump", name: "8-bit Jump Pluck", icon: "🦘", category: "Retro" },
  { id: "game_over", name: "Retro Game Over Tune", icon: "☠️", category: "Retro" },
  { id: "synthesizer_wave", name: "Synthwave Pad Pulse", icon: "🎹", category: "Retro" },
  { id: "electro_shimmer", name: "Star Sparkle Dust", icon: "✨", category: "Retro" },
  { id: "sparkle", name: "Magic Fairy Dust", icon: "🪄", category: "Retro" },
  { id: "harpsichord", name: "Medieval Harpsichord", icon: "🏰", category: "Retro" },
  { id: "laser_bounce", name: "Laser Bounce Bounce", icon: "🎈", category: "Retro" },
  { id: "power_up", name: "8-bit Power Up Reward", icon: "⭐", category: "Retro" },
  { id: "coin_shower", name: "Retro Coin Shower", icon: "💰", category: "Retro" },

  // --- MELODIC SEQUENCES ---
  { id: "melody_triad", name: "Major Triad Chord", icon: "🎼", category: "Melodic" },
  { id: "sad_chord", name: "Minor Melancholy", icon: "🖤", category: "Melodic" },
  { id: "birds", name: "Synthetic Bird Chirp", icon: "🐦", category: "Melodic" },
  { id: "marimba", name: "Modern Marimba Solo", icon: "🪵", category: "Melodic" },
  { id: "xylophone", name: "Crystal Xylophone", icon: "💎", category: "Melodic" },
  { id: "ascending_scale", name: "Ascending Scale C5-C6", icon: "🪜", category: "Melodic" },
  { id: "descending_scale", name: "Descending Scale C6-C5", icon: "⛷️", category: "Melodic" },
  { id: "organ_chord", name: "Pipe Organ Cathedral", icon: "⛪", category: "Melodic" },
  { id: "bell_tower", name: "Westminster Abbey Chime", icon: "🏰", category: "Melodic" }
];

export const indianLanguages = [
  "Indian English",
  "Hindi (हिन्दी)",
  "Bengali (বাংলা)",
  "Telugu (తెలుగు)",
  "Marathi (मराठी)",
  "Tamil (தமிழ்)",
  "Urdu (اردو)",
  "Gujarati (ગુજરાતી)",
  "Kannada (ಕನ್ನಡ)",
  "Malayalam (മലയാളം)",
  "Odia (ଓଡ଼ିଆ)",
  "Punjabi (ਪੰਜਾਬी)",
  "Assamese (অসমীয়া)",
  "Maithili (মৈথিলী)",
  "Santali (সাঁওতালী)",
  "Kashmiri (کٲشُر)",
  "Nepali (नेपाली)",
  "Konkani (कोंकणी)",
  "Sindhi (سنڌي)",
  "Dogri (डोगरी)",
  "Manipuri (মণিপুরী)",
  "Bodo (बर')",
  "Sanskrit (संस्कृतम्)"
];
