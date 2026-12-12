---
name: apisguru-apis-digitalocean-com-2-0-openapi
description: Call the DigitalOcean API (version 2.0, 290 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-digitalocean.com-2.0-openapi. Use when a task mentions DigitalOcean, Droplets, App Platform, Kubernetes clusters, managed databases, volumes, VPCs or container registry, or operations such as droplets_list, droplets_get, apps_list, databases_list_clusters.
---

# DigitalOcean API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to read or change anything in a DigitalOcean account: Droplets (virtual machines), App Platform apps, Kubernetes clusters, managed databases, block storage volumes, load balancers, firewalls, VPCs (virtual private clouds), the container registry, DNS domains, uptime checks or billing. It gives you a typed, dependency-free client and ready-made MCP tools instead of hand-written HTTP calls.

Trigger phrases that should lead here:

- "List my Droplets" / "how many Droplets do I have" → `droplets_list`
- "Get the details of Droplet 123" → `droplets_get`
- "Reboot that Droplet" / "take a snapshot" → `dropletActions_post`
- "Which apps are deployed?" / "create an app from this spec" → `apps_list`, `apps_create`
- "Deploy the latest commit of my app" / "cancel that deployment" → `apps_create_deployment`, `apps_cancel_deployment`
- "List my Kubernetes clusters" / "fetch the kubeconfig" → `kubernetes_list_clusters`, `kubernetes_get_kubeconfig`
- "Show my database clusters" / "resize a database" → `databases_list_clusters`, `databases_update_clusterSize`
- "Create a volume" / "attach a volume to a Droplet" → `volumes_create`, `volumeActions_post_byId`
- "List VPCs" / "what is in this VPC" → `vpcs_list`, `vpcs_list_members`
- "Check my account balance" / "list invoices" → `balance_get`, `invoices_list`
- "Add an SSH key" / "delete an SSH key" → `sshKeys_create`, `sshKeys_delete`
- "Purge the CDN cache" → `cdn_purge_cache`

Do not use it for other cloud providers, and do not use it when a task only needs data already in the repository.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-digitalocean.com-2.0-openapi/src/client.ts`. It exports `OrchidClient`, the `createClient` factory, `SDK_ENDPOINTS`, `findEndpoint`, `expandPath` and `ApiError`. Every operation is a method on `OrchidClient`, named by its operation id.
2. MCP: the tools live in `packages/apisguru-apis-digitalocean.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, named by operation id, each with a strict Zod input schema; `MCP_SERVER.callTool(name, input)` runs one.
3. Base URL: `https://api.digitalocean.com`.
4. Authentication: an HTTP Bearer token (`bearer_auth` in the document). Pass it as `token` to `OrchidClient`, or supply a `tokenProvider` function that returns one.

Arguments to an operation method are a single optional object:

- `path`: values for `{placeholder}` segments, for example `{ droplet_id: 123 }`.
- `query`: query-string values; `undefined`, `null` and empty strings are skipped.
- `body`: a JSON request body, sent with `Content-Type: application/json`.
- `headers`: extra request headers.
- `signal`: an `AbortSignal` to cancel the request.

```ts
import { createClient } from "@orchid/apisguru-apis-digitalocean.com-2.0-openapi";

const client = createClient({ token: process.env.DIGITALOCEAN_TOKEN });
const droplets = await client.droplets_list({ query: { per_page: 10 } });
```

A non-2xx response throws `ApiError` with `status` and `body` set. Retryable statuses (`429`, `502`, `503`, `504`) and network failures are retried twice by default, and the token is redacted from error messages.

## Operations (25 of 290 shown)

- `oneClicks_list` — `GET /v2/1-clicks`: List 1-Click Applications
- `oneClicks_install_kubernetes` — `POST /v2/1-clicks/kubernetes`: Install Kubernetes 1-Click Applications
- `account_get` — `GET /v2/account`: Get User Information
- `sshKeys_list` — `GET /v2/account/keys`: List All SSH Keys
- `sshKeys_create` — `POST /v2/account/keys`: Create a New SSH Key
- `sshKeys_get` — `GET /v2/account/keys/{ssh_key_identifier}`: Retrieve an Existing SSH Key
- `sshKeys_update` — `PUT /v2/account/keys/{ssh_key_identifier}`: Update an SSH Key's Name
- `sshKeys_delete` — `DELETE /v2/account/keys/{ssh_key_identifier}`: Delete an SSH Key
- `actions_list` — `GET /v2/actions`: List All Actions
- `actions_get` — `GET /v2/actions/{action_id}`: Retrieve an Existing Action
- `apps_list` — `GET /v2/apps`: List All Apps
- `apps_create` — `POST /v2/apps`: Create a New App
- `apps_list_metrics_bandwidth_daily` — `POST /v2/apps/metrics/bandwidth_daily`: Retrieve Multiple Apps' Daily Bandwidth Metrics
- `apps_validate_appSpec` — `POST /v2/apps/propose`: Propose an App Spec
- `apps_list_regions` — `GET /v2/apps/regions`: List App Regions
- `apps_list_tiers` — `GET /v2/apps/tiers`: List App Tiers
- `apps_list_instanceSizes` — `GET /v2/apps/tiers/instance_sizes`: List Instance Sizes
- `apps_get_instanceSize` — `GET /v2/apps/tiers/instance_sizes/{slug}`: Retrieve an Instance Size
- `apps_get_tier` — `GET /v2/apps/tiers/{slug}`: Retrieve an App Tier
- `apps_list_alerts` — `GET /v2/apps/{app_id}/alerts`: List all app alerts
- `apps_assign_alertDestinations` — `POST /v2/apps/{app_id}/alerts/{alert_id}/destinations`: Update destinations for alerts
- `apps_get_logs_active_deployment` — `GET /v2/apps/{app_id}/components/{component_name}/logs`: Retrieve Active Deployment Logs
- `apps_list_deployments` — `GET /v2/apps/{app_id}/deployments`: List App Deployments
- `apps_create_deployment` — `POST /v2/apps/{app_id}/deployments`: Create an App Deployment
- `apps_get_deployment` — `GET /v2/apps/{app_id}/deployments/{deployment_id}`: Retrieve an App Deployment

The full list is in `SDK_ENDPOINTS` (`src/endpoints.ts`) and in `OPERATIONS` (`src/operations.ts`), which also carries each operation's parameters.

## Verify

Run `bun test` inside `packages/apisguru-apis-digitalocean.com-2.0-openapi/`.
