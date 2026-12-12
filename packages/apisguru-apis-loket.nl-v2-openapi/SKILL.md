---
name: apisguru-apis-loket-nl-v2-openapi
description: Call the Loket.nl API API (version V2, 663 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-loket.nl-v2-openapi. Use when a task mentions Loket.nl API or operations such as GetAchmeaInsuranceContractsByUserId, GetWagePercentagesByAchmeaInsuranceContractId, GetAowDateByDateOfBirth.
---

# Loket.nl API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Loket.nl API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-loket.nl-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-loket.nl-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.loket.nl/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 663 shown)

- `GetAchmeaInsuranceContractsByUserId` — `GET /achmeainsurancecontracts`: list of insurance contracts
- `GetWagePercentagesByAchmeaInsuranceContractId` — `GET /achmeainsurancecontracts/{achmeaInsuranceContractId}/insuredwagecalculationpercentages`: list of wage percentages for an insurance contract
- `GetAowDateByDateOfBirth` — `GET /aowDate`: Acquire the AOW date
- `GetApplicationAuthorizationsByApplicationId` — `GET /applications/{applicationId}/authorizations`: Authorizations for the application
- `GetApplicationLogo` — `GET /applications/{applicationId}/logo`: Download the application logo
- `GetCompanyInformationByChamberOfCommerceNumber` — `GET /chamberofcommerce/{chamberOfCommerceNumber}/companyinformation`: Acquire company information
- `GetDataNewBusinessFunctions` — `GET /datanewbusiness/functions`: Get a list of functions
- `GetDataNewBusinessToken` — `GET /datanewbusiness/token`: Get Data New Business token
- `GetAddressByPostalCodeAndHouseNumber` — `GET /locationservices/address`: Acquire the address for a combination of postalCode and houseNumber
- `GetProvidersByUser` — `GET /providers`: List of providers
- `PutProviderApplicationSetByApplicationSetId` — `PUT /providers/applicationsets/{applicationSetId}`: Edit the details of an applicationset
- `DeleteProviderApplicationSetByApplicationSetId` — `DELETE /providers/applicationsets/{applicationSetId}`: Delete a specific applicationset
- `GetAuthorizationSetsByAuthorizationSetId` — `GET /providers/authorizationsets/{authorizationsetid}`: Details of a authorization set
- `DeleteEmailIdentityByEmailIdentityId` — `DELETE /providers/emailidentities/{emailIdentityId}`: Delete an EmailIdentity for a provider
- `PostSendProviderTestemailByEmailIdentityId` — `POST /providers/emailidentities/{emailIdentityId}/sendtestemail`: Provider emailIdentity test email
- `GetEmployersByUserId` — `GET /providers/employers`: List of employers
- `PatchAnnouncements` — `PATCH /providers/employers/announcements`: Mark one or more announcements as read.
- `GetBenefitInKindTypeByBenefitInKindTypeId` — `GET /providers/employers/benefitinkindtypes/{benefitInKindTypeId}`: Details of an benefit in kind type
- `PutBenefitInKindTypeByBenefitInKindTypeId` — `PUT /providers/employers/benefitinkindtypes/{benefitInKindTypeId}`: Edit an benefit in kind type record
- `DeleteBenefitInKindTypeByBenefitInKindTypeId` — `DELETE /providers/employers/benefitinkindtypes/{benefitInKindTypeId}`: Delete an benefit in kind type record
- `GetCollectiveActionMessagesByCollectiveActionId` — `GET /providers/employers/collectiveactions/{collectiveActionId}`: List of messages of a collective action
- `PatchImportConceptEmployeesByPayrollAdministrationId` — `PATCH /providers/employers/conceptemployees/import/{payrollAdministrationId}`: Import concept employees via a file
- `GetConceptEmployeePayGradeMetaDataByPayrollAdministrationIdAndPayscaleKeyAndPayGradeKey` — `GET /providers/employers/conceptemployees/metadata/payrollAdministration/{payrollAdministrationId}/payScale/{payscaleKey}/paygrade/{paygradeKey}`: Paygrade metadata for concept employee
- `GetConceptEmployeeMinimizedByConceptEmployeeId` — `GET /providers/employers/conceptemployees/minimized/{conceptEmployeeId}`: Details of a concept employee with fewer fields.
- `PutConceptEmployeeMinizedByConceptEmployeeId` — `PUT /providers/employers/conceptemployees/minimized/{conceptEmployeeId}`: Edit the details of a concept employee with fewer fields.

## Verify

Run `bun test` inside `packages/apisguru-apis-loket.nl-v2-openapi/`.
