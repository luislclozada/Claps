import { z } from 'zod';
import type { TestSuite } from './types.js';

// Element Selector Schema
export const elementSelectorSchema = z.object({
  dataTestId: z.string().optional(),
  dataTest: z.string().optional(),
  id: z.string().optional(),
  ariaRole: z.string().optional(),
  ariaText: z.string().optional(),
  xpathRelative: z.string().optional(),
  xpathAbsolute: z.string().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: 'ElementSelector must have at least one selector property defined',
  }
);

// Wait Configuration Schemas
const waitForElementSchema = z.object({
  type: z.literal('element'),
  selector: elementSelectorSchema,
  timeout: z.number().positive().optional(),
}).strict();

const waitForNavigationSchema = z.object({
  type: z.literal('navigation'),
  timeout: z.number().positive().optional(),
}).strict();

const waitForNetworkIdleSchema = z.object({
  type: z.literal('network-idle'),
  timeout: z.number().positive().optional(),
}).strict();

const waitDelaySchema = z.object({
  type: z.literal('delay'),
  duration: z.number().positive(),
}).strict();

export const waitConfigurationSchema = z.discriminatedUnion('type', [
  waitForElementSchema,
  waitForNavigationSchema,
  waitForNetworkIdleSchema,
  waitDelaySchema,
]);

// Assertion Schemas
const textMatchModeSchema = z.enum(['contains', 'equals', 'regex']);

const elementExistsAssertionSchema = z.object({
  type: z.literal('element-exists'),
  selector: elementSelectorSchema,
  negate: z.boolean().optional(),
  timeout: z.number().positive().optional(),
}).strict();

const textMatchesAssertionSchema = z.object({
  type: z.literal('text-matches'),
  selector: elementSelectorSchema,
  text: z.string(),
  mode: textMatchModeSchema,
  timeout: z.number().positive().optional(),
}).strict();

const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

const networkRequestAssertionSchema = z.object({
  type: z.literal('network-request'),
  urlPattern: z.string(),
  method: httpMethodSchema.optional(),
  expectedStatus: z.number().int().min(100).max(599).optional(),
  bodyMatch: z.string().optional(),
  timeout: z.number().positive().optional(),
}).strict();

export const assertionSchema = z.discriminatedUnion('type', [
  elementExistsAssertionSchema,
  textMatchesAssertionSchema,
  networkRequestAssertionSchema,
]);

// Test Step Schemas
const clickStepSchema = z.object({
  action: z.literal('click'),
  selector: elementSelectorSchema,
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const typeStepSchema = z.object({
  action: z.literal('type'),
  selector: elementSelectorSchema,
  text: z.string(),
  clearBefore: z.boolean().optional(),
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const navigateStepSchema = z.object({
  action: z.literal('navigate'),
  url: z.string().min(1, 'URL cannot be empty'),
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const keyboardKeySchema = z.union([
  z.enum(['Enter', 'Tab', 'Escape', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']),
  z.string(),
]);

const keypressStepSchema = z.object({
  action: z.literal('keypress'),
  key: keyboardKeySchema,
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const scrollTargetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('element'),
    selector: elementSelectorSchema,
  }).strict(),
  z.object({
    type: z.literal('offset'),
    x: z.number(),
    y: z.number(),
  }).strict(),
]);

const scrollStepSchema = z.object({
  action: z.literal('scroll'),
  target: scrollTargetSchema,
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const hoverStepSchema = z.object({
  action: z.literal('hover'),
  selector: elementSelectorSchema,
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const selectStepSchema = z.object({
  action: z.literal('select'),
  selector: elementSelectorSchema,
  value: z.string(),
  description: z.string().optional(),
  wait: waitConfigurationSchema.optional(),
  assertion: assertionSchema.optional(),
}).strict();

const waitStepSchema = z.object({
  action: z.literal('wait'),
  config: waitConfigurationSchema,
  description: z.string().optional(),
  assertion: assertionSchema.optional(),
}).strict();

export const testStepSchema = z.discriminatedUnion('action', [
  clickStepSchema,
  typeStepSchema,
  navigateStepSchema,
  keypressStepSchema,
  scrollStepSchema,
  hoverStepSchema,
  selectStepSchema,
  waitStepSchema,
]);

// Parameters Schema
const parametersSchema = z.record(z.string(), z.string());

// Test Path Schema
export const testPathSchema = z.object({
  name: z.string().min(1, 'Test path name cannot be empty'),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  parameters: parametersSchema.optional(),
  steps: z.array(testStepSchema).min(1, 'Test path must have at least one step'),
}).strict();

export const testSuiteSchema = z.object({
  name: z.string().min(1, 'Test suite name cannot be empty'),
  baseUrl: z.string().min(1, 'Base URL cannot be empty'),
  parameters: parametersSchema.optional(),
  defaultPath: z.string().optional(),
  paths: z.array(testPathSchema).min(1, 'Test suite must have at least one path'),
}).strict().refine(
  (data) => {
    if (data.defaultPath) {
      return data.paths.some((path) => path.name === data.defaultPath);
    }
    return true;
  },
  {
    message: 'defaultPath must reference an existing path name',
    path: ['defaultPath'],
  }
);

/**
 * Validates unknown data against the TestSuite schema.
 *
 * @param data - The data to validate
 * @returns A validated TestSuite object
 * @throws ZodError with detailed validation errors including the path that failed
 */
export function validateTestSuite(data: unknown): TestSuite {
  try {
    return testSuiteSchema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const formattedErrors = error.errors.map((err) => {
        const path = err.path.length > 0 ? err.path.join(' → ') : 'root';
        return `  • ${path}: ${err.message}`;
      }).join('\n');

      throw new Error(
        `Test suite validation failed:\n${formattedErrors}\n\n` +
        'Please check your test suite configuration and ensure all required fields are present and valid.'
      );
    }
    throw error;
  }
}
