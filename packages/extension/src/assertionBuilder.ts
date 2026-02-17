import { extractAllSelectors } from './selectorExtractor';
import { Assertion, TextMatchMode } from './types';

type AssertionResult = {
  readonly assertion: Assertion;
};

type AssertionBuilderConfig = {
  readonly onComplete: (result: AssertionResult) => void;
  readonly onCancel: () => void;
};

const HOST_ID = 'awt-assertion-host';
const HIGHLIGHT_ID = 'awt-assertion-highlight';

export class AssertionBuilder {
  private config: AssertionBuilderConfig;
  private host: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private highlight: HTMLDivElement | null = null;
  private selectedElement: Element | null = null;

  constructor(config: AssertionBuilderConfig) {
    this.config = config;
  }

  activate(): void {
    this.createOverlay();
    this.createHighlight();
    this.attachEventListeners();
  }

  deactivate(): void {
    this.removeOverlay();
    this.removeHighlight();
    this.detachEventListeners();
  }

  private createOverlay(): void {
    this.host = document.createElement('div');
    this.host.id = HOST_ID;
    this.host.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      z-index: 999999;
      pointer-events: none;
    `;
    // Visual overlay inside shadow DOM
    this.shadow = this.host.attachShadow({ mode: 'closed' });
    this.shadow.innerHTML = `
      <div style="
        position: fixed;
        top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.3);
        cursor: crosshair;
        pointer-events: none;
      "></div>
    `;
    document.body.appendChild(this.host);
  }

  private removeOverlay(): void {
    this.host?.remove();
    this.host = null;
    this.shadow = null;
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
    document.addEventListener('mousemove', this.handleMouseMove, { capture: true });
    document.addEventListener('click', this.handleClick, { capture: true });
    document.addEventListener('keydown', this.handleEscape, { capture: true });
  }

  private detachEventListeners(): void {
    document.removeEventListener('mousemove', this.handleMouseMove, { capture: true });
    document.removeEventListener('click', this.handleClick, { capture: true });
    document.removeEventListener('keydown', this.handleEscape, { capture: true });
  }

  private handleMouseMove = (event: MouseEvent): void => {
    const target = document.elementFromPoint(event.clientX, event.clientY);

    if (!target || target.id === HOST_ID || target.id === HIGHLIGHT_ID) {
      this.hideHighlight();
      return;
    }

    this.highlightElement(target);
  };

  private handleClick = (event: MouseEvent): void => {
    const target = document.elementFromPoint(event.clientX, event.clientY);

    if (!target || target.id === HOST_ID || target.id === HIGHLIGHT_ID) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    this.selectedElement = target;
    this.showAssertionDialog();
  };

  private handleEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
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

  private showAssertionDialog(): void {
    this.removeHighlight();
    this.detachEventListeners();

    // Replace the overlay with a backdrop + dialog inside Shadow DOM
    if (this.host && this.shadow) {
      this.host.style.pointerEvents = 'auto';
      this.shadow.innerHTML = '';
    } else {
      this.host = document.createElement('div');
      this.host.id = HOST_ID;
      this.host.style.cssText = `
        position: fixed;
        top: 0; left: 0; width: 100%; height: 100%;
        z-index: 999999;
        pointer-events: auto;
      `;
      this.shadow = this.host.attachShadow({ mode: 'closed' });
      document.body.appendChild(this.host);
    }

    this.shadow.innerHTML = `
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        .backdrop {
          position: fixed;
          top: 0; left: 0; width: 100%; height: 100%;
          background: rgba(0,0,0,0.5);
        }
        .dialog {
          position: fixed;
          top: 50%; left: 50%;
          transform: translate(-50%, -50%);
          background: white;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          padding: 24px;
          min-width: 400px;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          color: #1f2937;
        }
        h3 { font-size: 18px; font-weight: 600; margin-bottom: 16px; }
        label { display: block; margin-bottom: 8px; font-size: 14px; font-weight: 500; color: #374151; }
        select, input[type="text"] {
          width: 100%; padding: 8px;
          border: 1px solid #d1d5db; border-radius: 4px;
          font-size: 14px; margin-bottom: 16px;
          background: white; color: #1f2937;
        }
        .text-options { display: none; }
        .text-options.visible { display: block; }
        .button-row { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
        button {
          padding: 8px 16px; border-radius: 4px;
          font-size: 14px; font-weight: 500; cursor: pointer;
        }
        .btn-cancel { border: 1px solid #d1d5db; background: white; color: #374151; }
        .btn-cancel:hover { background: #f3f4f6; }
        .btn-confirm { border: none; background: #3b82f6; color: white; }
        .btn-confirm:hover { background: #2563eb; }
      </style>
      <div class="backdrop"></div>
      <div class="dialog">
        <h3>Add Assertion</h3>
        <label>Assertion Type</label>
        <select class="type-select">
          <option value="element-exists">Element Exists</option>
          <option value="text-matches">Text Matches</option>
        </select>
        <div class="text-options">
          <label>Text</label>
          <input type="text" class="text-input" />
          <label>Match Mode</label>
          <select class="mode-select">
            <option value="contains">Contains</option>
            <option value="equals">Equals</option>
            <option value="regex">Regex</option>
          </select>
        </div>
        <div class="button-row">
          <button class="btn-cancel">Cancel</button>
          <button class="btn-confirm">Confirm</button>
        </div>
      </div>
    `;

    const typeSelect = this.shadow.querySelector('.type-select') as HTMLSelectElement;
    const textOptions = this.shadow.querySelector('.text-options') as HTMLDivElement;
    const cancelBtn = this.shadow.querySelector('.btn-cancel') as HTMLButtonElement;
    const confirmBtn = this.shadow.querySelector('.btn-confirm') as HTMLButtonElement;

    typeSelect.addEventListener('change', () => {
      textOptions.classList.toggle('visible', typeSelect.value === 'text-matches');
    });

    cancelBtn.addEventListener('click', () => this.cancel());
    confirmBtn.addEventListener('click', () => this.confirmDialog());
  }

  private confirmDialog(): void {
    if (!this.selectedElement || !this.shadow) {
      return;
    }

    const typeSelect = this.shadow.querySelector('.type-select') as HTMLSelectElement;
    const textInput = this.shadow.querySelector('.text-input') as HTMLInputElement;
    const modeSelect = this.shadow.querySelector('.mode-select') as HTMLSelectElement;

    const selector = extractAllSelectors(this.selectedElement);
    const assertionType = typeSelect.value;

    let assertion: Assertion;

    if (assertionType === 'element-exists') {
      assertion = {
        type: 'element-exists',
        selector,
      };
    } else {
      assertion = {
        type: 'text-matches',
        selector,
        text: textInput.value,
        mode: modeSelect.value as TextMatchMode,
      };
    }

    this.config.onComplete({ assertion });
    this.deactivate();
  }

  private cancel(): void {
    this.config.onCancel();
    this.deactivate();
  }
}
