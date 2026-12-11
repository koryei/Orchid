---
name: authentiq
description: Use the Authentiq SDK and MCP tools to manage Authentiq IDs, push sign-in requests and scope verification jobs.
---

# Skill: working with Authentiq

This skill helps you (an AI assistant) use the Authentiq package in this repository:
`@orchid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi`.
It wraps the Authentiq API, version 6, as a TypeScript SDK plus a set of MCP tools.

## When to use it

Use it when someone asks you to:

- look up, update, bind or revoke an Authentiq ID;
- register a new ID;
- push a sign-in request to the Authentiq app;
- start, check, confirm, sign or delete a scope verification job.

## Words to know

- **Authentiq ID** — an identity, named by its public signing key (`PK`).
- **JWT** (JSON Web Token) — a signed, compact string carrying claims; sent as `application/jwt`.
- **Scope** — the set of claims being verified, such as an email address or phone number.
- **Job** — one running verification, named by a 20-character id.
- **MCP** — Model Context Protocol, a standard way to describe callable tools to an assistant.
- **HEAD request** — an HTTP call that returns only status and headers, no body.

## Setup

```ts
import { createClient, callTool } from "@orchid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi";

const client = createClient({ baseUrl: process.env.AUTHENTIQ_BASE_URL });
```

The default address is `https://6-dot-authentiqio.appspot.com`.
JWTs and secrets are credentials: read them from the environment, never paste them into files.

## Tool catalogue

There are 14 tools, one per OpenAPI operation.

| Tool | What it does |
| --- | --- |
| `key_revoke_nosecret` | Revoke an ID with email and phone (a code is emailed; call again with it). |
| `key_register` | Register a new ID from a self-signed JWT; returns a revocation secret. |
| `key_retrieve` | Show the public details of an ID. |
| `key_retrieve_head` | Check whether an ID exists, without a body. |
| `key_update` | Update an ID from an issuer-signed JWT. |
| `key_bind` | Replace an ID's object to bind email or phone hashes. |
| `key_revoke` | Revoke an ID with its revocation secret. |
| `push_login_request` | Push a sign-in request to the app for a callback URI. |
| `sign_request` | Start a scope verification job from claims. |
| `sign_retrieve` | Read a job's status and current content. |
| `sign_retrieve_head` | Check a job's status, without a body. |
| `sign_confirm` | Confirm a job. |
| `sign_update` | Have the authority attach its signature to a confirmed job. |
| `sign_delete` | Delete a job. |

## Suggested order of steps

1. For an existing ID: `key_retrieve` (or `key_retrieve_head` for a quick check).
2. To change it: `key_update` or `key_bind` with a signed JWT.
3. To remove it: `key_revoke` with the secret, or `key_revoke_nosecret` with email, phone and the emailed code.
4. To verify claims: `sign_request`, then `sign_retrieve`, then `sign_confirm`, then `sign_update`.
5. To clean up a job: `sign_delete`.

## Rules of thumb

- Revocation and binding are hard to undo. Confirm with the person first.
- Inputs are checked by strict Zod schemas, so unknown fields are rejected.
- Errors arrive as `ApiError` with a `status` and a parsed `body`. Common cases: 401 for a bad signature or audience, 404 for an unknown key or job, 409 when a key or hash already exists or a job needs confirming first, 410 when a key is revoked, 429 when you are rate limited.
- Requests retry on 429, 502, 503 and 504, and time out after 15 seconds unless configured otherwise.

## Checking your work

From the package folder:

```sh
bun test
```

## Source

Generated from the OpenAPI 3.0.0 document `specs/valid/apisguru-apis-6-dot-authentiqio.appspot.com-6-openapi.json`.
