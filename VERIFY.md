# E-Chitthi — Provision & Verify

The app is code-complete across all three phases and the production build is green,
but it has not yet run against a real database. Follow this once to bring it live
and walk the full grievance loop.

## 1. Provision (needs your Vercel auth)

```bash
# Postgres — any provider works (Neon, Supabase, RDS, or local Docker).
# Vercel dashboard → Storage → create a database, then:
echo 'DATABASE_URL="<postgres-connection-string>"' > .env.local
# Local Docker alternative:
#   docker run -d --name echitthi-pg -e POSTGRES_PASSWORD=pg -p 5432:5432 postgres:16
#   DATABASE_URL="postgresql://postgres:pg@localhost:5432/postgres"

# Auth secret
npx auth secret            # appends AUTH_SECRET to .env.local

# Blob (for scan/attachment uploads) — Vercel dashboard → Storage → Blob:
echo 'BLOB_READ_WRITE_TOKEN="<vercel_blob_rw_...>"' >> .env.local

# AI triage/drafting via Vercel AI Gateway → Claude:
echo 'AI_GATEWAY_API_KEY="<gateway-key>"' >> .env.local

# SLA cron protection (any random string locally):
echo 'CRON_SECRET="<random-string>"' >> .env.local
```

> Without `AI_GATEWAY_API_KEY`, triage/drafting degrade gracefully (template
> fallback, logged `triage.failed`) — everything else works.
> Without `BLOB_READ_WRITE_TOKEN`, skip scan upload; digital-native intake works.

## 2. Migrate + seed

```bash
npm run db:migrate      # applies migrations 0000 + 0001 (19 tables)
npm run db:seed         # roles, departments, SLA configs, demo users
npm run db:seed:demo    # sample grievances across the lifecycle (prefixed [demo])
npm run dev             # http://localhost:3000
```

**Demo logins** (password `password123`):

| Email | Role | Sees |
|---|---|---|
| `officer@echitthi.gov` | Grievance officer | full office workspace |
| `signatory@echitthi.gov` | Signatory | sign & dispatch |
| `police@echitthi.gov` | Dept nodal officer | department portal |

## 3. Walk the loop

### Citizen (no login)
1. `/submit` — file a grievance → note the `GRV/YYYY/NNNNNN` ID on the acknowledgment.
2. `/track?ref=<your-id>` — see the public-safe milestone timeline; add a clarification.

### Office (officer@echitthi.gov)
3. **Dashboard** — KPIs + recent cases populated from the demo seed.
4. **Registration** — open a `received` case → verify extracted fields → **Confirm & register**.
5. **Case queue → a case** — **Begin review**, then **Run AI triage** (needs gateway key);
   suggestions appear with confidence; **Apply to case**.
6. **New correspondence** — pick *Forwarding letter*, choose a department, **AI-assisted draft**,
   save → on the letter, **Submit for approval** → **Approve**.
7. **Clusters** — the three `[demo]` Police/Central cases show as a suggested cluster →
   **Create group** → in the group, **AI covering letter** → (as signatory) **Sign & batch-forward**.
8. **Tracking** — forwarded cases show live SLA status; one demo case is already **Breached**.
9. **Analytics** — status/category/monthly charts + department responsiveness + **Export CSV**.

### Signatory (signatory@echitthi.gov)
10. Open the approved letter → **Apply digital signature** → **Dispatch** (pick a channel).
    A forwarding letter dispatch routes the case to the department, starts its SLA, and
    notifies the citizen.

### Department (police@echitthi.gov)
11. `/dept` inbox → open a forwarded case → **Accept**, post an **interim** update, then a
    **final** action report (cannot submit without an action note). Final → `action_received`.
12. Back in the office workbench, the timeline shows the department response.

### SLA cron
13. `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sla`
    → processes overdue timers (breach + reminder + escalation). In production the
    `vercel.json` cron runs this hourly.

## 4. What to confirm works
- [ ] Every intake gets one unique grievance ID; no case without source + timestamp.
- [ ] AI suggestions never mutate a case until a human clicks Apply.
- [ ] No letter dispatches without passing draft → approve → sign.
- [ ] Department cannot report without an action note; final response → `action_received`.
- [ ] Citizen view never shows internal notes/AI/officer identity.
- [ ] Breached SLA appears in Tracking + Analytics; cron reminder fires.
- [ ] Audit events recorded for every mutation (query `audit_events`).
