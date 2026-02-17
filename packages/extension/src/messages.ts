import { RecordedStep, RecordingState, Assertion, ElementSelector } from './types';

export type StartRecordingMessage = {
  readonly type: 'START_RECORDING';
};

export type StopRecordingMessage = {
  readonly type: 'STOP_RECORDING';
};

export type GetStateMessage = {
  readonly type: 'GET_STATE';
};

export type AddStepMessage = {
  readonly type: 'ADD_STEP';
  readonly step: RecordedStep;
};

export type AddAssertionMessage = {
  readonly type: 'ADD_ASSERTION';
  readonly assertion: Assertion;
};

export type ClearStepsMessage = {
  readonly type: 'CLEAR_STEPS';
};

export type ExportMessage = {
  readonly type: 'EXPORT';
  readonly suiteName: string;
  readonly baseUrl: string;
  readonly pathName: string;
};

export type EnableAssertionModeMessage = {
  readonly type: 'ENABLE_ASSERTION_MODE';
};

export type DisableAssertionModeMessage = {
  readonly type: 'DISABLE_ASSERTION_MODE';
};

export type ElementSelectedMessage = {
  readonly type: 'ELEMENT_SELECTED';
  readonly selector: ElementSelector;
};

export type RecordingStateChangedMessage = {
  readonly type: 'RECORDING_STATE_CHANGED';
  readonly isRecording: boolean;
};

export type BackgroundMessage =
  | StartRecordingMessage
  | StopRecordingMessage
  | GetStateMessage
  | AddStepMessage
  | AddAssertionMessage
  | ClearStepsMessage
  | ExportMessage
  | ElementSelectedMessage;

export type ContentMessage =
  | EnableAssertionModeMessage
  | DisableAssertionModeMessage
  | RecordingStateChangedMessage;

export type StateResponse = {
  readonly state: RecordingState;
};

export type ExportResponse = {
  readonly yaml: string;
  readonly json: string;
};

export type MessageResponse = StateResponse | ExportResponse | { readonly success: boolean };
