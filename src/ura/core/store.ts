import { currentFrame, hold, nextSlot } from "./view.js";
import { useState } from "./view.js";

export type Store<T> = {
  get: () => T;
  set: (next: Partial<T> | T | ((state: T) => Partial<T> | T)) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createStore<T extends Record<string, any>>(
  init: T | ((set: Store<T>["set"], get: Store<T>["get"]) => T),
): Store<T> {
  let state = null as unknown as T;
  const listeners = new Set<() => void>();

  const get = () => state;
  const set: Store<T>["set"] = (next) => {
    const patch = typeof next === "function" ? (next as (state: T) => Partial<T> | T)(state) : next;
    state =
      patch && typeof patch === "object" && !Array.isArray(patch)
        ? { ...state, ...patch }
        : (patch as T);
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  state = typeof init === "function" ? (init as Function)(set, get) : init;
  return { get, set, subscribe };
}

export function useStore<T extends Record<string, any>>(store: Store<T>): {
  state: () => T;
  set: Store<T>["set"];
};
export function useStore<T extends Record<string, any>, S>(
  store: Store<T>,
  select: (state: T) => S,
): { value: () => S };
export function useStore<T extends Record<string, any>, S>(
  store: Store<T>,
  select?: (state: T) => S,
) {
  const read = () => (select ? select(store.get()) : store.get());
  const { value, set } = useState(read());
  const { frame, index } = nextSlot();
  if (frame.states[index] === undefined) {
    frame.states[index] = store;
    hold(
      currentFrame(),
      store.subscribe(() => {
        const next = read();
        if (!Object.is(next, value())) set(next);
      }),
    );
  }
  if (select) return { value };
  return { state: value, set: store.set };
}
