import {
  appendNodes,
  applyAllProps,
  createHost,
  isBrowser,
  morphList,
  reuse,
} from "./dom.js";

// --- types.ts ---
export type Tag = string | Function | { ura: string };
export type Props = { [key: string]: any };

export type Directive<P = Props> = {
  (props?: P, ...children: any[]): any;
  ura: string;
};

export type Frame = {
  func: Function;
  states: any[];
  index: number;
  childIndex: number;
  kids: Frame[];
  props?: Props;
  children?: any;
  nodes: Node[];
  execCleanups?: Function[];
  holds?: Function[];
  key?: string | number;
  scope?: string;
};

export type Comp = {
  kind: "comp";
  fn: Function;
  props: Props;
  children: any[];
  key?: string | number;
};

export type Exec = {
  kind: "exec";
  call?: Function;
};

declare global {
  namespace JSX {
    type Element = any;
    interface IntrinsicElements {
      [name: string]: any;
    }
    interface ElementChildrenAttribute {
      children: {};
    }
  }
}

// --- view.ts ---
export const If = Object.freeze({ ura: "if" }) as Directive;
export const Elif = Object.freeze({ ura: "elif" }) as Directive;
export const Else = Object.freeze({ ura: "else" }) as Directive;
export const Loop = Object.freeze({ ura: "loop" }) as Directive;
export const ExecTag = Object.freeze({ ura: "exec" }) as Directive;
export const Server = Object.freeze({ ura: "server" }) as Directive;

const islandHtml = new Map<string, string>();

export function rememberIslands(root: ParentNode | Document | null) {
  islandHtml.clear();
  if (!root || typeof (root as ParentNode).querySelectorAll !== "function") return;
  (root as ParentNode).querySelectorAll("[data-ura-server]").forEach((node) => {
    const id = (node as Element).getAttribute("data-ura-server");
    if (id) islandHtml.set(id, (node as Element).innerHTML);
  });
}

export function islandMarkup(id: string) {
  return islandHtml.get(id);
}

let curr: Frame | null = null;
let conds: { cond: any }[] = [];
let effects: { frame: Frame | null; call: Function }[] = [];
let scopes: string[] = [];
let serverSeq = 0;

function scopeNow() {
  return scopes.join("\0");
}

const dirty = new Set<Frame>();
const frames = new Set<Frame>();
let scheduled = false;
const unmountHooks: ((frame: Frame) => void)[] = [];

export function isComp(value: any): value is Comp {
  return value && value.kind === "comp";
}

export function isExec(value: any): value is Exec {
  return value && value.kind === "exec";
}

function flatten(children: any[], out: any[] = []): any[] {
  for (const child of children) {
    if (child == null || child === false || child === true) continue;
    if (Array.isArray(child)) flatten(child, out);
    else out.push(child);
  }
  return out;
}

export function blankFrame(func: Function): Frame {
  const frame: Frame = {
    func,
    states: [],
    index: 0,
    childIndex: 0,
    kids: [],
    nodes: [],
  };
  frames.add(frame);
  return frame;
}

function liveNode(node: Node): Node | null {
  if (node.isConnected) return node;
  const live = (node as any)._uraLive as Node | undefined;
  return live?.isConnected ? live : null;
}

function markOwners(frame: Frame, nodes: Node[]) {
  frame.nodes = nodes;
  for (const node of nodes) {
    if (node.nodeType === 1 && !(node as any)._uraOwner)
      (node as any)._uraOwner = frame;
  }
}

export function rebindFrames(root: Node) {
  const found = new Map<Frame, Node[]>();
  const visit = (node: Node) => {
    const owner = (node as any)._uraOwner as Frame | undefined;
    if (owner) {
      const list = found.get(owner) || [];
      list.push(node);
      found.set(owner, list);
    }
    node.childNodes.forEach(visit);
  };
  visit(root);
  for (const [frame, nodes] of found) frame.nodes = nodes;
  // Wrapper components (Navbar → Bar, LiveStage → Card) own no host node, so
  // the walk above never sees them. After SSR morph their frame.nodes still
  // point at the discarded client tree; follow _uraLive back to the real DOM.
  for (const frame of frames) {
    if (found.has(frame)) continue;
    const next = frame.nodes.map(liveNode).filter((node): node is Node => !!node);
    if (next.length) frame.nodes = next;
  }
}

export function materialize(value: any): Node[] {
  const items = flatten(Array.isArray(value) ? value : [value]);
  const nodes: Node[] = [];
  for (const item of items) {
    if (
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "bigint"
    ) {
      nodes.push(document.createTextNode(String(item)));
    } else if (isExec(item)) {
      if (item.call && isBrowser()) effects.push({ frame: curr, call: item.call });
    } else if (isComp(item)) {
      nodes.push(...runComp(item));
    } else if (item && typeof item.nodeType === "number") {
      nodes.push(reuse(item));
    }
  }
  return nodes;
}

function runComp(comp: Comp): Node[] {
  const owner = curr;
  const key = comp.key ?? comp.props?.key;
  const scope = scopeNow();
  let frame: Frame;
  if (owner) {
    const i = owner.childIndex++;
    frame = owner.kids[i];
    if (!frame || frame.func !== comp.fn || frame.key !== key || frame.scope !== scope) {
      if (frame) unmountFrame(frame);
      frame = blankFrame(comp.fn);
      owner.kids[i] = frame;
    }
    frame.key = key;
    frame.scope = scope;
  } else {
    frame = blankFrame(comp.fn);
    frame.key = key;
    frame.scope = scope;
  }
  return runFrame(frame, comp.props, comp.children);
}

function runList(list: Function[] | undefined, label: string) {
  if (!list) return;
  for (const fn of list) {
    try {
      fn();
    } catch (error) {
      console.error(label, error);
    }
  }
  list.length = 0;
}

export function hold(frame: Frame, stop: Function) {
  (frame.holds ||= []).push(stop);
}

export function runFrame(frame: Frame, props: any, children: any): Node[] {
  runList(frame.execCleanups, "exec cleanup error:");
  frame.func = frame.func;
  frame.props = props || {};
  frame.children = children;
  frame.index = 0;
  frame.childIndex = 0;
  const prev = curr;
  const prevConds = conds;
  curr = frame;
  conds = [];
  let nodes: Node[] = [];
  try {
    const out = frame.func(frame.props, frame.children);
    nodes = materialize(out);
    for (let i = frame.childIndex; i < frame.kids.length; i++) {
      if (frame.kids[i]) unmountFrame(frame.kids[i]);
    }
    frame.kids.length = frame.childIndex;
  } finally {
    curr = prev;
    conds = prevConds;
  }
  markOwners(frame, nodes);
  return nodes;
}

export function e(tag: Tag, props: any = {}, ...children: any): any {
  props = props || {};
  if (tag === fr) return children;
  if (typeof tag === "function") {
    return {
      kind: "comp",
      fn: tag,
      props,
      children,
      key: props.key,
    } as Comp;
  }

  if (tag === If) {
    conds.push({ cond: props.cond });
    if (props.cond === true) return children;
    return [];
  }
  if (tag === Elif) {
    const last = conds[conds.length - 1];
    if (!last) {
      console.error("Ura.elif must follow a Ura.if/Ura.elif tag");
      return [];
    }
    if (last.cond) return [];
    conds.pop();
    conds.push({ cond: props.cond });
    if (!props.cond) return [];
    return children;
  }
  if (tag === Else) {
    const last = conds[conds.length - 1];
    if (!last) {
      console.error("Ura.else must follow a Ura.if/Ura.elif tag");
      return [];
    }
    conds.pop();
    if (last.cond) return [];
    return children;
  }
  if (tag === ExecTag) {
    return { kind: "exec", call: props.call } as Exec;
  }
  if (tag === Loop) {
    return (props.on || []).flatMap((elem: any, id: number) =>
      (children || []).map((child: any) =>
        typeof child === "function" ? child(elem, id) : child,
      ),
    );
  }
  if (tag === Server) {
    const id = String(props.id || `server-${serverSeq++}`);
    const host = createHost(String(props.as || "div"));
    applyAllProps(host, String(props.as || "div"), {
      ...props,
      "data-ura-server": id,
    });
    const ssr = Boolean((globalThis as any).__URA_SSR__);
    if (ssr) {
      const islands = (globalThis as any).__URA_ISLANDS__ || {};
      const island = islands[id];
      const body = island && typeof island.render === "function" ? island.render() : children;
      appendNodes(host, materialize(body));
      return host;
    }
    const live =
      typeof document !== "undefined"
        ? document.querySelector(`[data-ura-server="${id}"]`)
        : null;
    if (live) return live;
    const html = islandHtml.get(id);
    if (html) host.innerHTML = html;
    return host;
  }

  const keyed = props.key != null;
  if (keyed) scopes.push(String(props.key));
  try {
    const el = createHost(String(tag));
    applyAllProps(el, String(tag), props);
    appendNodes(el, materialize(children));
    return el;
  } finally {
    if (keyed) scopes.pop();
  }
}

export function fr(_props: any = {}, ...children: any) {
  return children;
}

function scheduleRender(frame: Frame) {
  dirty.add(frame);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(flushRenders);
}

function flushRenders() {
  scheduled = false;
  const frames = [...dirty];
  dirty.clear();
  for (const frame of frames) rerender(frame);
  flushEffects();
}

export function rerender(frame: Frame) {
  const live = frame.nodes.map(liveNode).filter((node): node is Node => !!node);
  const parent = live[0]?.parentNode;
  if (!parent) return;
  const anchor = live[live.length - 1]?.nextSibling || null;
  const next = runFrame(frame, frame.props, frame.children);
  const survivors = morphList(parent, live, next, anchor);
  frame.nodes = survivors;
  rebindFrames(parent);
}

export function flushEffects() {
  if (!isBrowser()) {
    effects = [];
    return;
  }
  const jobs = effects;
  effects = [];
  for (const job of jobs) {
    try {
      const stop = job.call?.();
      if (typeof stop === "function" && job.frame) {
        (job.frame.execCleanups ||= []).push(stop);
      }
    } catch (error) {
      console.error("exec error:", error);
    }
  }
}

export function mountNodes(parent: Node, nodes: Node[]) {
  const live = Array.from(parent.childNodes);
  if (live.length) return morphList(parent, live, nodes, null);
  appendNodes(parent, nodes);
  return nodes;
}

export function display(value: any) {
  const root = document.getElementById("root");
  if (!root) return [];
  const nodes = materialize(value);
  const mounted = mountNodes(root, nodes);
  rebindFrames(root);
  flushEffects();
  return mounted;
}

export function currentFrame(): Frame {
  if (!curr) throw new Error("Ura hook called outside a component");
  return curr;
}

export function nextSlot(): { frame: Frame; index: number } {
  const frame = currentFrame();
  const index = frame.index++;
  return { frame, index };
}

export function onFrameUnmount(hook: (frame: Frame) => void) {
  unmountHooks.push(hook);
}

export function unmountFrame(frame: Frame) {
  for (const kid of frame.kids) if (kid) unmountFrame(kid);
  frame.kids = [];
  runList(frame.execCleanups, "exec cleanup error:");
  runList(frame.holds, "cleanup error:");
  for (const hook of unmountHooks) hook(frame);
  frames.delete(frame);
}

export function scheduleFrame(frame: Frame) {
  scheduleRender(frame);
}

export const useState = (
  initValue: any,
): { value: () => any; set: (value: any) => void } => {
  const { frame, index } = nextSlot();
  if (frame.states[index] === undefined) frame.states[index] = initValue;
  const value = () => frame.states[index];
  const set = (next: any) => {
    frame.states[index] = next;
    scheduleRender(frame);
  };
  return { value, set };
};

export function useRef<T>(initial: T): { ref: { current: T } } {
  const { frame, index } = nextSlot();
  if (frame.states[index] === undefined) frame.states[index] = { current: initial };
  return { ref: frame.states[index] };
}

export function resetView() {
  dirty.clear();
  frames.clear();
  scheduled = false;
  effects = [];
  curr = null;
  conds = [];
  scopes = [];
  serverSeq = 0;
}

// --- context.ts ---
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

// --- store.ts ---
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
