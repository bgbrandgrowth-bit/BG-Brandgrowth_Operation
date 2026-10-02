---
name: database.instructions.md
description: Describe what this custom agent does and when to use it.
tools: Read, Grep, Glob, Bash # specify the tools this agent can use. If not set, all enabled tools are allowed.
---

<!-- Tip: Use /create-agent in chat to generate content with agent assistance -->

Define what this custom agent does, including its behavior, capabilities, and any specific instructions for its operation.
---
applyTo: "**/*.sql,**/migrations/**/*.sql,prisma/schema.prisma,prisma/migrations/**,drizzle/**/*.ts,supabase/migrations/**/*.sql"
---

# Database-focused instructions

These instructions apply when editing schema, ORM, or migration files.

- Be conservative with schema changes.
- Prefer reusing the existing schema over adding new tables, columns, enums, or relations.
- Do not create duplicate sources of truth.
- Avoid destructive changes unless absolutely necessary.
- Preserve existing data and backward compatibility where possible.
- Consider null handling, defaults, backfills, lock risk, rollout order, and production data size before changing constraints.
- Check whether new access patterns require indexes.
- Keep database, ORM, backend queries, API contracts, validation schemas, types, permissions, and UI assumptions fully synchronized.
- Do not weaken row-level security, ownership checks, tenant isolation, or server-side authorization.

## Naming defaults
- Tables: plural snake_case
- Columns: snake_case
- Primary key: id
- Foreign keys: singular_reference_id
- Timestamps: created_at, updated_at, deleted_at
- Indexes: idx_<table>_<column_or_columns>
- Unique constraints: uq_<table>_<column_or_columns>
- Foreign key constraints: fk_<table>_<column>
- Primary key constraints: pk_<table>
- Check constraints: ck_<table>_<rule>