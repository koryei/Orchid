---
name: apisguru-apis-amazonaws-com-lookoutmetrics-2017-07-25-openapi
description: Call the Amazon Lookout for Metrics API (version 2017-07-25, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lookoutmetrics-2017-07-25-openapi. Use when a task mentions Amazon Lookout for Metrics or operations such as ActivateAnomalyDetector, BackTestAnomalyDetector, CreateAlert.
---

# Amazon Lookout for Metrics

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lookout for Metrics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lookoutmetrics-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lookoutmetrics-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lookoutmetrics.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `ActivateAnomalyDetector` — `POST /ActivateAnomalyDetector`: Activates an anomaly detector.
- `BackTestAnomalyDetector` — `POST /BackTestAnomalyDetector`: Runs a backtest for anomaly detection for the specified resource.
- `CreateAlert` — `POST /CreateAlert`: Creates an alert for an anomaly detector.
- `CreateAnomalyDetector` — `POST /CreateAnomalyDetector`: Creates an anomaly detector.
- `CreateMetricSet` — `POST /CreateMetricSet`: Creates a dataset.
- `DeactivateAnomalyDetector` — `POST /DeactivateAnomalyDetector`: Deactivates an anomaly detector.
- `DeleteAlert` — `POST /DeleteAlert`: Deletes an alert.
- `DeleteAnomalyDetector` — `POST /DeleteAnomalyDetector`: Deletes a detector.
- `DescribeAlert` — `POST /DescribeAlert`: Describes an alert.
- `DescribeAnomalyDetectionExecutions` — `POST /DescribeAnomalyDetectionExecutions`: Returns information about the status of the specified anomaly detection jobs.
- `DescribeAnomalyDetector` — `POST /DescribeAnomalyDetector`: Describes a detector.
- `DescribeMetricSet` — `POST /DescribeMetricSet`: Describes a dataset.
- `DetectMetricSetConfig` — `POST /DetectMetricSetConfig`: Detects an Amazon S3 dataset's file format, interval, and offset.
- `GetAnomalyGroup` — `POST /GetAnomalyGroup`: Returns details about a group of anomalous metrics.
- `GetDataQualityMetrics` — `POST /GetDataQualityMetrics`: Returns details about the requested data quality metrics.
- `GetFeedback` — `POST /GetFeedback`: Get feedback for an anomaly group.
- `GetSampleData` — `POST /GetSampleData`: Returns a selection of sample records from an Amazon S3 datasource.
- `ListAlerts` — `POST /ListAlerts`: Lists the alerts attached to a detector.
- `ListAnomalyDetectors` — `POST /ListAnomalyDetectors`: Lists the detectors in the current AWS Region.
- `ListAnomalyGroupRelatedMetrics` — `POST /ListAnomalyGroupRelatedMetrics`: Returns a list of measures that are potential causes or effects of an anomaly group.
- `ListAnomalyGroupSummaries` — `POST /ListAnomalyGroupSummaries`: Returns a list of anomaly groups.
- `ListAnomalyGroupTimeSeries` — `POST /ListAnomalyGroupTimeSeries`: Gets a list of anomalous metrics for a measure in an anomaly group.
- `ListMetricSets` — `POST /ListMetricSets`: Lists the datasets in the current AWS Region.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Gets a list of tags for a detector, dataset, or alert.
- `TagResource` — `POST /tags/{resourceArn}`: Adds tags to a detector, dataset, or alert.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lookoutmetrics-2017-07-25-openapi/`.
