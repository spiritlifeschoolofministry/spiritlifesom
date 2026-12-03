# SLSOM WhatsApp Gateway

A single-purpose Node service that holds one WhatsApp connection (via Baileys)
and exposes it as a small authenticated HTTP API. Supabase decides *what* to
send and *to whom*; this service only knows how to put a message on the wire.

That split is deliberate. School rules — which cohort, whose balance, who has
opted out — stay in the database that already enforces them. If this gateway is
ever replaced with the official WhatsApp Cloud API, one URL changes and nothing
else does.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/healthz` | none | Liveness for Render. 200 whenever the process is up — says nothing about WhatsApp. |
| GET | `/status` | secret | What the socket is actually doing. Also refreshes the heartbeat. |
| GET | `/qr` | secret **or** pairing token | Scannable pairing page, when a pairing is in progress. |
| GET | `/groups` | secret | Lists the groups this number is in, with their JIDs. Read-only. |
| POST | `/send` | secret | `{ to, text, idempotency_key?, student_id? }` |

Auth is the `x-gateway-secret` header, compared in constant time.

### The one hard rule

`POST /send` returns **422** for any payload that carries a `student_id` and a
group JID (`…@g.us`). Balances, scores and rejected receipts are personal; the
official group contains staff and every other student, and its membership is
maintained by hand in WhatsApp, outside this system's access control entirely.
A group message may carry a *deadline*; it may never carry a *balance*.

The guard runs before the connection check, so it holds even while the line is
down.

## Deploying to Render

1. **Create a Web Service** from this repo, root directory `whatsapp-gateway`.
   Or point Render at `render.yaml` as a Blueprint.
2. **Plan: Free** (the gateway runs on it today). See
   [Running on the Free plan](#running-on-the-free-plan) for what keeps it up and
   when to move to Starter.
3. **Set the environment variables:**

   | Variable | Notes |
   |---|---|
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | Service role, **not** anon — `whatsapp_auth_state` has RLS on with no policy, so the anon key reads back nothing and the gateway asks for a QR on every boot |
   | `GATEWAY_SECRET` | Long random string; also set on the `whatsapp-health` Edge Function |
   | `PAIRING_TOKEN` | Optional. Opens `/qr` from a plain browser link. Scoped to that page only — it cannot send. Unset closes the query-parameter route entirely |
   | `OFFICIAL_GROUP_JID` | Optional until group sends are built |
   | `NODE_VERSION` | `22.11.0` — Baileys needs ≥20.10 for JSON import attributes |

4. **Keep it at one instance.** A Baileys session is a single linked device; two
   containers sharing credentials fight over the socket and get the number
   logged out.

## Running on the Free plan

A Free web service goes to sleep after about 15 minutes without traffic. A
sleeping service has no process, so the WhatsApp connection drops with it. What
stops that is the `whatsapp-health` check: it calls the gateway every 5 minutes
(see [Monitoring](#monitoring)), so the service is never idle long enough to
sleep. **If that `pg_cron` job is paused or removed, the gateway goes to sleep
too.**

What Free still costs you:

- **Little CPU and 512 MB of memory.** Normal sending is fine. Catching up after
  an outage is slow: after the two-day outage in December 2026, the gateway
  worked through 290 queued messages and uploaded 812 pre-keys before it settled,
  and Render's health check timed out while it did. Expect one or two "server
  failure" emails from Render after a long outage or a redeploy. Once the logs
  show `connected`, they can be ignored.
- **Render restarts Free instances when it wants to.** Each restart is a fresh
  WhatsApp login using the stored credentials. You don't need to re-pair, but
  frequent reconnects are a pattern WhatsApp treats as suspicious on a number.
- **750 free instance-hours a month, shared across the whole Render
  workspace.** This service alone uses about 744 hours in a 31-day month. If
  there's another Free service in the same workspace, the hours run out before
  the month ends and Render stops the gateway until the next month.

Move to **Starter** ($7/month) if any of these become a problem: the gateway
needs to share the workspace with another Free service, restarts start showing
up as reconnect alerts, or WhatsApp becomes something the school can't do
without for a day. Change the plan in the Render dashboard, then update `plan:`
in `render.yaml` and this section.

## Pairing

1. Deploy. The service starts, finds no credentials, and issues a QR.
2. Open the QR page. With `PAIRING_TOKEN` set, that is just a link:
   `https://<service>.onrender.com/qr?token=<PAIRING_TOKEN>`
   Otherwise, curl it with the `x-gateway-secret` header and open the file.
3. On the school phone: **WhatsApp → Settings → Linked devices → Link a device**.
4. `/status` should report `connection: "open"`.

The QR expires in about a minute — reload for a fresh one.

Rotate or unset `PAIRING_TOKEN` once paired. It only ever displays a QR that is
already being offered, but there is no reason to leave the page reachable when
no pairing is in progress.

Credentials are written to `whatsapp_auth_state` in Supabase, so a redeploy does
**not** require re-pairing. Only an explicit logout does, and the health check
emails you when that happens.

## Monitoring

`supabase/functions/whatsapp-health` runs every 5 minutes via `pg_cron`. It both
keeps the service awake (on the Free plan this is what keeps it running at all)
and judges it, checking two things a plain 200 cannot:
whether the socket reports itself open, and whether the status row is still
being written. A Baileys socket fails quietly — it closes while the process
keeps answering HTTP perfectly well.

Alerts go out by **email**, not WhatsApp, because the thing being monitored is
the only thing that could deliver a WhatsApp alert. Repeats are capped at one
per hour.

### Reading "Connection Failure"

The alert quotes the last error with its status code, and the code is what
tells you what to do:

| Status | Meaning | Fix |
|---|---|---|
| 401 | Logged out from the phone | Nothing to diagnose — the gateway clears the session and offers a QR; re-pair |
| 405 | WhatsApp retired the client version we announce | Upgrade Baileys and redeploy (see below) |
| 403 | The number is restricted or banned | Check the phone; no code change helps |
| 5xx / 515 | WhatsApp-side hiccup | Usually clears on its own within a few reconnects |

## Baileys version

Pinned exactly to **`@whiskeysockets/baileys` 7.0.1**. Don't use a caret range:
a Baileys release can change the socket's behaviour, and this is the one
dependency that can get the school's number logged out.

Every Baileys release has a WhatsApp Web version built in, and WhatsApp
retires old versions without warning. A retired version gets `Connection
Failure (status 405)` on every attempt even though the session and the number
are fine. This is what took the line down on 1 Dec 2026: rc14's built-in
version stopped being accepted. So on each connect the gateway asks the Baileys
repository for the current version, using `fetchLatestBaileysVersion`, and uses
that. If the lookup fails or takes longer than 10 s, it uses the built-in one.
The next retirement should fix itself on the next reconnect. If it doesn't
(405s persist after a restart), upgrade Baileys.

## Local development

```bash
npm install
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... GATEWAY_SECRET=dev npm run dev
```

Note this pairs against the **same** stored session as production if pointed at
the production database. Use a branch database, or a second WhatsApp number.
