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
let effects: Function[] = [];

const dirty = new Set<Frame>();
let scheduled = false;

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
      if (item.call && isBrowser()) effects.push(item.call);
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
  let frame: Frame;
  if (owner) {
    const i = owner.childIndex++;
    frame = owner.kids[i];
    if (!frame || frame.func !== comp.fn) {
      frame = blankFrame(comp.fn);
      owner.kids[i] = frame;
    }
  } else {
    frame = blankFrame(comp.fn);
  }
  return runFrame(frame, comp.props, comp.children);
}

export function runFrame(frame: Frame, props: any, children: any): Node[] {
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

  const el = createHost(String(tag));
  applyAllProps(el, String(tag), props);
  appendNodes(el, materialize(children));
  return el;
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
  const fx = effects;
  effects = [];
  for (const fn of fx) {
    try {
      fn?.();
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

export const State = (initValue: any): [() => any, (value: any) => void] => {
  const frame = curr as Frame;
  const index = frame.index;
  if (frame.states[index] === undefined) frame.states[index] = initValue;
  const getter = () => frame.states[index];
  const setter = (value: any) => {
    frame.states[index] = value;
    scheduleRender(frame);
  };
  frame.index++;
  return [getter, setter];
};

export function resetView() {
  dirty.clear();
  scheduled = false;
  effects = [];
  curr = null;
  conds = [];
}
