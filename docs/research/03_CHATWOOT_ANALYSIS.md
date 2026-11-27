# Chatwoot Analysis

**Path:** `D:\saas-whatsapp-refs\chatwoot`  
**Branch / commit:** `develop` / `f4a557e92b461634de7c7a241ceb479ad672bf22`  
**App version:** 4.20.1 (`package.json`)  
**Method:** Static file analysis only.

## 1. Stack

| Layer | Technology | Evidence |
|---|---|---|
| Backend | Ruby 3.4.13, Rails 8.0.5.2 | `Gemfile` |
| DB | PostgreSQL + `pg_trgm`, `pgcrypto`, `vector` | `db/schema.rb` |
| Jobs | Sidekiq ~7.3 + Redis | `Gemfile`, `config/sidekiq.yml` |
| Realtime | ActionCable (Redis) | `config/cable.yml`, `app/listeners/action_cable_listener.rb` |
| Frontend | Vue 3.5 + Vite 6 + Vuex/Pinia | `package.json` |
| Auth | Devise, devise_token_auth, Pundit | `Gemfile` |
| Search (optional) | Searchkick / OpenSearch | `Gemfile` |
| AI | ruby-openai, ai-agents, pgvector Captain tables | `Gemfile`, schema |

**Resource profile:** Heavy — Rails + Sidekiq + Redis + Postgres (+ optional OpenSearch) + large Vue dashboard + widget + SDK + enterprise tree.

## 2. Multi-tenancy

Account-scoped tenancy:

```text
User ←→ AccountUser ←→ Account
Account → Inbox → Channel (polymorphic)
Contact + ContactInbox → Conversation → Message
```

Key models: `app/models/account.rb`, `account_user.rb`, `inbox.rb`, `contact.rb`, `contact_inbox.rb`, `conversation.rb`, `message.rb`.

OSS roles: `agent` / `administrator`. Custom roles live under `enterprise/`.

## 3. Architecture highlights

| Path | Role |
|---|---|
| `app/models` | Domain (~117 models) |
| `app/services` | Business logic (WhatsApp providers, etc.) |
| `app/jobs` | Sidekiq (webhooks, campaigns, mail) |
| `app/listeners` | Event → ActionCable / webhooks |
| `app/javascript/dashboard` | Agent SPA |
| `enterprise/` | EE features (SLA, voice, billing, SAML) |
| `db/schema.rb` | Full schema (version header 2026_11_23) |

## 4. Inbox UI (three-column)

| Area | File |
|---|---|
| Layout | `app/javascript/dashboard/routes/dashboard/Dashboard.vue` |
| Sidebar | `.../components-next/sidebar/Sidebar.vue` |
| Conversation page | `.../conversation/ConversationView.vue` |
| List | `.../components/ChatList.vue`, `ConversationList.vue` (virtualized) |
| Chat panel | `.../widgets/conversation/ConversationBox.vue`, `MessagesView.vue` |
| Composer | `ReplyBox.vue`, `WootWriter/FullEditor.vue` |
| Contact panel | `.../conversation/ContactPanel.vue` |
| Realtime | `dashboard/helper/actionCable.js` |

**Pattern to emulate:** List | Messages | Contact detail, dense, filterable, realtime, virtualized list.

## 5. WhatsApp

- `Channel::Whatsapp` providers: `default` (360dialog) and `whatsapp_cloud` (Meta Graph API).
- Cloud service: `app/services/whatsapp/providers/whatsapp_cloud_service.rb`
- Embedded Signup: `app/services/whatsapp/embedded_signup_service.rb`
- Inbound job: `app/jobs/webhooks/whatsapp_events_job.rb` (Redis mutex for concurrent media)
- Templates sync jobs under `app/jobs/channels/whatsapp/`
- Alternate path: Twilio WhatsApp via `Channel::TwilioSms` medium enum

## 6. Feature inventory (verified)

Teams, labels, assignments, private messages (`messages.private`), contact notes, canned responses, macros, automation rules, WhatsApp channel, reports (`reporting_events`), notifications, attachments (Active Storage), realtime, campaigns, CSAT, portals/help center, Captain AI, many non-WA channels, data import/export, Stripe billing (enterprise), platform API.

## 7. Complexity to drop for nucleoflow

Omnichannel channels, help center, email/IMAP, voice, conversation monitors, migration importers, campaign engine, SLA, Shopify tabs, Linear, dual Vuex+Pinia, 40+ locales at day one, widget/SDK as separate products, OpenSearch.

## 8. Strengths to rebuild (clean-room)

1. Account tenancy + `ContactInbox.source_id` mapping
2. Inbox as UX unit / channel as credential adapter
3. Provider strategy for Cloud API
4. Webhook concurrency control
5. Realtime event fan-out
6. Conversation ops model (status, assignee, team, labels)
7. Private vs public messages in one table
8. Automation as JSON conditions/actions
9. Template lifecycle
10. Virtualized conversation list
11. Feature flags per account

## 9. License note

Community MIT; do not consume `enterprise/` without EE license. Prefer clean-room anyway.
