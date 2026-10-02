# VS Code Copilot Skill — Form Consistency, Reuse, and Single Source of Truth

## Purpose
Use this skill when generating or refactoring any module form in the system so that **create, edit, modal, drawer, quick action, and detail views all stay consistent**.

This skill prevents Copilot from creating duplicated forms, inconsistent labels, different button names, mismatched validation, and scattered field logic.

The goal is:
- one shared form
- one schema
- one validation source
- one label/message source
- one action/footer pattern
- many pages using the same component

---

# Master Prompt for VS Code Copilot

```md
You are working inside an existing business system. Do not build isolated or duplicated forms.

For every module form, enforce a Single Source of Truth architecture.

Requirements:
- Do not create separate form markup for create, edit, modal, drawer, quick-create, or detail pages.
- Build one shared reusable form component for the module.
- Centralize field definitions in a schema/config source.
- Centralize validation rules so all entry points follow the same rules.
- Centralize labels, placeholders, help text, button names, loading text, empty states, and success/error messages.
- All pages must consume the same form component and action footer.
- Differences between pages must be controlled by props/config such as:
  - mode: create | edit | view | approve
  - readonly
  - hiddenFields
  - disabledFields
  - compact
  - context
- Do not duplicate select options or field labels in page files.
- Keep frontend and backend field names aligned.
- Keep payload structure the same across all entry points.
- If the form changes, the update must automatically affect all places using it.
- Avoid copy-paste UI generation.
- Refactor any repeated form code into shared components before adding new pages.

Output expectations:
- Reusable architecture first
- Shared form component
- Shared action/footer component
- Schema/config source
- Validation source
- Thin page wrappers only
- Clean file structure matching the existing system
```

---

# Skill Rules

## 1. Single Source of Truth Rule
For each business module, there must be only one authoritative source for:
- field definitions
- validation
- labels
- placeholders
- help text
- select options
- button labels
- loading text
- messages

If any of these are repeated manually in multiple pages, refactor them.

---

## 2. Shared Form Rule
Each module must have one shared form component.

Examples:
- `RequestForm`
- `LeadForm`
- `ClientForm`
- `ContractForm`

That component is used by:
- create page
- edit page
- modal
- drawer
- quick create
- read-only/detail page

Never create:
- `RequestCreateForm`
- `RequestEditForm`
- `RequestPopupForm`
- `QuickRequestForm`

unless they are only wrappers around the same shared form.

---

## 3. Thin Wrapper Rule
Pages must not redefine the form.

Page responsibility should only be:
- loading data
- passing mode/config
- submit endpoint/action
- permission handling
- layout shell

The page must not manually rewrite field markup.

---

## 4. Mode-Based UI Rule
The shared form must support configuration by mode.

Example modes:
- `create`
- `edit`
- `view`
- `approve`
- `duplicate`

Example props:
- `mode`
- `readonly`
- `hiddenFields`
- `disabledFields`
- `compact`
- `context`

Use props/config for variation.
Do not fork a new form file just because one field changes.

---

## 5. Shared Action Footer Rule
All forms should use one shared footer/action area component.

This should control:
- primary button label
- cancel button label
- loading text
- button style
- disabled state
- optional back button
- optional delete button

Examples:
- `FormActions`
- `RequestFormActions`

---

## 6. Centralized Button and Label Rule
Do not hardcode button names page by page.

Use centralized label/message config.

Examples:
- create submit → `Create Request`
- edit submit → `Save Changes`
- approve submit → `Approve Request`
- cancel → `Cancel`
- back → `Back`
- save draft → `Save Draft`

Also centralize:
- page titles
- section titles
- form descriptions
- success messages
- error messages
- confirm dialogs

---

## 7. Shared Validation Rule
Validation must come from one source.

Do not allow:
- frontend requiring fields that backend does not
- edit rules different from create rules without explicit reason
- duplicated validation rules in many files

Use one validation object/class/schema and extend only when necessary.

---

## 8. Shared Options Rule
Select/dropdown/radio options must be centralized.

Examples:
- request type
- priority
- department
- status
- channel
- service type

Do not redefine these arrays in multiple files.

---

## 9. Safe Refactor Rule
If Copilot sees duplicate form implementations, it must:
1. identify repeated fields and actions
2. extract shared schema/config
3. extract shared form component
4. extract shared action footer
5. replace duplicated page markup with wrappers
6. preserve existing behavior and permissions

---

# Standard Architecture Pattern

Use this for every module.

## Required layers
- `FormSchema`
- `ValidationRules`
- `Labels/Messages Config`
- `Shared Form Component`
- `Shared Action/Footer Component`
- `Create Page Wrapper`
- `Edit Page Wrapper`
- `View Page Wrapper`

---

# Example Framework-Agnostic Structure

```txt
/modules/request/
  form/
    request-form-schema.ts
    request-form-labels.ts
    request-form-messages.ts
    request-validation.ts
    RequestForm.tsx
    RequestFormActions.tsx
  pages/
    RequestCreatePage.tsx
    RequestEditPage.tsx
    RequestViewPage.tsx
```

---

# Laravel + Blade + Livewire Recommended Structure

```txt
app/
  Domain/
    Requests/
      Support/
        RequestFormSchema.php
        RequestFormLabels.php
        RequestFormMessages.php
      Rules/
        RequestValidationRules.php
      DTOs/
        RequestFormData.php
      Actions/
        CreateRequestAction.php
        UpdateRequestAction.php

app/Livewire/
  Requests/
    Forms/
      RequestForm.php

resources/views/
  livewire/
    requests/
      forms/
        request-form.blade.php
        request-form-actions.blade.php

resources/views/
  requests/
    create.blade.php
    edit.blade.php
    show.blade.php
```

---

# Laravel + Blade + Livewire Implementation Rule

## Shared backend support
Create centralized support classes:
- `RequestFormSchema.php`
- `RequestValidationRules.php`
- `RequestFormLabels.php`
- `RequestFormMessages.php`

## Shared Livewire form component
Create one Livewire component:
- `RequestForm.php`

This component handles:
- state
- fill existing data
- rule access
- mode
- readonly behavior
- submit methods or emitted events

## Shared Blade partials
Use one Blade view for the form UI:
- `request-form.blade.php`

Use one Blade partial for actions/footer:
- `request-form-actions.blade.php`

## Page wrappers
Create pages like:
- `create.blade.php`
- `edit.blade.php`
- `show.blade.php`

But these pages must only mount the same shared Livewire component with different parameters.

Example:
- create page → `mode=create`
- edit page → `mode=edit`
- show page → `mode=view`, `readonly=true`

---

# Example Module Rule for Requests

## Shared fields
A request form might include:
- request_type
- title
- description
- priority
- due_date
- department_id
- attachments

These fields must exist once in the schema.

## Example labels source
```php
return [
    'title' => 'Request Title',
    'description' => 'Request Description',
    'request_type' => 'Request Type',
    'priority' => 'Priority',
    'due_date' => 'Deadline',
    'department_id' => 'Department',
    'submit_create' => 'Create Request',
    'submit_edit' => 'Save Changes',
    'submit_approve' => 'Approve Request',
    'cancel' => 'Cancel',
    'back' => 'Back',
];
```

## Example messages source
```php
return [
    'created' => 'Request created successfully.',
    'updated' => 'Request updated successfully.',
    'approved' => 'Request approved successfully.',
    'deleted' => 'Request deleted successfully.',
];
```

---

# Refactor Prompt for Existing Messy Forms

Use this when the system already has duplicated forms.

```md
Refactor this module to remove duplicated form implementations.

Goals:
- Extract one shared reusable form component
- Extract centralized schema/config for fields
- Extract centralized validation rules
- Extract centralized labels, button names, and messages
- Extract one shared form action/footer component
- Replace create/edit/modal/detail duplicated markup with thin wrappers
- Preserve current business rules, permissions, and submit behavior
- Do not break route names or existing endpoints unless necessary
- Keep the result aligned with the existing project structure

Steps:
1. Find all duplicated form files and repeated field markup.
2. Identify all shared fields, labels, validation, and actions.
3. Create a shared schema/config source.
4. Create a shared form component.
5. Create a shared action/footer component.
6. Update all pages to use the shared component.
7. Remove old duplicated markup safely.
8. Keep mode-based differences controlled by props/config.
9. Ensure a future field change updates every entry point automatically.
```

---

# Strict Anti-Duplication Rules

Copilot must not:
- create a second version of the same form UI for edit page
- hardcode different button names across pages
- redefine select options in multiple places
- redefine field labels in multiple pages
- build a new modal form if the main form already exists
- add ad hoc validation in unrelated files
- create inconsistent field order for the same module

Copilot must:
- reuse existing shared components first
- extend schema/config rather than duplicating markup
- centralize all user-facing form text
- keep the same field order and naming unless intentionally changed system-wide

---

# Reusable UX/UI Standards

All form-based modules should follow the same UX rules:

## Header area
- consistent title placement
- optional description under title
- optional breadcrumb/back action

## Form body
- consistent section spacing
- consistent label style
- consistent helper text style
- consistent error placement
- consistent required indicator
- consistent grid layout

## Footer/actions
- primary action on the right
- secondary/cancel action consistent across modules
- loading state always shown
- destructive actions visually separated

## States
- empty state consistent
- validation state consistent
- loading state consistent
- readonly state consistent
- success feedback consistent

---

# Universal Module Template

Use this checklist whenever creating a new module form.

## Before coding
- define schema
- define validation
- define labels/messages
- define modes
- define shared actions/footer

## While coding
- create one shared form
- create thin wrappers only
- reuse existing inputs/components
- keep naming aligned with backend

## Before finishing
- test create
- test edit
- test readonly/view
- test modal/drawer use if needed
- verify buttons and labels are consistent
- verify one field change updates all usage points

---

# Short Prompt Version

Use this when you need a smaller prompt inside Copilot chat.

```md
Build this module using a Single Source of Truth form architecture.

Use one shared reusable form component for create, edit, modal, quick-create, and detail views.
Centralize schema, validation, labels, options, button names, loading text, and messages.
Do not duplicate form markup.
Use thin page wrappers only.
Handle differences through props like mode, readonly, hiddenFields, disabledFields, and compact.
If the form changes later, all usage points must update automatically.
```

---

# Best Practice Summary

The professional standard is:
- one module form = one reusable form component
- one schema = all fields defined once
- one validation source = all rules defined once
- one label/message source = all text defined once
- one action footer = all buttons consistent
- many pages = only wrappers

If Copilot starts creating duplicated forms, stop and refactor back to this pattern first.

