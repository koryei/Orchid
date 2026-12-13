---
name: apisguru-apis-amazonaws-com-mediaconvert-2017-08-29-openapi
description: Call the AWS Elemental MediaConvert API (version 2017-08-29, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediaconvert-2017-08-29-openapi. Use when a task mentions AWS Elemental MediaConvert or operations such as AssociateCertificate, GetJob, CancelJob.
---

# AWS Elemental MediaConvert

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaConvert API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediaconvert-2017-08-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediaconvert-2017-08-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediaconvert.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `AssociateCertificate` — `POST /2017-08-29/certificates`: Associates an AWS Certificate Manager (ACM) Amazon Resource Name (ARN) with AWS Elemental…
- `GetJob` — `GET /2017-08-29/jobs/{id}`: Retrieve the JSON for a specific completed transcoding job.
- `CancelJob` — `DELETE /2017-08-29/jobs/{id}`: Permanently cancel a job.
- `ListJobs` — `GET /2017-08-29/jobs`: Retrieve a JSON array of up to twenty of your most recently created jobs.
- `CreateJob` — `POST /2017-08-29/jobs`: Create a new transcoding job.
- `ListJobTemplates` — `GET /2017-08-29/jobTemplates`: Retrieve a JSON array of up to twenty of your job templates.
- `CreateJobTemplate` — `POST /2017-08-29/jobTemplates`: Create a new job template.
- `ListPresets` — `GET /2017-08-29/presets`: Retrieve a JSON array of up to twenty of your presets.
- `CreatePreset` — `POST /2017-08-29/presets`: Create a new preset.
- `ListQueues` — `GET /2017-08-29/queues`: Retrieve a JSON array of up to twenty of your queues.
- `CreateQueue` — `POST /2017-08-29/queues`: Create a new transcoding queue.
- `GetJobTemplate` — `GET /2017-08-29/jobTemplates/{name}`: Retrieve the JSON for a specific job template.
- `UpdateJobTemplate` — `PUT /2017-08-29/jobTemplates/{name}`: Modify one of your existing job templates.
- `DeleteJobTemplate` — `DELETE /2017-08-29/jobTemplates/{name}`: Permanently delete a job template you have created.
- `GetPolicy` — `GET /2017-08-29/policy`: Retrieve the JSON for your policy.
- `PutPolicy` — `PUT /2017-08-29/policy`: Create or change your policy.
- `DeletePolicy` — `DELETE /2017-08-29/policy`: Permanently delete a policy that you created.
- `GetPreset` — `GET /2017-08-29/presets/{name}`: Retrieve the JSON for a specific preset.
- `UpdatePreset` — `PUT /2017-08-29/presets/{name}`: Modify one of your existing presets.
- `DeletePreset` — `DELETE /2017-08-29/presets/{name}`: Permanently delete a preset you have created.
- `GetQueue` — `GET /2017-08-29/queues/{name}`: Retrieve the JSON for a specific queue.
- `UpdateQueue` — `PUT /2017-08-29/queues/{name}`: Modify one of your existing queues.
- `DeleteQueue` — `DELETE /2017-08-29/queues/{name}`: Permanently delete a queue you have created.
- `DescribeEndpoints` — `POST /2017-08-29/endpoints`: Send an request with an empty body to the regional API endpoint to get your account API endpoint.
- `DisassociateCertificate` — `DELETE /2017-08-29/certificates/{arn}`: Removes an association between the Amazon Resource Name (ARN) of an AWS Certificate Manager (ACM)…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediaconvert-2017-08-29-openapi/`.
