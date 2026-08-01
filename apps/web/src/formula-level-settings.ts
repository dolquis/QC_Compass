export type FormulaLevel = "none" | "diagram" | "practical" | "detailed";

export const DEFAULT_FORMULA_LEVEL: FormulaLevel = "diagram";
export const SETTINGS_STORAGE_ERROR_CODE = "STORE-IDB-001";

export interface FormulaLevelSettingsStorage {
  load(): Promise<FormulaLevel>;
  save(formulaLevel: FormulaLevel): Promise<void>;
}

interface FormulaLevelSettingsRecord {
  key: "formula-level";
  schemaVersion: 1;
  formulaLevel: FormulaLevel;
}

const DATABASE_NAME = "qc-compass-db";
const DATABASE_VERSION = 1;
const SETTINGS_STORE = "settings";
const FORMULA_LEVEL_KEY = "formula-level";

function isFormulaLevel(value: unknown): value is FormulaLevel {
  return (
    value === "none" ||
    value === "diagram" ||
    value === "practical" ||
    value === "detailed"
  );
}

function storageError(cause?: unknown): Error {
  return new Error(
    `[${SETTINGS_STORAGE_ERROR_CODE}] ブラウザーの設定保存を利用できません。`,
    cause === undefined ? undefined : { cause },
  );
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result), {
      once: true,
    });
    request.addEventListener(
      "error",
      () => reject(storageError(request.error)),
      { once: true },
    );
  });
}

function transactionCompletion(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve(), { once: true });
    transaction.addEventListener(
      "abort",
      () => reject(storageError(transaction.error)),
      { once: true },
    );
    transaction.addEventListener(
      "error",
      () => reject(storageError(transaction.error)),
      { once: true },
    );
  });
}

function openDatabase(factory: IDBFactory | undefined): Promise<IDBDatabase> {
  if (!factory) return Promise.reject(storageError());

  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    let settled = false;
    request.addEventListener(
      "upgradeneeded",
      () => {
        if (!request.result.objectStoreNames.contains(SETTINGS_STORE)) {
          request.result.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
        }
      },
      { once: true },
    );
    request.addEventListener(
      "success",
      () => {
        if (settled) {
          request.result.close();
          return;
        }
        settled = true;
        resolve(request.result);
      },
      { once: true },
    );
    request.addEventListener(
      "error",
      () => {
        if (settled) return;
        settled = true;
        reject(storageError(request.error));
      },
      { once: true },
    );
    request.addEventListener(
      "blocked",
      () => {
        if (settled) return;
        settled = true;
        reject(storageError(new Error("IndexedDB upgrade blocked")));
      },
      { once: true },
    );
  });
}

async function loadFormulaLevel(
  factory: IDBFactory | undefined,
): Promise<FormulaLevel> {
  const database = await openDatabase(factory);
  try {
    const transaction = database.transaction(SETTINGS_STORE, "readonly");
    const [record] = await Promise.all([
      requestResult<FormulaLevelSettingsRecord | undefined>(
        transaction.objectStore(SETTINGS_STORE).get(FORMULA_LEVEL_KEY),
      ),
      transactionCompletion(transaction),
    ]);
    return record?.schemaVersion === 1 && isFormulaLevel(record.formulaLevel)
      ? record.formulaLevel
      : DEFAULT_FORMULA_LEVEL;
  } finally {
    database.close();
  }
}

async function saveFormulaLevel(
  factory: IDBFactory | undefined,
  formulaLevel: FormulaLevel,
): Promise<void> {
  const database = await openDatabase(factory);
  try {
    const transaction = database.transaction(SETTINGS_STORE, "readwrite");
    const record: FormulaLevelSettingsRecord = {
      key: FORMULA_LEVEL_KEY,
      schemaVersion: 1,
      formulaLevel,
    };
    await Promise.all([
      requestResult(transaction.objectStore(SETTINGS_STORE).put(record)),
      transactionCompletion(transaction),
    ]);
  } finally {
    database.close();
  }
}

export function createBrowserFormulaLevelSettingsStorage(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): FormulaLevelSettingsStorage {
  let saveQueue = Promise.resolve();
  return {
    load: () => loadFormulaLevel(factory),
    save: (formulaLevel) => {
      const result = saveQueue.then(() =>
        saveFormulaLevel(factory, formulaLevel),
      );
      saveQueue = result.catch(() => undefined);
      return result;
    },
  };
}

export const browserFormulaLevelSettingsStorage =
  createBrowserFormulaLevelSettingsStorage();
