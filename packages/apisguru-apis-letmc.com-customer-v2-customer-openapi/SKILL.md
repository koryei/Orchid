---
name: apisguru-apis-letmc-com-customer-v2-customer-openapi
description: Call the agentOS Api V2, Customer Login Call Group API (version v2-customer, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-letmc.com-customer-v2-customer-openapi. Use when a task mentions agentOS Api V2, Customer Login Call Group or operations such as BranchControllerGetBranches, GET /v2/customer/{shortName}/branch/branches/{branchID}, LandlordControllerGetAccounts.
---

# agentOS Api V2, Customer Login Call Group

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the agentOS Api V2, Customer Login Call Group API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-letmc.com-customer-v2-customer-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-letmc.com-customer-v2-customer-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://live-api.letmc.com`.
4. Authentication: API key (`apiKey`), HTTP Basic (`basic`).

## Operations (24)

- `BranchControllerGetBranches` — `GET /v2/customer/{shortName}/branch/branches`: All branches defined for a company
- `GET /v2/customer/{shortName}/branch/branches/{branchID}`: Get a specific branch given its unique Object ID (OID)
- `LandlordControllerGetAccounts` — `GET /v2/customer/{shortName}/landlord/accounting`: Get the accounting details for the landlord.
- `LandlordControllerGetDocument` — `GET /v2/customer/{shortName}/landlord/document`: Download a Document
- `LandlordControllerGetInvetoryReport` — `GET /v2/customer/{shortName}/landlord/inventory`: Generate a Inventory PDF for a tenancy
- `LandlordControllerGetInvoice` — `GET /v2/customer/{shortName}/landlord/invoice`: Get an invoice pdf belonging to the landlord.
- `LandlordControllerGetLandlordCrmEntries` — `GET /v2/customer/{shortName}/landlord/landlordcrmentries`: Retrieve landlord's CRM ID
- `LandlordControllerGetMaintenanceJobs` — `GET /v2/customer/{shortName}/landlord/maintenance`: Get Active maintenance jobs.
- `LandlordControllerGetProfitLossReport` — `GET /v2/customer/{shortName}/landlord/profitloss`: Generate a Profit and Loss Report
- `LandlordControllerGetRentArrears` — `GET /v2/customer/{shortName}/landlord/rentarrears`: Rent Arrears
- `LandlordControllerGetSASReport` — `GET /v2/customer/{shortName}/landlord/sas`: Generate a Self Assessment Tax Report
- `LandlordControllerGetSettings` — `GET /v2/customer/{shortName}/landlord/settings`: Get contact details of all linked landlords.
- `LandlordControllerGetSummaryDetails` — `GET /v2/customer/{shortName}/landlord/summary`: Get the summary details for the landlord.
- `LandlordControllerGetTenancy` — `GET /v2/customer/{shortName}/landlord/tenancy`: Get tenancy details.
- `LandlordControllerCreateMaintenancePreference` — `POST /v2/customer/{shortName}/landlord/tenancy/maintenance/preference`: Post tenancy maintenance preferences:-
- `LandlordControllerGetTenancyAgreementReport` — `GET /v2/customer/{shortName}/landlord/tenancyagreement`: Generate a Tenancy Agreement Copy (PDF)
- `PhotoControllerGetPhotoDownload` — `GET /v2/customer/{shortName}/photo/download`: Downloads the photo of a property given the photo ID.
- `PropertyControllerGetPropertiesPhotos` — `GET /v2/customer/{shortName}/property/{propertyID}/photos`: A collection showing all the photos linked to a specific block, property or room
- `SessionControllerGetSessionInfo` — `GET /v2/customer/{shortName}/session`: Gets information about the currently logged on customer.
- `SessionControllerLogin` — `POST /v2/customer/{shortName}/session`: Login as a customer given their username and password.
- `SessionControllerLogout` — `DELETE /v2/customer/{shortName}/session`: Logout a customer previously logged in via the Login endpoint.
- `SessionControllerCreateLandlordLogin` — `POST /v2/customer/{shortName}/session/createlandlordlogin`: Send a request to the in-tray to create a landlord login.
- `SessionControllerChangePassword` — `PUT /v2/customer/{shortName}/session/password`: Change the password of a customer given their existing and new password.
- `SessionControllerResetPassword` — `POST /v2/customer/{shortName}/session/resetpassword`: Reset the customer's password. An email will be sent out to reset.

## Verify

Run `bun test` inside `packages/apisguru-apis-letmc.com-customer-v2-customer-openapi/`.
