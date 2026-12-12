---
name: apisguru-apis-avaza-com-v1-swagger
description: Call the Avaza API Documentation API (version v1, 86 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-avaza.com-v1-swagger. Use when a task mentions Avaza API Documentation or operations such as ScheduleSeriesAddBooking, ScheduleSeriesAddLeave, ScheduleSeriesEditBooking.
---

# Avaza API Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Avaza API Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Common trigger phrases, each mapped to a real operation:

- "List my Avaza projects" or "which projects are archived?" — `projectGet` (`GET /api/Project`, filters `includeArchived`, `TimesheetUserID`, `pageSize`).
- "Show my timesheets for last week" or "which timesheets are billable?" — `timesheetGet` (`GET /api/Timesheet`, filters `EntryDateFrom`, `EntryDateTo`, `isBillable`, `isInvoiced`).
- "Log 1.5 hours against a project" or "add a timesheet entry" — `timesheetPost` (`POST /api/Timesheet`).
- "Start or stop the running timer" — `timesheetTimerStartTimer` and `timesheetTimerStopTimer` (`POST` and `DELETE /api/TimesheetTimer/{id}`), with `timesheetTimerGetRunningTimer` to read it.
- "Submit my timesheets for approval" — `timesheetSubmissionPost` (`POST /api/TimesheetSubmission`).
- "List my expenses" or "which expenses are unpaid?" — `expenseGet` (`GET /api/Expense`).
- "Create an expense" or "attach a receipt to an expense" — `expensePost` (`POST /api/Expense`) and `expenseAttachment` (`POST /api/Expense/Attachment`).
- "Submit expenses for approval" — `expenseApprovalSubmit` (`POST /api/ExpenseApproval/Submit`).
- "List invoices", "create a draft invoice" or "fetch one invoice by ID" — `invoiceGet`, `invoicePost` and `invoiceGetById`.
- "List or create a customer company" — `companyGet`, `companyPost` and `companyPut`.
- "List or add contacts" — `contactGet`, `contactPost` and `contactGetById`.
- "Show or book schedule assignments" or "book leave" — `scheduleAssignmentGet`, `scheduleSeriesGet`, `scheduleSeriesAddBooking` and `scheduleSeriesAddLeave`.
- "List tasks in a project" or "create a task" — `taskGet`, `taskLookup`, `taskPost` and `taskPut`.
- "Read the account details" or "who are the users?" — `accountGet` and `userProfileGet`.
- "Subscribe to Avaza webhooks" or "remove a webhook" — `webhookPost`, `webhookGet`, `webhookDelete` and `webhookDeleteByUrl`.

Skip this package if the task does not involve Avaza, or if a plain HTTP request to a URL you already have is enough.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-avaza.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). `createClient({ accessToken })` returns an `AvazaClient` with one method per operation, and `client.invoke(operationId, options)` calls one by its operation id.
2. MCP: the tools live in `packages/apisguru-apis-avaza.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, named `avaza_<operationId>`; `callTool(name, input, context)` runs one.
3. Base URL: `https://api.avaza.com`. Pass `baseUrl` to point at a sandbox or a mock server.
4. Authentication: OAuth 2.0 (`oauth2`) or a personal access token, sent as `Authorization: Bearer <token>`. Avaza access tokens last one day; a refresh token lasts 180 days. Supply `refreshAccessToken` and the client renews an access token once after a 401.
5. Errors: a failed call throws `ApiError` with `status` and the parsed `body`. Rate limits (429) and 502, 503, 504 responses are retried up to `maxRetries` times (default 2), honouring `Retry-After`.
6. Access tokens are redacted from error messages, and every path, query and body value is validated before it reaches a request.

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

The remaining 61 operations are listed in `SDK_ENDPOINTS` in `src/client.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-avaza.com-v1-swagger/`.
