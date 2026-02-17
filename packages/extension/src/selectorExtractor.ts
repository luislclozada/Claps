import { ElementSelector } from './types';

export function extractAllSelectors(element: Element): ElementSelector {
  return {
    dataTestId: getDataTestId(element),
    dataTest: getDataTest(element),
    id: getElementId(element),
    ariaRole: getAriaRole(element),
    ariaText: getAriaText(element),
    xpathRelative: getRelativeXPath(element),
    xpathAbsolute: getAbsoluteXPath(element),
  };
}

export function getDataTestId(element: Element): string | undefined {
  const value = element.getAttribute('data-testid');
  return value ? value : undefined;
}

export function getDataTest(element: Element): string | undefined {
  const value = element.getAttribute('data-test');
  return value ? value : undefined;
}

export function getElementId(element: Element): string | undefined {
  const id = element.getAttribute('id');
  return id ? id : undefined;
}

export function getAriaRole(element: Element): string | undefined {
  const role = element.getAttribute('role');
  if (role) {
    return role;
  }

  const implicitRole = getImplicitAriaRole(element);
  return implicitRole ? implicitRole : undefined;
}

export function getAriaText(element: Element): string | undefined {
  const label = element.getAttribute('aria-label');
  if (label) {
    return label;
  }

  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const labelElement = document.getElementById(labelledBy);
    if (labelElement?.textContent) {
      return normalizeText(labelElement.textContent);
    }
  }

  if (element.textContent) {
    const text = normalizeText(element.textContent);
    if (text.length > 0 && text.length <= 100) {
      return text;
    }
  }

  return undefined;
}

export function getRelativeXPath(element: Element): string {
  const nearestAncestorWithId = findNearestAncestorWithId(element);

  if (nearestAncestorWithId) {
    const pathFromAncestor = buildXPathFromAncestor(element, nearestAncestorWithId);
    const ancestorId = nearestAncestorWithId.getAttribute('id');
    return `//*[@id="${ancestorId}"]${pathFromAncestor}`;
  }

  return getAbsoluteXPath(element);
}

export function getAbsoluteXPath(element: Element): string {
  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    const index = getElementIndex(current);
    const tagName = current.tagName.toLowerCase();
    segments.unshift(`${tagName}[${index}]`);
    current = current.parentElement;
  }

  return '/' + segments.join('/');
}

function getImplicitAriaRole(element: Element): string | undefined {
  const tagName = element.tagName.toLowerCase();

  if (tagName === 'input') {
    return getInputRole(element as HTMLInputElement);
  }

  const implicitRoles: Record<string, string> = {
    button: 'button',
    a: 'link',
    textarea: 'textbox',
    select: 'combobox',
    nav: 'navigation',
    main: 'main',
    header: 'banner',
    footer: 'contentinfo',
    aside: 'complementary',
    h1: 'heading',
    h2: 'heading',
    h3: 'heading',
    h4: 'heading',
    h5: 'heading',
    h6: 'heading',
  };

  return implicitRoles[tagName];
}

function getInputRole(input: HTMLInputElement): string {
  const type = input.type.toLowerCase();
  const inputRoles: Record<string, string> = {
    button: 'button',
    checkbox: 'checkbox',
    radio: 'radio',
    range: 'slider',
    text: 'textbox',
    email: 'textbox',
    password: 'textbox',
    search: 'searchbox',
    tel: 'textbox',
    url: 'textbox',
  };

  return inputRoles[type] || 'textbox';
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function findNearestAncestorWithId(element: Element): Element | null {
  let current = element.parentElement;

  while (current) {
    if (current.getAttribute('id')) {
      return current;
    }
    current = current.parentElement;
  }

  return null;
}

function buildXPathFromAncestor(element: Element, ancestor: Element): string {
  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current !== ancestor) {
    const index = getElementIndex(current);
    const tagName = current.tagName.toLowerCase();
    segments.unshift(`${tagName}[${index}]`);
    current = current.parentElement;
  }

  return segments.length > 0 ? '/' + segments.join('/') : '';
}

function getElementIndex(element: Element): number {
  const parent = element.parentElement;
  if (!parent) {
    return 1;
  }

  const siblings = Array.from(parent.children).filter(
    (child) => child.tagName === element.tagName
  );

  return siblings.indexOf(element) + 1;
}
