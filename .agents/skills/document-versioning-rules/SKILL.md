---
name: document-versioning-rules
description: >-
  Enforces standardized naming conventions, semantic versioning rules, metadata header schemas,
  and change-marking protocols for all project documentation, specifications, release logs,
  and agent artifacts. Use whenever creating, renaming, versioning, or updating documentation.
---

# Document Naming and Versioning Rules Skill

## Purpose
This skill establishes a single source of truth for creating, naming, versioning, and marking documentation across the repository. It ensures high discoverability, consistent file organization, traceable change history, and machine/human readability.

---

## 1. Document Taxonomy & Prefix Standards

All documents in this repository must use standard prefixes indicating their document type. Filenames must use **UPPERCASE-KEBAB-CASE** for high-level repository documentation and release marks, or **kebab-case** for internal sub-modules and skills.

| Prefix / Category | Pattern | Description | Example |
| :--- | :--- | :--- | :--- |
| **RELEASE-** | `RELEASE-V{MAJOR}.{MINOR}.{PATCH}-{SLUG}.md` | Milestone releases, major version deployments, and system upgrades | `RELEASE-V1.2.0-ADMIN-SETTINGS-AND-SPEED-OPTIMIZATION.md` |
| **CHANGELOG-** | `CHANGELOG-{MODULE}-{YYYYMMDD}.md` | Focused module changelogs or operational change records | `CHANGELOG-CLIENT-PORTAL-20260328.md` |
| **SPEC-** | `SPEC-{FEATURE_NAME}.md` | Technical specifications, feature blueprints, and data schemas | `SPEC-MONTHLY-MASTER-REPORT.md` |
| **ADR-** | `ADR-{NUM}-{DECISION-TITLE}.md` | Architectural Decision Records explaining major engineering choices | `ADR-004-REDIS-API-CACHE-LAYER.md` |
| **GUIDE-** | `GUIDE-{TOPIC}.md` | Operational runbooks, developer setup, and maintenance guides | `GUIDE-WINDOWS-DEPLOYMENT.md` |
| **SOP-** | `SOP-{PROCESS-NAME}.md` | Standard Operating Procedures for business or administrative tasks | `SOP-QUOTATION-APPROVAL-FLOW.md` |
| **REPORT-** | `REPORT-{TOPIC}-{YYYYMMDD}.md` | Test reports, security audits, and performance benchmark records | `REPORT-PERF-AUDIT-20260930.md` |

---

## 2. Semantic Versioning Rules (SemVer for Docs & Features)

Version numbers follow the standard **`vMAJOR.MINOR.PATCH`** format:

1. **MAJOR (`vX.0.0`)**:
   - Architectural redesigns or breaking changes.
   - Significant shifts in system model (e.g. migrating database engines, major framework shifts).
   - Complete restructuring of user workflows or security permission schemas.

2. **MINOR (`v0.X.0` or `v1.X.0`)**:
   - New feature modules added (e.g. Deliverable Templates, Knowledge Settings).
   - Major layout repositioning or UX overhauls across existing sections (e.g. Admin Settings Hub repositioning).
   - New API endpoints or caching infrastructure layers.

3. **PATCH (`v1.0.X`)**:
   - Layout, font, and spacing tweaks.
   - Bug fixes, regression patches, CSS adjustments.
   - Query optimizations, index additions, and documentation errata.

---

## 3. Standard Document Header Schema (Metadata Block)

Every document generated or updated must begin with this standardized Markdown metadata table:

```markdown
# [DOCUMENT TITLE]

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `{DOC-PREFIX}-{IDENTIFIER}` (e.g. `DOC-REL-20260930`) |
| **Version** | `v{MAJOR}.{MINOR}.{PATCH}` |
| **Status** | `DRAFT` \| `IN_REVIEW` \| `APPROVED` \| `ACTIVE` \| `DEPRECATED` |
| **Last Updated** | `YYYY-MM-DD` |
| **Author / Agent** | `{Author Name or AI Agent Persona}` |
| **Target Scope** | `{Frontend, Backend, Admin, Client Portal, Full Stack}` |
| **Direct References**| `[Related Spec](./SPEC-XYZ.md)`, `[Issue / Task ID]` |

---
```

---

## 4. Document Status Lifecycle

Documents must declare their lifecycle state in the metadata table:

- **`DRAFT`**: Work in progress; specifications under active brainstorming.
- **`IN_REVIEW`**: Proposed changes pending team or stakeholder confirmation.
- **`APPROVED`**: Finalized design ready for implementation.
- **`ACTIVE`**: Implemented, verified in production or active dev environment.
- **`SUPERSEDED`**: Replaced by a newer version (must link to replacement document).
- **`DEPRECATED`**: Obsolete feature or retired module.

---

## 5. Change Marking Protocol ("Marking the Document")

When instructed to **"mark"** a document, milestone, or version, the agent must execute the following protocol:

### Step 1: Create or Update the Milestone Document
Create a dedicated release/milestone record in `Md Document/` named according to the taxonomy (e.g. `RELEASE-VX.Y.Z-{TOPIC}.md`).

### Step 2: Document Structure Requirements
The milestone document must contain:
1. **Metadata Header Table** with version, status, and scope.
2. **Executive Summary** (1–2 concise paragraphs explaining the "why" and "what").
3. **Core Changes Breakdown** categorized by:
   - *Architecture / Repositioning*
   - *UI/UX: Layout, Typography & Spacing*
   - *Performance & Optimization (Frontend / Backend / API)*
4. **Modified File Inventory** with exact clickable links `[filename](file:///...)` and summary of changes.
5. **Verification & Benchmark Results** (TypeScript exit code, build status, browser tests, latency measurements).
6. **Rollback & Safety Plan** (if applicable).

### Step 3: Synchronize Central Indexes
Update master indexes to maintain full system traceability:
- Add entry to [`Md Document/DOCS-README.md`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/Md%20Document/DOCS-README.md).
- Append summary block to root [`IMPLEMENTATION_CHANGELOG.md`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/IMPLEMENTATION_CHANGELOG.md).

---

## 6. Directory Placement Rules

| Location | Purpose |
| :--- | :--- |
| `/.agents/skills/<skill-name>/SKILL.md` | Agent skills automatically discovered by Antigravity IDE. |
| `/Md Document/` | Project operational documentation, deployment guides, specs, release marks. |
| `/root` (`README.md`, `IMPLEMENTATION_CHANGELOG.md`) | Top-level project entry point and cumulative change ledger. |
| `backend/docs/` (if present) | Backend-specific API documentation or Swagger files. |

---

## 7. Verification Checklist Before Marking Complete

- [ ] File follows the naming convention (`PREFIX-V{X.Y.Z}-{SLUG}.md`).
- [ ] Metadata table is populated and accurate.
- [ ] Version number respects Semantic Versioning rules.
- [ ] All code links use Markdown file scheme format (`[name](file:///path)`).
- [ ] TypeScript check (`npx tsc --noEmit`) passes with 0 errors.
- [ ] Master document indexes (`DOCS-README.md`, `IMPLEMENTATION_CHANGELOG.md`) are updated.
