---
name: apisguru-apis-apisetu-gov-in-cbse-3-0-0-openapi
description: Call the Central Board of Secondary Education API (version 3.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-cbse-3.0.0-openapi. Use when a task mentions Central Board of Secondary Education or operations such as hpcer, hscer, hsmgr.
---

# Central Board of Secondary Education

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Central Board of Secondary Education API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-cbse-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-cbse-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/cbse/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (16)

- `hpcer` — `POST /hpcer/certificate`: Class XII Passing Certificate
- `hscer` — `POST /hscer/certificate`: Class XII Marksheet
- `hsmgr` — `POST /hsmgr/certificate`: Class XII Migration Certificate
- `nchsc` — `POST /nchsc/certificate`: NCHMCT Skill Certificate (X)
- `nctsc` — `POST /nctsc/certificate`: NCHMCT Skill Certificate (XII)
- `nsesc` — `POST /nsesc/certificate`: NSE Skill Certificate (X)
- `nstsc` — `POST /nstsc/certificate`: NSE Skill Certificate (XII)
- `ntltr` — `POST /ntltr/certificate`: NEET Rank Letter
- `ntmks` — `POST /ntmks/certificate`: NEET Marksheet
- `skhsc` — `POST /skhsc/certificate`: Skill Certificate (X)
- `sktsc` — `POST /sktsc/certificate`: Skill Certificate (XII)
- `spcer` — `POST /spcer/certificate`: Class X Passing Certificate
- `sscer` — `POST /sscer/certificate`: Class X Marksheet
- `ssmgr` — `POST /ssmgr/certificate`: Class X Migration Certificate
- `tetcr` — `POST /tetcr/certificate`: Teachers Eligibility Test Certificate
- `tetms` — `POST /tetms/certificate`: Teachers Eligibility Test Mark Sheet

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-cbse-3.0.0-openapi/`.
