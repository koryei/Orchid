---
name: apisguru-apis-apisetu-gov-in-dittripura-3-0-0-openapi
description: Call the Directorate of Information Technology, Government of Tripura, Tripura API (version 3.0.0, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-dittripura-3.0.0-openapi. Use when a task mentions Directorate of Information Technology, Government of Tripura, Tripura or operations such as chcer, dncer, dpcer.
---

# Directorate of Information Technology, Government of Tripura, Tripura

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Directorate of Information Technology, Government of Tripura, Tripura API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-dittripura-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-dittripura-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/dittripura/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (18)

- `chcer` — `POST /chcer/certificate`: Character Certificate
- `dncer` — `POST /dncer/certificate`: Distance Certificate
- `dpcer` — `POST /dpcer/certificate`: Dependency Certificate
- `fslcs` — `POST /fslcs/certificate`: Food Stuff License
- `grred` — `POST /grred/certificate`: Grievance Redressal/ Registration
- `incer` — `POST /incer/certificate`: Income Certificate
- `isoal` — `POST /isoal/certificate`: Issue of Arm Licence
- `lvcer` — `POST /lvcer/certificate`: Land Valuation/ Holding/ Record Certificate
- `malcs` — `POST /malcs/certificate`: Manufacturer License
- `mpkby` — `POST /mpkby/certificate`: Small Savings Agent License
- `obcer` — `POST /obcer/certificate`: OBC Certificate
- `ritin` — `POST /ritin/certificate`: Right to Information
- `rmcer` — `POST /rmcer/certificate`: Marriage Certificate
- `rscer` — `POST /rscer/certificate`: Residence Certificate
- `shcer` — `POST /shcer/certificate`: SC/ST Certificate
- `smcer` — `POST /smcer/certificate`: Surviving Member Certificate
- `sslcs` — `POST /sslcs/certificate`: Standardized Agency Systems (SAS) Agent License
- `vrwmi` — `POST /vrwmi/certificate`: License/ Verification of Weights, Measures and Instruments

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-dittripura-3.0.0-openapi/`.
