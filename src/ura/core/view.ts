import { Comp, Exec, Frame, Tag } from "./types.js";
import {
  appendNodes,
  applyAllProps,
  createHost,
  isBrowser,
  morphList,
  reuse,
} from "./dom.js";

let curr: Frame | null = null;
let conds: { cond: any }[] = [];
let effects: { frame: Frame | null; call: Function }[] = [];
let scopes: string[] = [];

function scopeNow() {
  return scopes.join("\0");
}

const dirty = new Set<Frame>();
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
  return {
    func,
    states: [],
    index: 0,
    childIndex: 0,
    kids: [],
    nodes: [],
  };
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

  if (tag === "ura-if") {
    conds.push({ cond: props.cond });
    if (props.cond === true) return children;
    return [];
  }
  if (tag === "ura-elif") {
    const last = conds[conds.length - 1];
    if (!last) {
      console.error("ura-elif must follow a ura-if/ura-elif tag");
      return [];
    }
    if (last.cond) return [];
    conds.pop();
    conds.push({ cond: props.cond });
    if (!props.cond) return [];
    return children;
  }
  if (tag === "ura-else") {
    const last = conds[conds.length - 1];
    if (!last) {
      console.error("ura-else must follow a ura-if/ura-elif tag");
      return [];
    }
    conds.pop();
    if (last.cond) return [];
    return children;
  }
  if (tag === "exec") {
    return { kind: "exec", call: props.call } as Exec;
  }
  if (tag === "ura-loop") {
    return (props.on || []).flatMap((elem: any, id: number) =>
      (children || []).map((child: any) =>
        typeof child === "function" ? child(elem, id) : child,
      ),
    );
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
  const live = frame.nodes.filter((node) => node.parentNode);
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

export function resetView() {
  dirty.clear();
  scheduled = false;
  effects = [];
  curr = null;
  conds = [];
  scopes = [];
}
