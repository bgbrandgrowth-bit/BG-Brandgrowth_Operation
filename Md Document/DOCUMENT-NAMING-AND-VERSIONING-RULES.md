# Document Naming and Versioning Rules (System Standard)

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `DOC-STD-NAMING-V1.0.0` |
| **Version** | `v1.0.0` |
| **Status** | `ACTIVE` |
| **Last Updated** | `2026-09-30` |
| **Author / Agent** | `Antigravity AI Agent` |
| **Target Scope** | `Full Repository Documentation, Specs, Releases, and Agent Skills` |
| **Skill Mirror** | `[document-versioning-rules](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/.agents/skills/document-versioning-rules/SKILL.md)` |

---

## 1. Purpose
This document establishes the single source of truth for creating, naming, versioning, and marking documentation across the Brand Growth system. It ensures high discoverability, structured organization, and complete traceability.

---

## 2. Document Taxonomy & File Naming Conventions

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

## 3. Semantic Versioning Rules (SemVer for Docs & Features)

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

## 4. Standard Document Header Schema (Metadata Block)

Every document generated or updated must begin with this standardized Markdown metadata table:

```markdown
# [DOCUMENT TITLE]

| Attribute | Details |
| :--- | :--- |
| **Document ID** | `{DOC-PREFIX}-{IDENTIFIER}` (e.g. `DOC-REL-20260930`) |
| **Version** | `v{MAJOR}.{MINOR}.{PATCH}` |
| **Status** | `DRAFT` | `IN_REVIEW` | `APPROVED` | `ACTIVE` | `DEPRECATED` |
| **Last Updated** | `YYYY-MM-DD` |
| **Author / Agent** | `{Author Name or AI Agent Persona}` |
| **Target Scope** | `{Frontend, Backend, Admin, Client Portal, Full Stack}` |
| **Direct References**| `[Related Spec](./SPEC-XYZ.md)`, `[Issue / Task ID]` |

---
```

---

## 5. Document Status Lifecycle

Documents must declare their lifecycle state in the metadata table:

- **`DRAFT`**: Work in progress; specifications under active brainstorming.
- **`IN_REVIEW`**: Proposed changes pending team or stakeholder confirmation.
- **`APPROVED`**: Finalized design ready for implementation.
- **`ACTIVE`**: Implemented, verified in production or active dev environment.
- **`SUPERSEDED`**: Replaced by a newer version (must link to replacement document).
- **`DEPRECATED`**: Obsolete feature or retired module.

---

## 6. Change Marking Protocol ("Marking the Document")

When instructed to **"mark"** a document, milestone, or version:
1. Create a dedicated release/milestone record in `Md Document/` named according to the taxonomy (e.g. `RELEASE-VX.Y.Z-{TOPIC}.md`).
2. Populate the **Metadata Header Table**, **Executive Summary**, **Core Changes Breakdown**, **Modified Files Inventory**, and **Verification Results**.
3. Synchronize master indexes:
   - Update [`Md Document/DOCS-README.md`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/Md%20Document/DOCS-README.md).
   - Append summary to root [`IMPLEMENTATION_CHANGELOG.md`](file:///d:/2.WorkSpace/4.BG8%20Digital%20Vault/4.BG_Operation_APP_V1/IMPLEMENTATION_CHANGELOG.md).
