---
name: apisguru-apis-letmc-com-basic-tier-v2-basic-tier-swagger
description: Call the LetMC Api V2, Basic (Tier 2) API (version v2-basic-tier, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger. Use when a task mentions LetMC Api V2, Basic (Tier 2) or operations such as GET /v2/tier2/{shortName}/area/areas, GET /v2/tier2/{shortName}/area/areas/{areaID}, GET /v2/tier2/{shortName}/branch/branches.
---

# LetMC Api V2, Basic (Tier 2)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LetMC Api V2, Basic (Tier 2) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`), HTTP Basic (`basic`).

## Operations (25 of 45 shown)

- `GET /v2/tier2/{shortName}/area/areas`: A collection of all the areas for a company
- `GET /v2/tier2/{shortName}/area/areas/{areaID}`: Get a specific area given its unique Object ID (OID)
- `GET /v2/tier2/{shortName}/branch/branches`: All branches defined for a company
- `GET /v2/tier2/{shortName}/branch/branches/{branchID}`: Get a specific branch given its unique Object ID (OID)
- `CompanyControllerGetCompany` — `GET /v2/tier2/{shortName}/company`: Information about a specific company
- `GET /v2/tier2/{shortName}/county/counties`: A collection of all counties available for a company
- `GET /v2/tier2/{shortName}/county/counties/{countyID}`: Get a specific county given its unique Object ID (OID)
- `CountyControllerGetCountiesBranches` — `GET /v2/tier2/{shortName}/county/counties/{countyID}/branches`: A collection of branches that manage a specific county
- `GET /v2/tier2/{shortName}/diary/allocations`: A collection of all diary allocations
- `GET /v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}`: Get a specific diary allocation given its unique Object ID (OID)
- `GET /v2/tier2/{shortName}/diary/appointments`: A collection of all diary appointments
- `GET /v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}`: Get a specific diary appointment given its unique Object ID (OID)
- `GET /v2/tier2/{shortName}/diary/appointmenttypes`: A collection of all diary appointment types
- `GET /v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}`: Get a specific diary appointment type given its unique Object ID (OID)
- `LettingsControllerGetAdvertised` — `GET /v2/tier2/{shortName}/lettings/advertised`: Search all properties available for rent given a range of search criteria.
- `LettingsControllerGetAdvertisedBetweenDates` — `GET /v2/tier2/{shortName}/lettings/advertisedbetweendates`: Search all properties available for rent given a range of search criteria and dates.
- `GET /v2/tier2/{shortName}/lettings/tenancies`: A collection of all the company's tenancies
- `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}`: Get a specific tenancy given its unique Object ID (OID)
- `LettingsControllerGetTenancyBrochure` — `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure`: Downloads the brochure relating to the latest advertised rental of a property
- `GET /v2/tier2/{shortName}/photo/photos`: A collection of all photos in the company
- `GET /v2/tier2/{shortName}/photo/photos/{photoID}`: Get a specific photo given its unique Object ID (OID)
- `PhotoControllerGetPhotoDownload` — `GET /v2/tier2/{shortName}/photos/photo/{photoID}/download`: Downloads the photo of a property given the property and photo ID.
- `GET /v2/tier2/{shortName}/property/properties`: A collection of all properties within a company
- `GET /v2/tier2/{shortName}/property/properties/{propertyID}`: Get a specific property given its unique Object ID (OID)
- `PropertyControllerGetPropertiesFacilities` — `GET /v2/tier2/{shortName}/property/properties/{propertyID}/facilities`: A collection of facilities linked to a block, property or room

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/`.
