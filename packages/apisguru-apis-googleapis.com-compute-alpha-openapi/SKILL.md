---
name: apisguru-apis-googleapis-com-compute-alpha-openapi
description: Call the Compute Engine API API (version alpha, 916 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-compute-alpha-openapi. Use when a task mentions Compute Engine API or operations such as compute.firewallPolicies.list, compute.firewallPolicies.insert, compute.firewallPolicies.listAssociations.
---

# Compute Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Compute Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-compute-alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-compute-alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://compute.googleapis.com/compute/alpha`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 916 shown)

- `compute.firewallPolicies.list` — `GET /locations/global/firewallPolicies`: Lists all the policies that have been configured for the specified folder or organization.
- `compute.firewallPolicies.insert` — `POST /locations/global/firewallPolicies`: Creates a new policy in the specified project using the data included in the request.
- `compute.firewallPolicies.listAssociations` — `GET /locations/global/firewallPolicies/listAssociations`: Lists associations of a specified target, i.e., organization or folder.
- `compute.firewallPolicies.get` — `GET /locations/global/firewallPolicies/{firewallPolicy}`: Returns the specified firewall policy.
- `compute.firewallPolicies.delete` — `DELETE /locations/global/firewallPolicies/{firewallPolicy}`: Deletes the specified policy.
- `compute.firewallPolicies.patch` — `PATCH /locations/global/firewallPolicies/{firewallPolicy}`: Patches the specified policy with the data included in the request.
- `compute.firewallPolicies.addAssociation` — `POST /locations/global/firewallPolicies/{firewallPolicy}/addAssociation`: Inserts an association for the specified firewall policy.
- `compute.firewallPolicies.addRule` — `POST /locations/global/firewallPolicies/{firewallPolicy}/addRule`: Inserts a rule into a firewall policy.
- `compute.firewallPolicies.cloneRules` — `POST /locations/global/firewallPolicies/{firewallPolicy}/cloneRules`: Copies rules to the specified firewall policy.
- `compute.firewallPolicies.getAssociation` — `GET /locations/global/firewallPolicies/{firewallPolicy}/getAssociation`: Gets an association with the specified name.
- `compute.firewallPolicies.getRule` — `GET /locations/global/firewallPolicies/{firewallPolicy}/getRule`: Gets a rule of the specified priority.
- `compute.firewallPolicies.move` — `POST /locations/global/firewallPolicies/{firewallPolicy}/move`: Moves the specified firewall policy.
- `compute.firewallPolicies.patchRule` — `POST /locations/global/firewallPolicies/{firewallPolicy}/patchRule`: Patches a rule of the specified priority.
- `compute.firewallPolicies.removeAssociation` — `POST /locations/global/firewallPolicies/{firewallPolicy}/removeAssociation`: Removes an association for the specified firewall policy.
- `compute.firewallPolicies.removeRule` — `POST /locations/global/firewallPolicies/{firewallPolicy}/removeRule`: Deletes a rule of the specified priority.
- `compute.firewallPolicies.getIamPolicy` — `GET /locations/global/firewallPolicies/{resource}/getIamPolicy`: Gets the access control policy for a resource.
- `compute.firewallPolicies.setIamPolicy` — `POST /locations/global/firewallPolicies/{resource}/setIamPolicy`: Sets the access control policy on the specified resource.
- `compute.firewallPolicies.testIamPermissions` — `POST /locations/global/firewallPolicies/{resource}/testIamPermissions`: Returns permissions that a caller has on the specified resource.
- `compute.globalOrganizationOperations.list` — `GET /locations/global/operations`: Retrieves a list of Operation resources contained within the specified organization.
- `compute.globalOrganizationOperations.get` — `GET /locations/global/operations/{operation}`: Retrieves the specified Operations resource.
- `compute.globalOrganizationOperations.delete` — `DELETE /locations/global/operations/{operation}`: Deletes the specified Operations resource.
- `compute.organizationSecurityPolicies.list` — `GET /locations/global/securityPolicies`: List all the policies that have been configured for the specified project.
- `compute.organizationSecurityPolicies.insert` — `POST /locations/global/securityPolicies`: Creates a new policy in the specified project using the data included in the request.
- `compute.organizationSecurityPolicies.listAssociations` — `GET /locations/global/securityPolicies/listAssociations`: Lists associations of a specified target, i.e., organization or folder.
- `compute.organizationSecurityPolicies.get` — `GET /locations/global/securityPolicies/{securityPolicy}`: List all of the ordered rules present in a single specified policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-compute-alpha-openapi/`.
