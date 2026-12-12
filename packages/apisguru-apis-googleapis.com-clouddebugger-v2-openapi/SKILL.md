---
name: apisguru-apis-googleapis-com-clouddebugger-v2-openapi
description: Call the Cloud Debugger API (Deprecated) API (version v2, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-clouddebugger-v2-openapi. Use when a task mentions Cloud Debugger API (Deprecated) or operations such as clouddebugger.controller.debuggees.register, clouddebugger.controller.debuggees.breakpoints.list, clouddebugger.controller.debuggees.breakpoints.update.
---

# Cloud Debugger API (Deprecated)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Debugger API (Deprecated) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-clouddebugger-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-clouddebugger-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://clouddebugger.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `clouddebugger.controller.debuggees.register` — `POST /v2/controller/debuggees/register`: Registers the debuggee with the controller service.
- `clouddebugger.controller.debuggees.breakpoints.list` — `GET /v2/controller/debuggees/{debuggeeId}/breakpoints`: Returns the list of all active breakpoints for the debuggee.
- `clouddebugger.controller.debuggees.breakpoints.update` — `PUT /v2/controller/debuggees/{debuggeeId}/breakpoints/{id}`: Updates the breakpoint state or mutable fields.
- `clouddebugger.debugger.debuggees.list` — `GET /v2/debugger/debuggees`: Lists all the debuggees that the user has access to.
- `clouddebugger.debugger.debuggees.breakpoints.list` — `GET /v2/debugger/debuggees/{debuggeeId}/breakpoints`: Lists all breakpoints for the debuggee.
- `clouddebugger.debugger.debuggees.breakpoints.set` — `POST /v2/debugger/debuggees/{debuggeeId}/breakpoints/set`: Sets the breakpoint to the debuggee.
- `clouddebugger.debugger.debuggees.breakpoints.get` — `GET /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}`: Gets breakpoint information.
- `clouddebugger.debugger.debuggees.breakpoints.delete` — `DELETE /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}`: Deletes the breakpoint from the debuggee.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-clouddebugger-v2-openapi/`.
