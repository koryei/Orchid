---
name: apisguru-apis-amazonaws-com-comprehendmedical-2018-10-30-openapi
description: Call the AWS Comprehend Medical API (version 2018-10-30, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi. Use when a task mentions AWS Comprehend Medical or operations such as DescribeEntitiesDetectionV2Job, DescribeICD10CMInferenceJob, DescribePHIDetectionJob.
---

# AWS Comprehend Medical

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Comprehend Medical API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://comprehendmedical.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `DescribeEntitiesDetectionV2Job` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DescribeEntitiesDetectionV2Job`: Gets the properties associated with a medical entities detection job.
- `DescribeICD10CMInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DescribeICD10CMInferenceJob`: Gets the properties associated with an InferICD10CM job.
- `DescribePHIDetectionJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DescribePHIDetectionJob`: Gets the properties associated with a protected health information (PHI) detection job.
- `DescribeRxNormInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DescribeRxNormInferenceJob`: Gets the properties associated with an InferRxNorm job.
- `DescribeSNOMEDCTInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DescribeSNOMEDCTInferenceJob`: Gets the properties associated with an InferSNOMEDCT job.
- `DetectEntities` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DetectEntities`: The DetectEntities operation is deprecated.
- `DetectEntitiesV2` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DetectEntitiesV2`: Inspects the clinical text for a variety of medical entities and returns specific information…
- `DetectPHI` — `POST /#X-Amz-Target=ComprehendMedical_20181030.DetectPHI`: Inspects the clinical text for protected health information (PHI) entities and returns the entity…
- `InferICD10CM` — `POST /#X-Amz-Target=ComprehendMedical_20181030.InferICD10CM`: InferICD10CM detects medical conditions as entities listed in a patient record and links those…
- `InferRxNorm` — `POST /#X-Amz-Target=ComprehendMedical_20181030.InferRxNorm`: InferRxNorm detects medications as entities listed in a patient record and links to the normalized…
- `InferSNOMEDCT` — `POST /#X-Amz-Target=ComprehendMedical_20181030.InferSNOMEDCT`: InferSNOMEDCT detects possible medical concepts as entities and links them to codes from the…
- `ListEntitiesDetectionV2Jobs` — `POST /#X-Amz-Target=ComprehendMedical_20181030.ListEntitiesDetectionV2Jobs`: Gets a list of medical entity detection jobs that you have submitted.
- `ListICD10CMInferenceJobs` — `POST /#X-Amz-Target=ComprehendMedical_20181030.ListICD10CMInferenceJobs`: Gets a list of InferICD10CM jobs that you have submitted.
- `ListPHIDetectionJobs` — `POST /#X-Amz-Target=ComprehendMedical_20181030.ListPHIDetectionJobs`: Gets a list of protected health information (PHI) detection jobs you have submitted.
- `ListRxNormInferenceJobs` — `POST /#X-Amz-Target=ComprehendMedical_20181030.ListRxNormInferenceJobs`: Gets a list of InferRxNorm jobs that you have submitted.
- `ListSNOMEDCTInferenceJobs` — `POST /#X-Amz-Target=ComprehendMedical_20181030.ListSNOMEDCTInferenceJobs`: Gets a list of InferSNOMEDCT jobs a user has submitted.
- `StartEntitiesDetectionV2Job` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StartEntitiesDetectionV2Job`: Starts an asynchronous medical entity detection job for a collection of documents.
- `StartICD10CMInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StartICD10CMInferenceJob`: Starts an asynchronous job to detect medical conditions and link them to the ICD-10-CM ontology.
- `StartPHIDetectionJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StartPHIDetectionJob`: Starts an asynchronous job to detect protected health information (PHI).
- `StartRxNormInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StartRxNormInferenceJob`: Starts an asynchronous job to detect medication entities and link them to the RxNorm ontology.
- `StartSNOMEDCTInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StartSNOMEDCTInferenceJob`: Starts an asynchronous job to detect medical concepts and link them to the SNOMED-CT ontology.
- `StopEntitiesDetectionV2Job` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StopEntitiesDetectionV2Job`: Stops a medical entities detection job in progress.
- `StopICD10CMInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StopICD10CMInferenceJob`: Stops an InferICD10CM inference job in progress.
- `StopPHIDetectionJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StopPHIDetectionJob`: Stops a protected health information (PHI) detection job in progress.
- `StopRxNormInferenceJob` — `POST /#X-Amz-Target=ComprehendMedical_20181030.StopRxNormInferenceJob`: Stops an InferRxNorm inference job in progress.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/`.
