# ADR-004 — PostgreSQL-backed jobs before Redis

## Decision

Async work starts with a `background_jobs` table (and `webhook_events` outbox) in PostgreSQL. Redis/BullMQ only after measured need + new ADR.

## Why

Fewer moving parts, lower cost, fits early traffic, aligns with lean VPS goal.
