# AWT Recorder - Chrome Extension

A Chrome Extension (Manifest V3) for recording browser interactions to generate automated test scenarios.

## Features

- **Interaction Recording**: Automatically captures clicks, text inputs, keypresses, and navigation events
- **Smart Selector Extraction**: Generates multiple selector strategies for robust element targeting:
  - `data-testid` and `data-test` attributes
  - Element IDs
  - ARIA roles and accessible text
  - Relative and absolute XPath
- **Visual Assertion Builder**: Hover and click to add assertions to recorded steps
  - Element existence checks
  - Text matching (contains, equals, regex)
- **Export Formats**: Export recorded tests as YAML or JSON
- **Session Management**: Recording state persists across page navigations

## Architecture

### Core Modules

#### `src/types.ts` - Type Definitions
Self-contained TypeScript types for the extension, mirroring the schema types from `@awt/schema`.

#### `src/selectorExtractor.ts` - Selector Extraction
Pure functions that extract all available selectors from DOM elements following the selector cascade strategy.

**Key Functions:**
- `extractAllSelectors(element)` - Returns all available selectors for an element
- `getDataTestId()`, `getDataTest()`, `getElementId()` - Attribute-based selectors
- `getAriaRole()`, `getAriaText()` - ARIA-based selectors
- `getRelativeXPath()`, `getAbsoluteXPath()` - XPath-based selectors

#### `src/contentScript.ts` - Interaction Recorder
Injected into every page to capture user interactions when recording is active.

**Responsibilities:**
- Listen for DOM events (click, input, change, keydown) in capture phase
- Extract selectors for target elements
- Generate human-readable descriptions for actions
- Send recorded steps to the service worker
- Navigate to assertion mode when requested

#### `src/background.ts` - Service Worker
Manages recording state and session storage.

**Message Handlers:**
- `START_RECORDING` - Initialize new recording session
- `STOP_RECORDING` - Stop recording
- `GET_STATE` - Return current state and steps
- `ADD_STEP` - Add a recorded step
- `ADD_ASSERTION` - Attach assertion to last step
- `CLEAR_STEPS` - Clear all recorded steps
- `EXPORT` - Generate test suite from recorded steps

#### `src/assertionBuilder.ts` - Visual Assertion Builder
Overlay UI for selecting elements and defining assertions.

**Features:**
- Hover highlighting of elements
- Click to select element
- Dialog for assertion configuration
- Escape key to cancel

#### `src/popup.ts` + `src/popup.html` - Extension UI
Popup interface for controlling the recorder.

**UI Elements:**
- Record/Stop toggle button with visual indicator
- Step counter and scrollable step list
- Suite configuration inputs (name, base URL, path name)
- Add assertion button
- Export buttons (YAML/JSON)
- Clear button

#### `src/messages.ts` - Message Types
Discriminated unions for type-safe communication between extension components.

#### `src/exportService.ts` - Export Logic
Converts recorded steps to TestSuite schema format and serializes to YAML/JSON.

## Build & Development

### Install Dependencies
```bash
npm install
```

### Build for Production
```bash
npm run build
```

### Build for Development (with watch mode)
```bash
npm run build:dev
```

### Load in Chrome
1. Build the extension: `npm run build`
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Select the `dist` folder from this package

## Usage

1. Click the extension icon to open the popup
2. Enter suite name, base URL, and path name
3. Click "Start Recording"
4. Interact with the web page (clicks, typing, navigation)
5. Optionally add assertions to steps using "Add Assertion to Last Step"
6. Click "Stop Recording"
7. Export as YAML or JSON

## Design Principles

### SOLID Compliance
- **Single Responsibility**: Each module has one clear purpose
  - `selectorExtractor` - selector extraction only
  - `contentScript` - event capture only
  - `background` - state management only
  - `exportService` - export logic only
- **Open/Closed**: Selector strategies can be extended without modifying existing code
- **Dependency Inversion**: Content script depends on selector extractor abstraction

### Clean Code
- Meaningful names that reveal intent
- Small, focused functions
- No unnecessary comments
- Pure functions where possible (selector extraction)

### YAGNI
- Only implements specified features
- No premature abstractions
- No dead code

## File Structure

```
packages/extension/
├── src/
│   ├── types.ts              # Type definitions
│   ├── messages.ts           # Message type definitions
│   ├── selectorExtractor.ts  # Selector extraction logic
│   ├── contentScript.ts      # Interaction recorder
│   ├── background.ts         # Service worker
│   ├── assertionBuilder.ts   # Visual assertion builder
│   ├── exportService.ts      # Export to YAML/JSON
│   ├── popup.ts              # Popup controller
│   └── popup.html            # Popup UI
├── icons/                    # Extension icons (16x16, 48x48, 128x128)
├── dist/                     # Build output
├── manifest.json             # Extension manifest
├── webpack.config.cjs        # Webpack configuration
├── tsconfig.json             # TypeScript configuration
└── package.json              # Package configuration
```

## Technical Notes

### Manifest V3
This extension uses Manifest V3 (latest Chrome extension standard):
- Service worker instead of background page
- `chrome.storage.session` for ephemeral state
- `chrome.scripting` API for dynamic script injection

### Event Listeners
- Uses capture phase listeners to ensure events are captured before page handlers
- Passive listeners where possible to avoid blocking page interactions
- Careful event filtering to avoid recording internal extension interactions

### Selector Strategy
The extension captures ALL available selectors to maximize test reliability:
1. Prefer semantic selectors (`data-testid`, `aria-role`)
2. Fall back to structural selectors (ID, XPath)
3. Use relative XPath when possible for maintainability

### Type Safety
- Self-contained types (no runtime dependency on `@awt/schema`)
- Discriminated unions for message passing
- Strict TypeScript configuration

## Limitations & Future Enhancements

### Current Limitations
- No icon files included (placeholder SVG provided)
- Assertion builder requires manual activation per assertion
- No support for file uploads or complex drag-and-drop

### Potential Enhancements
- Auto-detect page state changes for implicit waits
- Network request recording for API assertions
- Screenshot capture for visual regression testing
- Bulk assertion mode
