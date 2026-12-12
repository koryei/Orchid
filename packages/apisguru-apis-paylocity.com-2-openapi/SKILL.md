---
name: apisguru-apis-paylocity-com-2-openapi
description: Call the Paylocity API API (version 2, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-paylocity.com-2-openapi. Use when a task mentions Paylocity API or operations such as Get All Company Codes and Descriptions by Resource, Get All Custom Fields by category, Add employee.
---

# Paylocity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Paylocity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-paylocity.com-2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-paylocity.com-2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.paylocity.com/api`.
4. Authentication: OAuth 2.0 (`paylocityauth`).

## Operations (25 of 30 shown)

- `Get All Company Codes and Descriptions by Resource` — `GET /v2/companies/{companyId}/codes/{codeResource}`: Get All Company Codes
- `Get All Custom Fields by category` — `GET /v2/companies/{companyId}/customfields/{category}`: Get All Custom Fields
- `Add employee` — `POST /v2/companies/{companyId}/employees`: Add new employee
- `Get all employees` — `GET /v2/companies/{companyId}/employees/`: Get all employees
- `Get employee` — `GET /v2/companies/{companyId}/employees/{employeeId}`: Get employee
- `Update employee` — `PATCH /v2/companies/{companyId}/employees/{employeeId}`: Update employee
- `Add or update additional rates` — `PUT /v2/companies/{companyId}/employees/{employeeId}/additionalRates`: Add/update additional rates
- `Update or add employee benefit setup` — `PUT /v2/companies/{companyId}/employees/{employeeId}/benefitSetup`: Add/update employee's benefit setup
- `Get All Direct Deposit` — `GET /v2/companies/{companyId}/employees/{employeeId}/directDeposit`: Get All Direct Deposit
- `Get All Earnings` — `GET /v2/companies/{companyId}/employees/{employeeId}/earnings`: Get All Earnings
- `Add or update an employee earning` — `PUT /v2/companies/{companyId}/employees/{employeeId}/earnings`: Add/Update Earning
- `Get Earnings by Earning Code` — `GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}`: Get Earnings by Earning Code
- `Get Earning by Earning Code and Start Date` — `GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}`: Get Earning by Earning Code and Start Date
- `Delete Earning by Earning Code and Start Date` — `DELETE /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}`: Delete Earning by Earning Code and Start Date
- `Add or update emergency contacts` — `PUT /v2/companies/{companyId}/employees/{employeeId}/emergencyContacts`: Add/update emergency contacts
- `Get all local taxes` — `GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes`: Get all local taxes
- `Add local tax` — `POST /v2/companies/{companyId}/employees/{employeeId}/localTaxes`: Add new local tax
- `Get local tax by tax code` — `GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}`: Get local taxes by tax code
- `Delete local tax by tax code` — `DELETE /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}`: Delete local tax by tax code
- `Add or update non-primary state tax` — `PUT /v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax`: Add/update non-primary state tax
- `Gets employee pay statement detail data based on the specified year` — `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}`: Get employee pay statement details data for the specified year.
- `Gets employee pay statement detail data based on the specified year and check date` — `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}`: Get employee pay statement details data for the specified year and check date.
- `Gets employee pay statement summary data based on the specified year` — `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}`: Get employee pay statement summary data for the specified year.
- `Gets employee pay statement summary data based on the specified year and check date` — `GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}`: Get employee pay statement summary data for the specified year and check date.
- `Add or update primary state tax` — `PUT /v2/companies/{companyId}/employees/{employeeId}/primaryStateTax`: Add/update primary state tax

## Verify

Run `bun test` inside `packages/apisguru-apis-paylocity.com-2-openapi/`.
