# Automated Web Tester (AWT)

## Project Overview
Automated web testing platform that uses Chrome MCP server for browser control. Tests are defined in YAML/JSON files and executed via a Claude Code skill. A Chrome Extension records user interactions to generate test files.

## Architecture
- `packages/schema` — Shared test schema types, Zod validation, YAML/JSON parsing, parameter interpolation
- `packages/extension` — Chrome Extension (Manifest V3) for recording test scenarios
- `.claude/commands/` — Claude Code skill for test execution via Chrome MCP

## Coding Conventions

### Principles
- **SOLID** — Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion
- **YAGNI** — Don't build what isn't needed yet
- **Clean Code** — Meaningful names, small functions, no comments for obvious code
- **DDD** — Rich domain models with behavior, not anemic data bags

### Naming
- Files: `camelCase.ts`
- Types/Interfaces: `PascalCase`
- Functions/Variables: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Packages: `@awt/package-name`

### TypeScript
- Strict mode always
- Prefer discriminated unions over inheritance
- Use `readonly` for immutable data
- No `any` — use `unknown` with type guards
- Prefer pure functions where possible

### Testing
- Framework: Vitest
- Test files: `*.test.ts` co-located with source
- Focus on behavior, not implementation details

### Error Handling
- Custom error classes extending `Error`
- Fail fast with descriptive messages
- No silent swallowing of errors

### Imports
- Use workspace references: `@awt/schema`
- Barrel exports via `index.ts` per package

## Test Schema Format
Tests use YAML (primary) or JSON. Each test suite has named paths. Each path has ordered steps.
Selectors use a cascade: `data-testid` > `id` > `aria` > `xpath-relative` > `xpath-absolute`.

## Commands
- `npm run build` — Build all packages
- `npm run test` — Run all tests
- `npm run build:schema` — Build schema package only
