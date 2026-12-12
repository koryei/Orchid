---
name: apisguru-apis-namsor-com-2-0-24-openapi
description: Call the NamSor API v2 API (version 2.0.24, 88 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-namsor.com-2.0.24-openapi. Use when a task mentions NamSor API v2 or operations such as anonymize, apiKeyInfo, availableServices.
---

# NamSor API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NamSor API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-namsor.com-2.0.24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-namsor.com-2.0.24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://v2.namsor.com/NamSorAPIv2`.
4. Authentication: API key (`apikey`).

## Operations (25 of 88 shown)

- `anonymize` — `GET /api2/json/anonymize/{source}/{anonymized}/{token}`: Activate/deactivate anonymization for a source.
- `apiKeyInfo` — `GET /api2/json/apiKeyInfo`: Read API Key info.
- `availableServices` — `GET /api2/json/apiServices`: List of classification services and usage cost in Units per classification (default is 1=ONE…
- `apiStatus` — `GET /api2/json/apiStatus`: Prints the current status of the classifiers. A classifier name in apiStatus corresponds to a…
- `apiUsage` — `GET /api2/json/apiUsage`: Print current API usage.
- `apiUsageHistory` — `GET /api2/json/apiUsageHistory`: Print historical API usage.
- `apiUsageHistoryAggregate` — `GET /api2/json/apiUsageHistoryAggregate`: Print historical API usage (in an aggregated view, by service, by day/hour/min).
- `castegroupIndianFull` — `GET /api2/json/castegroupIndianFull/{subDivisionIso31662}/{personalNameFull}`: USES 10 UNITS PER NAME Infer the likely Indian name castegroup of a personal full name.
- `castegroupIndianFullBatch` — `POST /api2/json/castegroupIndianFullBatch`: USES 10 UNITS PER NAME Infer the likely Indian name castegroup of up to 100 personal full names.
- `chineseNameCandidates` — `GET /api2/json/chineseNameCandidates/{chineseSurnameLatin}/{chineseGivenNameLatin}`: Identify Chinese name candidates, based on the romanized name ex. Wang Xiaoming
- `chineseNameCandidatesBatch` — `POST /api2/json/chineseNameCandidatesBatch`: Identify Chinese name candidates, based on the romanized name (firstName = chineseGivenName…
- `chineseNameCandidatesGenderBatch` — `POST /api2/json/chineseNameCandidatesGenderBatch`: Identify Chinese name candidates, based on the romanized name (firstName = chineseGivenName…
- `chineseNameGenderCandidates` — `GET /api2/json/chineseNameGenderCandidates/{chineseSurnameLatin}/{chineseGivenNameLatin}/{knownGender}`: Identify Chinese name candidates, based on the romanized name ex. Wang Xiaoming - having a known…
- `chineseNameMatch` — `GET /api2/json/chineseNameMatch/{chineseSurnameLatin}/{chineseGivenNameLatin}/{chineseName}`: Return a score for matching Chinese name ex. 王晓明 with a romanized name ex. Wang Xiaoming
- `chineseNameMatchBatch` — `POST /api2/json/chineseNameMatchBatch`: Identify Chinese name candidates, based on the romanized name (firstName = chineseGivenName…
- `corridor` — `GET /api2/json/corridor/{countryIso2From}/{firstNameFrom}/{lastNameFrom}/{countryIso2To}/{firstNameTo}/{lastNameTo}`: USES 20 UNITS PER NAME COUPLE Infer several classifications for a cross border interaction between…
- `corridorBatch` — `POST /api2/json/corridorBatch`: USES 20 UNITS PER NAME PAIR Infer several classifications for up to 100 cross border interaction…
- `country` — `GET /api2/json/country/{personalNameFull}`: USES 10 UNITS PER NAME Infer the likely country of residence of a personal full name, or one…
- `countryBatch` — `POST /api2/json/countryBatch`: USES 10 UNITS PER NAME Infer the likely country of residence of up to 100 personal full names, or…
- `diaspora` — `GET /api2/json/diaspora/{countryIso2}/{firstName}/{lastName}`: USES 20 UNITS PER NAME Infer the likely ethnicity/diaspora of a personal name, given a country of…
- `diasporaBatch` — `POST /api2/json/diasporaBatch`: USES 20 UNITS PER NAME Infer the likely ethnicity/diaspora of up to 100 personal names, given a…
- `gender1` — `GET /api2/json/gender/{firstName}`: Infer the likely gender of a just a fiven name, assuming default 'US' local context. Please use…
- `gender` — `GET /api2/json/gender/{firstName}/{lastName}`: Infer the likely gender of a name.
- `genderBatch` — `POST /api2/json/genderBatch`: Infer the likely gender of up to 100 names, detecting automatically the cultural context.
- `genderChineseName` — `GET /api2/json/genderChineseName/{chineseName}`: Infer the likely gender of a Chinese full name ex. 王晓明

## Verify

Run `bun test` inside `packages/apisguru-apis-namsor.com-2.0.24-openapi/`.
