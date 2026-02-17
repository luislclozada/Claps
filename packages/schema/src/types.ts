export type ElementSelector = {
  readonly dataTestId?: string;
  readonly dataTest?: string;
  readonly id?: string;
  readonly ariaRole?: string;
  readonly ariaText?: string;
  readonly xpathRelative?: string;
  readonly xpathAbsolute?: string;
};

export type WaitForElement = {
  readonly type: 'element';
  readonly selector: ElementSelector;
  readonly timeout?: number;
};

export type WaitForNavigation = {
  readonly type: 'navigation';
  readonly timeout?: number;
};

export type WaitForNetworkIdle = {
  readonly type: 'network-idle';
  readonly timeout?: number;
};

export type WaitDelay = {
  readonly type: 'delay';
  readonly duration: number;
};

export type WaitConfiguration =
  | WaitForElement
  | WaitForNavigation
  | WaitForNetworkIdle
  | WaitDelay;

export type ElementExistsAssertion = {
  readonly type: 'element-exists';
  readonly selector: ElementSelector;
  readonly negate?: boolean;
  readonly timeout?: number;
};

export type TextMatchMode = 'contains' | 'equals' | 'regex';

export type TextMatchesAssertion = {
  readonly type: 'text-matches';
  readonly selector: ElementSelector;
  readonly text: string;
  readonly mode: TextMatchMode;
  readonly timeout?: number;
};

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type NetworkRequestAssertion = {
  readonly type: 'network-request';
  readonly urlPattern: string;
  readonly method?: HttpMethod;
  readonly expectedStatus?: number;
  readonly bodyMatch?: string;
  readonly timeout?: number;
};

export type Assertion =
  | ElementExistsAssertion
  | TextMatchesAssertion
  | NetworkRequestAssertion;

export type ClickStep = {
  readonly action: 'click';
  readonly selector: ElementSelector;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type TypeStep = {
  readonly action: 'type';
  readonly selector: ElementSelector;
  readonly text: string;
  readonly clearBefore?: boolean;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type NavigateStep = {
  readonly action: 'navigate';
  readonly url: string;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type KeyboardKey =
  | 'Enter'
  | 'Tab'
  | 'Escape'
  | 'Backspace'
  | 'Delete'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Space'
  | string;

export type KeypressStep = {
  readonly action: 'keypress';
  readonly key: KeyboardKey;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type ScrollTarget =
  | { readonly type: 'element'; readonly selector: ElementSelector }
  | { readonly type: 'offset'; readonly x: number; readonly y: number };

export type ScrollStep = {
  readonly action: 'scroll';
  readonly target: ScrollTarget;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type HoverStep = {
  readonly action: 'hover';
  readonly selector: ElementSelector;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type SelectStep = {
  readonly action: 'select';
  readonly selector: ElementSelector;
  readonly value: string;
  readonly description?: string;
  readonly wait?: WaitConfiguration;
  readonly assertion?: Assertion;
};

export type WaitStep = {
  readonly action: 'wait';
  readonly config: WaitConfiguration;
  readonly description?: string;
  readonly assertion?: Assertion;
};

export type TestStep =
  | ClickStep
  | TypeStep
  | NavigateStep
  | KeypressStep
  | ScrollStep
  | HoverStep
  | SelectStep
  | WaitStep;

export type Parameters = {
  readonly [key: string]: string;
};

export type TestPath = {
  readonly name: string;
  readonly description?: string;
  readonly tags?: ReadonlyArray<string>;
  readonly parameters?: Parameters;
  readonly steps: ReadonlyArray<TestStep>;
};

export type TestSuite = {
  readonly name: string;
  readonly baseUrl: string;
  readonly parameters?: Parameters;
  readonly defaultPath?: string;
  readonly paths: ReadonlyArray<TestPath>;
};

