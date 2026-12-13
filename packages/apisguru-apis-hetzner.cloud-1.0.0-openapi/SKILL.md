---
name: apisguru-apis-hetzner-cloud-1-0-0-openapi
description: Call the Hetzner Cloud API API (version 1.0.0, 144 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hetzner.cloud-1.0.0-openapi. Use when a task mentions Hetzner Cloud API or operations such as GET /actions, GET /actions/{id}, GET /certificates.
---

# Hetzner Cloud API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Hetzner Cloud API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hetzner.cloud-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hetzner.cloud-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hetzner.cloud/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 144 shown)

- `GET /actions`: Get all Actions
- `GET /actions/{id}`: Get an Action
- `GET /certificates`: Get all Certificates
- `POST /certificates`: Create a Certificate
- `GET /certificates/{id}`: Get a Certificate
- `PUT /certificates/{id}`: Update a Certificate
- `DELETE /certificates/{id}`: Delete a Certificate
- `GET /certificates/{id}/actions`: Get all Actions for a Certificate
- `POST /certificates/{id}/actions/retry`: Retry Issuance or Renewal
- `GET /certificates/{id}/actions/{action_id}`: Get an Action for a Certificate
- `GET /datacenters`: Get all Datacenters
- `GET /datacenters/{id}`: Get a Datacenter
- `GET /firewalls`: Get all Firewalls
- `POST /firewalls`: Create a Firewall
- `GET /firewalls/{id}`: Get a Firewall
- `PUT /firewalls/{id}`: Update a Firewall
- `DELETE /firewalls/{id}`: Delete a Firewall
- `GET /firewalls/{id}/actions`: Get all Actions for a Firewall
- `POST /firewalls/{id}/actions/apply_to_resources`: Apply to Resources
- `POST /firewalls/{id}/actions/remove_from_resources`: Remove from Resources
- `POST /firewalls/{id}/actions/set_rules`: Set Rules
- `GET /firewalls/{id}/actions/{action_id}`: Get an Action for a Firewall
- `GET /floating_ips`: Get all Floating IPs
- `POST /floating_ips`: Create a Floating IP
- `GET /floating_ips/{id}`: Get a Floating IP

## Verify

Run `bun test` inside `packages/apisguru-apis-hetzner.cloud-1.0.0-openapi/`.
