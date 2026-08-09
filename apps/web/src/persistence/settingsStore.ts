import type { ExcelRelease } from "@qc-compass/content-schema";

export type FormulaLevel = "none" | "diagram" | "practical" | "detailed";

export const DEFAULT_FORMULA_LEVEL: FormulaLevel = "diagram";
export const SETTINGS_STORAGE_ERROR_CODE = "STORE-IDB-001";
export const SETTINGS_SAVE_DEBOUNCE_MS = 300;

export interface FormulaLevelSettingsStorage {
  load(): Promise<FormulaLevel>;
  save(formulaLevel: FormulaLevel): Promise<void>;
}

export interface ExcelReleaseSettingsStorage {
  load(): Promise<ExcelRelease>;
  save(release: ExcelRelease): Promise<void>;
}

interface SettingsRecord {
  key: string;
  value: unknown;
}

interface SettingsStorageOptions {
  debounceMs?: number;
  operationTimeoutMs?: number;
}

interface PendingSave {
  resolve: () => void;
  reject: (cause: unknown) => void;
}

const DATABASE_NAME = "qc-compass-db";
const DATABASE_VERSION = 1;
const SETTINGS_STORE = "settings";
const FORMULA_LEVEL_KEY = "formula-level";
const EXCEL_RELEASE_KEY = "excel-release";
const SETTINGS_OPERATION_TIMEOUT_MS = 3_000;

function isFormulaLevel(value: unknown): value is FormulaLevel {
  return (
    value === "none" ||
    value === "diagram" ||
    value === "practical" ||
    value === "detailed"
  );
}

function isExcelRelease(value: unknown): value is ExcelRelease {
  return (
    value === "excel-2016" ||
    value === "excel-2019" ||
    value === "excel-2021" ||
    value === "excel-2024" ||
    value === "microsoft-365"
  );
}

function storageError(cause?: unknown): Error {
  if (
    cause instanceof Error &&
    cause.message.includes(`[${SETTINGS_STORAGE_ERROR_CODE}]`)
  ) {
    return cause;
  }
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
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(DATABASE_NAME, DATABASE_VERSION);
    } catch (cause) {
      reject(storageError(cause));
      return;
    }

    let settled = false;
    request.addEventListener(
      "upgradeneeded",
      () => {
        try {
          if (!request.result.objectStoreNames.contains(SETTINGS_STORE)) {
            request.result.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
          }
        } catch (cause) {
          settled = true;
          reject(storageError(cause));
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
      requestResult<SettingsRecord | undefined>(
        transaction.objectStore(SETTINGS_STORE).get(FORMULA_LEVEL_KEY),
      ),
      transactionCompletion(transaction),
    ]);
    return isFormulaLevel(record?.value)
      ? record.value
      : DEFAULT_FORMULA_LEVEL;
  } catch (cause) {
    throw storageError(cause);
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
    const record: SettingsRecord = {
      key: FORMULA_LEVEL_KEY,
      value: formulaLevel,
    };
    await Promise.all([
      requestResult(transaction.objectStore(SETTINGS_STORE).put(record)),
      transactionCompletion(transaction),
    ]);
  } catch (cause) {
    throw storageError(cause);
  } finally {
    database.close();
  }
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(storageError(new Error("IndexedDB operation timed out"))),
      timeoutMs,
    );
    void operation.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (cause: unknown) => {
        clearTimeout(timer);
        reject(storageError(cause));
      },
    );
  });
}

export function createBrowserFormulaLevelSettingsStorage(
  factory: IDBFactory | undefined = globalThis.indexedDB,
  options: SettingsStorageOptions = {},
): FormulaLevelSettingsStorage {
  const debounceMs = options.debounceMs ?? SETTINGS_SAVE_DEBOUNCE_MS;
  const operationTimeoutMs =
    options.operationTimeoutMs ?? SETTINGS_OPERATION_TIMEOUT_MS;
  let saveQueue = Promise.resolve();
  let pendingFormulaLevel: FormulaLevel | undefined;
  let pendingSaves: PendingSave[] = [];
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  function flushPendingSave(): void {
    const formulaLevel = pendingFormulaLevel;
    if (!formulaLevel) return;

    const saves = pendingSaves;
    pendingFormulaLevel = undefined;
    pendingSaves = [];
    debounceTimer = undefined;

    const result = saveQueue.then(() =>
      withTimeout(saveFormulaLevel(factory, formulaLevel), operationTimeoutMs),
    );
    saveQueue = result.catch(() => undefined);
    void result.then(
      () => saves.forEach(({ resolve }) => resolve()),
      (cause: unknown) => saves.forEach(({ reject }) => reject(cause)),
    );
  }

  return {
    load: () =>
      withTimeout(loadFormulaLevel(factory), operationTimeoutMs),
    save: (formulaLevel) => {
      pendingFormulaLevel = formulaLevel;
      if (debounceTimer !== undefined) clearTimeout(debounceTimer);
      const result = new Promise<void>((resolve, reject) => {
        pendingSaves.push({ resolve, reject });
      });
      debounceTimer = setTimeout(flushPendingSave, debounceMs);
      return result;
    },
  };
}

export const browserFormulaLevelSettingsStorage =
  createBrowserFormulaLevelSettingsStorage();

async function loadExcelRelease(
  factory: IDBFactory | undefined,
): Promise<ExcelRelease> {
  const database = await openDatabase(factory);
  try {
    const transaction = database.transaction(SETTINGS_STORE, "readonly");
    const [record] = await Promise.all([
      requestResult<SettingsRecord | undefined>(
        transaction.objectStore(SETTINGS_STORE).get(EXCEL_RELEASE_KEY),
      ),
      transactionCompletion(transaction),
    ]);
    return isExcelRelease(record?.value) ? record.value : "excel-2016";
  } catch (cause) {
    throw storageError(cause);
  } finally {
    database.close();
  }
}

async function saveExcelRelease(
  factory: IDBFactory | undefined,
  release: ExcelRelease,
): Promise<void> {
  const database = await openDatabase(factory);
  try {
    const transaction = database.transaction(SETTINGS_STORE, "readwrite");
    await Promise.all([
      requestResult(
        transaction.objectStore(SETTINGS_STORE).put({
          key: EXCEL_RELEASE_KEY,
          value: release,
        } satisfies SettingsRecord),
      ),
      transactionCompletion(transaction),
    ]);
  } catch (cause) {
    throw storageError(cause);
  } finally {
    database.close();
  }
}

export function createBrowserExcelReleaseSettingsStorage(
  factory: IDBFactory | undefined = globalThis.indexedDB,
  options: SettingsStorageOptions = {},
): ExcelReleaseSettingsStorage {
  const operationTimeoutMs =
    options.operationTimeoutMs ?? SETTINGS_OPERATION_TIMEOUT_MS;
  let saveQueue = Promise.resolve();
  return {
    load: () => withTimeout(loadExcelRelease(factory), operationTimeoutMs),
    save: (release) => {
      const result = saveQueue.then(() =>
        withTimeout(saveExcelRelease(factory, release), operationTimeoutMs),
      );
      saveQueue = result.catch(() => undefined);
      return result;
    },
  };
}

export const browserExcelReleaseSettingsStorage =
  createBrowserExcelReleaseSettingsStorage();
