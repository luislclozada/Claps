import { extractAllSelectors } from './selectorExtractor';
import { RecordedStep } from './types';
import { AddStepMessage, ElementSelectedMessage, ContentMessage } from './messages';
import { ElementPicker } from './elementPicker';

const AWT_INITIALIZED = '__awt_recorder_initialized__';

class InteractionRecorder {
  private isRecording = false;
  private lastNavigationUrl = window.location.href;
  private assertionMode = false;
  private elementPicker: ElementPicker | null = null;

  initialize(): void {
    this.setupEventListeners();
    this.listenForMessages();
    this.checkRecordingState();
  }

  private setupEventListeners(): void {
    document.addEventListener('click', this.handleClick, { capture: true, passive: true });
    document.addEventListener('input', this.handleInput, { capture: true, passive: true });
    document.addEventListener('change', this.handleChange, { capture: true, passive: true });
    document.addEventListener('keydown', this.handleKeydown, { capture: true, passive: true });

    setInterval(() => this.checkNavigation(), 500);
  }

  private handleClick = (event: Event): void => {
    if (!this.isRecording || this.assertionMode) {
      return;
    }

    const target = event.target as Element;
    if (!this.isInteractiveElement(target)) {
      return;
    }

    const selector = extractAllSelectors(target);
    const description = this.buildClickDescription(target);

    const step: RecordedStep = {
      action: 'click',
      selector,
      description,
      timestamp: Date.now(),
    };

    this.recordStep(step);
  };

  private handleInput = (event: Event): void => {
    if (!this.isRecording || this.assertionMode) {
      return;
    }

    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    if (!this.isTextInputElement(target)) {
      return;
    }

    const selector = extractAllSelectors(target);
    const text = target.value;
    const description = this.buildTypeDescription(target);

    const step: RecordedStep = {
      action: 'type',
      selector,
      text,
      description,
      timestamp: Date.now(),
    };

    this.recordStep(step);
  };

  private handleChange = (event: Event): void => {
    if (!this.isRecording || this.assertionMode) {
      return;
    }

    const target = event.target;

    if (!target || !(target instanceof HTMLElement)) {
      return;
    }

    if (target.tagName.toLowerCase() === 'select') {
      const selector = extractAllSelectors(target);
      const description = this.buildChangeDescription(target as HTMLSelectElement);

      const step: RecordedStep = {
        action: 'click',
        selector,
        description,
        timestamp: Date.now(),
      };

      this.recordStep(step);
    }
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    if (!this.isRecording || this.assertionMode) {
      return;
    }

    const specialKeys = [
      'Enter',
      'Tab',
      'Escape',
      'Backspace',
      'Delete',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ];

    if (!specialKeys.includes(event.key)) {
      return;
    }

    const step: RecordedStep = {
      action: 'keypress',
      key: event.key,
      description: `Press ${event.key}`,
      timestamp: Date.now(),
    };

    this.recordStep(step);
  };

  private checkNavigation(): void {
    if (!this.isRecording) {
      return;
    }

    const currentUrl = window.location.href;
    if (currentUrl !== this.lastNavigationUrl) {
      const step: RecordedStep = {
        action: 'navigate',
        url: currentUrl,
        description: `Navigate to ${currentUrl}`,
        timestamp: Date.now(),
      };

      this.recordStep(step);
      this.lastNavigationUrl = currentUrl;
    }
  }

  private recordStep(step: RecordedStep): void {
    const message: AddStepMessage = {
      type: 'ADD_STEP',
      step,
    };

    this.safeSendMessage(message);
  }

  private safeSendMessage(message: unknown): void {
    try {
      chrome.runtime.sendMessage(message).catch((error) => {
        if (String(error).includes('Extension context invalidated')) {
          this.destroy();
          return;
        }
        console.error('[AWT Recorder] Message send failed:', error);
      });
    } catch (error) {
      if (String(error).includes('Extension context invalidated')) {
        this.destroy();
        return;
      }
      console.error('[AWT Recorder] Message send failed:', error);
    }
  }

  private destroy(): void {
    this.isRecording = false;
    document.removeEventListener('click', this.handleClick, { capture: true });
    document.removeEventListener('input', this.handleInput, { capture: true });
    document.removeEventListener('change', this.handleChange, { capture: true });
    document.removeEventListener('keydown', this.handleKeydown, { capture: true });
    (window as unknown as Record<string, unknown>)[AWT_INITIALIZED] = false;
  }

  private listenForMessages(): void {
    chrome.runtime.onMessage.addListener((message: ContentMessage) => {
      switch (message.type) {
        case 'RECORDING_STATE_CHANGED':
          this.isRecording = message.isRecording;
          break;
        case 'ENABLE_ASSERTION_MODE':
          this.startAssertionMode();
          break;
        case 'DISABLE_ASSERTION_MODE':
          this.stopAssertionMode();
          break;
      }
    });
  }

  private async checkRecordingState(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
      this.isRecording = response.state.isRecording;
    } catch (error) {
      if (String(error).includes('Extension context invalidated')) {
        this.destroy();
        return;
      }
      console.error('[AWT Recorder] Failed to check recording state:', error);
    }
  }

  private startAssertionMode(): void {
    this.assertionMode = true;

    this.elementPicker = new ElementPicker({
      onSelect: (selector) => {
        const message: ElementSelectedMessage = {
          type: 'ELEMENT_SELECTED',
          selector,
        };
        this.safeSendMessage(message);
        this.assertionMode = false;
        this.elementPicker = null;
      },
      onCancel: () => {
        this.assertionMode = false;
        this.elementPicker = null;
      },
    });

    this.elementPicker.activate();
  }

  private stopAssertionMode(): void {
    this.assertionMode = false;
    this.elementPicker?.deactivate();
    this.elementPicker = null;
  }

  private isInteractiveElement(element: Element): boolean {
    const tagName = element.tagName.toLowerCase();
    const interactiveTags = ['a', 'button', 'input', 'select', 'textarea'];

    if (interactiveTags.includes(tagName)) {
      return true;
    }

    const role = element.getAttribute('role');
    if (role === 'button' || role === 'link') {
      return true;
    }

    const hasClickHandler = element.getAttribute('onclick') !== null;
    return hasClickHandler;
  }

  private isTextInputElement(element: Element): boolean {
    const tagName = element.tagName.toLowerCase();

    if (tagName === 'textarea') {
      return true;
    }

    if (tagName === 'input') {
      const input = element as HTMLInputElement;
      const textInputTypes = ['text', 'email', 'password', 'search', 'tel', 'url', 'number'];
      return textInputTypes.includes(input.type.toLowerCase());
    }

    return false;
  }

  private buildClickDescription(element: Element): string {
    const tagName = element.tagName.toLowerCase();
    const text = this.getElementText(element);

    if (text) {
      return `Click "${text}"`;
    }

    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) {
      return `Click "${ariaLabel}"`;
    }

    return `Click ${tagName}`;
  }

  private buildTypeDescription(element: HTMLInputElement | HTMLTextAreaElement): string {
    const placeholder = element.getAttribute('placeholder');
    const label = this.findLabelForInput(element);

    if (label) {
      return `Type in "${label}"`;
    }

    if (placeholder) {
      return `Type in "${placeholder}"`;
    }

    return 'Type text';
  }

  private buildChangeDescription(element: HTMLSelectElement): string {
    const label = this.findLabelForInput(element);

    if (label) {
      return `Select option in "${label}"`;
    }

    return 'Select option';
  }

  private getElementText(element: Element): string | null {
    const text = element.textContent?.trim();
    if (text && text.length > 0 && text.length <= 50) {
      return text;
    }
    return null;
  }

  private findLabelForInput(element: HTMLElement): string | null {
    const id = element.getAttribute('id');
    if (id) {
      const label = document.querySelector(`label[for="${id}"]`);
      if (label?.textContent) {
        return label.textContent.trim();
      }
    }

    const parentLabel = element.closest('label');
    if (parentLabel?.textContent) {
      return parentLabel.textContent.trim();
    }

    return null;
  }
}

if (!(window as unknown as Record<string, unknown>)[AWT_INITIALIZED]) {
  (window as unknown as Record<string, unknown>)[AWT_INITIALIZED] = true;
  const recorder = new InteractionRecorder();
  recorder.initialize();
}
