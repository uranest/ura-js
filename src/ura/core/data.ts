import { useState } from "./view.js";

// --- api.ts ---
export class ApiErr extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

type ApiConfig = {
  base?: string | (() => string);
  credentials?: RequestCredentials;
};

const config: ApiConfig = {
  base: "",
  // Browser sends HttpOnly session cookies. JS never reads the token.
  credentials: "include",
};

export function setApi(next: ApiConfig) {
  if ("base" in next) config.base = next.base;
  if (next.credentials) config.credentials = next.credentials;
}

function baseUrl() {
  const base = typeof config.base === "function" ? config.base() : config.base;
  return base || "";
}

function urlOf(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${baseUrl()}${path}`;
}

async function read<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let doc: any = null;
  if (text) {
    try {
      doc = JSON.parse(text);
    } catch {
      doc = null;
    }
  }
  if (!res.ok) {
    const detail = doc && typeof doc.detail === "string" ? doc.detail : "The request failed.";
    throw new ApiErr(res.status, detail);
  }
  if (doc != null) return doc as T;
  return text as T;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(urlOf(path), {
      method,
      credentials: config.credentials,
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: body == null ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiErr(0, "The server did not respond.");
  }
  return read<T>(res);
}

async function upload<T>(path: string, body: FormData): Promise<T> {
  let res: Response;
  try {
    res = await fetch(urlOf(path), {
      method: "POST",
      credentials: config.credentials,
      headers: {
        "X-Requested-With": "XMLHttpRequest",
      },
      body,
    });
  } catch {
    throw new ApiErr(0, "The server did not respond.");
  }
  return read<T>(res);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, body: FormData) => upload<T>(path, body),
};

export function useApi() {
  const { value: error, set: setError } = useState(undefined as Error | undefined);

  const wrap =
    <A extends unknown[], T>(fn: (...args: A) => Promise<T>) =>
    async (...args: A) => {
      setError(undefined);
      try {
        return await fn(...args);
      } catch (err) {
        setError(err as Error);
        throw err;
      }
    };

  return {
    get: wrap(api.get),
    post: wrap(api.post),
    put: wrap(api.put),
    patch: wrap(api.patch),
    del: wrap(api.del),
    upload: wrap(api.upload),
    error: () => error(),
  };
}

// --- query.ts ---
const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();

const keyOf = (key: unknown): string =>
  Array.isArray(key) ? key.join("|") : String(key);

function notify(key: string) {
  const set = listeners.get(key);
  if (!set) return;
  for (const listener of set) listener();
}

export type QueryResult<T> = {
  data: () => T | undefined;
  error: () => Error | undefined;
  loading: () => boolean;
  refetch: () => void;
};

export type QueryOptions<T> = {
  key: unknown;
  queryFn?: () => Promise<T> | T;
  fn?: () => Promise<T> | T;
  enabled?: boolean;
};

type QueryState<T> = {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  stamp: string;
  run: boolean;
};

function normalizeQuery<T>(
  keyOrOptions: unknown,
  fetcher?: () => Promise<T> | T,
): QueryOptions<T> {
  if (
    keyOrOptions &&
    typeof keyOrOptions === "object" &&
    !Array.isArray(keyOrOptions) &&
    ("queryFn" in (keyOrOptions as any) ||
      "fn" in (keyOrOptions as any) ||
      "key" in (keyOrOptions as any))
  ) {
    return keyOrOptions as QueryOptions<T>;
  }
  return { key: keyOrOptions, queryFn: fetcher };
}

export function useQuery<T = unknown>(
  key: unknown,
  fetcher: () => Promise<T> | T,
): QueryResult<T>;
export function useQuery<T = unknown>(options: QueryOptions<T>): QueryResult<T>;
export function useQuery<T = unknown>(
  keyOrOptions: unknown,
  fetcher?: () => Promise<T> | T,
): QueryResult<T> {
  const options = normalizeQuery<T>(keyOrOptions, fetcher);
  const k = keyOf(options.key);
  const loadFn = options.queryFn || options.fn;
  const enabled = options.enabled !== false;
  const { value: state, set: setState } = useState({
    data: cache.get(k) as T | undefined,
    error: undefined,
    loading: enabled && !cache.has(k),
    stamp: k,
    run: false,
  }) as { value: () => QueryState<T>; set: (next: QueryState<T>) => void };

  const load = () => {
    if (!loadFn || !enabled) return;
    const cur = state();
    setState({ ...cur, loading: true, stamp: k });
    Promise.resolve()
      .then(loadFn)
      .then((data) => {
        cache.set(k, data);
        setState({ data, error: undefined, loading: false, stamp: k, run: true });
        notify(k);
      })
      .catch((error: Error) => {
        setState({ ...state(), error, loading: false, stamp: k });
      });
  };

  const current = state();
  if (current.stamp !== k) {
    current.stamp = k;
    current.run = false;
    current.data = cache.get(k) as T | undefined;
    current.error = undefined;
    current.loading = enabled && !cache.has(k);
  }
  if (enabled && !current.run && !(globalThis as any).__URA_SSR__) {
    current.run = true;
    if (!cache.has(k)) load();
  }

  return {
    data: () => state().data,
    error: () => state().error,
    loading: () => state().loading,
    refetch: load,
  };
}

export type MutationResult<T, V> = {
  data: () => T | undefined;
  error: () => Error | undefined;
  loading: () => boolean;
  mutate: (vars: V) => Promise<T>;
};

type MutationState<T> = {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
};

export function useMutation<T = unknown, V = unknown>(
  mutator: (vars: V) => Promise<T> | T,
): MutationResult<T, V> {
  const { value: state, set: setState } = useState({
    data: undefined,
    error: undefined,
    loading: false,
  }) as { value: () => MutationState<T>; set: (next: MutationState<T>) => void };

  const mutate = (vars: V): Promise<T> =>
    Promise.resolve()
      .then(() => {
        setState({ data: undefined, error: undefined, loading: true });
        return mutator(vars);
      })
      .then((data) => {
        setState({ data, error: undefined, loading: false });
        return data;
      })
      .catch((error: Error) => {
        setState({ data: undefined, error, loading: false });
        throw error;
      });

  return {
    data: () => state().data,
    error: () => state().error,
    loading: () => state().loading,
    mutate,
  };
}

export function useQueryClient() {
  return {
    get: (key: unknown) => cache.get(keyOf(key)),
    set: (key: unknown, data: unknown) => {
      const k = keyOf(key);
      cache.set(k, data);
      notify(k);
    },
    invalidate: (key?: unknown) => {
      if (key === undefined) {
        cache.clear();
        for (const k of listeners.keys()) notify(k);
        return;
      }
      const k = keyOf(key);
      cache.delete(k);
      notify(k);
    },
  };
}
