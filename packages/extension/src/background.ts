import { RecordedStep, RecordingState, ElementSelector } from './types';
import {
  BackgroundMessage,
  RecordingStateChangedMessage,
  StateResponse,
  ExportResponse,
  MessageResponse,
} from './messages';
import { buildTestSuite, exportAsYaml, exportAsJson } from './exportService';

const STORAGE_KEYS = {
  IS_RECORDING: 'isRecording',
  STEPS: 'steps',
  SELECTED_SELECTOR: 'selectedSelector',
} as const;

class SessionManager {
  async initialize(): Promise<void> {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message as BackgroundMessage)
        .then(sendResponse)
        .catch((error) => {
          console.error('[AWT Background] Message handler error:', error);
          sendResponse({ success: false });
        });
      return true;
    });

    chrome.action.onClicked.addListener((tab) => {
      if (tab.id !== undefined && tab.windowId !== undefined) {
        chrome.sidePanel.open({ tabId: tab.id, windowId: tab.windowId });
      }
    });
  }

  private async handleMessage(message: BackgroundMessage): Promise<MessageResponse> {
    switch (message.type) {
      case 'START_RECORDING':
        return this.startRecording();

      case 'STOP_RECORDING':
        return this.stopRecording();

      case 'GET_STATE':
        return this.getState();

      case 'ADD_STEP':
        return this.addStep(message.step);

      case 'ADD_ASSERTION':
        return this.addAssertion(message.assertion);

      case 'CLEAR_STEPS':
        return this.clearSteps();

      case 'EXPORT':
        return this.export(message.suiteName, message.baseUrl, message.pathName);

      case 'ELEMENT_SELECTED':
        return this.storeSelectedSelector(message.selector);

      default:
        return { success: false };
    }
  }

  private async startRecording(): Promise<MessageResponse> {
    await chrome.storage.session.set({
      [STORAGE_KEYS.IS_RECORDING]: true,
      [STORAGE_KEYS.STEPS]: [],
    });

    await this.broadcastRecordingState(true);
    return { success: true };
  }

  private async stopRecording(): Promise<MessageResponse> {
    await chrome.storage.session.set({
      [STORAGE_KEYS.IS_RECORDING]: false,
    });

    await this.broadcastRecordingState(false);
    return { success: true };
  }

  private async broadcastRecordingState(isRecording: boolean): Promise<void> {
    const message: RecordingStateChangedMessage = {
      type: 'RECORDING_STATE_CHANGED',
      isRecording,
    };

    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab.id || tab.url?.startsWith('chrome://')) {
        continue;
      }

      try {
        await chrome.tabs.sendMessage(tab.id, message);
      } catch {
        // Content script not loaded yet — inject it, then retry
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['contentScript.js'],
          });
          await chrome.tabs.sendMessage(tab.id, message);
        } catch {
          // Tab doesn't support content scripts (e.g. chrome:// pages)
        }
      }
    }
  }

  private async getState(): Promise<StateResponse> {
    const data = await chrome.storage.session.get([
      STORAGE_KEYS.IS_RECORDING,
      STORAGE_KEYS.STEPS,
    ]);

    const state: RecordingState = {
      isRecording: data[STORAGE_KEYS.IS_RECORDING] ?? false,
      steps: data[STORAGE_KEYS.STEPS] ?? [],
    };

    return { state };
  }

  private async addStep(step: RecordedStep): Promise<MessageResponse> {
    const { state } = await this.getState();

    if (!state.isRecording) {
      return { success: false };
    }

    const updatedSteps = [...state.steps, step];

    await chrome.storage.session.set({
      [STORAGE_KEYS.STEPS]: updatedSteps,
    });

    return { success: true };
  }

  private async addAssertion(assertion: RecordedStep['assertion']): Promise<MessageResponse> {
    const { state } = await this.getState();

    if (state.steps.length === 0) {
      return { success: false };
    }

    const lastStep = state.steps[state.steps.length - 1];

    if (!lastStep) {
      return { success: false };
    }

    const updatedLastStep: RecordedStep = {
      action: lastStep.action,
      selector: lastStep.selector,
      text: lastStep.text,
      key: lastStep.key,
      url: lastStep.url,
      description: lastStep.description,
      timestamp: lastStep.timestamp,
      assertion,
    };

    const updatedSteps = [...state.steps.slice(0, -1), updatedLastStep];

    await chrome.storage.session.set({
      [STORAGE_KEYS.STEPS]: updatedSteps,
    });

    return { success: true };
  }

  private async clearSteps(): Promise<MessageResponse> {
    await chrome.storage.session.set({
      [STORAGE_KEYS.STEPS]: [],
    });

    return { success: true };
  }

  private async storeSelectedSelector(selector: ElementSelector): Promise<MessageResponse> {
    await chrome.storage.session.set({
      [STORAGE_KEYS.SELECTED_SELECTOR]: selector,
    });

    return { success: true };
  }

  private async export(
    suiteName: string,
    baseUrl: string,
    pathName: string
  ): Promise<ExportResponse> {
    const { state } = await this.getState();
    const suite = buildTestSuite(suiteName, baseUrl, pathName, state.steps);

    return {
      yaml: exportAsYaml(suite),
      json: exportAsJson(suite),
    };
  }
}

const manager = new SessionManager();
manager.initialize();
