---
name: apisguru-apis-amazonaws-com-importexport-2010-06-01-openapi
description: Call the AWS Import/Export API (version 2010-06-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-importexport-2010-06-01-openapi. Use when a task mentions AWS Import/Export or operations such as GETCancelJob, POSTCancelJob, GETCreateJob.
---

# AWS Import/Export

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Import/Export API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-importexport-2010-06-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-importexport-2010-06-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://importexport.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `GETCancelJob` — `GET /#Operation=CancelJob&Action=CancelJob`: This operation cancels a specified job.
- `POSTCancelJob` — `POST /#Operation=CancelJob&Action=CancelJob`: This operation cancels a specified job.
- `GETCreateJob` — `GET /#Operation=CreateJob&Action=CreateJob`: This operation initiates the process of scheduling an upload or download of your data.
- `POSTCreateJob` — `POST /#Operation=CreateJob&Action=CreateJob`: This operation initiates the process of scheduling an upload or download of your data.
- `GETGetShippingLabel` — `GET /#Operation=GetShippingLabel&Action=GetShippingLabel`: This operation generates a pre-paid UPS shipping label that you will use to ship your device to…
- `POSTGetShippingLabel` — `POST /#Operation=GetShippingLabel&Action=GetShippingLabel`: This operation generates a pre-paid UPS shipping label that you will use to ship your device to…
- `GETGetStatus` — `GET /#Operation=GetStatus&Action=GetStatus`: This operation returns information about a job, including where the job is in the processing…
- `POSTGetStatus` — `POST /#Operation=GetStatus&Action=GetStatus`: This operation returns information about a job, including where the job is in the processing…
- `GETListJobs` — `GET /#Operation=ListJobs&Action=ListJobs`: This operation returns the jobs associated with the requester.
- `POSTListJobs` — `POST /#Operation=ListJobs&Action=ListJobs`: This operation returns the jobs associated with the requester.
- `GETUpdateJob` — `GET /#Operation=UpdateJob&Action=UpdateJob`: You use this operation to change the parameters specified in the original manifest file by…
- `POSTUpdateJob` — `POST /#Operation=UpdateJob&Action=UpdateJob`: You use this operation to change the parameters specified in the original manifest file by…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-importexport-2010-06-01-openapi/`.
