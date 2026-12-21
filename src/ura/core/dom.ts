import { deepEqual, svgElements } from "./utils.js";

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

function morphNode(oldN: Node, newN: Node): Node {
  if (!sameKind(oldN, newN)) {
    oldN.parentNode?.replaceChild(newN, oldN);
    return newN;
  }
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

function morphChildren(oldParent: Node, newParent: Node) {
  const oldKids = Array.from(oldParent.childNodes);
  const newKids = Array.from(newParent.childNodes);
  const used = new Set<Node>();
  const next: Node[] = [];

  for (let i = 0; i < newKids.length; i++) {
    const neu = newKids[i];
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
    } else next.push(neu);
  }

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
  const used = new Set<Node>();
  const next: Node[] = [];

  for (let i = 0; i < newNodes.length; i++) {
    const neu = newNodes[i];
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
    } else next.push(neu);
  }

  for (const old of oldKids) if (!used.has(old)) old.parentNode?.removeChild(old);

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
