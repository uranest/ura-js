import { useState } from "./view.js";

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
