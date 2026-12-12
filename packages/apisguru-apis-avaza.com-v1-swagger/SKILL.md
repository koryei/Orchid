---
name: apisguru-apis-avaza-com-v1-swagger
description: Call the Avaza API Documentation API (version v1, 86 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-avaza.com-v1-swagger. Use when a task mentions Avaza API Documentation or operations such as ScheduleSeriesAddBooking, ScheduleSeriesAddLeave, ScheduleSeriesEditBooking.
---

# Avaza API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Avaza API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-avaza.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-avaza.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.avaza.com`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 86 shown)

- `ScheduleSeriesAddBooking` — `POST /ScheduleSeries/AddBooking`: Create new Schedule Booking
- `ScheduleSeriesAddLeave` — `POST /ScheduleSeries/AddLeave`: Create new Leave Booking
- `ScheduleSeriesEditBooking` — `PUT /ScheduleSeries/EditBooking`: Edit Booking
- `ScheduleSeriesEditLeave` — `PUT /ScheduleSeries/EditLeave`: Edit Leave Booking
- `AccountGet` — `GET /api/Account`: Account Details
- `BillGet` — `GET /api/Bill`: Gets list of Bills
- `BillPost` — `POST /api/Bill`: Create a new draft Bill
- `BillGetByID` — `GET /api/Bill/{id}`: Gets a Bill by Bill ID
- `BillPaymentGet` — `GET /api/BillPayment`: Gets list of Bill Payments
- `BillPaymentPost` — `POST /api/BillPayment`: Create new Bill Payment and optionally assign payment allocations to Bills
- `BillPaymentGetByID` — `GET /api/BillPayment/{id}`: Gets a Bill Payment by Payment Transaction ID
- `CompanyGet` — `GET /api/Company`: Gets list of Companies
- `CompanyPut` — `PUT /api/Company`: Update a Company record.
- `CompanyPost` — `POST /api/Company`: Create a Company
- `CompanyLookup` — `GET /api/Company/Lookup`: Gets minimal list of Companies.
- `CompanyGetByID` — `GET /api/Company/{id}`: Gets Company by Company ID
- `ContactGet` — `GET /api/Contact`: Gets list of Contacts
- `ContactPost` — `POST /api/Contact`: Create a Contact
- `ContactGetByID` — `GET /api/Contact/{id}`: Gets Contact by Contact ID
- `CreditNoteGet` — `GET /api/CreditNote`: Gets list of CreditNotes
- `CreditNoteGetByID` — `GET /api/CreditNote/{id}`: Gets Credit Note by CreditNoteID
- `CurrencyGet` — `GET /api/Currency`: Gets list of Currencies
- `EstimateGet` — `GET /api/Estimate`: Gets list of Estimates
- `EstimatePost` — `POST /api/Estimate`: Create a new draft Estimate
- `EstimateGetByID` — `GET /api/Estimate/{id}`: Gets Estimate by Estimate ID

## Verify

Run `bun test` inside `packages/apisguru-apis-avaza.com-v1-swagger/`.
