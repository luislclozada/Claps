import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { load, dump } from 'js-yaml';
import { validateTestSuite } from './validation.js';
import type { TestSuite } from './types.js';

export type SerializationFormat = 'yaml' | 'json';

/**
 * Parses a test suite from a string in YAML or JSON format.
 * Auto-detects format if not specified by attempting JSON first, then YAML.
 *
 * @param content - The string content to parse
 * @param format - Optional format specifier; auto-detects if omitted
 * @returns Validated TestSuite object
 * @throws {Error} If parsing fails or validation fails
 */
export function parseTestSuite(
  content: string,
  format?: SerializationFormat
): TestSuite {
  const rawObject = parseContent(content, format);
  return validateTestSuite(rawObject);
}

/**
 * Parses a test suite from a file, auto-detecting format from extension.
 * Supports .yaml, .yml, and .json extensions.
 *
 * @param filePath - Absolute path to the file
 * @returns Validated TestSuite object
 * @throws {Error} If file reading fails, parsing fails, or validation fails
 */
export async function parseTestSuiteFromFile(
  filePath: string
): Promise<TestSuite> {
  const content = await readFile(filePath, 'utf-8');
  const format = detectFormatFromExtension(filePath);
  return parseTestSuite(content, format);
}

/**
 * Serializes a test suite to a string in the specified format.
 *
 * @param suite - The TestSuite to serialize
 * @param format - Target format (yaml or json)
 * @returns Formatted string representation
 */
export function serializeTestSuite(
  suite: TestSuite,
  format: SerializationFormat
): string {
  if (format === 'json') {
    return JSON.stringify(suite, null, 2);
  }
  return dump(suite, { indent: 2, noRefs: true });
}

function parseContent(
  content: string,
  format?: SerializationFormat
): unknown {
  if (format === 'json') {
    return parseJSON(content);
  }

  if (format === 'yaml') {
    return parseYAML(content);
  }

  return autoDetectAndParse(content);
}

function autoDetectAndParse(content: string): unknown {
  try {
    return parseJSON(content);
  } catch {
    return parseYAML(content);
  }
}

function parseJSON(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(
      `Failed to parse JSON: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

function parseYAML(content: string): unknown {
  try {
    const result = load(content);
    if (result === undefined || result === null) {
      throw new Error('YAML content is empty or null');
    }
    return result;
  } catch (error) {
    throw new Error(
      `Failed to parse YAML: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

function detectFormatFromExtension(filePath: string): SerializationFormat | undefined {
  const extension = extname(filePath).toLowerCase();

  if (extension === '.json') {
    return 'json';
  }

  if (extension === '.yaml' || extension === '.yml') {
    return 'yaml';
  }

  return undefined;
}
