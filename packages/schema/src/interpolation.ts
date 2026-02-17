import type { TestSuite, TestStep, Parameters } from './types.js';

const PLACEHOLDER_PATTERN = /\{\{(\w+)\}\}/g;

/**
 * Interpolates parameters throughout a test suite, replacing {{paramName}} placeholders.
 * Parameters are resolved with priority: overrides > path-level > suite-level.
 *
 * @param suite - The test suite to interpolate
 * @param overrides - Optional parameter overrides with highest priority
 * @returns New test suite with all placeholders replaced
 * @throws {Error} If a referenced parameter is not defined
 */
export function interpolateParameters(
  suite: TestSuite,
  overrides?: Parameters
): TestSuite {
  const suiteParams = suite.parameters ?? {};

  return {
    ...suite,
    baseUrl: interpolateString(suite.baseUrl, suiteParams, overrides, 'baseUrl'),
    paths: suite.paths.map((path) => {
      const mergedParams = { ...suiteParams, ...path.parameters };

      return {
        ...path,
        name: interpolateString(path.name, mergedParams, overrides, `path "${path.name}" name`),
        description: path.description
          ? interpolateString(path.description, mergedParams, overrides, `path "${path.name}" description`)
          : undefined,
        steps: path.steps.map((step, index) =>
          interpolateValue(
            step,
            mergedParams,
            overrides,
            `path "${path.name}" step ${index + 1}`
          ) as TestStep
        ),
      };
    }),
  };
}

function interpolateValue(
  value: unknown,
  pathParams: Parameters,
  overrides: Parameters | undefined,
  context: string
): unknown {
  if (typeof value === 'string') {
    return interpolateString(value, pathParams, overrides, context);
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      interpolateValue(item, pathParams, overrides, context)
    );
  }

  if (value !== null && typeof value === 'object') {
    return interpolateObject(value as Record<string, unknown>, pathParams, overrides, context);
  }

  return value;
}

function interpolateObject(
  obj: Record<string, unknown>,
  pathParams: Parameters,
  overrides: Parameters | undefined,
  context: string
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    result[key] = interpolateValue(
      value,
      pathParams,
      overrides,
      `${context}.${key}`
    );
  }

  return result;
}

function interpolateString(
  str: string,
  pathParams: Parameters,
  overrides: Parameters | undefined,
  context: string
): string {
  return str.replace(PLACEHOLDER_PATTERN, (_match, paramName: string) => {
    const value = resolveParameter(paramName, pathParams, overrides);

    if (value === undefined) {
      throw new Error(
        `Parameter "{{${paramName}}}" referenced in ${context} is not defined. ` +
        `Available parameters: ${formatAvailableParameters(pathParams, overrides)}`
      );
    }

    return value;
  });
}

function resolveParameter(
  name: string,
  pathParams: Parameters,
  overrides: Parameters | undefined
): string | undefined {
  return overrides?.[name] ?? pathParams[name];
}

function formatAvailableParameters(
  pathParams: Parameters,
  overrides: Parameters | undefined
): string {
  const allParams = { ...pathParams, ...overrides };
  const paramNames = Object.keys(allParams);

  if (paramNames.length === 0) {
    return 'none';
  }

  return paramNames.join(', ');
}
