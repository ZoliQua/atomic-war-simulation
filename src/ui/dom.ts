/** Tiny DOM helpers for the vanilla UI. */

type Child = Node | string | null | undefined | false;

/** Creates an element with a class list, attributes and children. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  attrs?: Record<string, string>,
  children?: Child[],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (children) for (const c of children) if (c) el.append(c);
  return el;
}

/**
 * A text node target that only touches the DOM when its string changes, so per-frame updates
 * with an unchanged value cost a string compare.
 */
export class TextSlot {
  private last: string | null = null;

  constructor(readonly el: HTMLElement) {}

  set(text: string): void {
    if (text === this.last) return;
    this.last = text;
    this.el.textContent = text;
  }

  /** Forget the cached value (e.g. after a locale change) so the next `set` writes. */
  invalidate(): void {
    this.last = null;
  }
}

/** Sets an attribute only when its value changes. */
export function setAttr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
