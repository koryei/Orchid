---
name: apisguru-apis-digitalocean-com-2-0-openapi
description: Call the DigitalOcean API API (version 2.0, 290 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-digitalocean.com-2.0-openapi. Use when a task mentions DigitalOcean API or operations such as oneClickslist, oneClicksinstallkubernetes, accountget.
---

# DigitalOcean API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DigitalOcean API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-digitalocean.com-2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-digitalocean.com-2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.digitalocean.com`.
4. Authentication: HTTP Bearer (`bearerauth`).

## Operations (25 of 290 shown)

- `oneClickslist` — `GET /v2/1-clicks`: List 1-Click Applications
- `oneClicksinstallkubernetes` — `POST /v2/1-clicks/kubernetes`: Install Kubernetes 1-Click Applications
- `accountget` — `GET /v2/account`: Get User Information
- `sshKeyslist` — `GET /v2/account/keys`: List All SSH Keys
- `sshKeyscreate` — `POST /v2/account/keys`: Create a New SSH Key
- `sshKeysget` — `GET /v2/account/keys/{ssh_key_identifier}`: Retrieve an Existing SSH Key
- `sshKeysupdate` — `PUT /v2/account/keys/{ssh_key_identifier}`: Update an SSH Key's Name
- `sshKeysdelete` — `DELETE /v2/account/keys/{ssh_key_identifier}`: Delete an SSH Key
- `actionslist` — `GET /v2/actions`: List All Actions
- `actionsget` — `GET /v2/actions/{action_id}`: Retrieve an Existing Action
- `appslist` — `GET /v2/apps`: List All Apps
- `appscreate` — `POST /v2/apps`: Create a New App
- `appslistmetricsbandwidthdaily` — `POST /v2/apps/metrics/bandwidth_daily`: Retrieve Multiple Apps' Daily Bandwidth Metrics
- `appsvalidateappSpec` — `POST /v2/apps/propose`: Propose an App Spec
- `appslistregions` — `GET /v2/apps/regions`: List App Regions
- `appslisttiers` — `GET /v2/apps/tiers`: List App Tiers
- `appslistinstanceSizes` — `GET /v2/apps/tiers/instance_sizes`: List Instance Sizes
- `appsgetinstanceSize` — `GET /v2/apps/tiers/instance_sizes/{slug}`: Retrieve an Instance Size
- `appsgettier` — `GET /v2/apps/tiers/{slug}`: Retrieve an App Tier
- `appslistalerts` — `GET /v2/apps/{app_id}/alerts`: List all app alerts
- `appsassignalertDestinations` — `POST /v2/apps/{app_id}/alerts/{alert_id}/destinations`: Update destinations for alerts
- `appsgetlogsactivedeployment` — `GET /v2/apps/{app_id}/components/{component_name}/logs`: Retrieve Active Deployment Logs
- `appslistdeployments` — `GET /v2/apps/{app_id}/deployments`: List App Deployments
- `appscreatedeployment` — `POST /v2/apps/{app_id}/deployments`: Create an App Deployment
- `appsgetdeployment` — `GET /v2/apps/{app_id}/deployments/{deployment_id}`: Retrieve an App Deployment

## Verify

Run `bun test` inside `packages/apisguru-apis-digitalocean.com-2.0-openapi/`.
