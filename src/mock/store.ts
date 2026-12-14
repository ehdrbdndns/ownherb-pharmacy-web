// 가짜 구현이 데이터를 두는 곳. 메모리판(시험)과 브라우저 저장소판(시연)이 같은 모양을 쓴다.
// 값은 JSON으로 넣고 뺀다. 키는 영역 이름(예: "booking", "notices", "clock").

export interface MockStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
  /** 이 가짜 구현이 넣은 것만 모두 지운다 ('처음으로') */
  clear(): void;
}

export function memoryStore(): MockStore {
  const data = new Map<string, string>();
  return {
    get: <T,>(key: string) => {
      const raw = data.get(key);
      return raw === undefined ? undefined : (JSON.parse(raw) as T);
    },
    set: (key, value) => void data.set(key, JSON.stringify(value)),
    clear: () => data.clear(),
  };
}

/** 브라우저 저장소(localStorage)판. 키 앞에 prefix를 붙이고, clear는 그 키만 지운다. */
export function browserStore(storage: Storage = localStorage, prefix = "pharmacy-web:"): MockStore {
  return {
    get: <T,>(key: string) => {
      const raw = storage.getItem(prefix + key);
      return raw === null ? undefined : (JSON.parse(raw) as T);
    },
    set: (key, value) => storage.setItem(prefix + key, JSON.stringify(value)),
    clear: () => {
      const mine: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k?.startsWith(prefix)) mine.push(k);
      }
      mine.forEach((k) => storage.removeItem(k));
    },
  };
}
