import { extractAllSelectors } from './selectorExtractor';
import { ElementSelector } from './types';

type ElementPickerConfig = {
  readonly onSelect: (selector: ElementSelector) => void;
  readonly onCancel: () => void;
};

const OVERLAY_ID = 'awt-picker-overlay';
const HIGHLIGHT_ID = 'awt-picker-highlight';

export class ElementPicker {
  private config: ElementPickerConfig;
  private overlay: HTMLDivElement | null = null;
  private highlight: HTMLDivElement | null = null;
  private hoveredElement: Element | null = null;

  constructor(config: ElementPickerConfig) {
    this.config = config;
  }

  activate(): void {
    this.createOverlay();
    this.createHighlight();
    this.attachEventListeners();
  }

  deactivate(): void {
    this.detachEventListeners();
    this.removeHighlight();
    this.removeOverlay();
    this.hoveredElement = null;
  }

  private createOverlay(): void {
    this.overlay = document.createElement('div');
    this.overlay.id = OVERLAY_ID;
    this.overlay.style.cssText = `
      position: fixed;
      top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.15);
      z-index: 999999;
      cursor: crosshair;
    `;
    document.body.appendChild(this.overlay);
  }

  private removeOverlay(): void {
    this.overlay?.remove();
    this.overlay = null;
  }

  private createHighlight(): void {
    this.highlight = document.createElement('div');
    this.highlight.id = HIGHLIGHT_ID;
    this.highlight.style.cssText = `
      position: absolute;
      border: 2px solid #3b82f6;
      background: rgba(59, 130, 246, 0.1);
      pointer-events: none;
      z-index: 1000000;
      display: none;
    `;
    document.body.appendChild(this.highlight);
  }

  private removeHighlight(): void {
    this.highlight?.remove();
    this.highlight = null;
  }

  private attachEventListeners(): void {
    if (!this.overlay) {
      return;
    }
    // mousemove on overlay works for all elements — use it to track hovered element
    this.overlay.addEventListener('mousemove', this.handleMouseMove);
    // Listen for click/pointerdown on overlay for interactive elements
    this.overlay.addEventListener('pointerdown', this.handleSelect);
    // Also listen on document capture phase as fallback for non-interactive elements
    document.addEventListener('mousedown', this.handleSelect, { capture: true });
    document.addEventListener('keydown', this.handleEscape, { capture: true });
  }

  private detachEventListeners(): void {
    this.overlay?.removeEventListener('mousemove', this.handleMouseMove);
    this.overlay?.removeEventListener('pointerdown', this.handleSelect);
    document.removeEventListener('mousedown', this.handleSelect, { capture: true });
    document.removeEventListener('keydown', this.handleEscape, { capture: true });
  }

  private getElementAtPoint(clientX: number, clientY: number): Element | null {
    if (!this.overlay) {
      return null;
    }

    this.overlay.style.pointerEvents = 'none';
    const target = document.elementFromPoint(clientX, clientY);
    this.overlay.style.pointerEvents = 'auto';

    if (!target || target.id === OVERLAY_ID || target.id === HIGHLIGHT_ID) {
      return null;
    }

    return target;
  }

  private handleMouseMove = (event: MouseEvent): void => {
    const target = this.getElementAtPoint(event.clientX, event.clientY);

    if (!target) {
      this.hoveredElement = null;
      this.hideHighlight();
      return;
    }

    this.hoveredElement = target;
    this.highlightElement(target);
  };

  private handleSelect = (event: MouseEvent | PointerEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    // Use the hovered element tracked by mousemove (works for ALL elements)
    // Fall back to elementFromPoint if mousemove hasn't fired yet
    const target = this.hoveredElement ?? this.getElementAtPoint(event.clientX, event.clientY);

    if (!target) {
      return;
    }

    const selector = extractAllSelectors(target);
    this.deactivate();
    this.config.onSelect(selector);
  };

  private handleEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.deactivate();
      this.config.onCancel();
    }
  };

  private highlightElement(element: Element): void {
    if (!this.highlight) {
      return;
    }

    const rect = element.getBoundingClientRect();
    this.highlight.style.top = `${rect.top + window.scrollY}px`;
    this.highlight.style.left = `${rect.left + window.scrollX}px`;
    this.highlight.style.width = `${rect.width}px`;
    this.highlight.style.height = `${rect.height}px`;
    this.highlight.style.display = 'block';
  }

  private hideHighlight(): void {
    if (this.highlight) {
      this.highlight.style.display = 'none';
    }
  }
}
