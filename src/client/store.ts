// 휴대폰 안 저장소 — 고객 웹(src/client)이 이어서 하기 답 · 앱 동의 · 보호자 동의 · 연결 상태를 두는 곳. 전달 뒤에도 남는다.
// 가짜 구현(src/mock)도 이 모양을 빌려 가짜 서버 데이터를 둔다. 메모리판(시험)과 브라우저 저장소판(시연 · 실제)이 같은 모양을 쓴다.
// 값은 JSON으로 넣고 뺀다. 키는 영역 이름(예: "booking", "notices", "clock").

export interface KeyStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
  /** 이 저장소가 넣은 것만 모두 지운다 ('처음으로') */
  clear(): void;
}

export function memoryStore(): KeyStore {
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
export function browserStore(storage: Storage = localStorage, prefix = "pharmacy-web:"): KeyStore {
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
