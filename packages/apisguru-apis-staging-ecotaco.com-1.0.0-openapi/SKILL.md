---
name: apisguru-apis-staging-ecotaco-com-1-0-0-openapi
description: Call the api.ecota.co v2 API (version 1.0.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-staging-ecotaco.com-1.0.0-openapi. Use when a task mentions api.ecota.co v2 or operations such as Retrieve the version API, Get current user, Update User.
---

# api.ecota.co v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the api.ecota.co v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-staging-ecotaco.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-staging-ecotaco.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.staging-ecotaco.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 27 shown)

- `Retrieve the version API` — `GET /`: Retrieve the version API
- `Get current user` — `GET /accounts`: Get current user
- `Update User` — `PUT /accounts`: Update User
- `Create a new account with an application key` — `POST /accounts`: Create a new account with an application key
- `Forget password with email` — `POST /accounts/password`: Forget password with email
- `Payment Methods` — `GET /accounts/payment_methods`: Payment Methods
- `Settings` — `POST /accounts/settings`: Settings
- `Login with email, password and application key` — `POST /accounts/sign_in`: Login with email, password and application key
- `Update Password` — `PUT /accounts/update_password`: Update Password
- `Get autocomplete places` — `POST /addresses/places_autocomplete`: Get autocomplete places
- `Get autocomplete places details` — `POST /addresses/places_details`: Get autocomplete places details
- `List all catchement areas` — `GET /catchement_areas`: List all catchement areas
- `Get a Catchement Area` — `GET /catchement_areas/{id}`: Get a Catchement Area
- `List all CreditCards for the current User` — `GET /credit_cards`: List all CreditCards for the current User
- `Get a CreditCard` — `GET /credit_cards/{id}`: Get a CreditCard
- `List all products` — `GET /products`: List all products
- `Get a Product` — `GET /products/{id}`: Get a Product
- `Get all promotional codes for user` — `GET /promotional_codes`: Get all promotional codes for user
- `Add a promotional code` — `POST /promotional_codes`: Add a promotional code
- `Get a ride` — `GET /rides/{id}`: Get a ride
- `Cancel a Ride` — `GET /rides/{id}/cancel`: Cancel a Ride
- `Cancel fee of a Ride` — `GET /rides/{id}/cancel_fees`: Cancel fee of a Ride
- `Estimate a ride` — `GET /rides/{id}/estimate`: Estimate a ride
- `Reserve a ride` — `POST /rides/{id}/reserve`: Reserve a ride
- `Get all user rides` — `GET /rides?page={page}&per_page={per_page}`: Get all user rides

## Verify

Run `bun test` inside `packages/apisguru-apis-staging-ecotaco.com-1.0.0-openapi/`.
