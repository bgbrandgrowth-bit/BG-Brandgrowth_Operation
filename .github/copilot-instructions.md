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

## Form architecture — Single Source of Truth
Every module form must follow a Single Source of Truth architecture. Do not build isolated or duplicated forms.

### Core rules
- Do not create separate form markup for create, edit, modal, drawer, quick-create, or detail pages.
- Build one shared reusable form component per module (e.g. `RequestForm`, `ContractForm`, `ClientForm`).
- Never create `RequestCreateForm`, `RequestEditForm`, `RequestPopupForm` as separate markup — only as thin wrappers around the shared form.
- Centralize in one source: field definitions, validation rules, labels, placeholders, help text, select options, button names, loading text, success/error messages.
- All pages must consume the same form component and action footer.
- Control differences between pages via props/config only: `mode`, `readonly`, `hiddenFields`, `disabledFields`, `compact`, `context`.
- Keep frontend and backend field names and payload structure aligned across all entry points.
- If the form changes, the update must automatically affect all pages using it.

### Modes
Support at minimum: `create`, `edit`, `view`, `approve`, `duplicate`.

### Page responsibility (thin wrappers only)
Pages must only: load data, pass mode/config, define submit endpoint/action, handle permissions, and provide layout shell. Pages must not redefine field markup.

### Shared action footer
Use one shared footer/action component controlling: primary button label, cancel label, loading text, button style, disabled state, and optional back/delete buttons.

### Centralized labels and messages
Do not hardcode button names or messages per page. Use a central config:
- create submit → `Create [Entity]`
- edit submit → `Save Changes`
- approve submit → `Approve [Entity]`
- cancel → `Cancel`
- success/error messages defined once per action

### Select options
All dropdown/radio/select option arrays must be defined once and imported — never redefined in multiple files.

### Validation
Validation must come from one source. Frontend and backend rules must stay consistent. Do not allow edit rules to differ from create rules without an explicit documented reason.

### Standard file structure (Next.js / React)
```
/components/{module}/
  {Module}Form.tsx          ← one shared form
  {Module}FormActions.tsx   ← one shared footer
  {module}-form-schema.ts   ← field definitions
  {module}-validation.ts    ← validation rules
  {module}-form-labels.ts   ← labels, messages, button text, options
/app/(dashboard)/{module}/
  page.tsx                  ← list page
  create/page.tsx           ← thin wrapper, mode=create
  [id]/edit/page.tsx        ← thin wrapper, mode=edit
  [id]/page.tsx             ← thin wrapper, mode=view
```

### Anti-duplication checklist — Copilot must NOT
- Create a second form UI for the edit page when a shared form already exists.
- Hardcode different button names across pages.
- Redefine select options in multiple files.
- Redefine field labels in multiple pages.
- Build a new modal form if the main shared form already exists.
- Add ad hoc validation outside the central validation source.
- Create inconsistent field order for the same module.

### Before delivering any form work
- [ ] One shared form component exists
- [ ] Schema/fields defined once
- [ ] Validation defined once
- [ ] Labels, options, messages defined once
- [ ] Action footer shared
- [ ] Pages are thin wrappers only
- [ ] A field change in the schema updates all entry points automatically
