import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";

import {
  createBrowserExcelReleaseSettingsStorage,
  createBrowserFormulaLevelSettingsStorage,
  DEFAULT_FORMULA_LEVEL,
  SETTINGS_SAVE_DEBOUNCE_MS,
  SETTINGS_STORAGE_ERROR_CODE,
} from "./settingsStore";

const DATABASE_NAME = "qc-compass-db";
const SETTINGS_STORE = "settings";
const FORMULA_LEVEL_KEY = "formula-level";

function openDatabase(
  factory: IDBFactory,
  version = 1,
  upgrade: (database: IDBDatabase) => void = (database) => {
    database.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
  },
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, version);
    request.addEventListener("upgradeneeded", () => upgrade(request.result), {
      once: true,
    });
    request.addEventListener("success", () => resolve(request.result), {
      once: true,
    });
    request.addEventListener("error", () => reject(request.error), {
      once: true,
    });
  });
}

async function putRecord(factory: IDBFactory, value: unknown): Promise<void> {
  const database = await openDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(SETTINGS_STORE, "readwrite");
      transaction.objectStore(SETTINGS_STORE).put({
        key: FORMULA_LEVEL_KEY,
        value,
      });
      transaction.addEventListener("complete", () => resolve(), { once: true });
      transaction.addEventListener("error", () => reject(transaction.error), {
        once: true,
      });
    });
  } finally {
    database.close();
  }
}

async function getRecord(factory: IDBFactory): Promise<unknown> {
  const database = await openDatabase(factory);
  try {
    const transaction = database.transaction(SETTINGS_STORE, "readonly");
    return await new Promise((resolve, reject) => {
      const request = transaction
        .objectStore(SETTINGS_STORE)
        .get(FORMULA_LEVEL_KEY);
      request.addEventListener("success", () => resolve(request.result), {
        once: true,
      });
      request.addEventListener("error", () => reject(request.error), {
        once: true,
      });
    });
  } finally {
    database.close();
  }
}

describe("settingsStore", () => {
  it("Excel 工房の版を同じ settings ストアへ保存する", async () => {
    const factory = new IDBFactory();
    const storage = createBrowserExcelReleaseSettingsStorage(factory);

    await expect(storage.load()).resolves.toBe("excel-2016");
    await storage.save("excel-2024");
    await expect(
      createBrowserExcelReleaseSettingsStorage(factory).load(),
    ).resolves.toBe("excel-2024");
  });

  it("レコードがない初回起動では既定値を返す", async () => {
    const storage = createBrowserFormulaLevelSettingsStorage(new IDBFactory());

    await expect(storage.load()).resolves.toBe(DEFAULT_FORMULA_LEVEL);
  });

  it("{ key, value } 形式で保存した数式表示レベルを復元する", async () => {
    const factory = new IDBFactory();
    const storage = createBrowserFormulaLevelSettingsStorage(factory, {
      debounceMs: 0,
    });

    await storage.save("detailed");

    await expect(getRecord(factory)).resolves.toEqual({
      key: FORMULA_LEVEL_KEY,
      value: "detailed",
    });
    await expect(storage.load()).resolves.toBe("detailed");
  });

  it.each([undefined, null, "unknown", { formulaLevel: "detailed" }])(
    "壊れた値 %j は既定値へフォールバックする",
    async (value) => {
      const factory = new IDBFactory();
      await putRecord(factory, value);
      const storage = createBrowserFormulaLevelSettingsStorage(factory);

      await expect(storage.load()).resolves.toBe(DEFAULT_FORMULA_LEVEL);
    },
  );

  it("300 ms debounce で連続保存をまとめ、最後の値だけを書き込む", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const factory = new IDBFactory();
      const open = vi.spyOn(factory, "open");
      const storage = createBrowserFormulaLevelSettingsStorage(factory);

      const saves = [
        storage.save("none"),
        storage.save("practical"),
        storage.save("detailed"),
      ];
      await vi.advanceTimersByTimeAsync(SETTINGS_SAVE_DEBOUNCE_MS - 1);
      expect(open).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await Promise.all(saves);

      expect(open).toHaveBeenCalledTimes(1);
      await expect(storage.load()).resolves.toBe("detailed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("保存失敗後もキューを回復し、後続の保存を実行する", async () => {
    const actualFactory = new IDBFactory();
    let openCount = 0;
    const factory = {
      open(name: string, version?: number) {
        openCount += 1;
        if (openCount === 1) {
          throw new DOMException("first write failed", "InvalidStateError");
        }
        return actualFactory.open(name, version);
      },
    } as IDBFactory;
    const storage = createBrowserFormulaLevelSettingsStorage(factory, {
      debounceMs: 0,
    });

    await expect(storage.save("none")).rejects.toThrow(
      SETTINGS_STORAGE_ERROR_CODE,
    );
    await expect(storage.save("practical")).resolves.toBeUndefined();
    await expect(storage.load()).resolves.toBe("practical");
  });

  it("IndexedDB factory がない場合は診断コード付きで失敗する", async () => {
    const storage = createBrowserFormulaLevelSettingsStorage(undefined);

    await expect(storage.load()).rejects.toThrow(SETTINGS_STORAGE_ERROR_CODE);
  });

  it("新しすぎる DB 版は読み書きせず診断コード付きで失敗する", async () => {
    const factory = new IDBFactory();
    const newerDatabase = await openDatabase(factory, 2);
    newerDatabase.close();
    const storage = createBrowserFormulaLevelSettingsStorage(factory, {
      debounceMs: 0,
    });

    await expect(storage.load()).rejects.toThrow(SETTINGS_STORAGE_ERROR_CODE);
    await expect(storage.save("detailed")).rejects.toThrow(
      SETTINGS_STORAGE_ERROR_CODE,
    );
  });

  it("settings ストアがない DB の同期例外を診断コードへ正規化する", async () => {
    const factory = new IDBFactory();
    const database = await openDatabase(factory, 1, (upgradeDatabase) => {
      upgradeDatabase.createObjectStore("other", { keyPath: "key" });
    });
    database.close();
    const storage = createBrowserFormulaLevelSettingsStorage(factory);

    await expect(storage.load()).rejects.toThrow(SETTINGS_STORAGE_ERROR_CODE);
  });

  it("応答しない IndexedDB を待ち続けず診断コード付きで失敗する", async () => {
    const factory = {
      open: () => new EventTarget() as IDBOpenDBRequest,
    } as unknown as IDBFactory;
    const storage = createBrowserFormulaLevelSettingsStorage(factory, {
      operationTimeoutMs: 10,
    });

    await expect(storage.load()).rejects.toThrow(SETTINGS_STORAGE_ERROR_CODE);
  });
});
