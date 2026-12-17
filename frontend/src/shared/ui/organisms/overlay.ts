const overlayStack: string[] = [];

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(", ");

function isHTMLElement(node: unknown): node is HTMLElement {
  return typeof HTMLElement !== "undefined" && node instanceof HTMLElement;
}

function isElementVisible(element: HTMLElement): boolean {
  if (element.hidden || element.getAttribute("aria-hidden") === "true") {
    return false;
  }
  return element.closest("[hidden]") === null;
}

export function pushOverlay(id: string): () => void {
  const existingIndex = overlayStack.indexOf(id);
  if (existingIndex !== -1) {
    overlayStack.splice(existingIndex, 1);
  }
  overlayStack.push(id);

  return () => {
    const index = overlayStack.indexOf(id);
    if (index !== -1) {
      overlayStack.splice(index, 1);
    }
  };
}

export function isTopOverlay(id: string): boolean {
  return overlayStack.at(-1) === id;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (node): node is HTMLElement =>
      isHTMLElement(node) && isElementVisible(node),
  );
}

export function trapFocusInContainer(
  container: HTMLElement,
  event: KeyboardEvent,
): void {
  if (event.key !== "Tab") {
    return;
  }

  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }

  const first = focusables[0];
  const last = focusables.at(-1);
  if (!first || !last) {
    return;
  }

  const active = document.activeElement;
  const isInside = active !== null && container.contains(active);

  if (event.shiftKey) {
    if (!isInside || active === first) {
      event.preventDefault();
      last.focus();
    }
    return;
  }

  if (!isInside || active === last) {
    event.preventDefault();
    first.focus();
  }
}

export function captureActiveElement(): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  return isHTMLElement(document.activeElement) ? document.activeElement : null;
}

export function restoreFocus(element: HTMLElement | null): void {
  if (element?.isConnected) {
    element.focus();
  }
}
