---
name: letmc-api-v2-basic-tier-2
description: Call the LetMC Api V2, Basic (Tier 2) API (version v2-basic-tier, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger. Use when a task mentions LetMC Api V2, Basic (Tier 2) or operations such as GET /v2/tier2/{shortName}/area/areas, GET /v2/tier2/{shortName}/company, POST /v2/tier2/{shortName}/viewing/bookings.
---

# LetMC Api V2, Basic (Tier 2)

## When to use this

Use it when you need to talk to the LetMC Api V2, Basic (Tier 2) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List the areas, branches or counties for a LetMC client."
- "Look up a company by its short name." (`getCompany`)
- "Find rental properties advertised by a branch, with a rent range or between two dates." (`getAdvertisedTenancies`, `getAdvertisedTenanciesBetweenDates`)
- "Search advertised sales properties with a price, beds or bathrooms filter." (`getAdvertisedSales`)
- "Get one property, its rooms, facilities, photos or tenancies." (`getProperty`, `getPropertyRooms`, `getPropertyFacilities`, `getPropertyPhotos`, `getPropertyTenancies`)
- "Download a photo, a tenancy brochure, or a property's EER or EIR report." (`getPhotoDownload`, `getTenancyBrochure`, `getPropertyEerReport`, `getPropertyEirReport`)
- "List the diary appointments or appointment types for a client." (`listDiaryAppointments`, `listDiaryAppointmentTypes`)
- "List sales instructions and their features, floor plans or photos." (`listSalesInstructions`, `getSalesInstructionFeatures`, `getSalesInstructionFloorPlans`)
- "Show the available viewing slots for some properties, then book one." (`getViewingBookings`, then `makeViewingBooking`)
- "List the staff members of a company." (`listStaff`)

Do not use it for an API other than LetMC, and remember that every path starts with `/v2/tier2/{shortName}`, so a client short name is always required.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the `OrchidClient` class has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema. Tool names are snake_case, for example `list_areas`, `get_company`, `get_advertised_tenancies`, `get_viewing_bookings` and `make_viewing_booking`.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`) sent in the `ApiKey` header, or HTTP Basic (`basic`) with a user name and password. The MCP tool schemas do not take credentials; the server is built over an `OrchidClient` you configure.
5. Paging: collection operations need `offset` (the index of the first item) and `count` (how many items, at most 1000). The response is usually `{ Count, Data }`, where `Count` is the total and `Data` is this page.

Minimal call:

```ts
const client = new OrchidClient({ apiKey: "your-api-key" });
const branches = await client.listBranches({ shortName: "acme", offset: 0, count: 25 });
```

## Operations (25 of 45 shown)

- `listAreas` — `GET /v2/tier2/{shortName}/area/areas`: A collection of all the areas for a company
- `getArea` — `GET /v2/tier2/{shortName}/area/areas/{areaID}`: Get a specific area given its unique Object ID (OID)
- `listBranches` — `GET /v2/tier2/{shortName}/branch/branches`: All branches defined for a company
- `getBranch` — `GET /v2/tier2/{shortName}/branch/branches/{branchID}`: Get a specific branch given its unique Object ID (OID)
- `getCompany` — `GET /v2/tier2/{shortName}/company`: Information about a specific company
- `listCounties` — `GET /v2/tier2/{shortName}/county/counties`: A collection of all counties available for a company
- `getCounty` — `GET /v2/tier2/{shortName}/county/counties/{countyID}`: Get a specific county given its unique Object ID (OID)
- `getCountyBranches` — `GET /v2/tier2/{shortName}/county/counties/{countyID}/branches`: A collection of branches that manage a specific county
- `listDiaryAllocations` — `GET /v2/tier2/{shortName}/diary/allocations`: A collection of all diary allocations
- `getDiaryAllocation` — `GET /v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}`: Get a specific diary allocation given its unique Object ID (OID)
- `listDiaryAppointments` — `GET /v2/tier2/{shortName}/diary/appointments`: A collection of all diary appointments
- `getDiaryAppointment` — `GET /v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}`: Get a specific diary appointment given its unique Object ID (OID)
- `listDiaryAppointmentTypes` — `GET /v2/tier2/{shortName}/diary/appointmenttypes`: A collection of all diary appointment types
- `getDiaryAppointmentType` — `GET /v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}`: Get a specific diary appointment type given its unique Object ID (OID)
- `getAdvertisedTenancies` — `GET /v2/tier2/{shortName}/lettings/advertised`: Search all properties available for rent given a range of search criteria.
- `getAdvertisedTenanciesBetweenDates` — `GET /v2/tier2/{shortName}/lettings/advertisedbetweendates`: Search all properties available for rent given a range of search criteria and dates.
- `listTenancies` — `GET /v2/tier2/{shortName}/lettings/tenancies`: A collection of all the company's tenancies
- `getTenancy` — `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}`: Get a specific tenancy given its unique Object ID (OID)
- `getTenancyBrochure` — `GET /v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure`: Downloads the brochure relating to the latest advertised rental of a property
- `listPhotos` — `GET /v2/tier2/{shortName}/photo/photos`: A collection of all photos in the company
- `getPhoto` — `GET /v2/tier2/{shortName}/photo/photos/{photoID}`: Get a specific photo given its unique Object ID (OID)
- `getPhotoDownload` — `GET /v2/tier2/{shortName}/photos/photo/{photoID}/download`: Downloads the photo of a property given the property and photo ID.
- `listProperties` — `GET /v2/tier2/{shortName}/property/properties`: A collection of all properties within a company
- `getProperty` — `GET /v2/tier2/{shortName}/property/properties/{propertyID}`: Get a specific property given its unique Object ID (OID)
- `getPropertyFacilities` — `GET /v2/tier2/{shortName}/property/properties/{propertyID}/facilities`: A collection of facilities linked to a block, property or room

The remaining 20 operations are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger/`.
