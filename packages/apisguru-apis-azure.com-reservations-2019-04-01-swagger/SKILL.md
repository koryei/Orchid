---
name: apisguru-apis-azure-com-reservations-2019-04-01-swagger
description: Call the Azure Reservation API (version 2019-04-01, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-reservations-2019-04-01-swagger. Use when a task mentions Azure Reservation or operations such as ReservationOrderCalculate, OperationList, ReservationOrderList.
---

# Azure Reservation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Reservation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-reservations-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-reservations-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `ReservationOrderCalculate` — `POST /providers/Microsoft.Capacity/calculatePrice`: Calculate price for a ReservationOrder.
- `OperationList` — `GET /providers/Microsoft.Capacity/operations`: Get operations.
- `ReservationOrderList` — `GET /providers/Microsoft.Capacity/reservationOrders`: Get all ReservationOrders.
- `ReservationOrderGet` — `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}`: Get a specific ReservationOrder.
- `ReservationOrderPurchase` — `PUT /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}`: Purchase ReservationOrder
- `ReservationMerge` — `POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge`: Merges two Reservations.
- `ReservationList` — `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations`: Get Reservations in a given reservation Order
- `ReservationGet` — `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}`: Get Reservation details.
- `ReservationUpdate` — `PATCH /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}`: Updates a Reservation.
- `ReservationAvailableScopes` — `POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/availableScopes`: Get Available Scopes for Reservation.
- `ReservationListRevisions` — `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions`: Get Reservation revisions.
- `ReservationSplit` — `POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split`: Split the Reservation.
- `GetAppliedReservationList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations`: Get list of applicable Reservations.
- `GetCatalog` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs`: Get the regions and skus that are available for RI purchase for the specified Azure subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-reservations-2019-04-01-swagger/`.
