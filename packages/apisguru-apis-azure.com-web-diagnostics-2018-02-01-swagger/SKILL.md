---
name: apisguru-apis-azure-com-web-diagnostics-2018-02-01-swagger
description: Inspect Azure App Service diagnostics from TypeScript or through MCP tools with the zero-dependency Orchid package apisguru-apis-azure.com-web-diagnostics-2018-02-01-swagger (Diagnostics API Client, version 2018-02-01, 22 operations). Use when a task mentions Azure App Service diagnostics, detector responses, diagnostic categories or analyses, or operations such as DiagnosticsListSiteDiagnosticCategories, DiagnosticsListSiteDetectors, DiagnosticsExecuteSiteAnalysis.
---

# Diagnostics API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure App Service Diagnostics API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "Why is my Azure App Service slow or unhealthy?" → list the diagnostic categories for a site with `listSiteDiagnosticCategories`, then open one with `getSiteDiagnosticCategory`.
- "Show me the detectors available for my web app." → `listSiteDetectors` under a diagnostic category, or `listSiteDetectorResponses` for detector results already collected.
- "Run the availability analysis on my app." → `executeSiteAnalysis` for one analysis under a category.
- "Run a detector and give me the metrics." → `executeSiteDetector`, optionally with a start time, end time and time grain.
- "Do the same checks on my staging slot." → the matching `...Slot` methods, which add the deployment slot to the path.
- "Check the detector responses for my App Service Environment." → `listHostingEnvironmentDetectorResponses` or `getHostingEnvironmentDetectorResponse`.
- "Give an AI assistant a tool to query App Service diagnostics." → `MCP_TOOLS` from `src/mcp.ts`, one tool per operation with a strict Zod input schema.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-diagnostics-2018-02-01-swagger/src/client.ts`. Create it with `createClient(options)` or `new WebDiagnosticsClient(options)`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-diagnostics-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `findTool(name)` looks one up by name.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). The client does not sign requests, so pass an access token yourself, for example `createClient({ headers: { Authorization: "Bearer <token>" } })`.
5. Time ranges: `startTime` and `endTime` are ISO 8601 date-times; `timeGrain` must match `PT<number><S|M|H>` (for example `PT15M`).

## Operations (22)

- `DiagnosticsListHostingEnvironmentDetectorResponses` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors`: List Hosting Environment Detector Responses
- `DiagnosticsGetHostingEnvironmentDetectorResponse` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors/{detectorName}`: Get Hosting Environment Detector Response
- `DiagnosticsListSiteDetectorResponses` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors`: List Site Detector Responses
- `DiagnosticsGetSiteDetectorResponse` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors/{detectorName}`: Get site detector response
- `DiagnosticsListSiteDiagnosticCategories` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics`: Get Diagnostics Categories
- `DiagnosticsGetSiteDiagnosticCategory` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}`: Get Diagnostics Category
- `DiagnosticsListSiteAnalyses` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses`: Get Site Analyses
- `DiagnosticsGetSiteAnalysis` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`: Get Site Analysis
- `DiagnosticsExecuteSiteAnalysis` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`: Execute Analysis
- `DiagnosticsListSiteDetectors` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors`: Get Detectors
- `DiagnosticsGetSiteDetector` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`: Get Detector
- `DiagnosticsExecuteSiteDetector` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`: Execute Detector
- `DiagnosticsListSiteDetectorResponsesSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors`: List Site Detector Responses
- `DiagnosticsGetSiteDetectorResponseSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors/{detectorName}`: Get site detector response
- `DiagnosticsListSiteDiagnosticCategoriesSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics`: Get Diagnostics Categories
- `DiagnosticsGetSiteDiagnosticCategorySlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}`: Get Diagnostics Category
- `DiagnosticsListSiteAnalysesSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses`: Get Site Analyses
- `DiagnosticsGetSiteAnalysisSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`: Get Site Analysis
- `DiagnosticsExecuteSiteAnalysisSlot` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`: Execute Analysis
- `DiagnosticsListSiteDetectorsSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors`: Get Detectors
- `DiagnosticsGetSiteDetectorSlot` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`: Get Detector
- `DiagnosticsExecuteSiteDetectorSlot` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`: Execute Detector

## Errors and retries

Failed requests throw `ApiError` with the HTTP status and parsed body. Status 429, 502, 503 and 504 are retried up to `maxRetries` times (default 2), honouring `Retry-After`; other statuses fail at once. Each attempt times out after `timeoutMs` (default 15000).

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-diagnostics-2018-02-01-swagger/`.
