---
name: apisguru-apis-apideck-com-hris-10-0-0-openapi
description: Call the HRIS API API (version 10.0.0, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-hris-10.0.0-openapi. Use when a task mentions HRIS API or operations such as companiesAll, companiesAdd, companiesOne.
---

# HRIS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HRIS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-hris-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-hris-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (25)

- `companiesAll` — `GET /hris/companies`: List Companies
- `companiesAdd` — `POST /hris/companies`: Create Company
- `companiesOne` — `GET /hris/companies/{id}`: Get Company
- `companiesDelete` — `DELETE /hris/companies/{id}`: Delete Company
- `companiesUpdate` — `PATCH /hris/companies/{id}`: Update Company
- `departmentsAll` — `GET /hris/departments`: List Departments
- `departmentsAdd` — `POST /hris/departments`: Create Department
- `departmentsOne` — `GET /hris/departments/{id}`: Get Department
- `departmentsDelete` — `DELETE /hris/departments/{id}`: Delete Department
- `departmentsUpdate` — `PATCH /hris/departments/{id}`: Update Department
- `employeesAll` — `GET /hris/employees`: List Employees
- `employeesAdd` — `POST /hris/employees`: Create Employee
- `employeesOne` — `GET /hris/employees/{id}`: Get Employee
- `employeesDelete` — `DELETE /hris/employees/{id}`: Delete Employee
- `employeesUpdate` — `PATCH /hris/employees/{id}`: Update Employee
- `payrollsAll` — `GET /hris/payrolls`: List Payroll
- `employeePayrollsAll` — `GET /hris/payrolls/employees/{employee_id}`: List Employee Payrolls
- `employeePayrollsOne` — `GET /hris/payrolls/employees/{employee_id}/payrolls/{payroll_id}`: Get Employee Payroll
- `payrollsOne` — `GET /hris/payrolls/{payroll_id}`: Get Payroll
- `employeeSchedulesAll` — `GET /hris/schedules/employees/{employee_id}`: List Employee Schedules
- `timeOffRequestsAll` — `GET /hris/time-off-requests`: List Time Off Requests
- `timeOffRequestsAdd` — `POST /hris/time-off-requests`: Create Time Off Request
- `timeOffRequestsOne` — `GET /hris/time-off-requests/{id}`: Get Time Off Request
- `timeOffRequestsDelete` — `DELETE /hris/time-off-requests/{id}`: Delete Time Off Request
- `timeOffRequestsUpdate` — `PATCH /hris/time-off-requests/{id}`: Update Time Off Request

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-hris-10.0.0-openapi/`.
