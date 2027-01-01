

// --- utils.ts ---
export function loadCSS(filename: string): void {
  if (typeof document === "undefined") return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = filename;
  document.head.appendChild(link);
}

export function deepEqual(a: any, b: any): boolean {
  if (a !== a && b !== b) return true; // NaN is the only value not equal to itself
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a !== typeof b) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  if (a instanceof RegExp && b instanceof RegExp)
    return a.toString() === b.toString();
  if (typeof a === "function" && typeof b === "function")
    return a.toString() === b.toString();
  if (typeof a === "object" && typeof b === "object") {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!keysB.includes(key) || !deepEqual(a[key], b[key])) return false;
    }
    return true;
  }
  return false;
}

export const svgElements = new Set<string>([
  // structure
  "svg",
  "g",
  "defs",
  "symbol",
  "use",
  "switch",
  "view",
  "foreignObject",
  "desc",
  "metadata",
  // shapes
  "path",
  "circle",
  "rect",
  "line",
  "polyline",
  "polygon",
  "ellipse",
  // text
  "text",
  "tspan",
  "textPath",
  // images / misc
  "image",
  "marker",
  "pattern",
  "clipPath",
  "mask",
  // gradients
  "linearGradient",
  "radialGradient",
  "stop",
  // filters
  "filter",
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence",
  // animation
  "animate",
  "animateMotion",
  "animateTransform",
  "set",
  "mpath",
]);

// --- dom.ts ---
export const SVG_NS = "http://www.w3.org/2000/svg";

const held = new WeakMap<Node, PropsBag>();

type PropsBag = { [key: string]: any };

export function isBrowser() {
  return typeof window !== "undefined" && !(globalThis as any).__URA_SSR__;
}

export function propsOf(node: Node): PropsBag {
  return held.get(node) || {};
}

export function liveProps(node: Node): PropsBag {
  const known = held.get(node);
  if (known) return known;
  if (node.nodeType !== 1) return {};
  return propsFromDom(node as Element);
}

function propsFromDom(dom: Element): PropsBag {
  const props: PropsBag = {};
  for (const attr of Array.from(dom.attributes)) {
    if (attr.name === "class") props.className = attr.value;
    else if (attr.name === "for") props.htmlFor = attr.value;
    else if (attr.name === "style") props.style = attr.value;
    else props[attr.name] = attr.value;
  }
  const host = dom as any;
  if (host.value !== undefined) props.value = host.value;
  if (host.checked !== undefined) props.checked = host.checked;
  return props;
}

export function setProps(node: Node, props: PropsBag) {
  held.set(node, props);
}

export function addListener(dom: any, key: string, fn: any) {
  const ev = key.slice(2).toLowerCase();
  if (ev === "hover") {
    dom.addEventListener("mouseover", fn);
    dom.addEventListener("mouseout", fn);
  } else dom.addEventListener(ev, fn);
}

export function removeListener(dom: any, key: string, fn: any) {
  const ev = key.slice(2).toLowerCase();
  if (ev === "hover") {
    dom.removeEventListener("mouseover", fn);
    dom.removeEventListener("mouseout", fn);
  } else dom.removeEventListener(ev, fn);
}

export function applyStyle(dom: any, style: any) {
  if (!style) {
    dom.style.cssText = "";
    return;
  }
  dom.style.cssText = Object.keys(style)
    .map((p) => {
      const k = p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
      return `${k}:${style[p]}`;
    })
    .join(";");
}

function attrKey(key: string) {
  if (key === "className") return "class";
  if (key === "htmlFor") return "for";
  return key;
}

function asAttribute(tag: string, key: string) {
  return (
    svgElements.has(tag) ||
    key.startsWith("aria-") ||
    key.startsWith("data-") ||
    key === "role"
  );
}

export function setAttr(dom: any, tag: string, key: string, value: any) {
  if (key === "class") key = "className";
  if (asAttribute(tag, key)) {
    const name = attrKey(key);
    if (value == null || value === false) dom.removeAttribute(name);
    else dom.setAttribute(name, value === true ? "" : String(value));
  } else {
    if ((key === "value" || key === "checked") && dom[key] === value) return;
    if (value == null || value === false) {
      if (key === "value" || key === "checked") dom[key] = key === "checked" ? false : "";
      else if (dom[key] !== undefined) dom[key] = "";
      else dom.removeAttribute?.(attrKey(key));
      return;
    }
    dom[key] = value;
  }
}

export function applyAllProps(dom: any, tag: string, props: PropsBag) {
  setProps(dom, props);
  if (props.key != null) (dom as any)._uraKey = props.key;
  for (const key of Object.keys(props)) {
    if (key === "key") continue;
    if (key.startsWith("on")) {
      if (isBrowser()) addListener(dom, key, props[key]);
    } else if (key === "style") applyStyle(dom, props[key]);
    else setAttr(dom, tag, key, props[key]);
  }
}

export function patchHostProps(
  dom: any,
  tag: string,
  oldProps: PropsBag,
  newProps: PropsBag,
) {
  for (const key of Object.keys(oldProps)) {
    if (key === "key" || key in newProps) continue;
    if (key.startsWith("on")) {
      if (isBrowser()) removeListener(dom, key, oldProps[key]);
    } else if (key === "style") applyStyle(dom, null);
    else if (asAttribute(tag, key)) dom.removeAttribute(attrKey(key));
    else if (dom[key] !== undefined) dom[key] = key === "checked" ? false : "";
    else dom.removeAttribute?.(attrKey(key));
  }

  for (const key of Object.keys(newProps)) {
    if (key === "key") continue;
    const ov = oldProps[key];
    const nv = newProps[key];
    if (key.startsWith("on")) {
      if (ov !== nv && isBrowser()) {
        if (ov) removeListener(dom, key, ov);
        if (nv) addListener(dom, key, nv);
      } else if (isBrowser() && nv && !ov) {
        addListener(dom, key, nv);
      }
    } else if (key === "style") {
      if (!deepEqual(ov, nv)) applyStyle(dom, nv);
    } else if (ov !== nv) {
      setAttr(dom, tag, key, nv);
    }
  }
  setProps(dom, newProps);
  if (newProps.key != null) (dom as any)._uraKey = newProps.key;
  else delete (dom as any)._uraKey;
}

export function createHost(tag: string) {
  if (svgElements.has(tag)) return document.createElementNS(SVG_NS, tag);
  return document.createElement(tag);
}

function nodeKey(node: Node) {
  return node.nodeType === 1 ? (node as any)._uraKey : undefined;
}

function keysMatch(a: Node, b: Node) {
  const ka = nodeKey(a);
  const kb = nodeKey(b);
  if (ka == null || kb == null) return true;
  return ka === kb;
}

function sameKind(a: Node, b: Node) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType === 3) return true;
  if (a.nodeType === 1)
    return (
      (a as Element).localName === (b as Element).localName && keysMatch(a, b)
    );
  return false;
}

// A component that re-renders on its own gets its children as the nodes its
// parent built last time. After the parent's morph those built nodes are
// detached copies: the morph kept the live nodes and only patched them. Morphing
// the live DOM against the copies again would undo whatever happened to the
// live nodes since, like an editor an exec mounted or a class added later.
//
//     morphNode(live, built)   built._uraLive = live
//     reuse(built)             a marker that stands for the live node
//     pair / settle            put the live node where the marker is
//
// reuse() is called by materialize for every DOM node passed in as a child.
const markers = new Set<Node>();

export function reuse(node: Node): Node {
  const live = (node as any)._uraLive as Node | undefined;
  if (!live || live === node || !live.isConnected) return node;
  const mark = document.createComment("");
  (mark as any)._uraUse = live;
  markers.add(mark);
  return mark;
}

function liveOf(node: Node): Node | undefined {
  return (node as any)._uraUse;
}

// Put the live nodes back where their markers sit inside a new subtree.
function settle(node: Node): Node {
  const live = liveOf(node);
  if (live) {
    markers.delete(node);
    return live;
  }
  if (!markers.size || node.nodeType !== 1) return node;
  for (const mark of [...markers]) {
    if (!node.contains(mark)) continue;
    mark.parentNode?.replaceChild(liveOf(mark) as Node, mark);
    markers.delete(mark);
  }
  return node;
}

function morphNode(oldN: Node, newN: Node): Node {
  if (!sameKind(oldN, newN)) {
    const fresh = settle(newN);
    oldN.parentNode?.replaceChild(fresh, oldN);
    return fresh;
  }
  (newN as any)._uraLive = oldN;
  if (oldN.nodeType === 3) {
    if (oldN.nodeValue !== newN.nodeValue) oldN.nodeValue = newN.nodeValue;
    return oldN;
  }
  const oldEl = oldN as Element;
  const newEl = newN as Element;
  patchHostProps(
    oldEl,
    oldEl.localName,
    liveProps(oldEl),
    propsOf(newEl),
  );
  morphChildren(oldEl, newEl);
  (oldEl as any)._uraOwner = (newEl as any)._uraOwner;
  if ((newEl as any)._uraKey != null) (oldEl as any)._uraKey = (newEl as any)._uraKey;
  else delete (oldEl as any)._uraKey;
  return oldEl;
}

// Match each new node to an old one and morph it. A marker from reuse() takes
// its live node as is; those live nodes are reserved first so no other new
// node morphs them.
function pair(oldKids: Node[], newKids: Node[]) {
  const used = new Set<Node>();
  for (const neu of newKids) {
    const live = liveOf(neu);
    if (live) used.add(live);
  }
  const next: Node[] = [];

  for (let i = 0; i < newKids.length; i++) {
    const neu = newKids[i];
    const live = liveOf(neu);
    if (live) {
      markers.delete(neu);
      next.push(live);
      continue;
    }
    const key = nodeKey(neu);
    let match: Node | undefined;
    if (key != null) {
      match = oldKids.find(
        (old) => !used.has(old) && nodeKey(old) === key && sameKind(old, neu),
      );
    }
    if (!match) {
      const cand = oldKids[i];
      if (cand && !used.has(cand) && sameKind(cand, neu)) match = cand;
    }
    if (!match) {
      match = oldKids.find((old) => !used.has(old) && sameKind(old, neu));
    }
    if (match) {
      used.add(match);
      next.push(morphNode(match, neu));
    } else next.push(settle(neu));
  }
  return { next, used };
}

function morphChildren(oldParent: Node, newParent: Node) {
  const oldKids = Array.from(oldParent.childNodes);
  const newKids = Array.from(newParent.childNodes);
  const { next, used } = pair(oldKids, newKids);

  for (const old of oldKids) if (!used.has(old) && old.parentNode === oldParent) oldParent.removeChild(old);

  let ref: Node | null = null;
  for (let i = next.length - 1; i >= 0; i--) {
    const node = next[i];
    if (node.parentNode !== oldParent || node.nextSibling !== ref)
      oldParent.insertBefore(node, ref);
    ref = node;
  }
}

export function morphList(
  parent: Node,
  oldNodes: Node[],
  newNodes: Node[],
  anchor: Node | null = null,
): Node[] {
  const oldKids = oldNodes.filter((n) => n.parentNode === parent);
  const { next, used } = pair(oldKids, newNodes);

  for (const old of oldKids) if (!used.has(old)) old.parentNode?.removeChild(old);
  markers.clear();

  let ref: Node | null = anchor;
  for (let i = next.length - 1; i >= 0; i--) {
    const node = next[i];
    if (node.parentNode !== parent || node.nextSibling !== ref)
      parent.insertBefore(node, ref);
    ref = node;
  }
  return next;
}

export function appendNodes(parent: Node, nodes: Node[]) {
  for (const node of nodes) parent.appendChild(node);
}
