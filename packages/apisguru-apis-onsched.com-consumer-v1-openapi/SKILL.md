---
name: apisguru-apis-onsched-com-consumer-v1-openapi
description: Call the OnSched Consumer API API (version v1, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-onsched.com-consumer-v1-openapi. Use when a task mentions OnSched Consumer API or operations such as GET /consumer/v1/appointments, POST /consumer/v1/appointments, GET /consumer/v1/appointments/bookingfields.
---

# OnSched Consumer API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OnSched Consumer API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-onsched.com-consumer-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-onsched.com-consumer-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox-api.onsched.com/`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 38 shown)

- `GET /consumer/v1/appointments`: Get Appointments
- `POST /consumer/v1/appointments`: Create Appointment
- `GET /consumer/v1/appointments/bookingfields`: Get Custom Fields Labels
- `GET /consumer/v1/appointments/customfields`: Get Custom Fields List
- `GET /consumer/v1/appointments/{id}`: Get Appointment
- `DELETE /consumer/v1/appointments/{id}`: Delete Appointment
- `PUT /consumer/v1/appointments/{id}/book`: Book Appointment
- `PUT /consumer/v1/appointments/{id}/cancel`: Cancel Appointment
- `PUT /consumer/v1/appointments/{id}/confirm`: Confirm Appointment
- `PUT /consumer/v1/appointments/{id}/noshow`: Set NoShow Status
- `PUT /consumer/v1/appointments/{id}/reschedule`: Reschedule Appointment
- `PUT /consumer/v1/appointments/{id}/reserve`: Reserve Appointment
- `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}`: Get Available Times
- `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/days`: Get Available Days
- `GET /consumer/v1/availability/{serviceId}/{startDate}/{endDate}/unavailable`: Get Unavailable Times
- `GET /consumer/v1/customers`: List Customers
- `POST /consumer/v1/customers`: Create Customer
- `GET /consumer/v1/customers/bookingfields`: Get Customer Booking Fields
- `GET /consumer/v1/customers/countries`: List Country Codes
- `GET /consumer/v1/customers/customfields`: Get Customer Custom Fields
- `GET /consumer/v1/customers/states`: List Country States
- `GET /consumer/v1/customers/{id}`: Get Customer
- `PUT /consumer/v1/customers/{id}`: Update Customer
- `DELETE /consumer/v1/customers/{id}`: Delete Customer
- `GET /consumer/v1/locations`: List Locations

## Verify

Run `bun test` inside `packages/apisguru-apis-onsched.com-consumer-v1-openapi/`.
