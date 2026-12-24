import { currentFrame, materialize, onFrameUnmount, scheduleFrame } from "./view.js";
import type { Frame } from "./types.js";

export type Context<T> = {
  (props: { value?: T }, children?: any): any;
  defaultValue: T;
  Provider: Context<T>;
};

const stacks = new Map<Context<any>, any[]>();
const subscribers = new Map<Context<any>, Set<Frame>>();

function stackOf<T>(ctx: Context<T>) {
  let stack = stacks.get(ctx);
  if (!stack) {
    stack = [];
    stacks.set(ctx, stack);
  }
  return stack;
}

function watchersOf<T>(ctx: Context<T>) {
  let set = subscribers.get(ctx);
  if (!set) {
    set = new Set();
    subscribers.set(ctx, set);
  }
  return set;
}

onFrameUnmount((frame) => {
  for (const set of subscribers.values()) set.delete(frame);
});

export function createContext<T>(defaultValue: T): Context<T> {
  const Context = ((props: { value?: T }, children?: any) => {
    const stack = stackOf(Context);
    const next = props && "value" in props ? (props.value as T) : defaultValue;
    const prev = stack.length ? stack[stack.length - 1] : defaultValue;
    stack.push(next);
    try {
      if (!Object.is(prev, next)) {
        for (const frame of watchersOf(Context)) scheduleFrame(frame);
      }
      return materialize(children);
    } finally {
      stack.pop();
    }
  }) as Context<T>;
  Context.defaultValue = defaultValue;
  Context.Provider = Context;
  return Context;
}

export function useContext<T>(ctx: Context<T>): { value: T } {
  const frame = currentFrame();
  watchersOf(ctx).add(frame);
  const stack = stackOf(ctx);
  const value = stack.length ? stack[stack.length - 1] : ctx.defaultValue;
  return { value };
}
