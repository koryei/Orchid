---
name: apisguru-apis-xero-com-xero-payroll-au-2-9-4-openapi
description: Call the Xero Payroll AU API API (version 2.9.4, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi. Use when a task mentions Xero Payroll AU API or operations such as getEmployees, createEmployee, getEmployee.
---

# Xero Payroll AU API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Xero Payroll AU API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.xero.com/payroll.xro/1.0`.
4. Authentication: OAuth 2.0 (`OAuth2`).

## Operations (25 of 29 shown)

- `getEmployees` — `GET /Employees`: Searches payroll employees
- `createEmployee` — `POST /Employees`: Creates a payroll employee
- `getEmployee` — `GET /Employees/{EmployeeID}`: Retrieves an employee's detail by unique employee id
- `updateEmployee` — `POST /Employees/{EmployeeID}`: Updates an employee's detail
- `getLeaveApplications` — `GET /LeaveApplications`: Retrieves leave applications
- `createLeaveApplication` — `POST /LeaveApplications`: Creates a leave application
- `getLeaveApplication` — `GET /LeaveApplications/{LeaveApplicationID}`: Retrieves a leave application by a unique leave application id
- `updateLeaveApplication` — `POST /LeaveApplications/{LeaveApplicationID}`: Updates a specific leave application
- `getPayItems` — `GET /PayItems`: Retrieves pay items
- `createPayItem` — `POST /PayItems`: Creates a pay item
- `getPayRuns` — `GET /PayRuns`: Retrieves pay runs
- `createPayRun` — `POST /PayRuns`: Creates a pay run
- `getPayRun` — `GET /PayRuns/{PayRunID}`: Retrieves a pay run by using a unique pay run id
- `updatePayRun` — `POST /PayRuns/{PayRunID}`: Updates a pay run
- `getPayrollCalendars` — `GET /PayrollCalendars`: Retrieves payroll calendars
- `createPayrollCalendar` — `POST /PayrollCalendars`: Creates a Payroll Calendar
- `getPayrollCalendar` — `GET /PayrollCalendars/{PayrollCalendarID}`: Retrieves payroll calendar by using a unique payroll calendar ID
- `getPayslip` — `GET /Payslip/{PayslipID}`: Retrieves for a payslip by a unique payslip id
- `updatePayslip` — `POST /Payslip/{PayslipID}`: Updates a payslip
- `getSettings` — `GET /Settings`: Retrieves payroll settings
- `getSuperfundProducts` — `GET /SuperfundProducts`: Retrieves superfund products
- `getSuperfunds` — `GET /Superfunds`: Retrieves superfunds
- `createSuperfund` — `POST /Superfunds`: Creates a superfund
- `getSuperfund` — `GET /Superfunds/{SuperFundID}`: Retrieves a superfund by using a unique superfund ID
- `updateSuperfund` — `POST /Superfunds/{SuperFundID}`: Updates a superfund

## Verify

Run `bun test` inside `packages/apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi/`.
