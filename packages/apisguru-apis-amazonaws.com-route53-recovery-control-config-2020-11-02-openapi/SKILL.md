---
name: apisguru-apis-amazonaws-com-route53-recovery-control-confi-a9a30
description: Call the AWS Route53 Recovery Control Config API (version 2020-11-02, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53-recovery-control-config-2020-11-02-openapi. Use when a task mentions AWS Route53 Recovery Control Config or operations such as ListClusters, CreateCluster, UpdateControlPanel.
---

# AWS Route53 Recovery Control Config

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Route53 Recovery Control Config API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53-recovery-control-config-2020-11-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53-recovery-control-config-2020-11-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://route53-recovery-control-config.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (23)

- `ListClusters` — `GET /cluster`: Returns an array of all the clusters in an account.
- `CreateCluster` — `POST /cluster`: Create a new cluster.
- `UpdateControlPanel` — `PUT /controlpanel`: Updates a control panel.
- `CreateControlPanel` — `POST /controlpanel`: Creates a new control panel.
- `UpdateRoutingControl` — `PUT /routingcontrol`: Updates a routing control.
- `CreateRoutingControl` — `POST /routingcontrol`: Creates a new routing control.
- `UpdateSafetyRule` — `PUT /safetyrule`: Update a safety rule (an assertion rule or gating rule).
- `CreateSafetyRule` — `POST /safetyrule`: Creates a safety rule in a control panel.
- `DescribeCluster` — `GET /cluster/{ClusterArn}`: Display the details about a cluster.
- `DeleteCluster` — `DELETE /cluster/{ClusterArn}`: Delete a cluster.
- `DescribeControlPanel` — `GET /controlpanel/{ControlPanelArn}`: Displays details about a control panel.
- `DeleteControlPanel` — `DELETE /controlpanel/{ControlPanelArn}`: Deletes a control panel.
- `DescribeRoutingControl` — `GET /routingcontrol/{RoutingControlArn}`: Displays details about a routing control.
- `DeleteRoutingControl` — `DELETE /routingcontrol/{RoutingControlArn}`: Deletes a routing control.
- `DescribeSafetyRule` — `GET /safetyrule/{SafetyRuleArn}`: Returns information about a safety rule.
- `DeleteSafetyRule` — `DELETE /safetyrule/{SafetyRuleArn}`: Deletes a safety rule.
- `ListAssociatedRoute53HealthChecks` — `GET /routingcontrol/{RoutingControlArn}/associatedRoute53HealthChecks`: Returns an array of all Amazon Route 53 health checks associated with a specific routing control.
- `ListControlPanels` — `GET /controlpanels`: Returns an array of control panels in an account or in a cluster.
- `ListRoutingControls` — `GET /controlpanel/{ControlPanelArn}/routingcontrols`: Returns an array of routing controls for a control panel.
- `ListSafetyRules` — `GET /controlpanel/{ControlPanelArn}/safetyrules`: List the safety rules (the assertion rules and gating rules) that you've defined for the routing…
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags for a resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Adds a tag to a resource.
- `UntagResource` — `DELETE /tags/{ResourceArn}#TagKeys`: Removes a tag from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53-recovery-control-config-2020-11-02-openapi/`.
