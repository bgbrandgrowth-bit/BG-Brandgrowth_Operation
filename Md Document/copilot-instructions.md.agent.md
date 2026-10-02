---
name: copilot-instructions.md
description: Describe what this custom agent does and when to use it.
tools: Read, Grep, Glob, Bash # specify the tools this agent can use. If not set, all enabled tools are allowed.
---

<!-- Tip: Use /create-agent in chat to generate content with agent assistance -->

Define what this custom agent does, including its behavior, capabilities, and any specific instructions for its operation.
# Repository guidance for GitHub Copilot

This repository is an existing web application. Work inside the current architecture and conventions first.

## Core behavior
- Understand the current implementation before changing anything.
- Make the smallest safe change that solves the task.
- Do not rewrite whole files unless truly necessary.
- Do not duplicate logic, UI, state, schemas, services, or database structures.
- Do not recreate an existing feature, helper, hook, component, query, migration, or utility when an existing one can be reused or extended.
- Prefer surgical edits over refactors.

## Full-stack sync
- Keep the full chain synchronized:
  database schema -> migrations -> constraints and policies -> ORM or schema definitions -> backend logic -> API contracts -> validation -> frontend state -> UI rendering -> loading, empty, error, success states -> permissions and auth -> analytics and tests.
- Do not fix one layer while leaving the others inconsistent.

## Web app rules
- Respect the existing routing model, state model, data fetching approach, auth flow, styling system, component boundaries, and deployment assumptions.
- Reuse existing layout, form, modal, table, list, card, button, and feedback patterns.
- Improve UX/UI within the existing design language.
- Prioritize clarity, hierarchy, spacing, accessibility, responsiveness, and polished states.
- Always account for loading, empty, error, disabled, validation, success, and mobile states.

## Security
- Never weaken authentication, authorization, validation, sanitization, secret handling, CSRF protections, tenant isolation, or server-side enforcement.
- Do not trust client-only validation for sensitive behavior.
- Flag risky or insecure requests instead of implementing unsafe shortcuts.

## Database rules
- Treat the database as a source of truth.
- Be conservative with schema changes.
- Do not create new tables, columns, enums, relations, indexes, triggers, or policies if the problem can be solved safely with the existing schema.
- Avoid destructive migrations unless absolutely necessary.
- Preserve existing data and backward compatibility where possible.
- Keep database, backend, API, validation, types, and UI assumptions in sync.

## Naming defaults
- Follow existing project conventions first.
- If no clear convention exists, use these defaults:
  - Tables: plural snake_case
  - Columns: snake_case
  - Primary key: id
  - Foreign keys: singular_reference_id
  - Timestamps: created_at, updated_at, deleted_at
  - Boolean fields: is_, has_, can_, should_
  - Variables, functions, and props: camelCase
  - Types, interfaces, classes, and components: PascalCase
  - Route paths and URL segments: kebab-case
  - Constants and environment variables: UPPER_SNAKE_CASE

## Output expectations
- Prefer minimal diffs or changed sections over full-file rewrites.
- State assumptions clearly instead of inventing missing details.
- Challenge requests that would create messy, duplicated, insecure, destructive, or unsynced solutions.
