---
name: apisguru-apis-twilio-com-api-1-55-0-openapi
description: Call the Twilio - Api API (version 1.55.0, 195 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-api-1.55.0-openapi. Use when a task mentions Twilio - Api or operations such as ListAccount, CreateAccount, ListAddress.
---

# Twilio - Api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-api-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-api-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 195 shown)

- `ListAccount` — `GET /2010-04-01/Accounts.json`: Retrieves a collection of Accounts belonging to the account used to make the request
- `CreateAccount` — `POST /2010-04-01/Accounts.json`: Create a new Twilio Subaccount from the account making the request
- `ListAddress` — `GET /2010-04-01/Accounts/{AccountSid}/Addresses.json`
- `CreateAddress` — `POST /2010-04-01/Accounts/{AccountSid}/Addresses.json`
- `ListDependentPhoneNumber` — `GET /2010-04-01/Accounts/{AccountSid}/Addresses/{AddressSid}/DependentPhoneNumbers.json`
- `FetchAddress` — `GET /2010-04-01/Accounts/{AccountSid}/Addresses/{Sid}.json`
- `UpdateAddress` — `POST /2010-04-01/Accounts/{AccountSid}/Addresses/{Sid}.json`
- `DeleteAddress` — `DELETE /2010-04-01/Accounts/{AccountSid}/Addresses/{Sid}.json`
- `ListApplication` — `GET /2010-04-01/Accounts/{AccountSid}/Applications.json`: Retrieve a list of applications representing an application within the requesting account
- `CreateApplication` — `POST /2010-04-01/Accounts/{AccountSid}/Applications.json`: Create a new application within your account
- `FetchApplication` — `GET /2010-04-01/Accounts/{AccountSid}/Applications/{Sid}.json`: Fetch the application specified by the provided sid
- `UpdateApplication` — `POST /2010-04-01/Accounts/{AccountSid}/Applications/{Sid}.json`: Updates the application's properties
- `DeleteApplication` — `DELETE /2010-04-01/Accounts/{AccountSid}/Applications/{Sid}.json`: Delete the application by the specified application sid
- `ListAuthorizedConnectApp` — `GET /2010-04-01/Accounts/{AccountSid}/AuthorizedConnectApps.json`: Retrieve a list of authorized-connect-apps belonging to the account used to make the request
- `FetchAuthorizedConnectApp` — `GET /2010-04-01/Accounts/{AccountSid}/AuthorizedConnectApps/{ConnectAppSid}.json`: Fetch an instance of an authorized-connect-app
- `ListAvailablePhoneNumberCountry` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers.json`
- `FetchAvailablePhoneNumberCountry` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}.json`
- `ListAvailablePhoneNumberLocal` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/Local.json`
- `ListAvailablePhoneNumberMachineToMachine` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/MachineToMachine.json`
- `ListAvailablePhoneNumberMobile` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/Mobile.json`
- `ListAvailablePhoneNumberNational` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/National.json`
- `ListAvailablePhoneNumberSharedCost` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/SharedCost.json`
- `ListAvailablePhoneNumberTollFree` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/TollFree.json`
- `ListAvailablePhoneNumberVoip` — `GET /2010-04-01/Accounts/{AccountSid}/AvailablePhoneNumbers/{CountryCode}/Voip.json`
- `FetchBalance` — `GET /2010-04-01/Accounts/{AccountSid}/Balance.json`: Fetch the balance for an Account based on Account Sid.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-api-1.55.0-openapi/`.
