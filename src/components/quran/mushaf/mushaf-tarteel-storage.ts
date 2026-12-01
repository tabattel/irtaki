"use client";

type AyahReference = {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
};

export type StoredRecording = {
  id: string;
  learnerId: string;
  mushafId?: number;
  mode?: "tarteel1" | "tarteel2";
  riwayaId?: number;
  tariqId?: number | null;
  wajhId?: number | null;
  ayahs: AyahReference[];
  rangeStart?: AyahReference;
  rangeEnd?: AyahReference;
  createdAt: string;
  durationMs: number;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
};

export type SaveTarteelRecordingInput = {
  learnerId: string;
  mushafId?: number;
  mode?: "tarteel1" | "tarteel2";
  riwayaId?: number;
  tariqId?: number | null;
  wajhId?: number | null;
  ayahs: AyahReference[];
  durationMs: number;
  blob: Blob;
};

// Le nom et la version sont conservés pour accéder aux enregistrements existants.
const DATABASE_NAME = "irtaki-tilawa-recordings";
const DATABASE_VERSION = 1;
const STORE_NAME = "recordings";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      const store = database.objectStoreNames.contains(STORE_NAME)
        ? request.transaction!.objectStore(STORE_NAME)
        : database.createObjectStore(STORE_NAME, { keyPath: "id" });

      if (!store.indexNames.contains("learnerId")) {
        store.createIndex("learnerId", "learnerId", { unique: false });
      }

      if (!store.indexNames.contains("createdAt")) {
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("INDEXEDDB_OPEN_FAILED"));
    request.onblocked = () => reject(new Error("INDEXEDDB_BLOCKED"));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("INDEXEDDB_REQUEST_FAILED"));
  });
}

function transactionResult(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("INDEXEDDB_TRANSACTION_FAILED"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("INDEXEDDB_TRANSACTION_ABORTED"));
  });
}

async function saveRecording(recording: StoredRecording): Promise<void> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionResult(transaction);
    const request = transaction.objectStore(STORE_NAME).add(recording);

    await requestResult(request);
    await done;
  } finally {
    database.close();
  }
}

async function listRecordings(
  learnerId: string,
): Promise<StoredRecording[]> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const done = transactionResult(transaction);
    const request = transaction
      .objectStore(STORE_NAME)
      .index("learnerId")
      .getAll(learnerId);

    const result = await requestResult(request);
    await done;

    return (result as StoredRecording[]).sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt),
    );
  } finally {
    database.close();
  }
}

async function deleteRecording(
  id: string,
  learnerId: string,
): Promise<boolean> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(STORE_NAME);
    const existing = (await requestResult(store.get(id))) as
      | StoredRecording
      | undefined;

    const deleted = existing?.learnerId === learnerId;

    if (deleted) {
      store.delete(id);
    }

    await done;
    return deleted;
  } finally {
    database.close();
  }
}

export async function saveTarteelRecordingLocally(
  input: SaveTarteelRecordingInput,
): Promise<string> {
  if (!input.learnerId.trim()) {
    throw new Error("LEARNER_REQUIRED");
  }

  if (input.ayahs.length === 0) {
    throw new Error("RECITATION_RANGE_REQUIRED");
  }

  if (
    !Number.isFinite(input.durationMs) ||
    input.durationMs <= 0 ||
    input.blob.size === 0
  ) {
    throw new Error("INVALID_TARTEEL_RECORDING");
  }

  const recording: StoredRecording = {
    id: crypto.randomUUID(),
    learnerId: input.learnerId,
    mushafId: input.mushafId,
    mode: input.mode ?? "tarteel1",
    riwayaId: input.riwayaId,
    tariqId: input.tariqId ?? null,
    wajhId: input.wajhId ?? null,
    ayahs: input.ayahs,
    createdAt: new Date().toISOString(),
    durationMs: Math.round(input.durationMs),
    mimeType: input.blob.type || "audio/wav",
    sizeBytes: input.blob.size,
    blob: input.blob,
  };

  await saveRecording(recording);
  return recording.id;
}

export async function updateTarteelRecordingRangeLocally(
  id: string,
  learnerId: string,
  rangeStart: AyahReference,
  rangeEnd: AyahReference,
): Promise<void> {
  const database = await openDatabase();

  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const done = transactionResult(transaction);
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);

    let failure: Error | null = null;

    request.onsuccess = () => {
      const existing = request.result as StoredRecording | undefined;

      if (!existing || existing.learnerId !== learnerId) {
        failure = new Error("RECORDING_NOT_FOUND");
        transaction.abort();
        return;
      }

      store.put({ ...existing, rangeStart, rangeEnd });
    };

    await done.catch(() => {});

    if (failure) {
      throw failure;
    }
  } finally {
    database.close();
  }
}

export async function listTarteelRecordingsLocally(
  learnerId: string,
): Promise<StoredRecording[]> {
  return listRecordings(learnerId);
}

export async function deleteTarteelRecordingLocally(
  id: string,
  learnerId: string,
): Promise<boolean> {
  return deleteRecording(id, learnerId);
}

