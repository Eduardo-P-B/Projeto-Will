export function clearElement(element: HTMLElement): void {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

export function showAlert(
  container: HTMLElement,
  message: string,
  variant: 'danger' | 'success' | 'warning' | 'info' = 'danger',
): void {
  clearElement(container);
  const alert = createElement('div', `alert alert-${variant} mb-0`, message);
  alert.setAttribute('role', variant === 'danger' || variant === 'warning' ? 'alert' : 'status');
  alert.setAttribute('aria-live', 'polite');
  container.append(alert);
}
