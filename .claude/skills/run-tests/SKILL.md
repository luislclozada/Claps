---
name: run-tests
description: Execute automated browser tests from YAML/JSON files via Chrome MCP
disable-model-invocation: true
allowed-tools: Read, Glob, Grep, Bash
---

# AWT Test Runner

Execute automated browser tests defined in YAML or JSON files using the Chrome MCP server.

## Usage

```
/run-tests <file-or-path-name> [--params key=value ...]
```

### Examples

```
/run-tests tests/login.yaml                    # Run all paths in suite
/run-tests tests/login.yaml login_happy_path    # Run specific named path
/run-tests tests/login.yaml --params user=admin password=secret
```

## Execution Instructions

You are the test runner. When invoked, follow these steps **exactly and consistently**:

### Step 1: Parse Arguments

Parse `$ARGUMENTS` to extract:
- **File path**: The YAML/JSON test file (first argument)
- **Path name** (optional): Specific test path to run (second argument, if not prefixed with `--`)
- **Parameter overrides** (optional): `--params key=value` pairs

### Step 2: Load and Validate Test Suite

1. Read the test file using the Read tool
2. Parse it as YAML or JSON (detect from extension, or try JSON then YAML)
3. Validate the structure matches the AWT test schema:
   - Must have `name`, `baseUrl`, and `paths` array
   - Each path must have `name` and `steps` array
   - Each step must have an `action` field

If validation fails, report the specific error and stop.

### Step 3: Resolve Parameters

1. Start with suite-level `parameters`
2. Merge path-level `parameters` (overrides suite-level)
3. Merge CLI `--params` overrides (highest priority)
4. Replace all `{{paramName}}` placeholders in string values throughout the suite
5. If any placeholder references an undefined parameter, report the error and stop

### Step 4: Determine Which Paths to Run

- If a specific path name was given, run only that path
- If no path name given and `defaultPath` is set, run only the default path
- If no path name and no default, run ALL paths in order
- Report which path(s) will execute before starting

### Step 5: Execute Each Path

For each path, execute steps **sequentially in order**. For each step:

#### Pre-Step Wait

If the step has a `wait` configuration, execute it BEFORE the action:
- `element`: Wait for the selector to appear on the page (poll every 500ms up to timeout)
- `navigation`: Wait for the page to finish navigating
- `network-idle`: Wait until no network requests are pending
- `delay`: Wait the specified duration in milliseconds

#### Resolve Element Selector

For steps that target an element, try selectors in this **exact priority order** (stop at first match):

1. `dataTestId` -> Use Chrome MCP to find `[data-testid="value"]`
2. `dataTest` -> Use Chrome MCP to find `[data-test="value"]`
3. `id` -> Use Chrome MCP to find `#value`
4. `ariaRole` + `ariaText` -> Use Chrome MCP to find element by ARIA role and text
5. `xpathRelative` -> Use Chrome MCP to evaluate relative XPath
6. `xpathAbsolute` -> Use Chrome MCP to evaluate absolute XPath

If NO selector matches an element on the page, the step FAILS. Report which selectors were tried.

#### Execute Action

Execute the action using Chrome MCP tools:

| Action | Chrome MCP Operation |
|--------|---------------------|
| `navigate` | Navigate to the `url` value |
| `click` | Click the resolved element |
| `type` | If `clearBefore` is true, clear the field first. Then type the `text` value |
| `keypress` | Press the specified `key` |
| `hover` | Hover over the resolved element |
| `scroll` | Scroll to element or by offset (x, y) |
| `select` | Select the option with `value` from the dropdown |
| `wait` | Execute the wait `config` (already handled if in pre-step, but standalone waits use this) |

#### Post-Step Assertion

If the step has an `assertion`, evaluate it AFTER the action:

- `element-exists`: Check if the selector resolves to an element. If `negate` is true, assert it does NOT exist.
- `text-matches`: Get the element's text content, then check against `text` using `mode`:
  - `contains`: text includes the expected string
  - `equals`: text exactly matches
  - `regex`: text matches the regex pattern
- `network-request`: Check if a network request matching `urlPattern` was made, optionally with the specified `method`, `expectedStatus`, and `bodyMatch`

If an assertion fails, the step FAILS. Report the expected vs actual values.

### Step 6: Report Results

After all paths complete, provide a summary:

```
Test Suite: [name]
================================
Path: [path-name]      [PASSED/FAILED]
  Step 1: [description or action]  [OK/FAIL]
  Step 2: [description or action]  [OK/FAIL]
  ...
================================
Results: X passed, Y failed
```

## Critical Rules for Consistency

1. **Always follow the exact step order** — never reorder, skip, or add steps
2. **Always use the selector cascade** — try selectors in priority order, stop at first match
3. **Always wait before acting** — respect pre-step waits, never skip them
4. **Always assert after acting** — respect post-step assertions, never skip them
5. **Never improvise** — only execute what the YAML defines, nothing more
6. **Fail fast** — if a step fails, stop the current path and report the error
7. **Be deterministic** — given the same YAML and page state, produce the same actions every time

## Test Schema Reference

```yaml
name: "Suite Name"
baseUrl: "https://example.com"
parameters:
  username: "testuser"
  password: "testpass"
defaultPath: "happy_path"
paths:
  - name: "happy_path"
    description: "Main success scenario"
    tags: ["smoke", "happy-path"]
    parameters:
      extraParam: "value"
    steps:
      - action: navigate
        url: "{{baseUrl}}/login"
        description: "Go to login page"
        wait:
          type: network-idle
          timeout: 5000
      - action: type
        selector:
          dataTestId: "email-input"
          id: "email"
          xpathRelative: "//input[@name='email']"
        text: "{{username}}"
        clearBefore: true
      - action: click
        selector:
          dataTestId: "submit-btn"
        assertion:
          type: element-exists
          selector:
            dataTestId: "dashboard"
          timeout: 5000
```
