---
name: apisguru-apis-clever-com-1-2-0-openapi
description: Call the Data API API (version 1.2.0, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-clever.com-1.2.0-openapi. Use when a task mentions Data API or operations such as getContacts, getContact, getDistrictForStudentContact.
---

# Data API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Data API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-clever.com-1.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-clever.com-1.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.clever.com/v1.2`.
4. Authentication: OAuth 2.0 (`oauth`).

## Operations (25 of 44 shown)

- `getContacts` — `GET /contacts`: Returns a list of student contacts
- `getContact` — `GET /contacts/{id}`: Returns a specific student contact
- `getDistrictForStudentContact` — `GET /contacts/{id}/district`: Returns the district for a student contact
- `getStudentForContact` — `GET /contacts/{id}/student`: Returns the student for a student contact
- `getDistrictAdmins` — `GET /district_admins`: Returns a list of district admins
- `getDistrictAdmin` — `GET /district_admins/{id}`: Returns a specific district admin
- `getDistricts` — `GET /districts`: Returns a list of districts.
- `getDistrict` — `GET /districts/{id}`: Returns a specific district
- `getAdminsForDistrict` — `GET /districts/{id}/admins`: Returns the admins for a district
- `getSchoolsForDistrict` — `GET /districts/{id}/schools`: Returns the schools for a district
- `getSectionsForDistrict` — `GET /districts/{id}/sections`: Returns the sections for a district
- `getDistrictStatus` — `GET /districts/{id}/status`: Returns the status of the district
- `getStudentsForDistrict` — `GET /districts/{id}/students`: Returns the students for a district
- `getTeachersForDistrict` — `GET /districts/{id}/teachers`: Returns the teachers for a district
- `getSchoolAdmins` — `GET /school_admins`: Returns a list of school admins
- `getSchoolAdmin` — `GET /school_admins/{id}`: Returns a specific school admin
- `getSchoolsForSchoolAdmin` — `GET /school_admins/{id}/schools`: Returns the schools for a school admin
- `getSchools` — `GET /schools`: Returns a list of schools
- `getSchool` — `GET /schools/{id}`: Returns a specific school
- `getDistrictForSchool` — `GET /schools/{id}/district`: Returns the district for a school
- `getSectionsForSchool` — `GET /schools/{id}/sections`: Returns the sections for a school
- `getStudentsForSchool` — `GET /schools/{id}/students`: Returns the students for a school
- `getTeachersForSchool` — `GET /schools/{id}/teachers`: Returns the teachers for a school
- `getSections` — `GET /sections`: Returns a list of sections
- `getSection` — `GET /sections/{id}`: Returns a specific section

## Verify

Run `bun test` inside `packages/apisguru-apis-clever.com-1.2.0-openapi/`.
