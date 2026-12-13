---
name: apisguru-apis-firebrowse-org-1-1-38-swagger
description: Call the FireBrowse Beta API API (version 1.1.38 (2018-02-26 11:01:29…, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-firebrowse.org-1.1.38-swagger. Use when a task mentions FireBrowse Beta API or operations such as All, Amplified, Deleted.
---

# FireBrowse Beta API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FireBrowse Beta API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-firebrowse.org-1.1.38-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-firebrowse.org-1.1.38-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://firebrowse.org/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `All` — `GET /Analyses/CopyNumber/Genes/All`: Retrieve all data by genes Gistic2 results.
- `Amplified` — `GET /Analyses/CopyNumber/Genes/Amplified`: Retrieve Gistic2 significantly amplified genes results.
- `Deleted` — `GET /Analyses/CopyNumber/Genes/Deleted`: Retrieve Gistic2 significantly deleted genes results.
- `Focal` — `GET /Analyses/CopyNumber/Genes/Focal`: Retrieve focal data by genes Gistic2 results.
- `Thresholded` — `GET /Analyses/CopyNumber/Genes/Thresholded`: Retrieve all thresholded by genes Gistic2 results.
- `FeatureTable` — `GET /Analyses/FeatureTable`: Retrieve aggregated analysis features table.
- `MAF` — `GET /Analyses/Mutation/MAF`: Retrieve MutSig final analysis MAF.
- `SMG` — `GET /Analyses/Mutation/SMG`: Retrieve Significantly Mutated Genes (SMG).
- `Reports` — `GET /Analyses/Reports`: Retrieve links to summary reports from Firehose analysis runs.
- `mRNASeq/Quartiles` — `GET /Analyses/mRNASeq/Quartiles`: Returns RNASeq expression quartiles, e.g. suitable for drawing a boxplot.
- `StandardData` — `GET /Archives/StandardData`: Retrieve standard data archives.
- `Centers` — `GET /Metadata/Centers`: Obtain identities of TCGA consortium member centers.
- `ClinicalNames` — `GET /Metadata/ClinicalNames`: Retrieve names of all TCGA clinical data elements (CDEs).
- `ClinicalNamesFH` — `GET /Metadata/ClinicalNames_FH`: Retrieve names of CDEs normalized by Firehose and selected for analyses.
- `Cohorts` — `GET /Metadata/Cohorts`: Translate TCGA cohort abbreviations to full disease names.
- `Counts` — `GET /Metadata/Counts`: Retrieve sample counts.
- `Dates` — `GET /Metadata/Dates`: Retrieve dates of all GDAC Firehose stddata & analyses runs that have been ingested into FireBrowse.
- `HeartBeat` — `GET /Metadata/HeartBeat`: Simple way to discern whether API server is up and running
- `MAFColNames` — `GET /Metadata/MAFColNames`: Retrieve names of all columns in the mutation annotation files (MAFs) served by FireBrowse.
- `Patients` — `GET /Metadata/Patients`: Retrieve list of all TCGA patients.
- `Platforms` — `GET /Metadata/Platforms`: Translate TCGA platform codes to full platform names.
- `Barcode` — `GET /Metadata/SampleType/Barcode/{TCGA_Barcode}`: Given a TCGA barcode, return its short letter sample type code.
- `Code` — `GET /Metadata/SampleType/Code/{code}`: Translate from numeric to symbolic TCGA sample codes.
- `ShortLetterCode` — `GET /Metadata/SampleType/ShortLetterCode/{short_letter_code}`: Translate from symbolic to numeric TCGA sample codes.
- `SampleTypes` — `GET /Metadata/SampleTypes`: Return all TCGA sample type codes, both numeric and symbolic.

## Verify

Run `bun test` inside `packages/apisguru-apis-firebrowse.org-1.1.38-swagger/`.
