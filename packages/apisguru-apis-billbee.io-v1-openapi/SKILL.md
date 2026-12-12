---
name: apisguru-apis-billbee-io-v1-openapi
description: Call the Billbee API API (version v1, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-billbee.io-v1-openapi. Use when a task mentions Billbee API or operations such as AutomaticProvisioningCreateAccount, AutomaticProvisioningTermsInfo, CloudStorageApiGetList.
---

# Billbee API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Billbee API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-billbee.io-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-billbee.io-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.billbee.io`.
4. Authentication: API key (`X-Billbee-Api-Key`), HTTP Basic (`basic`).

## Operations (25 of 76 shown)

- `AutomaticProvisioningCreateAccount` — `POST /api/v1/automaticprovision/createaccount`: Creates a new Billbee user account with the data passed
- `AutomaticProvisioningTermsInfo` — `GET /api/v1/automaticprovision/termsinfo`: Returns infos about Billbee terms and conditions
- `CloudStorageApiGetList` — `GET /api/v1/cloudstorages`: Gets a list of all connected cloud storage devices
- `CustomerAddressesGetAll` — `GET /api/v1/customer-addresses`: Get a list of all customer addresses
- `CustomerAddressesCreate` — `POST /api/v1/customer-addresses`: Creates a new customer address
- `CustomerAddressesGetOne` — `GET /api/v1/customer-addresses/{id}`: Queries a single customer address by id
- `CustomerAddressesUpdate` — `PUT /api/v1/customer-addresses/{id}`: Updates a customer address by id
- `CustomerGetAll` — `GET /api/v1/customers`: Get a list of all customers
- `CustomerCreate` — `POST /api/v1/customers`: Creates a new customer
- `CustomerGetCustomerAddress` — `GET /api/v1/customers/addresses/{id}`: Queries a single address from a customer
- `CustomerUpdateAddress` — `PUT /api/v1/customers/addresses/{id}`: Updates all fields of an address
- `CustomerPatchAddress` — `PATCH /api/v1/customers/addresses/{id}`: Updates one or more fields of an address
- `CustomerGetOne` — `GET /api/v1/customers/{id}`: Queries a single customer by id
- `CustomerUpdate` — `PUT /api/v1/customers/{id}`: Updates a customer by id
- `CustomerGetCustomerAddresses` — `GET /api/v1/customers/{id}/addresses`: Queries a list of addresses from a customer
- `CustomerAddCustomerAddress` — `POST /api/v1/customers/{id}/addresses`: Adds a new address to a customer
- `CustomerGetCustomerOrders` — `GET /api/v1/customers/{id}/orders`: Queries a list of orders from a customer
- `EnumApiGetOrderStates` — `GET /api/v1/enums/orderstates`: Returns a list with all defined orderstates
- `EnumApiGetPaymentTypes` — `GET /api/v1/enums/paymenttypes`: Returns a list with all defined paymenttypes
- `EnumApiGetShipmentTypes` — `GET /api/v1/enums/shipmenttypes`: Returns a list with all defined shipmenttypes
- `EnumApiGetShippingCarriers` — `GET /api/v1/enums/shippingcarriers`: Returns a list with all defined shippingcarriers
- `EventApiGetList` — `GET /api/v1/events`: Get a list of all events optionally filtered by date. This request is extra throttled to 2 calls…
- `LayoutApiGetList` — `GET /api/v1/layouts`
- `OrderApiGetList` — `GET /api/v1/orders`: Get a list of all orders optionally filtered by date
- `OrderApiPostNewOrder` — `POST /api/v1/orders`: Creates a new order in the Billbee account

## Verify

Run `bun test` inside `packages/apisguru-apis-billbee.io-v1-openapi/`.
