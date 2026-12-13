---
name: apisguru-apis-apisetu-gov-in-edistrictkerala-3-0-0-openapi
description: Call the eDistrict Kerala, Kerala API (version 3.0.0, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-edistrictkerala-3.0.0-openapi. Use when a task mentions eDistrict Kerala, Kerala or operations such as cmcer, cncer, ctcer.
---

# eDistrict Kerala, Kerala

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eDistrict Kerala, Kerala API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-edistrictkerala-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-edistrictkerala-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/edistrictkerala/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (24)

- `cmcer` — `POST /cmcer/certificate`: Community Certificate
- `cncer` — `POST /cncer/certificate`: Conversion Certificate
- `ctcer` — `POST /ctcer/certificate`: Caste Certificate
- `dmcer` — `POST /dmcer/certificate`: Domicile Certificate
- `dpcer` — `POST /dpcer/certificate`: Dependency Certificate
- `dscer` — `POST /dscer/certificate`: Destitute Certificate
- `fmcer` — `POST /fmcer/certificate`: Family Membership Certificate
- `idcer` — `POST /idcer/certificate`: Identification Certificate
- `imcer` — `POST /imcer/certificate`: Inter-Caste Marriage Certificate
- `incer` — `POST /incer/certificate`: Income Certificate
- `lfcer` — `POST /lfcer/certificate`: Life Certificate
- `lhcer` — `POST /lhcer/certificate`: Legal Heir Certificate
- `locer` — `POST /locer/certificate`: Location Certificate
- `mncer` — `POST /mncer/certificate`: Minority Certificate
- `nrcer` — `POST /nrcer/certificate`: Non-Remarriage Certificate
- `ntcer` — `POST /ntcer/certificate`: Nativity Certificate
- `oscer` — `POST /oscer/certificate`: One and the Same Certificate
- `pncer` — `POST /pncer/certificate`: Possession and Non-Attachment Certificate
- `pscer` — `POST /pscer/certificate`: Possession Certificate
- `rlcer` — `POST /rlcer/certificate`: Relationship Certificate
- `rscer` — `POST /rscer/certificate`: Residence Certificate
- `slcer` — `POST /slcer/certificate`: Solvency Certificate
- `vlcer` — `POST /vlcer/certificate`: Valuation Certificate
- `wwcer` — `POST /wwcer/certificate`: Widow-Widower Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-edistrictkerala-3.0.0-openapi/`.
