# Project: Automated Web Tester (Chrome MCP)

## Overview
An automated web testing platform consisting of a Node.js/TypeScript Test Runner that executes test scenarios via Chrome MCP server, and a Chrome Extension (Manifest V3) that records user interactions to generate test scenario files in YAML/JSON format.

## Technical Context
- **Stack**: Node.js 20+, TypeScript 5.x, Chrome Extension Manifest V3, YAML (js-yaml), Chrome MCP Server
- **Architecture**: CLI-driven test runner with Chrome MCP integration, Chrome extension recorder, shared YAML/JSON test schema
- **Key Conventions**: See CLAUDE.md (to be created in Story 1.1)

---

## Epic 1: Project Foundation and Shared Schema
**Goal**: Establish the monorepo structure, shared configuration, and the test schema that both the runner and extension depend on.
**Scope**: Project scaffolding, TypeScript config, shared schema definition and validation, CLAUDE.md conventions.

---

### Story 1.1: Initialize Monorepo and Project Configuration
**ID:** AWT-001
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** None

**User Story:**
As a developer,
I want a well-structured monorepo with shared TypeScript configuration,
So that I can develop the runner and extension in a unified codebase with consistent tooling.

**Context:**
This is the very first task. It creates the project skeleton that all other tasks build upon. We use a simple workspace-based monorepo (npm workspaces) with three packages: `packages/schema`, `packages/runner`, `packages/extension`.

**Technical Details:**
- **Files to Create**:
  - `package.json` — root package.json with npm workspaces config
  - `tsconfig.base.json` — shared TypeScript compiler options
  - `tsconfig.json` — root tsconfig referencing project references
  - `.gitignore` — Node.js + extension build artifacts
  - `CLAUDE.md` — project conventions and coding standards
  - `packages/schema/package.json` — schema package config
  - `packages/schema/tsconfig.json` — extends base tsconfig
  - `packages/schema/src/index.ts` — barrel export (empty initially)
  - `packages/runner/package.json` — runner package config
  - `packages/runner/tsconfig.json` — extends base tsconfig
  - `packages/runner/src/index.ts` — barrel export (empty initially)
  - `packages/extension/package.json` — extension package config
  - `packages/extension/tsconfig.json` — extends base tsconfig
  - `packages/extension/manifest.json` — Manifest V3 skeleton
  - `packages/extension/src/background.ts` — empty service worker entry
- **Patterns**: npm workspaces monorepo, TypeScript project references
- **Dependencies**: `typescript@^5.x`, `@types/node@^20`

**Implementation Notes:**
1. Create root `package.json` with `"workspaces": ["packages/*"]`
2. Create `tsconfig.base.json` with strict mode, ES2022 target, NodeNext module resolution
3. Each package tsconfig extends the base and sets its own `outDir` and `rootDir`
4. The `packages/schema` package is a pure library with no runtime dependencies beyond `js-yaml`
5. `CLAUDE.md` should document: naming conventions (camelCase files, PascalCase types), testing approach (vitest), error handling patterns (custom error classes), and import conventions (use workspace references like `@test-runner/schema`)
6. Initialize git repo

**Edge Cases to Handle:**
- Ensure package names use scoped format: `@test-runner/schema`, `@test-runner/runner`, `@test-runner/extension`
- Windows-compatible path handling in all configs

**Acceptance Criteria:**
```gherkin
Feature: Monorepo initialization

  Scenario: Fresh project setup
    Given an empty project directory
    When the monorepo is initialized
    Then npm install completes without errors
    And TypeScript compilation succeeds for all packages
    And each package can import from @test-runner/schema

  Scenario: Git repository
    Given the monorepo is initialized
    When git status is checked
    Then .gitignore excludes node_modules, dist, and build directories

  Scenario: CLAUDE.md conventions
    Given the monorepo is initialized
    When CLAUDE.md is read
    Then it contains coding standards, naming conventions, and architecture overview
```

**Definition of Done:**
- [ ] Root package.json with workspaces configuration exists
- [ ] `npm install` succeeds at root level
- [ ] `npx tsc --build` compiles all packages without errors
- [ ] CLAUDE.md documents project conventions
- [ ] .gitignore covers all build artifacts
- [ ] Git repo initialized with initial commit

---

### Story 1.2: Define Test Schema Types and Interfaces
**ID:** AWT-002
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-001

**User Story:**
As a developer,
I want a clearly defined TypeScript schema for test scenarios,
So that both the runner and extension work with a single, validated data contract.

**Context:**
The test schema is the shared contract between the extension (which produces test files) and the runner (which consumes them). It must support named test paths, parameterization, selector cascades, assertions, and smart wait directives. This schema drives everything else in the project.

**Technical Details:**
- **Files to Create**:
  - `packages/schema/src/types/test-suite.ts` — top-level suite interface
  - `packages/schema/src/types/test-path.ts` — named test path interface
  - `packages/schema/src/types/test-step.ts` — individual step interface
  - `packages/schema/src/types/selectors.ts` — selector cascade types
  - `packages/schema/src/types/assertions.ts` — assertion types
  - `packages/schema/src/types/wait-conditions.ts` — smart wait types
  - `packages/schema/src/types/parameters.ts` — parameterization types
  - `packages/schema/src/types/index.ts` — barrel export for all types
  - `packages/schema/src/index.ts` — updated barrel export

**Key Type Definitions:**

```typescript
// test-suite.ts
interface TestSuite {
  name: string;
  description?: string;
  baseUrl: string;
  defaultTimeout?: number; // ms, default 30000
  parameters?: ParameterSet[];
  paths: TestPath[];
  setup?: TestStep[];    // runs before each path
  teardown?: TestStep[]; // runs after each path
}

// test-path.ts
interface TestPath {
  name: string;           // unique identifier for triggering
  description?: string;
  tags?: string[];        // e.g., ["happy-path", "smoke"]
  isDefault?: boolean;    // true = runs by default (happy path)
  parameterSetRef?: string; // reference to a named ParameterSet
  steps: TestStep[];
}

// test-step.ts
type TestStep =
  | NavigateStep
  | ClickStep
  | TypeStep
  | SelectStep
  | AssertStep
  | WaitStep
  | KeyboardStep
  | ScrollStep;

interface BaseStep {
  description?: string;
  timeout?: number;
}

interface NavigateStep extends BaseStep {
  action: "navigate";
  url: string;
}

interface ClickStep extends BaseStep {
  action: "click";
  selector: SelectorCascade;
}

interface TypeStep extends BaseStep {
  action: "type";
  selector: SelectorCascade;
  text: string;          // supports {{parameter}} interpolation
  clearFirst?: boolean;
}

interface SelectStep extends BaseStep {
  action: "select";
  selector: SelectorCascade;
  value: string;
}

interface AssertStep extends BaseStep {
  action: "assert";
  assertion: Assertion;
}

interface WaitStep extends BaseStep {
  action: "wait";
  condition: WaitCondition;
}

interface KeyboardStep extends BaseStep {
  action: "keyboard";
  key: string; // e.g., "Enter", "Tab", "Escape"
}

interface ScrollStep extends BaseStep {
  action: "scroll";
  selector?: SelectorCascade;
  direction: "up" | "down";
  amount?: number;
}

// selectors.ts
interface SelectorCascade {
  testId?: string;       // data-testid or data-test
  id?: string;           // element id attribute
  aria?: AriaSelector;   // role + text
  xpathRelative?: string;
  xpathAbsolute?: string;
}

interface AriaSelector {
  role: string;
  name?: string;         // accessible name / text content
}

// assertions.ts
type Assertion =
  | ElementExistsAssertion
  | TextMatchesAssertion
  | NetworkRequestAssertion;

interface ElementExistsAssertion {
  type: "element-exists";
  selector: SelectorCascade;
  shouldExist?: boolean; // default true
}

interface TextMatchesAssertion {
  type: "text-matches";
  selector: SelectorCascade;
  expected: string;      // supports {{parameter}} interpolation
  matchType?: "exact" | "contains" | "regex";
}

interface NetworkRequestAssertion {
  type: "network-request";
  url: string;           // URL pattern (supports wildcards)
  method?: string;
  expectedStatus?: number;
  expectedBody?: Record<string, unknown>;
}

// parameters.ts
interface ParameterSet {
  name: string;
  values: Record<string, string | number | boolean>[];
}

// wait-conditions.ts
type WaitCondition =
  | WaitForElement
  | WaitForNavigation
  | WaitForNetworkIdle;

interface WaitForElement {
  type: "element";
  selector: SelectorCascade;
  state?: "visible" | "hidden" | "attached" | "detached";
}

interface WaitForNavigation {
  type: "navigation";
  url?: string; // optional URL pattern to wait for
}

interface WaitForNetworkIdle {
  type: "network-idle";
  maxInflight?: number; // default 0
  duration?: number;    // ms of idle time, default 500
}
```

**Implementation Notes:**
1. Create each type file with the interfaces above
2. Ensure all types are exported from the barrel `index.ts`
3. Use discriminated unions (`action` field for steps, `type` field for assertions/waits)
4. All optional fields should have documented defaults in JSDoc comments
5. The `{{parameter}}` interpolation syntax should be documented in JSDoc

**Edge Cases to Handle:**
- SelectorCascade must have at least one selector defined (documented, validated in AWT-003)
- Parameter interpolation syntax `{{paramName}}` must not conflict with YAML syntax
- Network assertions are optional and clearly marked as user-opt-in

**Acceptance Criteria:**
```gherkin
Feature: Test schema types

  Scenario: Type compilation
    Given all type files are created
    When TypeScript compiles the schema package
    Then compilation succeeds with no errors

  Scenario: Discriminated unions
    Given a TestStep variable
    When its action field is checked
    Then TypeScript narrows the type correctly for each action

  Scenario: Barrel exports
    Given another package imports from @test-runner/schema
    When it references TestSuite, TestPath, TestStep, SelectorCascade
    Then all types are available and properly typed
```

**Definition of Done:**
- [ ] All type files created in `packages/schema/src/types/`
- [ ] TypeScript compilation succeeds
- [ ] All types exported from package barrel
- [ ] JSDoc comments on all interfaces and optional fields
- [ ] Discriminated unions work correctly (verified by test file)

---

### Story 1.3: Implement Schema Validation with Zod
**ID:** AWT-003
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-002

**User Story:**
As a developer,
I want runtime validation of test schema files,
So that malformed test definitions are caught early with clear error messages before execution.

**Context:**
TypeScript types only provide compile-time safety. Since test files are loaded from YAML/JSON at runtime, we need runtime validation. Zod schemas mirror the TypeScript types and provide detailed validation errors.

**Technical Details:**
- **Files to Create**:
  - `packages/schema/src/validation/suite-schema.ts` — Zod schema for TestSuite
  - `packages/schema/src/validation/path-schema.ts` — Zod schema for TestPath
  - `packages/schema/src/validation/step-schema.ts` — Zod schema for TestStep (discriminated union)
  - `packages/schema/src/validation/selector-schema.ts` — Zod schema for SelectorCascade
  - `packages/schema/src/validation/assertion-schema.ts` — Zod schema for Assertion
  - `packages/schema/src/validation/wait-schema.ts` — Zod schema for WaitCondition
  - `packages/schema/src/validation/parameter-schema.ts` — Zod schema for ParameterSet
  - `packages/schema/src/validation/index.ts` — barrel export + `validateTestSuite()` function
  - `packages/schema/src/__tests__/validation.test.ts` — unit tests
- **Dependencies**: `zod@^3.x`, `vitest@^1.x` (dev dependency at root)
- **Patterns**: Zod discriminated unions mirroring TypeScript types

**Implementation Notes:**
1. Install zod in `packages/schema`
2. Create Zod schemas that exactly match the TypeScript interfaces from AWT-002
3. The `SelectorCascade` schema must validate that at least one selector is provided (use `.refine()`)
4. Export a `validateTestSuite(data: unknown): { success: true, data: TestSuite } | { success: false, errors: ValidationError[] }` function
5. `ValidationError` should include: path (dotted notation), message, received value
6. Write unit tests covering: valid suite, missing required fields, invalid selector (no selectors provided), invalid step action, parameter interpolation syntax in text fields

**Edge Cases to Handle:**
- SelectorCascade with zero selectors must fail validation with clear error: "At least one selector must be provided"
- Deeply nested validation errors must include full path (e.g., `paths[0].steps[2].selector`)
- Unknown action types should fail with "Invalid action. Expected: navigate, click, type, ..."
- Empty `paths` array should fail: "Test suite must contain at least one path"

**Acceptance Criteria:**
```gherkin
Feature: Schema validation

  Scenario: Valid test suite validates successfully
    Given a well-formed test suite object
    When validateTestSuite is called
    Then it returns success with the parsed data

  Scenario: Missing required fields
    Given a test suite missing the name field
    When validateTestSuite is called
    Then it returns failure with error path "name" and message "Required"

  Scenario: Empty selector cascade
    Given a click step with an empty selector object
    When validateTestSuite is called
    Then it returns failure with message "At least one selector must be provided"

  Scenario: Invalid step action
    Given a step with action "hover" (not supported)
    When validateTestSuite is called
    Then it returns failure listing valid action types
```

**Definition of Done:**
- [ ] Zod schemas created for all types
- [ ] `validateTestSuite()` function exported and working
- [ ] Validation errors include dotted path and clear messages
- [ ] At least one selector required in SelectorCascade enforced
- [ ] Unit tests pass with >90% coverage of validation logic
- [ ] `npm test` works from package root

---

### Story 1.4: Implement YAML/JSON Parser and Serializer
**ID:** AWT-004
**Priority:** High
**Estimated Complexity:** S
**Dependencies:** AWT-003

**User Story:**
As a developer,
I want to load test suites from YAML or JSON files and serialize back to both formats,
So that tests can be authored in human-friendly YAML and consumed programmatically.

**Context:**
YAML is the primary authoring format for humans. JSON is the internal/exchange format. The parser must detect format from file extension, parse the content, and run it through validation. The serializer is needed by the extension to export recorded tests.

**Technical Details:**
- **Files to Create**:
  - `packages/schema/src/parser/parse.ts` — `parseTestFile(filePath: string): Promise<TestSuite>`
  - `packages/schema/src/parser/serialize.ts` — `serializeTestSuite(suite: TestSuite, format: "yaml" | "json"): string`
  - `packages/schema/src/parser/index.ts` — barrel export
  - `packages/schema/src/__tests__/parser.test.ts` — unit tests
  - `packages/schema/src/__tests__/fixtures/sample-suite.yaml` — test fixture
  - `packages/schema/src/__tests__/fixtures/sample-suite.json` — test fixture
- **Dependencies**: `js-yaml@^4.x`, `@types/js-yaml` (dev)

**Implementation Notes:**
1. `parseTestFile` reads file, detects `.yaml`/`.yml` vs `.json` from extension
2. Parses content with js-yaml or JSON.parse
3. Runs through `validateTestSuite()` — throws `SchemaValidationError` on failure
4. `serializeTestSuite` converts a validated TestSuite to YAML or JSON string
5. Create a custom error class `SchemaValidationError` that includes all validation errors
6. Create sample fixture files that exercise all features: named paths, parameterization, selector cascades, assertions, waits

**Edge Cases to Handle:**
- File not found: throw with clear message including attempted path
- Empty file: throw "Test file is empty"
- Invalid YAML syntax: catch js-yaml error and wrap with file path context
- File with `.yml` extension should work same as `.yaml`
- Non-UTF8 encoding: read as UTF-8 with error handling

**Acceptance Criteria:**
```gherkin
Feature: YAML/JSON parsing

  Scenario: Parse valid YAML file
    Given a valid YAML test file at path "tests/login.yaml"
    When parseTestFile is called with that path
    Then it returns a validated TestSuite object

  Scenario: Parse valid JSON file
    Given a valid JSON test file at path "tests/login.json"
    When parseTestFile is called with that path
    Then it returns a validated TestSuite object

  Scenario: File not found
    Given a non-existent file path
    When parseTestFile is called
    Then it throws an error with message containing the file path

  Scenario: Invalid YAML content
    Given a YAML file with invalid schema (missing required fields)
    When parseTestFile is called
    Then it throws SchemaValidationError with detailed error list

  Scenario: Serialize to YAML
    Given a valid TestSuite object
    When serializeTestSuite is called with format "yaml"
    Then it returns a valid YAML string that can be re-parsed successfully
```

**Definition of Done:**
- [ ] `parseTestFile` handles .yaml, .yml, and .json files
- [ ] `serializeTestSuite` outputs valid YAML and JSON
- [ ] `SchemaValidationError` class with structured error details
- [ ] Sample fixture files created and used in tests
- [ ] Round-trip test: serialize then parse produces equivalent object
- [ ] All unit tests passing

---

### Story 1.5: Implement Parameter Interpolation Engine
**ID:** AWT-005
**Priority:** High
**Estimated Complexity:** S
**Dependencies:** AWT-002

**User Story:**
As a test author,
I want to use `{{parameterName}}` placeholders in my test steps,
So that I can run the same test flow with different data sets.

**Context:**
Parameterization allows one test path to run multiple times with different values. Parameters are defined at the suite level and referenced by paths. The interpolation engine replaces `{{paramName}}` placeholders in step text values and assertion expected values at runtime.

**Technical Details:**
- **Files to Create**:
  - `packages/schema/src/interpolation/interpolate.ts` — core interpolation function
  - `packages/schema/src/interpolation/resolve-parameters.ts` — resolves parameter sets for a path
  - `packages/schema/src/interpolation/index.ts` — barrel export
  - `packages/schema/src/__tests__/interpolation.test.ts` — unit tests

**Implementation Notes:**
1. `interpolateString(template: string, values: Record<string, string | number | boolean>): string` — replaces all `{{key}}` with corresponding value
2. `interpolateStep(step: TestStep, values: Record<string, ...>): TestStep` — deep-clones step and interpolates all string fields (text, url, expected, etc.)
3. `resolveParameterRuns(suite: TestSuite, path: TestPath): Record<string, ...>[]` — returns array of value sets for a path. If no parameterSetRef, returns single empty object.
4. Use regex `/\{\{(\w+)\}\}/g` for matching placeholders
5. If a placeholder references a missing parameter, throw with clear error: `Parameter "{{userName}}" not found in parameter set "loginData"`

**Edge Cases to Handle:**
- Nested placeholders (not supported, document this): `{{{{param}}}}` should be treated literally
- Placeholder in non-string context: only interpolate string fields
- Missing parameter: throw with placeholder name and available parameter names
- Empty string after interpolation: allowed (e.g., clearing a field)
- Boolean/number parameters should be converted to string when interpolated into text

**Acceptance Criteria:**
```gherkin
Feature: Parameter interpolation

  Scenario: Simple interpolation
    Given a type step with text "Hello {{username}}"
    And parameter values {"username": "alice"}
    When interpolateStep is called
    Then the step text becomes "Hello alice"

  Scenario: Multiple placeholders in one string
    Given a step with text "{{firstName}} {{lastName}}"
    And parameter values {"firstName": "Jane", "lastName": "Doe"}
    When interpolateStep is called
    Then the step text becomes "Jane Doe"

  Scenario: Missing parameter
    Given a step with text "{{unknown}}"
    And parameter values {"username": "alice"}
    When interpolateStep is called
    Then it throws an error listing "unknown" as missing and available params

  Scenario: No placeholders
    Given a step with text "Click the login button"
    When interpolateStep is called
    Then the step text remains unchanged

  Scenario: Numeric parameter
    Given a step with text "Enter {{amount}}"
    And parameter values {"amount": 100}
    When interpolateStep is called
    Then the step text becomes "Enter 100"
```

**Definition of Done:**
- [ ] `interpolateString` handles all placeholder patterns
- [ ] `interpolateStep` deep-clones and interpolates all string fields
- [ ] `resolveParameterRuns` correctly resolves parameter sets
- [ ] Missing parameters produce clear error messages
- [ ] All unit tests passing
- [ ] Exported from schema package barrel

---

## Epic 2: Test Runner Core
**Goal**: Build the test execution engine that reads test files, connects to Chrome MCP, executes steps, and collects results.
**Scope**: MCP client integration, step execution, selector resolution, smart waiting, assertion evaluation, result collection.

---

### Story 2.1: Implement Chrome MCP Client Wrapper
**ID:** AWT-006
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-001

**User Story:**
As a test runner,
I want a clean abstraction over the Chrome MCP server connection,
So that browser commands are easy to invoke and errors are handled consistently.

**Context:**
The Chrome MCP server provides browser automation capabilities. This wrapper encapsulates the MCP client connection, provides typed methods for common browser operations (navigate, click, type, evaluate JS, etc.), and handles connection lifecycle. This is the core integration point.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/mcp/mcp-client.ts` — MCP client connection manager
  - `packages/runner/src/mcp/browser-commands.ts` — typed browser command methods
  - `packages/runner/src/mcp/types.ts` — MCP response types
  - `packages/runner/src/mcp/index.ts` — barrel export
  - `packages/runner/src/__tests__/mcp-client.test.ts` — unit tests with mocks
- **Dependencies**: `@anthropic-ai/sdk` or direct MCP client library (determine from Chrome MCP server docs), `@test-runner/schema`

**Implementation Notes:**
1. Research the Chrome MCP server's tool interface — it likely exposes tools like `navigate`, `click`, `type`, `evaluate`, `screenshot`, etc.
2. Create `McpClient` class with:
   - `connect(config: McpConfig): Promise<void>` — establish connection
   - `disconnect(): Promise<void>` — clean shutdown
   - `callTool(name: string, args: Record<string, unknown>): Promise<McpResponse>` — generic tool call
   - `isConnected(): boolean`
3. Create `BrowserCommands` class that wraps McpClient with typed methods:
   - `navigate(url: string): Promise<void>`
   - `click(selector: string): Promise<void>`
   - `type(selector: string, text: string): Promise<void>`
   - `evaluate(script: string): Promise<unknown>`
   - `waitForSelector(selector: string, options?: WaitOptions): Promise<void>`
   - `getTextContent(selector: string): Promise<string>`
   - `screenshot(): Promise<Buffer>`
4. All methods should have configurable timeout with sensible defaults
5. Wrap MCP errors in custom `BrowserCommandError` with context about what was attempted

**Edge Cases to Handle:**
- MCP server not running: clear error "Chrome MCP server is not running. Start it with..."
- Connection lost mid-test: detect and report which step was executing
- Command timeout: wrap with step context
- Selector not found: include selector details in error

**Acceptance Criteria:**
```gherkin
Feature: Chrome MCP client wrapper

  Scenario: Successful connection
    Given the Chrome MCP server is running
    When connect() is called
    Then isConnected() returns true

  Scenario: Navigation
    Given an active MCP connection
    When navigate("https://example.com") is called
    Then the browser navigates to the URL

  Scenario: Connection failure
    Given the Chrome MCP server is NOT running
    When connect() is called
    Then it throws an error with message containing "Chrome MCP server"

  Scenario: Command after disconnect
    Given the client was connected and then disconnected
    When any browser command is called
    Then it throws "Not connected to Chrome MCP server"
```

**Definition of Done:**
- [ ] McpClient connects to and disconnects from Chrome MCP server
- [ ] BrowserCommands provides typed methods for all needed operations
- [ ] Custom error classes with context information
- [ ] Unit tests with mocked MCP responses
- [ ] Connection lifecycle properly managed

---

### Story 2.2: Implement Selector Resolution Engine
**ID:** AWT-007
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-006, AWT-002

**User Story:**
As a test runner,
I want to resolve elements using a priority-based selector cascade,
So that tests are resilient to UI changes by trying the most stable selectors first.

**Context:**
The selector cascade is a key differentiator. When a step targets an element, the runner tries selectors in priority order: data-testid, id, aria, relative xpath, absolute xpath. The first one that finds an element wins. This makes tests resilient because if a testid exists it's used, but fallbacks are available.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/selectors/selector-resolver.ts` — cascade resolution logic
  - `packages/runner/src/selectors/selector-builders.ts` — converts SelectorCascade entries to CSS/XPath strings
  - `packages/runner/src/selectors/types.ts` — resolved selector types
  - `packages/runner/src/selectors/index.ts` — barrel export
  - `packages/runner/src/__tests__/selector-resolver.test.ts` — unit tests

**Implementation Notes:**
1. `SelectorResolver` class takes a `BrowserCommands` instance
2. `resolve(cascade: SelectorCascade, timeout?: number): Promise<ResolvedSelector>` method:
   - Builds ordered list of selectors from the cascade (only those that are defined)
   - Priority order: testId -> id -> aria -> xpathRelative -> xpathAbsolute
   - For each selector, attempts to find element via `evaluate()` with timeout
   - Returns first successful match as `ResolvedSelector { type, value, element }`
   - If none match after trying all, throws `SelectorNotFoundError`
3. Selector building:
   - testId: `[data-testid="value"]` or `[data-test="value"]` (try both)
   - id: `#value`
   - aria: `[role="value"]` combined with text content check via JS evaluation
   - xpath: use `document.evaluate()` via MCP evaluate
4. `SelectorNotFoundError` must include: all selectors tried, the step description, and a suggestion to update selectors

**Edge Cases to Handle:**
- Multiple elements match a selector: use first match, log warning
- testId attribute name varies (`data-testid` vs `data-test`): try both
- Aria selector with special characters in name: escape properly
- XPath with quotes: handle single and double quote escaping
- Element exists but is hidden/disabled: still resolves (visibility check is separate)

**Acceptance Criteria:**
```gherkin
Feature: Selector cascade resolution

  Scenario: Resolves by testId (highest priority)
    Given a selector cascade with testId "login-btn" and id "btn-1"
    And an element with data-testid="login-btn" exists
    When resolve() is called
    Then it returns a resolved selector of type "testId"

  Scenario: Falls back to id when testId not found
    Given a selector cascade with testId "missing" and id "btn-1"
    And no element has data-testid="missing"
    And an element with id="btn-1" exists
    When resolve() is called
    Then it returns a resolved selector of type "id"

  Scenario: All selectors fail
    Given a selector cascade where no selectors match any element
    When resolve() is called
    Then it throws SelectorNotFoundError listing all attempted selectors

  Scenario: Aria role with text
    Given a selector cascade with aria role "button" and name "Submit"
    And a <button> element with text "Submit" exists
    When resolve() is called
    Then it returns a resolved selector of type "aria"
```

**Definition of Done:**
- [ ] Selector cascade tries selectors in priority order
- [ ] First successful match is returned
- [ ] All five selector types implemented
- [ ] `SelectorNotFoundError` includes all tried selectors
- [ ] Unit tests cover cascade priority and fallback behavior
- [ ] data-testid and data-test both supported

---

### Story 2.3: Implement Smart Wait System
**ID:** AWT-008
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-006, AWT-002

**User Story:**
As a test runner,
I want intelligent waiting mechanisms instead of hardcoded delays,
So that tests are both fast (no unnecessary waiting) and reliable (wait until ready).

**Context:**
Hardcoded `sleep(3000)` is the enemy of good test automation. Smart waits observe actual browser state: wait for elements to appear, navigation to complete, or network activity to settle. Each wait type has a configurable timeout.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/waits/wait-engine.ts` — main wait orchestration
  - `packages/runner/src/waits/element-waiter.ts` — wait for element state
  - `packages/runner/src/waits/navigation-waiter.ts` — wait for navigation
  - `packages/runner/src/waits/network-waiter.ts` — wait for network idle
  - `packages/runner/src/waits/index.ts` — barrel export
  - `packages/runner/src/__tests__/wait-engine.test.ts` — unit tests

**Implementation Notes:**
1. `WaitEngine` class takes `BrowserCommands` instance
2. `waitFor(condition: WaitCondition, timeout?: number): Promise<void>` dispatches to specific waiter
3. Element waiter: polls via `evaluate()` checking element existence and state (visible/hidden/attached/detached) using `requestAnimationFrame`-based polling or MutationObserver via injected script
4. Navigation waiter: monitors URL changes via `evaluate(() => window.location.href)` polling, or uses MCP's built-in navigation wait if available
5. Network idle waiter: injects a PerformanceObserver script to track pending requests, polls until inflight count <= maxInflight for specified duration
6. All waiters use polling with exponential backoff: start at 100ms, increase to max 1000ms
7. On timeout, throw `WaitTimeoutError` with: condition type, timeout value, last observed state

**Edge Cases to Handle:**
- Element appears then disappears during wait: if waiting for "visible", keep waiting
- Navigation triggered by JS (not link click): handle SPA-style navigation
- Network requests that never complete: timeout should win
- Multiple rapid navigations: wait for the final one to settle
- Zero timeout: check once immediately, no polling

**Acceptance Criteria:**
```gherkin
Feature: Smart wait system

  Scenario: Wait for element to become visible
    Given a wait condition for element with selector "#modal" state "visible"
    And the element appears after 500ms
    When waitFor() is called with 5000ms timeout
    Then it resolves successfully after approximately 500ms

  Scenario: Wait timeout exceeded
    Given a wait condition for element "#never-appears"
    And the element never appears
    When waitFor() is called with 2000ms timeout
    Then it throws WaitTimeoutError after 2000ms
    And the error includes "element" and the selector details

  Scenario: Wait for network idle
    Given a wait condition for network idle with 500ms duration
    And network requests complete after 300ms
    When waitFor() is called
    Then it resolves after approximately 800ms (300ms requests + 500ms idle)

  Scenario: Wait for navigation
    Given a wait condition for navigation
    And a page navigation occurs
    When waitFor() is called
    Then it resolves when the new page has loaded
```

**Definition of Done:**
- [ ] Element waiter supports visible/hidden/attached/detached states
- [ ] Navigation waiter detects URL changes and page loads
- [ ] Network idle waiter tracks inflight requests
- [ ] Polling uses exponential backoff (100ms to 1000ms)
- [ ] `WaitTimeoutError` includes full diagnostic information
- [ ] No hardcoded delays anywhere in the implementation
- [ ] Unit tests with timing assertions

---

### Story 2.4: Implement Step Executor
**ID:** AWT-009
**Priority:** High
**Estimated Complexity:** L
**Dependencies:** AWT-007, AWT-008, AWT-005

**User Story:**
As a test runner,
I want each test step type to be executed correctly against the browser,
So that recorded or authored test flows are replayed faithfully.

**Context:**
The step executor is the bridge between test schema steps and browser commands. It takes a TestStep, resolves selectors, executes the action, and handles smart waits. It applies parameter interpolation before execution.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/executor/step-executor.ts` — main executor dispatching by action type
  - `packages/runner/src/executor/actions/navigate-action.ts` — navigate handler
  - `packages/runner/src/executor/actions/click-action.ts` — click handler
  - `packages/runner/src/executor/actions/type-action.ts` — type handler
  - `packages/runner/src/executor/actions/select-action.ts` — select handler
  - `packages/runner/src/executor/actions/keyboard-action.ts` — keyboard handler
  - `packages/runner/src/executor/actions/scroll-action.ts` — scroll handler
  - `packages/runner/src/executor/actions/assert-action.ts` — assertion handler
  - `packages/runner/src/executor/actions/wait-action.ts` — wait handler
  - `packages/runner/src/executor/types.ts` — StepResult type
  - `packages/runner/src/executor/index.ts` — barrel export
  - `packages/runner/src/__tests__/step-executor.test.ts` — unit tests

**Implementation Notes:**
1. `StepExecutor` class receives `BrowserCommands`, `SelectorResolver`, `WaitEngine`
2. `execute(step: TestStep, params?: Record<string, ...>): Promise<StepResult>` method:
   - First, interpolate parameters into step
   - Dispatch to action handler based on `step.action`
   - Each action handler: resolve selector (if needed) -> execute command -> implicit wait
3. Action handlers:
   - **navigate**: call `browser.navigate(url)`, then wait for network idle
   - **click**: resolve selector, call `browser.click(resolved)`, wait for network idle briefly
   - **type**: resolve selector, optionally clear field first, call `browser.type(resolved, text)`
   - **select**: resolve selector, evaluate JS to set select value and trigger change event
   - **keyboard**: evaluate `dispatchEvent(new KeyboardEvent(...))`
   - **scroll**: evaluate `element.scrollBy()` or `window.scrollBy()`
   - **assert**: delegate to assertion handler (AWT-010)
   - **wait**: delegate to wait engine
4. `StepResult`:
   ```typescript
   interface StepResult {
     step: TestStep;
     status: "passed" | "failed" | "error";
     duration: number; // ms
     error?: { message: string; details?: string };
     selectorUsed?: { type: string; value: string }; // which selector won
   }
   ```
5. Wrap all execution in try/catch, always return StepResult (never throw from execute)
6. Add implicit wait-for-element before any action that uses a selector

**Edge Cases to Handle:**
- Type into readonly/disabled field: detect and report as error
- Click on element obscured by overlay: report error with element position info
- Navigate to invalid URL: catch and report
- Select option that doesn't exist: report available options in error
- Step timeout vs global timeout: step-level timeout overrides global default

**Acceptance Criteria:**
```gherkin
Feature: Step execution

  Scenario: Execute navigate step
    Given a navigate step with url "https://example.com"
    When the step is executed
    Then the browser navigates to the URL
    And StepResult has status "passed"

  Scenario: Execute click step with selector cascade
    Given a click step with testId "submit-btn"
    And the element exists on the page
    When the step is executed
    Then the element is clicked
    And StepResult includes selectorUsed type "testId"

  Scenario: Execute type step with parameter interpolation
    Given a type step with text "{{email}}"
    And parameters {"email": "test@example.com"}
    When the step is executed
    Then "test@example.com" is typed into the field

  Scenario: Step execution failure
    Given a click step targeting a non-existent element
    When the step is executed
    Then StepResult has status "failed"
    And error includes all attempted selectors

  Scenario: Step with clearFirst
    Given a type step with clearFirst=true
    When the step is executed
    Then the field is cleared before typing new text
```

**Definition of Done:**
- [ ] All 8 action types implemented and dispatched correctly
- [ ] Parameter interpolation applied before execution
- [ ] Selector cascade used for all element-targeting actions
- [ ] Implicit waits before element interactions
- [ ] StepResult always returned (no thrown exceptions from execute)
- [ ] StepResult includes timing and selector information
- [ ] Unit tests for each action type

---

### Story 2.5: Implement Assertion Evaluator
**ID:** AWT-010
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-007, AWT-006

**User Story:**
As a test runner,
I want to evaluate assertions against the current browser state,
So that test paths can verify expected outcomes.

**Context:**
Assertions verify the browser state matches expectations. Three types: element-exists (check DOM), text-matches (check content), network-request (check API calls). Network assertions are opt-in and require the user to provide expected data.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/assertions/assertion-evaluator.ts` — main evaluator dispatching by type
  - `packages/runner/src/assertions/element-exists.ts` — element existence check
  - `packages/runner/src/assertions/text-matches.ts` — text content matching
  - `packages/runner/src/assertions/network-request.ts` — network request validation
  - `packages/runner/src/assertions/types.ts` — AssertionResult type
  - `packages/runner/src/assertions/index.ts` — barrel export
  - `packages/runner/src/__tests__/assertion-evaluator.test.ts` — unit tests

**Implementation Notes:**
1. `AssertionEvaluator` class receives `BrowserCommands`, `SelectorResolver`
2. `evaluate(assertion: Assertion, params?: Record<string, ...>): Promise<AssertionResult>`:
   - Interpolate parameters in assertion fields
   - Dispatch by `assertion.type`
3. Element exists:
   - Resolve selector cascade
   - If `shouldExist=true` (default) and found: pass
   - If `shouldExist=false` and NOT found: pass
   - Otherwise: fail with details
4. Text matches:
   - Resolve selector, get text content via `browser.getTextContent()`
   - Compare based on `matchType`: exact (===), contains (includes), regex (new RegExp test)
   - On failure, include actual vs expected text
5. Network request:
   - Inject a performance observer script before the test path starts to capture requests
   - After assertion point, check captured requests matching URL pattern and method
   - Validate status and body if provided
   - This is the most complex — may need a `NetworkCapture` helper class
6. `AssertionResult`:
   ```typescript
   interface AssertionResult {
     assertion: Assertion;
     passed: boolean;
     actual?: string;
     expected?: string;
     message: string;
   }
   ```

**Edge Cases to Handle:**
- Text with whitespace variations: trim by default, option for exact whitespace matching
- Regex with invalid syntax: catch and report as assertion error, not crash
- Network assertion with no matching requests: list captured requests in error
- Element exists check for hidden element: element in DOM but display:none still "exists"
- Multiple elements matching selector for text check: use first match, warn

**Acceptance Criteria:**
```gherkin
Feature: Assertion evaluation

  Scenario: Element exists - passes
    Given an element-exists assertion for selector testId "header"
    And the element exists in the DOM
    When evaluate() is called
    Then it returns passed=true

  Scenario: Element should not exist - passes
    Given an element-exists assertion with shouldExist=false for selector id "error-msg"
    And no element with that id exists
    When evaluate() is called
    Then it returns passed=true

  Scenario: Text matches - exact
    Given a text-matches assertion expecting "Welcome, Alice"
    And the element contains "Welcome, Alice"
    When evaluate() is called
    Then it returns passed=true

  Scenario: Text matches - contains
    Given a text-matches assertion with matchType "contains" expecting "Alice"
    And the element contains "Welcome, Alice!"
    When evaluate() is called
    Then it returns passed=true

  Scenario: Text mismatch
    Given a text-matches assertion expecting "Alice"
    And the element contains "Bob"
    When evaluate() is called
    Then it returns passed=false with actual="Bob" and expected="Alice"
```

**Definition of Done:**
- [ ] All three assertion types implemented
- [ ] Parameter interpolation in assertion expected values
- [ ] Clear actual vs expected in failure messages
- [ ] Network assertion captures requests via injected observer
- [ ] Regex assertions handle invalid patterns gracefully
- [ ] Unit tests for all assertion types and match modes

---

### Story 2.6: Implement Test Path Runner and Suite Orchestrator
**ID:** AWT-011
**Priority:** High
**Estimated Complexity:** L
**Dependencies:** AWT-009, AWT-010, AWT-004

**User Story:**
As a developer,
I want to run named test paths or entire test suites,
So that I can execute specific scenarios or full regression suites.

**Context:**
The orchestrator ties everything together. It loads a test file, resolves which paths to run (specific names, tagged paths, or defaults), handles parameterization (running a path multiple times with different data), executes setup/teardown, and collects results into a structured report.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/orchestrator/path-runner.ts` — runs a single test path
  - `packages/runner/src/orchestrator/suite-runner.ts` — orchestrates full suite
  - `packages/runner/src/orchestrator/run-options.ts` — RunOptions type
  - `packages/runner/src/orchestrator/run-result.ts` — SuiteResult, PathResult types
  - `packages/runner/src/orchestrator/index.ts` — barrel export
  - `packages/runner/src/__tests__/suite-runner.test.ts` — unit tests

**Implementation Notes:**
1. `RunOptions`:
   ```typescript
   interface RunOptions {
     paths?: string[];      // specific path names to run
     tags?: string[];       // run paths matching these tags
     defaultsOnly?: boolean; // only run paths with isDefault=true
     timeout?: number;       // override default timeout
     stopOnFailure?: boolean; // stop suite on first path failure
     parallel?: boolean;     // future: run paths in parallel (default false)
   }
   ```
2. `PathRunner`:
   - Takes `StepExecutor` and a `TestPath`
   - Executes steps sequentially
   - Collects `StepResult[]`
   - Returns `PathResult { path: TestPath, parameterValues?: Record, steps: StepResult[], status, duration }`
3. `SuiteRunner`:
   - `run(filePath: string, options?: RunOptions): Promise<SuiteResult>`
   - Parses test file
   - Filters paths by options (names, tags, defaults)
   - For each path: resolve parameter runs, execute setup, run path, execute teardown
   - If parameterized: run path once per parameter set
   - Collects `PathResult[]` into `SuiteResult { suite, paths: PathResult[], summary: { total, passed, failed, errors }, duration }`
4. Setup/teardown run before/after EACH path (not each step)
5. If `stopOnFailure` and a path fails, skip remaining paths

**Edge Cases to Handle:**
- No paths match filter: return result with warning, not error
- Path name not found: throw with available path names listed
- All paths filtered out: return empty result with message
- Setup failure: mark path as error, still run teardown
- Teardown failure: log warning but don't mark path as failed
- Parameterized path with empty values array: skip with warning

**Acceptance Criteria:**
```gherkin
Feature: Test suite orchestration

  Scenario: Run specific named path
    Given a suite with paths "login-success" and "login-failure"
    And options { paths: ["login-success"] }
    When run() is called
    Then only the "login-success" path is executed

  Scenario: Run all default paths
    Given a suite with 3 paths, 2 marked isDefault=true
    And no path filter specified
    When run() is called with defaultsOnly=true
    Then only the 2 default paths are executed

  Scenario: Parameterized path execution
    Given a path referencing parameterSet "users" with 3 value sets
    When the path is run
    Then it executes 3 times, once per parameter set
    And results include parameter values used for each run

  Scenario: Setup and teardown
    Given a suite with setup steps and teardown steps
    When a path is run
    Then setup runs before the path
    And teardown runs after the path even if path fails

  Scenario: Stop on failure
    Given options { stopOnFailure: true }
    And the first path fails
    When the suite runs
    Then remaining paths are skipped
    And summary shows skipped count
```

**Definition of Done:**
- [ ] Path filtering by name, tag, and isDefault works correctly
- [ ] Parameterized paths run once per parameter set
- [ ] Setup/teardown execute around each path
- [ ] SuiteResult contains complete summary statistics
- [ ] stopOnFailure respected
- [ ] Unit tests cover all filtering and orchestration scenarios

---

## Epic 3: CLI and Reporting
**Goal**: Provide a command-line interface for running tests and generate human-readable reports.
**Scope**: CLI commands, console output, HTML report generation, JSON report output.

---

### Story 3.1: Implement CLI Entry Point and Command Structure
**ID:** AWT-012
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-011

**User Story:**
As a developer,
I want a CLI tool to run tests from the command line,
So that I can execute test suites locally and in CI pipelines.

**Context:**
The CLI is the primary user interface for the test runner. It should support running test files with various options (path selection, tags, output format). It should also provide a `validate` command to check test files without running them.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/cli/cli.ts` — main CLI entry point
  - `packages/runner/src/cli/commands/run.ts` — run command handler
  - `packages/runner/src/cli/commands/validate.ts` — validate command handler
  - `packages/runner/src/cli/commands/list.ts` — list paths/tags in a test file
  - `packages/runner/src/cli/options.ts` — CLI option definitions
  - `packages/runner/src/cli/output/console-reporter.ts` — real-time console output
  - `packages/runner/src/cli/index.ts` — barrel export
  - `packages/runner/bin/awt.ts` — executable entry point
- **Dependencies**: `commander@^12.x` (CLI framework), `chalk@^5.x` (colored output), `ora@^8.x` (spinners)

**Implementation Notes:**
1. CLI commands:
   ```
   awt run <file> [options]
     --path, -p <name>     Run specific path(s) (repeatable)
     --tag, -t <tag>       Run paths with tag(s) (repeatable)
     --defaults-only       Run only default paths
     --timeout <ms>        Override default timeout
     --stop-on-failure     Stop on first path failure
     --output, -o <format> Output format: console, json, html (default: console)
     --report-file <path>  Write report to file
     --headless            Run in headless mode (CI)
     --base-url <url>      Override suite baseUrl

   awt validate <file>
     Validates test file schema without executing

   awt list <file>
     Lists all paths and tags in a test file
   ```
2. `ConsoleReporter` provides real-time output:
   - Suite start: print name and path count
   - Path start: print name with spinner
   - Step progress: update spinner with step description
   - Step pass: green checkmark
   - Step fail: red X with error details
   - Suite summary: total/passed/failed/duration
3. Executable `bin/awt.ts` with shebang for `npx` usage
4. Add `"bin": { "awt": "./bin/awt.js" }` to runner package.json

**Edge Cases to Handle:**
- No file argument: show help
- File not found: clear error with path
- Invalid option combination: validate and report
- Ctrl+C during run: graceful shutdown, print partial results
- ANSI colors in CI: detect and disable if not TTY

**Acceptance Criteria:**
```gherkin
Feature: CLI interface

  Scenario: Run a test file
    Given a valid test file "tests/login.yaml"
    When "awt run tests/login.yaml" is executed
    Then the test suite runs and console output shows results

  Scenario: Run specific path
    Given a test file with paths "happy" and "error"
    When "awt run tests/login.yaml --path happy" is executed
    Then only the "happy" path runs

  Scenario: Validate a test file
    Given a test file with schema errors
    When "awt validate tests/bad.yaml" is executed
    Then validation errors are printed
    And exit code is 1

  Scenario: List paths in a file
    Given a test file with 3 paths
    When "awt list tests/login.yaml" is executed
    Then all 3 path names and their tags are printed

  Scenario: Headless CI mode
    Given a valid test file
    When "awt run tests/login.yaml --headless --output json" is executed
    Then tests run in headless mode
    And JSON results are written to stdout
```

**Definition of Done:**
- [ ] Three CLI commands: run, validate, list
- [ ] All CLI options implemented and documented
- [ ] ConsoleReporter shows real-time test progress
- [ ] Exit codes: 0 for success, 1 for test failures, 2 for errors
- [ ] `npx awt` works from project root
- [ ] Help text for all commands and options
- [ ] Graceful Ctrl+C handling

---

### Story 3.2: Implement HTML Report Generator
**ID:** AWT-013
**Priority:** Medium
**Estimated Complexity:** M
**Dependencies:** AWT-011

**User Story:**
As a QA engineer,
I want HTML test reports with detailed results,
So that I can review test outcomes in a browser-friendly format and share with the team.

**Context:**
HTML reports are essential for CI pipelines and team visibility. The report should show suite summary, individual path results, step-by-step details with timing, and failure diagnostics.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/reporters/html-reporter.ts` — HTML report generator
  - `packages/runner/src/reporters/json-reporter.ts` — JSON report writer
  - `packages/runner/src/reporters/report-types.ts` — shared report types
  - `packages/runner/src/reporters/templates/report-template.html` — HTML template (inline, no external deps)
  - `packages/runner/src/reporters/index.ts` — barrel export
  - `packages/runner/src/__tests__/reporters.test.ts` — unit tests

**Implementation Notes:**
1. HTML report is self-contained (CSS inline, no external dependencies)
2. Report sections:
   - Header: suite name, date, duration, pass/fail counts
   - Summary bar: visual pass/fail ratio
   - Path list: expandable sections for each path
   - Step details: each step with status icon, duration, selector used
   - Failure details: error message, expected vs actual, selector cascade attempted
   - Parameterization: show which parameter values were used per run
3. JSON reporter: write `SuiteResult` as formatted JSON file
4. Template approach: use template literal strings (no template engine dependency)
5. Include basic filtering: show all / failures only / passed only (via JS in the HTML)

**Edge Cases to Handle:**
- Very long error messages: truncate with expandable "show more"
- Special HTML characters in test data: escape properly
- Empty suite (no paths run): show "No paths executed" message
- Large reports (100+ paths): ensure DOM performance with lazy rendering

**Acceptance Criteria:**
```gherkin
Feature: Test reports

  Scenario: Generate HTML report
    Given a completed SuiteResult with mixed pass/fail
    When HtmlReporter.generate(result, outputPath) is called
    Then an HTML file is written to the output path
    And it contains suite summary, path results, and step details

  Scenario: Generate JSON report
    Given a completed SuiteResult
    When JsonReporter.generate(result, outputPath) is called
    Then a formatted JSON file is written to the output path
    And it is valid JSON matching the SuiteResult structure

  Scenario: HTML report with failures
    Given a SuiteResult with failed assertions
    When the HTML report is opened in a browser
    Then failed steps show error details with expected vs actual values

  Scenario: Parameterized path in report
    Given a path that ran 3 times with different parameters
    When the HTML report is generated
    Then each parameterized run shows the parameter values used
```

**Definition of Done:**
- [ ] Self-contained HTML report with inline CSS/JS
- [ ] Suite summary with counts and duration
- [ ] Per-path and per-step details
- [ ] Failure diagnostics with expected vs actual
- [ ] JSON reporter outputs valid, formatted JSON
- [ ] HTML special characters properly escaped
- [ ] Report opens correctly in Chrome, Firefox, Edge

---

## Epic 4: Chrome Extension — Recorder
**Goal**: Build a Chrome Extension (Manifest V3) that records user interactions and exports them as test scenario YAML/JSON files.
**Scope**: Extension UI, interaction recording, selector capture, assertion insertion, export functionality.

---

### Story 4.1: Scaffold Chrome Extension (Manifest V3)
**ID:** AWT-014
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-001

**User Story:**
As a developer,
I want the Chrome Extension scaffolded with Manifest V3 structure,
So that I can load it in Chrome and begin building recorder features.

**Context:**
The extension needs a service worker (background script), a popup UI for start/stop recording, a content script for capturing interactions, and a devtools panel for assertion building. This story sets up the structure and build pipeline.

**Technical Details:**
- **Files to Create**:
  - `packages/extension/manifest.json` — Manifest V3 configuration
  - `packages/extension/src/background/service-worker.ts` — background service worker
  - `packages/extension/src/popup/popup.html` — popup UI
  - `packages/extension/src/popup/popup.ts` — popup logic
  - `packages/extension/src/popup/popup.css` — popup styles
  - `packages/extension/src/content/content-script.ts` — content script entry
  - `packages/extension/src/shared/messages.ts` — message types between scripts
  - `packages/extension/src/shared/storage.ts` — chrome.storage helpers
  - `packages/extension/webpack.config.ts` — build configuration
  - `packages/extension/package.json` — update with build scripts and dependencies

- **Dependencies**: `webpack@^5`, `ts-loader`, `copy-webpack-plugin`, `chrome-types`

**Implementation Notes:**
1. Manifest V3 configuration:
   ```json
   {
     "manifest_version": 3,
     "name": "Automated Web Tester Recorder",
     "version": "1.0.0",
     "permissions": ["activeTab", "storage", "scripting"],
     "host_permissions": ["<all_urls>"],
     "background": { "service_worker": "background.js" },
     "action": { "default_popup": "popup.html" },
     "content_scripts": [{
       "matches": ["<all_urls>"],
       "js": ["content-script.js"],
       "run_at": "document_start"
     }]
   }
   ```
2. Message types: `START_RECORDING`, `STOP_RECORDING`, `INTERACTION_CAPTURED`, `GET_STATUS`
3. Service worker manages recording state via chrome.storage.session
4. Popup shows: recording status, start/stop button, recorded step count
5. Webpack builds all entry points and copies manifest + HTML to dist
6. Build command: `npm run build` in extension package

**Edge Cases to Handle:**
- Service worker idle timeout (MV3 limitation): persist state in chrome.storage.session
- Multiple tabs: record only the active tab, warn if tab changes
- Extension reload during recording: recover state from storage
- Content script injection on already-loaded pages: handle via `chrome.scripting.executeScript`

**Acceptance Criteria:**
```gherkin
Feature: Extension scaffold

  Scenario: Load extension in Chrome
    Given the extension is built
    When loaded as unpacked extension in chrome://extensions
    Then no errors appear in the extension page
    And the popup opens when clicking the extension icon

  Scenario: Popup shows initial state
    Given the extension is loaded
    When the popup is opened
    Then it shows "Not Recording" status
    And a "Start Recording" button is visible

  Scenario: Build succeeds
    Given all source files are in place
    When "npm run build" is executed in the extension package
    Then the dist/ folder contains compiled JS, HTML, and manifest
```

**Definition of Done:**
- [ ] Manifest V3 configuration with all required permissions
- [ ] Service worker, popup, and content script entry points compile
- [ ] Webpack build produces working dist/ folder
- [ ] Extension loads in Chrome without errors
- [ ] Message passing types defined for all communication channels
- [ ] chrome.storage helpers for state persistence

---

### Story 4.2: Implement Interaction Recorder (Content Script)
**ID:** AWT-015
**Priority:** High
**Estimated Complexity:** L
**Dependencies:** AWT-014, AWT-002

**User Story:**
As a tester,
I want my browser interactions automatically captured while recording,
So that I can generate test scenarios without writing code.

**Context:**
The content script listens to DOM events (click, input, change, keydown, submit, navigation) and captures them as structured step data. For each interaction, it also captures ALL available selectors for the target element.

**Technical Details:**
- **Files to Create**:
  - `packages/extension/src/content/interaction-listener.ts` — event listener setup
  - `packages/extension/src/content/selector-extractor.ts` — extract all selectors for an element
  - `packages/extension/src/content/step-builder.ts` — convert DOM event to TestStep
  - `packages/extension/src/content/input-tracker.ts` — debounced text input tracking
  - `packages/extension/src/__tests__/selector-extractor.test.ts` — unit tests

**Implementation Notes:**
1. `InteractionListener` attaches event listeners when recording starts, removes when stopped:
   - `click` (capture phase): record click with target selectors
   - `input`/`change`: debounce text input (wait 500ms after last keystroke), record final value
   - `keydown`: capture Enter, Tab, Escape as keyboard steps
   - `submit`: record form submission
   - Navigation: detect via `beforeunload` or URL change observation
2. `SelectorExtractor.extractAll(element: HTMLElement): SelectorCascade`:
   - `testId`: check `data-testid` and `data-test` attributes
   - `id`: check `id` attribute (skip auto-generated IDs like `react-select-123`)
   - `aria`: get `role` attribute and `aria-label` or computed accessible name
   - `xpathRelative`: generate relative XPath (e.g., `//button[text()='Login']`)
   - `xpathAbsolute`: generate absolute XPath from document root
3. Auto-generated ID detection heuristics: skip IDs matching patterns like `/^(ember|react|ng|vue|:r)[_-]?\d/i`
4. Input tracking: don't record each keystroke, batch into single type step with final value
5. Send captured steps to service worker via `chrome.runtime.sendMessage`

**Edge Cases to Handle:**
- Shadow DOM elements: traverse shadow roots for selector extraction
- Iframes: content script needs to be injected into iframes too
- Dynamically added elements: event delegation on document
- SVG elements: XPath differs for SVG namespace
- Input type="password": capture the step but mask the value with placeholder `{{password}}`
- File input: record as interaction but note file path is not portable

**Acceptance Criteria:**
```gherkin
Feature: Interaction recording

  Scenario: Record a click
    Given recording is active
    When the user clicks a button with data-testid="submit"
    Then a click step is captured with testId="submit"
    And all other available selectors are included in the cascade

  Scenario: Record text input
    Given recording is active
    When the user types "hello world" into an input field
    And stops typing for 500ms
    Then a single type step is captured with text "hello world"
    And the input's selectors are captured

  Scenario: Record keyboard action
    Given recording is active
    When the user presses Enter
    Then a keyboard step is captured with key "Enter"

  Scenario: Record navigation
    Given recording is active
    When the page navigates to a new URL
    Then a navigate step is captured with the new URL

  Scenario: Password field masking
    Given recording is active
    When the user types into a password field
    Then the type step captures text as "{{password}}"

  Scenario: Selector extraction completeness
    Given a button with id="btn", data-testid="submit-btn", role="button", text "Submit"
    When selectors are extracted
    Then the cascade includes testId, id, aria (role+name), xpathRelative, xpathAbsolute
```

**Definition of Done:**
- [ ] Click, type, keyboard, and navigation events captured
- [ ] Text input debounced into single type steps
- [ ] All five selector types extracted per element
- [ ] Auto-generated IDs filtered out
- [ ] Password fields masked with placeholder
- [ ] Steps sent to service worker via message passing
- [ ] Unit tests for selector extraction logic

---

### Story 4.3: Implement Recording Session Manager (Service Worker)
**ID:** AWT-016
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-014, AWT-015

**User Story:**
As a tester,
I want to start and stop recording sessions and see captured steps,
So that I can control when interactions are recorded and review them before export.

**Context:**
The service worker manages the recording lifecycle: start/stop, accumulate steps from the content script, persist state across service worker restarts (MV3 limitation), and provide step data to the popup and export features.

**Technical Details:**
- **Files to Create**:
  - `packages/extension/src/background/session-manager.ts` — recording session state management
  - `packages/extension/src/background/message-handler.ts` — handle messages from content script and popup
  - `packages/extension/src/background/tab-tracker.ts` — track which tab is being recorded
  - Update `packages/extension/src/background/service-worker.ts` — wire up components

**Implementation Notes:**
1. `SessionManager`:
   - State: `{ isRecording: boolean, tabId: number | null, steps: TestStep[], startTime: number, baseUrl: string }`
   - `startRecording(tabId: number)`: set state, notify content script, store in chrome.storage.session
   - `stopRecording()`: finalize steps, store result
   - `addStep(step: TestStep)`: append to steps array, persist
   - `getSteps()`: return current steps
   - `clearSession()`: reset state
2. Persist state in `chrome.storage.session` to survive service worker restarts
3. Message handler routes:
   - `START_RECORDING` (from popup): start session for active tab
   - `STOP_RECORDING` (from popup): stop session
   - `INTERACTION_CAPTURED` (from content script): add step
   - `GET_STATUS` (from popup): return current session state
   - `GET_STEPS` (from popup): return captured steps
   - `CLEAR_STEPS` (from popup): clear captured steps
   - `ADD_ASSERTION` (from popup): insert assertion step
4. Tab tracking: if user navigates away from recorded tab, pause capture with warning
5. Badge text: show step count on extension icon while recording

**Edge Cases to Handle:**
- Service worker restart: restore state from chrome.storage.session on wake
- Tab closed during recording: stop recording, preserve captured steps
- Tab navigation: update baseUrl if the domain changes
- Rapid step additions: batch storage writes to avoid quota issues
- Multiple popup opens: all should see current state

**Acceptance Criteria:**
```gherkin
Feature: Recording session management

  Scenario: Start recording
    Given recording is not active
    When START_RECORDING message is received with tabId
    Then isRecording becomes true
    And content script is notified to begin capturing
    And extension badge shows "REC"

  Scenario: Capture steps during recording
    Given recording is active
    When INTERACTION_CAPTURED messages arrive
    Then steps are accumulated in order
    And badge shows current step count

  Scenario: Stop recording
    Given recording is active with 5 captured steps
    When STOP_RECORDING message is received
    Then isRecording becomes false
    And the 5 steps are preserved for export

  Scenario: Service worker restart
    Given recording was active with 3 steps
    When the service worker restarts
    Then state is restored from chrome.storage.session
    And recording continues from step 4

  Scenario: Tab closed during recording
    Given recording is active on tab 123
    When tab 123 is closed
    Then recording stops automatically
    And captured steps are preserved
```

**Definition of Done:**
- [ ] Start/stop recording lifecycle works correctly
- [ ] Steps accumulated and persisted across service worker restarts
- [ ] Message routing handles all message types
- [ ] Badge text updates with step count
- [ ] Tab close detection stops recording gracefully
- [ ] State stored in chrome.storage.session

---

### Story 4.4: Build Popup UI for Recording Control
**ID:** AWT-017
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-016

**User Story:**
As a tester,
I want a popup interface to control recording and review captured steps,
So that I have a clear UI for managing my test recording sessions.

**Context:**
The popup is the main user interface of the extension. It shows recording status, provides start/stop controls, displays captured steps with the option to delete/reorder, and offers export options.

**Technical Details:**
- **Files to Modify/Create**:
  - `packages/extension/src/popup/popup.html` — update with full UI structure
  - `packages/extension/src/popup/popup.ts` — update with full logic
  - `packages/extension/src/popup/popup.css` — update with styles
  - `packages/extension/src/popup/components/step-list.ts` — step list component
  - `packages/extension/src/popup/components/step-item.ts` — individual step display
  - `packages/extension/src/popup/components/export-panel.ts` — export options

**Implementation Notes:**
1. Popup layout (no framework, vanilla TS + DOM):
   - Header: "AWT Recorder" title
   - Status bar: recording indicator (red dot when recording), timer
   - Controls: Start/Stop button, Clear button
   - Step list: scrollable list of captured steps
     - Each step shows: action icon, description, selector summary
     - Delete button per step
     - Drag handle for reordering (optional, can be deferred)
   - Add Assertion button: opens assertion builder (see AWT-018)
   - Export section: format selector (YAML/JSON), suite name input, export button
2. Popup dimensions: 350px wide, max 500px tall
3. Communicate with service worker for all state changes
4. Auto-refresh step list when popup opens (query service worker)
5. Show step descriptions in human-readable format:
   - Click: "Click [selector summary]"
   - Type: "Type 'text...' into [selector summary]"
   - Navigate: "Navigate to [url]"
   - Assert: "Assert [assertion type]"

**Edge Cases to Handle:**
- Long text in type step: truncate with ellipsis
- Many steps (50+): virtual scrolling or pagination
- Popup opened while not recording: show last session's steps if available
- No steps captured: show helpful message "Start recording to capture interactions"

**Acceptance Criteria:**
```gherkin
Feature: Popup UI

  Scenario: Initial state - not recording
    Given no recording session is active
    When the popup is opened
    Then it shows "Not Recording" status
    And "Start Recording" button is enabled
    And step list is empty or shows previous session

  Scenario: Recording in progress
    Given a recording session is active with 3 steps
    When the popup is opened
    Then it shows "Recording" with red indicator
    And "Stop Recording" button is shown
    And 3 steps are listed with descriptions

  Scenario: Delete a step
    Given 5 steps are captured
    When the user clicks delete on step 3
    Then step 3 is removed
    And the list updates to show 4 steps

  Scenario: Export steps
    Given a completed recording with steps
    When the user enters suite name and clicks Export YAML
    Then a YAML file is downloaded containing the test suite
```

**Definition of Done:**
- [ ] Popup shows recording status and controls
- [ ] Step list displays all captured steps with descriptions
- [ ] Delete step functionality works
- [ ] Export button triggers file download (YAML or JSON)
- [ ] UI is clean and usable at 350px width
- [ ] All state communicated via service worker messages

---

### Story 4.5: Implement Assertion Builder in Extension
**ID:** AWT-018
**Priority:** Medium
**Estimated Complexity:** M
**Dependencies:** AWT-017, AWT-015

**User Story:**
As a tester,
I want to add assertions to my recorded test by selecting elements and defining expectations,
So that my exported tests verify actual outcomes, not just replay actions.

**Context:**
After or during recording, the tester should be able to add assertions. The simplest flow: click "Add Assertion" in popup, then click an element on the page, then choose assertion type (exists, text matches). For network assertions, the user must explicitly provide expected data.

**Technical Details:**
- **Files to Create**:
  - `packages/extension/src/content/element-picker.ts` — visual element picker (highlight on hover, click to select)
  - `packages/extension/src/popup/components/assertion-builder.ts` — assertion configuration UI
  - `packages/extension/src/content/element-highlighter.ts` — highlight overlay for hovered elements

**Implementation Notes:**
1. Element picker flow:
   - User clicks "Add Assertion" in popup
   - Popup sends `START_ELEMENT_PICK` to content script
   - Content script enters pick mode: elements highlight on hover with blue overlay
   - User clicks element: content script extracts selectors and text content
   - Content script sends `ELEMENT_PICKED` to popup with selector cascade and current text
   - Popup shows assertion builder with pre-filled data
2. Assertion builder UI:
   - Shows selected element info (tag, text preview, selectors)
   - Assertion type dropdown: "Element Exists", "Text Matches"
   - For text matches: pre-filled expected text, match type selector (exact/contains/regex)
   - "Add to Steps" button: sends assertion step to service worker
   - "Cancel" button: returns to step list
3. Network assertion (separate flow):
   - Button "Add Network Assertion" in popup
   - User fills in: URL pattern, method, expected status, expected body (JSON textarea)
   - No element picking needed
4. Element highlighter: absolute-positioned div overlay with `pointer-events: none`, blue border, semi-transparent background

**Edge Cases to Handle:**
- Element picker on elements inside iframes: handle cross-frame picking
- Element disappears after picking (dynamic content): use captured selectors
- Very small elements: ensure highlight is visible (minimum size)
- User clicks outside page (e.g., browser chrome): ignore
- Escape key during pick mode: cancel and return to popup

**Acceptance Criteria:**
```gherkin
Feature: Assertion builder

  Scenario: Add element exists assertion
    Given recording has some steps
    When user clicks "Add Assertion" and picks an element
    And selects "Element Exists" type
    And clicks "Add to Steps"
    Then an assert step with element-exists type is added to the step list

  Scenario: Add text matches assertion
    Given user picks an element containing "Welcome, User"
    When "Text Matches" type is selected
    Then expected text is pre-filled with "Welcome, User"
    And user can choose match type (exact/contains/regex)

  Scenario: Cancel element picking
    Given element pick mode is active
    When the user presses Escape
    Then pick mode is cancelled
    And the popup returns to normal view

  Scenario: Add network assertion
    Given user clicks "Add Network Assertion"
    When user fills URL "*/api/login", method "POST", status 200
    And clicks "Add to Steps"
    Then a network-request assertion step is added
```

**Definition of Done:**
- [ ] Element picker with visual highlighting works
- [ ] Element exists assertion can be added
- [ ] Text matches assertion pre-fills from selected element
- [ ] Network assertion form with manual input
- [ ] All assertion types integrate into step list
- [ ] Escape cancels pick mode

---

### Story 4.6: Implement Test Export from Extension
**ID:** AWT-019
**Priority:** High
**Estimated Complexity:** M
**Dependencies:** AWT-017, AWT-004

**User Story:**
As a tester,
I want to export my recorded session as a YAML or JSON test file,
So that I can use it with the test runner or share it with my team.

**Context:**
This is the final step of the recording workflow. The export takes accumulated steps, wraps them in the test suite schema, and downloads as a file. The user can configure suite name, path name, and select format.

**Technical Details:**
- **Files to Create**:
  - `packages/extension/src/export/suite-builder.ts` — builds TestSuite from recorded steps
  - `packages/extension/src/export/file-exporter.ts` — triggers file download
  - `packages/extension/src/export/yaml-serializer.ts` — lightweight YAML serializer (or bundle js-yaml)

**Implementation Notes:**
1. `SuiteBuilder`:
   - Takes: steps array, suite name, path name, base URL (from first navigate step or recorded tab URL)
   - Produces: `TestSuite` object with single `TestPath`
   - Auto-detect baseUrl from the first navigation step
   - Mark the path as `isDefault: true`
   - Set reasonable defaults: `defaultTimeout: 30000`
2. Export form in popup (part of export-panel from AWT-017):
   - Suite name input (default: page title or domain)
   - Path name input (default: "recorded-path")
   - Format: YAML / JSON radio buttons
   - "Export" button
3. `FileExporter.download(content: string, filename: string)`:
   - Create blob URL
   - Use `chrome.downloads.download()` or create anchor element with download attribute
   - Filename: `{suiteName}.{yaml|json}`
4. YAML serialization: bundle a minimal YAML serializer or use js-yaml (add to extension dependencies and bundle via webpack)
5. The exported YAML should be clean and human-readable with comments explaining the structure

**Edge Cases to Handle:**
- No steps recorded: disable export button, show message
- No navigation step: use current tab URL as baseUrl
- Very long recorded session: warn about file size
- Special characters in suite name: sanitize for filename
- Duplicate path names: append number suffix

**Acceptance Criteria:**
```gherkin
Feature: Test export

  Scenario: Export as YAML
    Given a recording session with 10 steps
    When the user enters suite name "Login Test" and clicks Export YAML
    Then a file "login-test.yaml" is downloaded
    And the file contains a valid TestSuite with the 10 steps

  Scenario: Export as JSON
    Given a recording session with steps
    When the user clicks Export JSON
    Then a JSON file is downloaded with valid TestSuite structure

  Scenario: Auto-detected base URL
    Given the first recorded step is navigate to "https://app.example.com/login"
    When exporting
    Then baseUrl is set to "https://app.example.com"

  Scenario: Empty recording
    Given no steps have been recorded
    When the export panel is visible
    Then the Export button is disabled
    And a message says "Record some interactions first"
```

**Definition of Done:**
- [ ] SuiteBuilder creates valid TestSuite from recorded steps
- [ ] YAML export produces clean, human-readable output
- [ ] JSON export produces formatted JSON
- [ ] File downloads with appropriate name and extension
- [ ] BaseUrl auto-detected from navigation
- [ ] Exported files pass schema validation (AWT-003)

---

## Epic 5: Integration, CI, and Sample Tests
**Goal**: Wire everything together, create sample test files, add CI mode support, and ensure end-to-end functionality.
**Scope**: End-to-end integration, CI headless mode, sample test suites, documentation.

---

### Story 5.1: Implement CI/Headless Execution Mode
**ID:** AWT-020
**Priority:** Medium
**Estimated Complexity:** M
**Dependencies:** AWT-012

**User Story:**
As a CI pipeline,
I want to run tests in headless mode with structured output,
So that tests can execute automatically in CI/CD without a visible browser.

**Context:**
CI mode is essential for integrating automated tests into build pipelines. The runner must support headless Chrome via MCP, output JSON results for parsing by CI tools, and return proper exit codes.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/config/runner-config.ts` — configuration loading (env vars, config file, CLI args)
  - `packages/runner/src/config/defaults.ts` — default configuration values
  - `packages/runner/src/ci/ci-runner.ts` — CI-specific runner wrapper
  - `packages/runner/src/__tests__/ci-runner.test.ts` — unit tests

**Implementation Notes:**
1. `RunnerConfig`:
   ```typescript
   interface RunnerConfig {
     mcpServerUrl?: string;    // Chrome MCP server endpoint
     headless: boolean;         // default false, true in CI
     timeout: number;           // default 30000
     retries: number;           // default 0
     outputFormat: "console" | "json" | "html";
     reportPath?: string;       // where to write report
     baseUrlOverride?: string;  // override suite baseUrl
     screenshotOnFailure: boolean; // capture screenshot on step failure
   }
   ```
2. Config resolution order: defaults < config file (.awtrc.json) < env vars (AWT_*) < CLI args
3. CI detection: check `CI`, `GITHUB_ACTIONS`, `JENKINS_URL`, `GITLAB_CI` env vars
4. When CI detected and no explicit headless flag: default to headless=true
5. CI runner:
   - Suppresses interactive console output (spinners, colors)
   - Outputs JSON result to stdout or file
   - Exit code 0: all pass, 1: any failure, 2: execution error
   - Supports `--retries N` to retry failed paths

**Edge Cases to Handle:**
- MCP server not reachable in CI: clear error with setup instructions
- Screenshot on failure in headless: ensure screenshots work without display
- Report path directory doesn't exist: create it
- Config file not found: use defaults silently
- Conflicting config sources: later source wins (CLI > env > file > defaults)

**Acceptance Criteria:**
```gherkin
Feature: CI/Headless mode

  Scenario: Auto-detect CI environment
    Given GITHUB_ACTIONS=true environment variable is set
    When the runner starts without explicit headless flag
    Then headless mode is automatically enabled

  Scenario: JSON output in CI
    Given CI mode is active with output=json
    When tests complete
    Then JSON result is written to stdout
    And exit code reflects test outcome (0=pass, 1=fail)

  Scenario: Screenshot on failure
    Given screenshotOnFailure is enabled
    When a step fails
    Then a screenshot is captured and included in the report

  Scenario: Config file loading
    Given a .awtrc.json file exists in the project root
    When the runner starts
    Then configuration is loaded from the file
    And CLI arguments override file values
```

**Definition of Done:**
- [ ] Configuration resolution chain works correctly
- [ ] CI environment auto-detection works
- [ ] Headless mode executes without visible browser
- [ ] JSON output to stdout or file
- [ ] Exit codes match specification
- [ ] Screenshot on failure captured and included in report
- [ ] Config file (.awtrc.json) support

---

### Story 5.2: Create Sample Test Suites and Documentation
**ID:** AWT-021
**Priority:** Medium
**Estimated Complexity:** S
**Dependencies:** AWT-004

**User Story:**
As a new user,
I want sample test files and clear documentation,
So that I can understand the schema format and start writing tests quickly.

**Context:**
Good examples are the best documentation. Sample test files demonstrate the full range of schema features. A README ties everything together.

**Technical Details:**
- **Files to Create**:
  - `examples/login-flow.yaml` — complete login test with happy path and error paths
  - `examples/search-flow.yaml` — search functionality with parameterization
  - `examples/form-validation.yaml` — form with assertions and multiple inputs
  - `examples/README.md` — examples documentation
  - `README.md` — project root README
  - `docs/schema-reference.md` — complete schema reference with all fields documented
  - `docs/selector-guide.md` — guide to selector cascade and best practices
  - `docs/getting-started.md` — quick start guide

**Implementation Notes:**
1. `login-flow.yaml` should demonstrate:
   - Multiple named paths: "login-success", "login-invalid-password", "login-empty-fields"
   - Selector cascade with multiple selectors per element
   - Assertions: element exists, text matches
   - Setup (navigate to login page) and teardown
   - Tags: happy-path, smoke, error-handling
2. `search-flow.yaml` should demonstrate:
   - Parameterization: search for different terms
   - Wait for network idle after search
   - Text matches with "contains" matchType
3. `form-validation.yaml` should demonstrate:
   - Multiple form fields with type steps
   - Select dropdown
   - Form submission
   - Validation error assertions
4. README should cover: project overview, installation, quick start, architecture diagram, extension usage, CLI reference
5. Schema reference should document every field with examples

**Acceptance Criteria:**
```gherkin
Feature: Sample tests and documentation

  Scenario: Sample files are valid
    Given all example YAML files
    When parsed by the schema parser
    Then all pass validation successfully

  Scenario: README completeness
    Given the project README
    When a developer reads it
    Then they understand: purpose, installation, basic usage, architecture

  Scenario: Schema reference
    Given the schema reference document
    When a developer looks up any schema field
    Then they find its type, description, default value, and example
```

**Definition of Done:**
- [ ] Three example YAML files covering all major features
- [ ] All examples pass schema validation
- [ ] Project README with installation, usage, and architecture
- [ ] Schema reference covering all types and fields
- [ ] Selector guide with best practices
- [ ] Getting started guide with step-by-step walkthrough

---

### Story 5.3: End-to-End Integration Test
**ID:** AWT-022
**Priority:** High
**Estimated Complexity:** L
**Dependencies:** AWT-011, AWT-012, AWT-013

**User Story:**
As a developer,
I want end-to-end tests that verify the entire pipeline works,
So that I have confidence the system works correctly from file loading through execution to reporting.

**Context:**
Integration tests verify the full pipeline: load YAML file, connect to Chrome MCP, execute steps, collect results, generate report. These tests require a running Chrome MCP server and a test target page.

**Technical Details:**
- **Files to Create**:
  - `packages/runner/src/__tests__/e2e/setup.ts` — E2E test setup (start MCP server, create test page)
  - `packages/runner/src/__tests__/e2e/full-pipeline.test.ts` — end-to-end pipeline test
  - `packages/runner/src/__tests__/e2e/selector-cascade.test.ts` — E2E selector cascade test
  - `packages/runner/src/__tests__/e2e/parameterization.test.ts` — E2E parameterized test
  - `packages/runner/src/__tests__/e2e/fixtures/test-page.html` — static HTML test target
  - `packages/runner/src/__tests__/e2e/fixtures/basic-suite.yaml` — test suite fixture

**Implementation Notes:**
1. Use a local HTTP server (e.g., `http-server` or built-in Node HTTP server) to serve test-page.html
2. Test page includes: login form, search input, buttons with various selector types, dynamic content areas
3. Full pipeline test:
   - Load fixture YAML
   - Run via SuiteRunner
   - Verify all steps pass
   - Verify report output
4. Selector cascade test:
   - Create elements with various selector combinations
   - Verify resolution priority order
5. Parameterization test:
   - Run parameterized suite
   - Verify correct number of runs
   - Verify parameter values applied correctly
6. Mark E2E tests separately from unit tests: `vitest` workspace or separate config

**Edge Cases to Handle:**
- MCP server not available: skip E2E tests with clear message
- Port conflicts for test HTTP server: use random available port
- Test page load timing: use smart waits, not delays
- Cleanup: ensure browser state is clean between tests

**Acceptance Criteria:**
```gherkin
Feature: End-to-end integration

  Scenario: Full pipeline execution
    Given a YAML test suite targeting the test page
    And Chrome MCP server is running
    When the suite is executed via SuiteRunner
    Then all paths execute successfully
    And results contain correct pass/fail counts
    And HTML report is generated

  Scenario: Selector cascade in practice
    Given a test page with elements having various selector types
    And a test suite targeting elements by cascade
    When executed
    Then each element is found by the highest-priority available selector

  Scenario: Parameterized execution
    Given a suite with parameterized path (3 data sets)
    When executed
    Then the path runs 3 times
    And each run uses the correct parameter values
```

**Definition of Done:**
- [ ] Local test HTTP server serving test page
- [ ] Test page with diverse selector types and interactive elements
- [ ] Full pipeline E2E test passing
- [ ] Selector cascade E2E test passing
- [ ] Parameterization E2E test passing
- [ ] E2E tests clearly separated from unit tests
- [ ] CI can run E2E tests (with MCP server available)

---

## Dependency Graph

```
AWT-001 (Monorepo Setup)
  ├── AWT-002 (Schema Types) ──── AWT-003 (Zod Validation) ──── AWT-004 (Parser)
  │     └── AWT-005 (Interpolation)
  ├── AWT-006 (MCP Client)
  │     ├── AWT-007 (Selector Resolver)
  │     ├── AWT-008 (Smart Waits)
  │     └── AWT-010 (Assertions)
  └── AWT-014 (Extension Scaffold)
        ├── AWT-015 (Interaction Recorder)
        └── AWT-016 (Session Manager) ── AWT-017 (Popup UI) ── AWT-018 (Assertion Builder)
                                                              └── AWT-019 (Export)

AWT-007 + AWT-008 + AWT-005 ──── AWT-009 (Step Executor)
AWT-009 + AWT-010 + AWT-004 ──── AWT-011 (Suite Orchestrator)
AWT-011 ──── AWT-012 (CLI) ──── AWT-020 (CI Mode)
AWT-011 ──── AWT-013 (Reports)
AWT-011 + AWT-012 + AWT-013 ──── AWT-022 (E2E Tests)
AWT-004 ──── AWT-021 (Samples & Docs)
```

## Parallel Work Streams

These can proceed simultaneously after AWT-001:

**Stream A (Schema):** AWT-002 -> AWT-003 -> AWT-004 -> AWT-005
**Stream B (Runner Core):** AWT-006 -> AWT-007, AWT-008, AWT-010 (parallel) -> AWT-009
**Stream C (Extension):** AWT-014 -> AWT-015, AWT-016 (parallel) -> AWT-017 -> AWT-018, AWT-019

Convergence points:
- AWT-009 requires Stream A (AWT-005) + Stream B (AWT-007, AWT-008)
- AWT-011 requires AWT-009 + AWT-010 + AWT-004
- AWT-019 requires AWT-004 (for serialization)
