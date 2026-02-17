import { dump as yamlDump } from 'js-yaml';
import { TestSuite, TestPath, TestStep, RecordedStep } from './types';

export function buildTestSuite(
  name: string,
  baseUrl: string,
  pathName: string,
  steps: ReadonlyArray<RecordedStep>
): TestSuite {
  const testSteps = convertRecordedStepsToTestSteps(steps);

  const path: TestPath = {
    name: pathName,
    steps: testSteps,
  };

  return {
    name,
    baseUrl,
    paths: [path],
  };
}

export function exportAsYaml(suite: TestSuite): string {
  return yamlDump(suite, {
    indent: 2,
    lineWidth: -1,
    noRefs: true,
    sortKeys: false,
  });
}

export function exportAsJson(suite: TestSuite): string {
  return JSON.stringify(suite, null, 2);
}

function convertRecordedStepsToTestSteps(
  steps: ReadonlyArray<RecordedStep>
): ReadonlyArray<TestStep> {
  return steps.map((step) => convertRecordedStep(step));
}

function convertRecordedStep(step: RecordedStep): TestStep {
  switch (step.action) {
    case 'click':
      return {
        action: 'click',
        selector: step.selector!,
        description: step.description,
        assertion: step.assertion,
      };

    case 'type':
      return {
        action: 'type',
        selector: step.selector!,
        text: step.text!,
        description: step.description,
        assertion: step.assertion,
      };

    case 'navigate':
      return {
        action: 'navigate',
        url: step.url!,
        description: step.description,
        assertion: step.assertion,
      };

    case 'keypress':
      return {
        action: 'keypress',
        key: step.key!,
        description: step.description,
        assertion: step.assertion,
      };

    default:
      throw new Error(`Unknown step action: ${(step as RecordedStep).action}`);
  }
}
