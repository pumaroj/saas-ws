# Initial Database Model Proposal

**Strategy:** Shared DB, logical isolation via `organization_id` + RLS.  
**ORM:** Drizzle. **Migrations:** versioned SQL.  
**Do not create all tables on day one** — phase by feature.

## Phase 2 foundation (create first)

| Entity | Purpose | Key fields |
|---|---|---|
| `organizations` | Tenant root | id, name, slug, country, timezone, locale, currency, onboarding_step, status |
| `profiles` | User profile linked to auth.users | id (= auth user), display_name, locale, avatar_url |
| `organization_members` | Membership | organization_id, user_id, role, status |
| `roles` / `permissions` | RBAC (or enum roles v1) | Start with enum `owner\|admin\|agent\|viewer`; normalize later if needed |
| `audit_logs` | Security audit | actor, org, action, metadata, created_at |

## Phase 3–4 messaging core

| Entity | Purpose |
|---|---|
| `channels` | Connected WA numbers (type, status, phone_e164, external ids) |
| `channel_credentials` | Encrypted tokens (separate table; restricted select) |
| `contacts` | People per org (phone_e164 unique per org) |
| `contact_tags` / `tags` | Tagging |
| `conversations` | Thread (channel_id, contact_id, status, assignee_id, unread_count, last_message_at) |
| `messages` | Messages (direction, type, body, wa_message_id unique, status, visibility) |
| `message_attachments` | Media metadata + storage path |
| `message_status_events` | delivered/read/failed timeline |
| `notes` | Private contact/conversation notes |
| `canned_responses` | Quick replies |
| `webhook_events` | Raw Meta events (idempotency key unique) |
| `background_jobs` | PG queue |

## Phase 5 AI

| Entity | Purpose |
|---|---|
| `assistants` | Config |
| `assistant_versions` | Immutable published prompts/settings |
| `assistant_channels` | M:N |
| `knowledge_bases` | Collections |
| `knowledge_documents` | Upload + processing status |
| `knowledge_chunks` | Text + embedding vector |
| `ai_usage` | Tokens/cost per org/assistant/conversation |

## Phase 6 automations

| Entity | Purpose |
|---|---|
| `automations` | Rule definitions |
| `automation_versions` | Published snapshots |
| `automation_executions` | Run history / errors |

## Phase 7 commercial

| Entity | Purpose |
|---|---|
| `plans`, `subscriptions`, `usage_limits` | Commercial model (design now, charge later) |
| `message_templates` | Meta templates cache |
| `notifications` | In-app notifications |

## ER sketch (core)

```text
organizations 1──* organization_members *──1 profiles
organizations 1──* channels 1──* conversations *──1 contacts
conversations 1──* messages 1──* message_attachments
channels 1──1 channel_credentials
organizations 1──* assistants 1──* assistant_versions
organizations 1──* knowledge_bases 1──* knowledge_documents 1──* knowledge_chunks
organizations 1──* automations
webhook_events → resolves → channel → organization
```

## Indexing (initial)

- `(organization_id, last_message_at DESC)` on conversations  
- `(conversation_id, created_at)` on messages  
- Unique `(organization_id, phone_e164)` on contacts  
- Unique `wa_message_id` / webhook event id where present  
- Composite `(organization_id, status)` on conversations  
- Vector index on `knowledge_chunks.embedding` when RAG lands  

## RLS principles

- All tenant tables: `organization_id = current_org()`  
- Credentials: no direct client access; service role + API only  
- Platform admin: separate claims; audited  

## Retention / GDPR hooks

- Soft-delete flags + hard-delete jobs  
- Export job per org/contact  
- Configurable retention on messages/media (default TBD — needs approval)

## Explicitly deferred tables

Omnichannel tables, SLA, help center portals, campaigns, Captain-like monitors, multi-VDB metadata — not in BC schema.
