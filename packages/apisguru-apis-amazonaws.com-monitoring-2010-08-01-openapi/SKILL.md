---
name: apisguru-apis-amazonaws-com-monitoring-2010-08-01-openapi
description: Call the Amazon CloudWatch API (version 2010-08-01, 76 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi. Use when a task mentions Amazon CloudWatch or operations such as GETDeleteAlarms, POSTDeleteAlarms, GETDeleteAnomalyDetector.
---

# Amazon CloudWatch

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://monitoring.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 76 shown)

- `GETDeleteAlarms` — `GET /#Action=DeleteAlarms`: Deletes the specified alarms.
- `POSTDeleteAlarms` — `POST /#Action=DeleteAlarms`: Deletes the specified alarms.
- `GETDeleteAnomalyDetector` — `GET /#Action=DeleteAnomalyDetector`: Deletes the specified anomaly detection model from your account.
- `POSTDeleteAnomalyDetector` — `POST /#Action=DeleteAnomalyDetector`: Deletes the specified anomaly detection model from your account.
- `GETDeleteDashboards` — `GET /#Action=DeleteDashboards`: Deletes all dashboards that you specify.
- `POSTDeleteDashboards` — `POST /#Action=DeleteDashboards`: Deletes all dashboards that you specify.
- `GETDeleteInsightRules` — `GET /#Action=DeleteInsightRules`: Permanently deletes the specified Contributor Insights rules.
- `POSTDeleteInsightRules` — `POST /#Action=DeleteInsightRules`: Permanently deletes the specified Contributor Insights rules.
- `GETDeleteMetricStream` — `GET /#Action=DeleteMetricStream`: Permanently deletes the metric stream that you specify.
- `POSTDeleteMetricStream` — `POST /#Action=DeleteMetricStream`: Permanently deletes the metric stream that you specify.
- `GETDescribeAlarmHistory` — `GET /#Action=DescribeAlarmHistory`: Retrieves the history for the specified alarm.
- `POSTDescribeAlarmHistory` — `POST /#Action=DescribeAlarmHistory`: Retrieves the history for the specified alarm.
- `GETDescribeAlarms` — `GET /#Action=DescribeAlarms`: Retrieves the specified alarms.
- `POSTDescribeAlarms` — `POST /#Action=DescribeAlarms`: Retrieves the specified alarms.
- `GETDescribeAlarmsForMetric` — `GET /#Action=DescribeAlarmsForMetric`: Retrieves the alarms for the specified metric.
- `POSTDescribeAlarmsForMetric` — `POST /#Action=DescribeAlarmsForMetric`: Retrieves the alarms for the specified metric.
- `GETDescribeAnomalyDetectors` — `GET /#Action=DescribeAnomalyDetectors`: Lists the anomaly detection models that you have created in your account.
- `POSTDescribeAnomalyDetectors` — `POST /#Action=DescribeAnomalyDetectors`: Lists the anomaly detection models that you have created in your account.
- `GETDescribeInsightRules` — `GET /#Action=DescribeInsightRules`: Returns a list of all the Contributor Insights rules in your account.
- `POSTDescribeInsightRules` — `POST /#Action=DescribeInsightRules`: Returns a list of all the Contributor Insights rules in your account.
- `GETDisableAlarmActions` — `GET /#Action=DisableAlarmActions`: Disables the actions for the specified alarms.
- `POSTDisableAlarmActions` — `POST /#Action=DisableAlarmActions`: Disables the actions for the specified alarms.
- `GETDisableInsightRules` — `GET /#Action=DisableInsightRules`: Disables the specified Contributor Insights rules.
- `POSTDisableInsightRules` — `POST /#Action=DisableInsightRules`: Disables the specified Contributor Insights rules.
- `GETEnableAlarmActions` — `GET /#Action=EnableAlarmActions`: Enables the actions for the specified alarms.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-monitoring-2010-08-01-openapi/`.
