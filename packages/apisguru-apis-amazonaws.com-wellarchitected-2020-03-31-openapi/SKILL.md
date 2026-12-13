---
name: apisguru-apis-amazonaws-com-wellarchitected-2020-03-31-openapi
description: Call the AWS Well-Architected Tool API (version 2020-03-31, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi. Use when a task mentions AWS Well-Architected Tool or operations such as AssociateLenses, AssociateProfiles, ListLensShares.
---

# AWS Well-Architected Tool

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Well-Architected Tool API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://wellarchitected.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 56 shown)

- `AssociateLenses` — `PATCH /workloads/{WorkloadId}/associateLenses`: Associate a lens to a workload.
- `AssociateProfiles` — `PATCH /workloads/{WorkloadId}/associateProfiles`: Associate a profile with a workload.
- `ListLensShares` — `GET /lenses/{LensAlias}/shares`: List the lens shares associated with the lens.
- `CreateLensShare` — `POST /lenses/{LensAlias}/shares`: Create a lens share.
- `CreateLensVersion` — `POST /lenses/{LensAlias}/versions`: Create a new lens version.
- `CreateMilestone` — `POST /workloads/{WorkloadId}/milestones`: Create a milestone for an existing workload.
- `CreateProfile` — `POST /profiles`: Create a profile.
- `ListProfileShares` — `GET /profiles/{ProfileArn}/shares`: List profile shares.
- `CreateProfileShare` — `POST /profiles/{ProfileArn}/shares`: Create a profile share.
- `CreateWorkload` — `POST /workloads`: Create a new workload.
- `ListWorkloadShares` — `GET /workloads/{WorkloadId}/shares`: List the workload shares associated with the workload.
- `CreateWorkloadShare` — `POST /workloads/{WorkloadId}/shares`: Create a workload share.
- `DeleteLens` — `DELETE /lenses/{LensAlias}#ClientRequestToken&LensStatus`: Delete an existing lens.
- `DeleteLensShare` — `DELETE /lenses/{LensAlias}/shares/{ShareId}#ClientRequestToken`: Delete a lens share.
- `DeleteProfile` — `DELETE /profiles/{ProfileArn}#ClientRequestToken`: Delete a profile.
- `DeleteProfileShare` — `DELETE /profiles/{ProfileArn}/shares/{ShareId}#ClientRequestToken`: Delete a profile share.
- `DeleteWorkload` — `DELETE /workloads/{WorkloadId}#ClientRequestToken`: Delete an existing workload.
- `DeleteWorkloadShare` — `DELETE /workloads/{WorkloadId}/shares/{ShareId}#ClientRequestToken`: Delete a workload share.
- `DisassociateLenses` — `PATCH /workloads/{WorkloadId}/disassociateLenses`: Disassociate a lens from a workload.
- `DisassociateProfiles` — `PATCH /workloads/{WorkloadId}/disassociateProfiles`: Disassociate a profile from a workload.
- `ExportLens` — `GET /lenses/{LensAlias}/export`: Export an existing lens.
- `GetAnswer` — `GET /workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}`: Get the answer to a specific question in a workload review.
- `UpdateAnswer` — `PATCH /workloads/{WorkloadId}/lensReviews/{LensAlias}/answers/{QuestionId}`: Update the answer to a specific question in a workload review.
- `GetConsolidatedReport` — `GET /consolidatedReport#Format`: Get a consolidated report of your workloads.
- `GetLens` — `GET /lenses/{LensAlias}`: Get an existing lens.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi/`.
