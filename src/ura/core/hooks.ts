import { nextSlot } from "./view.js";

export function useRef<T>(initial: T): { ref: { current: T } } {
  const { frame, index } = nextSlot();
  if (frame.states[index] === undefined) frame.states[index] = { current: initial };
  return { ref: frame.states[index] };
}
