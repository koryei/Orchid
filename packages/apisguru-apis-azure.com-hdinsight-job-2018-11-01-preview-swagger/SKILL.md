---
name: apisguru-apis-azure-com-hdinsight-job-2018-11-01-preview-swagger
description: Call the HDInsightJobManagementClient API (version 2018-11-01-preview, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger. Use when a task mentions HDInsightJobManagementClient or operations such as JobSubmitHiveJob, JobList, JobGet.
---

# HDInsightJobManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightJobManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `JobSubmitHiveJob` — `POST /templeton/v1/hive`: Submits a Hive job to an HDInsight cluster.
- `JobList` — `GET /templeton/v1/jobs`: Gets the list of jobs from the specified HDInsight cluster.
- `JobGet` — `GET /templeton/v1/jobs/{jobId}`: Gets job details from the specified HDInsight cluster.
- `JobKill` — `DELETE /templeton/v1/jobs/{jobId}`: Initiates cancel on given running job in the specified HDInsight.
- `JobListAfterJobId` — `GET /templeton/v1/jobs?op=LISTAFTERID`: Gets numrecords Of Jobs after jobid from the specified HDInsight cluster.
- `JobSubmitMapReduceJob` — `POST /templeton/v1/mapreduce/jar`: Submits a MapReduce job to an HDInsight cluster.
- `JobSubmitMapReduceStreamingJob` — `POST /templeton/v1/mapreduce/streaming`: Submits a MapReduce streaming job to an HDInsight cluster.
- `JobSubmitPigJob` — `POST /templeton/v1/pig`: Submits a Pig job to an HDInsight cluster.
- `JobSubmitSqoopJob` — `POST /templeton/v1/sqoop`: Submits a Sqoop job to an HDInsight cluster.
- `JobGetAppState` — `GET /ws/v1/cluster/apps/{appId}/state`: Gets application state from the specified HDInsight cluster.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-job-2018-11-01-preview-swagger/`.
