// IndexedDB Database to store imported custom reminder sounds persistently.

const DB_NAME = "ai_study_hub_custom_sounds";
const DB_VERSION = 1;
const STORE_NAME = "custom_sounds";

export interface CustomSoundMetadata {
  id: string;
  name: string;
  fileType: string;
}

export interface CustomSoundRecord extends CustomSoundMetadata {
  data: ArrayBuffer;
}

export function initDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error("IndexedDB open error:", request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event: any) => {
      const db = event.target.result as IDBDatabase;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
  });
}

export async function saveCustomSound(
  id: string,
  name: string,
  fileType: string,
  data: ArrayBuffer
): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    
    const record: CustomSoundRecord = {
      id,
      name,
      fileType,
      data
    };

    const request = store.put(record);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function getCustomSound(id: string): Promise<CustomSoundRecord | null> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      resolve(request.result || null);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getAllCustomSounds(): Promise<CustomSoundMetadata[]> {
  try {
    const db = await initDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        // Map to metadata to avoid loading huge buffer arrays in lists
        const results = (request.result || []) as CustomSoundRecord[];
        const metadataList: CustomSoundMetadata[] = results.map(item => ({
          id: item.id,
          name: item.name,
          fileType: item.fileType
        }));
        resolve(metadataList);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("Failed to load custom sounds:", err);
    return [];
  }
}

export async function deleteCustomSound(id: string): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
