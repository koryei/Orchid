---
name: apisguru-apis-cisco-com-0-0-3-swagger
description: Call the Cisco PSIRT openVuln API API (version 0.0.3, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cisco.com-0.0.3-swagger. Use when a task mentions Cisco PSIRT openVuln API or operations such as GET /security/advisories/cvrf/advisory/{advisoryid}, GET /security/advisories/cvrf/all, GET /security/advisories/cvrf/cve/{cveid}.
---

# Cisco PSIRT openVuln API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cisco PSIRT openVuln API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cisco.com-0.0.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cisco.com-0.0.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cisco.com`.
4. Authentication: OAuth 2.0 (`psirtopenvulnapiauth`).

## Operations (19)

- `GET /security/advisories/cvrf/advisory/{advisory_id}`: Used to obtain an advisory in CVRF format for a given advisory ID advisoryid (i.e…
- `GET /security/advisories/cvrf/all`: Used to obtain all advisories in Common Vulnerability Reporting Format (CVRF).
- `GET /security/advisories/cvrf/cve/{cve_id}`: Used to obtain an advisory in CVRF format for a given Common Vulnerability Enumerator (CVE).
- `GET /security/advisories/cvrf/latest/{number}`: Used to obtain all the latest security advisories in CVRF format given an absolute number.
- `GET /security/advisories/cvrf/product`: Used to obtain all the advisories that affects the given product name.
- `GET /security/advisories/cvrf/severity/{severity}`: Used to obtain all security advisories for a given security impact rating (critical, high, medium…
- `GET /security/advisories/cvrf/severity/{severity}/firstpublished`: Used to obtain all security advisories for a given security impact rating (critical, high, medium…
- `GET /security/advisories/cvrf/severity/{severity}/lastpublished`: Used to obtain all security advisories for a given security impact rating (critical, high, medium…
- `GET /security/advisories/cvrf/year/{year}`: Used to obtain all security advisories that have were orginally published in a specific year YYYY.
- `GET /security/advisories/ios`: Used to obtain all advisories that affects the given ios version
- `GET /security/advisories/iosxe`: Used to obtain all advisories that affects the given ios version
- `GET /security/advisories/oval/advisory/{advisory_id}`: Used to obtain OVAL definitions for a given advisory ID advisoryid (i.e., cisco-sa-20150819-pcp)
- `GET /security/advisories/oval/all`: Used to obtain all Open Vulnerability and Assessment Language (OVAL) definitions available for…
- `GET /security/advisories/oval/cve/{cve_id}`: Used to obtain OVAL definitions for a given CVE Identifier.
- `GET /security/advisories/oval/latest/{number}`: Used to obtain all the latest OVAL definitions given an absolute number.
- `GET /security/advisories/oval/product`: Used to obtain all the oval advisories that affects the given product name.
- `GET /security/advisories/oval/severity/{severity}`: Used to obtain all OVAL definitions for a given security impact rating (critical, high, medium, or…
- `GET /security/advisories/oval/severity/{severity}/firstpublished`: Used to obtain all security advisories for a given security impact rating (critical, high, medium…
- `GET /security/advisories/oval/severity/{severity}/lastpublished`: Used to obtain all security advisories for a given security impact rating (critical, high, medium…

## Verify

Run `bun test` inside `packages/apisguru-apis-cisco.com-0.0.3-swagger/`.
