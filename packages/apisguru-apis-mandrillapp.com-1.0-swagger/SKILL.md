---
name: apisguru-apis-mandrillapp-com-1-0-swagger
description: Call the Mandrill API (version 1.0, 90 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mandrillapp.com-1.0-swagger. Use when a task mentions Mandrill or operations such as POST /exports/activity.json, POST /exports/info.json, POST /exports/list.json.
---

# Mandrill

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mandrill API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mandrillapp.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mandrillapp.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mandrillapp.com/api/1.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 90 shown)

- `POST /exports/activity.json`: Begins an export of your activity history.
- `POST /exports/info.json`: Returns information about an export job.
- `POST /exports/list.json`: Returns a list of your exports.
- `POST /exports/rejects.json`: Begins an export of your rejection blacklist.
- `POST /exports/whitelist.json`: Begins an export of your rejection whitelist.
- `POST /inbound/add-domain.json`: Add an inbound domain to your account
- `POST /inbound/add-route.json`: Add a new mailbox route to an inbound domain
- `POST /inbound/check-domain.json`: Check the MX settings for an inbound domain.
- `POST /inbound/delete-domain.json`: Delete an inbound domain from the account.
- `POST /inbound/delete-route.json`: Delete an existing inbound mailbox route
- `POST /inbound/domains.json`: List the domains that have been configured for inbound delivery
- `POST /inbound/routes.json`: List the mailbox routes defined for an inbound domain
- `POST /inbound/send-raw.json`: Take a raw MIME document destined for a domain with inbound domains set up, and send it to the…
- `POST /inbound/update-route.json`: Update the pattern or webhook of an existing inbound mailbox route.
- `POST /ips/cancel-warmup.json`: Cancels the warmup process for a dedicated IP.
- `POST /ips/check-custom-dns.json`: Tests whether a domain name is valid for use as the custom reverse DNS for a dedicated IP.
- `POST /ips/create-pool.json`: Creates a pool and returns it.
- `POST /ips/delete-pool.json`: Deletes a pool.
- `POST /ips/delete.json`: Deletes a dedicated IP.
- `POST /ips/info.json`: Retrieves information about a single dedicated ip.
- `POST /ips/list-pools.json`: Lists your dedicated IP pools.
- `POST /ips/list.json`: Lists your dedicated IPs.
- `POST /ips/pool-info.json`: Describes a single dedicated IP pool.
- `POST /ips/provision.json`: Requests an additional dedicated IP for your account.
- `POST /ips/set-custom-dns.json`: Configures the custom DNS name for a dedicated IP.

## Verify

Run `bun test` inside `packages/apisguru-apis-mandrillapp.com-1.0-swagger/`.
