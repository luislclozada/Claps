import { RecordingState, RecordedStep, ElementSelector, Assertion, TextMatchMode } from './types';
import {
  StartRecordingMessage,
  StopRecordingMessage,
  GetStateMessage,
  ClearStepsMessage,
  ExportMessage,
  AddAssertionMessage,
  StateResponse,
  ExportResponse,
  EnableAssertionModeMessage,
  DisableAssertionModeMessage,
} from './messages';

const SELECTED_SELECTOR_KEY = 'selectedSelector';

class PopupController {
  private state: RecordingState = { isRecording: false, steps: [] };
  private assertionModeActive = false;
  private selectedSelector: ElementSelector | null = null;
  private selectorPollInterval: ReturnType<typeof setInterval> | null = null;

  async initialize(): Promise<void> {
    this.attachEventListeners();
    await this.loadState();
    this.render();
    this.startPolling();
  }

  private attachEventListeners(): void {
    const recordBtn = document.getElementById('record-btn')!;
    const clearBtn = document.getElementById('clear-btn')!;
    const addAssertionBtn = document.getElementById('add-assertion-btn')!;
    const exportYamlBtn = document.getElementById('export-yaml-btn')!;
    const exportJsonBtn = document.getElementById('export-json-btn')!;
    const assertionCancelBtn = document.getElementById('assertion-cancel-btn')!;
    const assertionConfirmBtn = document.getElementById('assertion-confirm-btn')!;
    const assertionType = document.getElementById('assertion-type') as HTMLSelectElement;

    recordBtn.addEventListener('click', () => this.toggleRecording());
    clearBtn.addEventListener('click', () => this.clearSteps());
    addAssertionBtn.addEventListener('click', () => this.enterAssertionMode());
    exportYamlBtn.addEventListener('click', () => this.exportYaml());
    exportJsonBtn.addEventListener('click', () => this.exportJson());
    assertionCancelBtn.addEventListener('click', () => this.cancelAssertionMode());
    assertionConfirmBtn.addEventListener('click', () => this.confirmAssertion());
    assertionType.addEventListener('change', () => this.onAssertionTypeChange());
  }

  private async loadState(): Promise<void> {
    const message: GetStateMessage = { type: 'GET_STATE' };
    const response = await chrome.runtime.sendMessage(message) as StateResponse;
    this.state = response.state;
  }

  private startPolling(): void {
    setInterval(async () => {
      await this.loadState();
      this.render();
    }, 500);
  }

  private async toggleRecording(): Promise<void> {
    if (this.state.isRecording) {
      const message: StopRecordingMessage = { type: 'STOP_RECORDING' };
      await chrome.runtime.sendMessage(message);
    } else {
      const message: StartRecordingMessage = { type: 'START_RECORDING' };
      await chrome.runtime.sendMessage(message);
    }

    await this.loadState();
    this.render();
  }

  private async clearSteps(): Promise<void> {
    const message: ClearStepsMessage = { type: 'CLEAR_STEPS' };
    await chrome.runtime.sendMessage(message);
    await this.loadState();
    this.render();
  }

  private async enterAssertionMode(): Promise<void> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.id) {
      return;
    }

    this.assertionModeActive = true;
    this.selectedSelector = null;

    await chrome.storage.session.remove(SELECTED_SELECTOR_KEY);

    const enableMessage: EnableAssertionModeMessage = { type: 'ENABLE_ASSERTION_MODE' };
    await chrome.tabs.sendMessage(tab.id, enableMessage);

    this.render();
    this.startSelectorPolling();
  }

  private startSelectorPolling(): void {
    this.stopSelectorPolling();
    this.selectorPollInterval = setInterval(async () => {
      const data = await chrome.storage.session.get(SELECTED_SELECTOR_KEY);
      const selector = data[SELECTED_SELECTOR_KEY] as ElementSelector | undefined;

      if (selector) {
        this.selectedSelector = selector;
        this.stopSelectorPolling();
        await chrome.storage.session.remove(SELECTED_SELECTOR_KEY);
        this.renderAssertionSelectedInfo();
      }
    }, 200);
  }

  private stopSelectorPolling(): void {
    if (this.selectorPollInterval !== null) {
      clearInterval(this.selectorPollInterval);
      this.selectorPollInterval = null;
    }
  }

  private async cancelAssertionMode(): Promise<void> {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab?.id) {
      const disableMessage: DisableAssertionModeMessage = { type: 'DISABLE_ASSERTION_MODE' };
      try {
        await chrome.tabs.sendMessage(tab.id, disableMessage);
      } catch {
        // Content script may not be available
      }
    }

    this.stopSelectorPolling();
    this.assertionModeActive = false;
    this.selectedSelector = null;
    await chrome.storage.session.remove(SELECTED_SELECTOR_KEY);
    this.render();
  }

  private async confirmAssertion(): Promise<void> {
    if (!this.selectedSelector) {
      return;
    }

    const typeSelect = document.getElementById('assertion-type') as HTMLSelectElement;
    const textInput = document.getElementById('assertion-text') as HTMLInputElement;
    const modeSelect = document.getElementById('assertion-mode-select') as HTMLSelectElement;

    let assertion: Assertion;

    if (typeSelect.value === 'element-exists') {
      assertion = {
        type: 'element-exists',
        selector: this.selectedSelector,
      };
    } else {
      assertion = {
        type: 'text-matches',
        selector: this.selectedSelector,
        text: textInput.value,
        mode: modeSelect.value as TextMatchMode,
      };
    }

    const message: AddAssertionMessage = {
      type: 'ADD_ASSERTION',
      assertion,
    };

    await chrome.runtime.sendMessage(message);

    this.stopSelectorPolling();
    this.assertionModeActive = false;
    this.selectedSelector = null;
    await this.loadState();
    this.render();
  }

  private onAssertionTypeChange(): void {
    const typeSelect = document.getElementById('assertion-type') as HTMLSelectElement;
    const textOptions = document.getElementById('assertion-text-options')!;
    textOptions.style.display = typeSelect.value === 'text-matches' ? 'block' : 'none';
  }

  private renderAssertionSelectedInfo(): void {
    const instruction = document.getElementById('assertion-instruction')!;
    const selectedInfo = document.getElementById('assertion-selected-info')!;
    const confirmBtn = document.getElementById('assertion-confirm-btn') as HTMLButtonElement;

    if (this.selectedSelector) {
      instruction.textContent = 'Element selected!';
      selectedInfo.style.display = 'block';
      selectedInfo.textContent = this.formatSelector(this.selectedSelector);
      confirmBtn.disabled = false;
    }
  }

  private formatSelector(selector: ElementSelector): string {
    if (selector.dataTestId) {
      return `[data-testid="${selector.dataTestId}"]`;
    }
    if (selector.id) {
      return `#${selector.id}`;
    }
    if (selector.ariaRole && selector.ariaText) {
      return `role="${selector.ariaRole}" "${selector.ariaText}"`;
    }
    if (selector.xpathRelative) {
      return selector.xpathRelative;
    }
    return selector.xpathAbsolute ?? 'unknown';
  }

  private async exportYaml(): Promise<void> {
    const suiteName = (document.getElementById('suite-name') as HTMLInputElement).value;
    const baseUrl = (document.getElementById('base-url') as HTMLInputElement).value;
    const pathName = (document.getElementById('path-name') as HTMLInputElement).value;

    const message: ExportMessage = {
      type: 'EXPORT',
      suiteName,
      baseUrl,
      pathName,
    };

    const response = await chrome.runtime.sendMessage(message) as ExportResponse;
    this.downloadFile(`${suiteName}.yaml`, response.yaml);
  }

  private async exportJson(): Promise<void> {
    const suiteName = (document.getElementById('suite-name') as HTMLInputElement).value;
    const baseUrl = (document.getElementById('base-url') as HTMLInputElement).value;
    const pathName = (document.getElementById('path-name') as HTMLInputElement).value;

    const message: ExportMessage = {
      type: 'EXPORT',
      suiteName,
      baseUrl,
      pathName,
    };

    const response = await chrome.runtime.sendMessage(message) as ExportResponse;
    this.downloadFile(`${suiteName}.json`, response.json);
  }

  private downloadFile(filename: string, content: string): void {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private render(): void {
    this.renderStatus();
    this.renderStepCount();
    this.renderStepsList();
    this.updateButtonStates();
    this.renderAssertionModeVisibility();
  }

  private renderAssertionModeVisibility(): void {
    const assertionMode = document.getElementById('assertion-mode')!;
    const stepsContainer = document.querySelector('.steps-container') as HTMLElement;
    const addAssertionBtn = document.getElementById('add-assertion-btn') as HTMLElement;

    if (this.assertionModeActive) {
      assertionMode.style.display = 'block';
      stepsContainer.style.display = 'none';
      addAssertionBtn.style.display = 'none';
    } else {
      assertionMode.style.display = 'none';
      stepsContainer.style.display = 'block';
      addAssertionBtn.style.display = 'block';

      // Reset assertion mode UI
      const instruction = document.getElementById('assertion-instruction')!;
      const selectedInfo = document.getElementById('assertion-selected-info')!;
      const confirmBtn = document.getElementById('assertion-confirm-btn') as HTMLButtonElement;
      const textOptions = document.getElementById('assertion-text-options')!;
      const typeSelect = document.getElementById('assertion-type') as HTMLSelectElement;
      const textInput = document.getElementById('assertion-text') as HTMLInputElement;

      instruction.textContent = 'Select an element on the page...';
      selectedInfo.style.display = 'none';
      selectedInfo.textContent = '';
      confirmBtn.disabled = true;
      textOptions.style.display = 'none';
      typeSelect.value = 'element-exists';
      textInput.value = '';
    }
  }

  private renderStatus(): void {
    const indicator = document.getElementById('status-indicator')!;
    const text = document.getElementById('status-text')!;
    const recordBtn = document.getElementById('record-btn')!;

    if (this.state.isRecording) {
      indicator.classList.add('recording');
      text.textContent = 'Recording';
      recordBtn.textContent = 'Stop Recording';
      recordBtn.className = 'btn-danger';
    } else {
      indicator.classList.remove('recording');
      text.textContent = 'Stopped';
      recordBtn.textContent = 'Start Recording';
      recordBtn.className = 'btn-primary';
    }
  }

  private renderStepCount(): void {
    const stepCount = document.getElementById('step-count')!;
    const count = this.state.steps.length;
    stepCount.textContent = `${count} step${count === 1 ? '' : 's'}`;
  }

  private renderStepsList(): void {
    const stepsList = document.getElementById('steps-list')!;
    stepsList.innerHTML = '';

    this.state.steps.forEach((step, index) => {
      const stepItem = this.createStepElement(step, index);
      stepsList.appendChild(stepItem);
    });
  }

  private createStepElement(step: RecordedStep, index: number): HTMLDivElement {
    const item = document.createElement('div');
    item.className = 'step-item';

    const action = document.createElement('span');
    action.className = 'step-action';
    action.textContent = `${index + 1}. ${step.action.toUpperCase()}`;

    const description = document.createElement('span');
    description.className = 'step-description';
    description.textContent = step.description ? ` - ${step.description}` : '';

    item.appendChild(action);
    item.appendChild(description);

    if (step.assertion) {
      const assertion = document.createElement('div');
      assertion.className = 'step-assertion';
      assertion.textContent = this.formatAssertion(step.assertion);
      item.appendChild(assertion);
    }

    return item;
  }

  private formatAssertion(assertion: RecordedStep['assertion']): string {
    if (!assertion) {
      return '';
    }

    if (assertion.type === 'element-exists') {
      return 'Assert: Element exists';
    }

    if (assertion.type === 'text-matches') {
      return `Assert: Text ${assertion.mode} "${assertion.text}"`;
    }

    return 'Assert: Unknown';
  }

  private updateButtonStates(): void {
    const hasSteps = this.state.steps.length > 0;
    const addAssertionBtn = document.getElementById('add-assertion-btn') as HTMLButtonElement;
    const exportYamlBtn = document.getElementById('export-yaml-btn') as HTMLButtonElement;
    const exportJsonBtn = document.getElementById('export-json-btn') as HTMLButtonElement;

    addAssertionBtn.disabled = !hasSteps;
    exportYamlBtn.disabled = !hasSteps;
    exportJsonBtn.disabled = !hasSteps;
  }
}

const controller = new PopupController();
controller.initialize();
