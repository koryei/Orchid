---
name: apisguru-apis-walletobjects-googleapis-com-pay-passes-v1-openapi
description: Call the Google Pay Passes API API (version v1, 95 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-walletobjects.googleapis.com-pay-passes-v1-openapi. Use when a task mentions Google Pay Passes API or operations such as walletobjects.eventticketclass.list, walletobjects.eventticketclass.insert, walletobjects.eventticketclass.get.
---

# Google Pay Passes API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Pay Passes API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-walletobjects.googleapis.com-pay-passes-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-walletobjects.googleapis.com-pay-passes-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://walletobjects.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 95 shown)

- `walletobjects.eventticketclass.list` — `GET /walletobjects/v1/eventTicketClass`: Returns a list of all event ticket classes for a given issuer ID.
- `walletobjects.eventticketclass.insert` — `POST /walletobjects/v1/eventTicketClass`: Inserts an event ticket class with the given ID and properties.
- `walletobjects.eventticketclass.get` — `GET /walletobjects/v1/eventTicketClass/{resourceId}`: Returns the event ticket class with the given class ID.
- `walletobjects.eventticketclass.update` — `PUT /walletobjects/v1/eventTicketClass/{resourceId}`: Updates the event ticket class referenced by the given class ID.
- `walletobjects.eventticketclass.patch` — `PATCH /walletobjects/v1/eventTicketClass/{resourceId}`: Updates the event ticket class referenced by the given class ID.
- `walletobjects.eventticketclass.addmessage` — `POST /walletobjects/v1/eventTicketClass/{resourceId}/addMessage`: Adds a message to the event ticket class referenced by the given class ID.
- `walletobjects.eventticketobject.list` — `GET /walletobjects/v1/eventTicketObject`: Returns a list of all event ticket objects for a given issuer ID.
- `walletobjects.eventticketobject.insert` — `POST /walletobjects/v1/eventTicketObject`: Inserts an event ticket object with the given ID and properties.
- `walletobjects.eventticketobject.get` — `GET /walletobjects/v1/eventTicketObject/{resourceId}`: Returns the event ticket object with the given object ID.
- `walletobjects.eventticketobject.update` — `PUT /walletobjects/v1/eventTicketObject/{resourceId}`: Updates the event ticket object referenced by the given object ID.
- `walletobjects.eventticketobject.patch` — `PATCH /walletobjects/v1/eventTicketObject/{resourceId}`: Updates the event ticket object referenced by the given object ID.
- `walletobjects.eventticketobject.addmessage` — `POST /walletobjects/v1/eventTicketObject/{resourceId}/addMessage`: Adds a message to the event ticket object referenced by the given object ID.
- `walletobjects.eventticketobject.modifylinkedofferobjects` — `POST /walletobjects/v1/eventTicketObject/{resourceId}/modifyLinkedOfferObjects`: Modifies linked offer objects for the event ticket object with the given ID.
- `walletobjects.flightclass.list` — `GET /walletobjects/v1/flightClass`: Returns a list of all flight classes for a given issuer ID.
- `walletobjects.flightclass.insert` — `POST /walletobjects/v1/flightClass`: Inserts an flight class with the given ID and properties.
- `walletobjects.flightclass.get` — `GET /walletobjects/v1/flightClass/{resourceId}`: Returns the flight class with the given class ID.
- `walletobjects.flightclass.update` — `PUT /walletobjects/v1/flightClass/{resourceId}`: Updates the flight class referenced by the given class ID.
- `walletobjects.flightclass.patch` — `PATCH /walletobjects/v1/flightClass/{resourceId}`: Updates the flight class referenced by the given class ID.
- `walletobjects.flightclass.addmessage` — `POST /walletobjects/v1/flightClass/{resourceId}/addMessage`: Adds a message to the flight class referenced by the given class ID.
- `walletobjects.flightobject.list` — `GET /walletobjects/v1/flightObject`: Returns a list of all flight objects for a given issuer ID.
- `walletobjects.flightobject.insert` — `POST /walletobjects/v1/flightObject`: Inserts an flight object with the given ID and properties.
- `walletobjects.flightobject.get` — `GET /walletobjects/v1/flightObject/{resourceId}`: Returns the flight object with the given object ID.
- `walletobjects.flightobject.update` — `PUT /walletobjects/v1/flightObject/{resourceId}`: Updates the flight object referenced by the given object ID.
- `walletobjects.flightobject.patch` — `PATCH /walletobjects/v1/flightObject/{resourceId}`: Updates the flight object referenced by the given object ID.
- `walletobjects.flightobject.addmessage` — `POST /walletobjects/v1/flightObject/{resourceId}/addMessage`: Adds a message to the flight object referenced by the given object ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-walletobjects.googleapis.com-pay-passes-v1-openapi/`.
