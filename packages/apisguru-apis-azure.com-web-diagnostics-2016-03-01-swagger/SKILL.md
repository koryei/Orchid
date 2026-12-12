---
name: apisguru-apis-azure-com-web-diagnostics-2016-03-01-swagger
description: Call the Diagnostics API Client API (version 2016-03-01, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger. Use when a task mentions Diagnostics API Client or operations such as DiagnosticsListHostingEnvironmentDetectorResponses, DiagnosticsGetHostingEnvironmentDetectorResponse, DiagnosticsListSiteDetectorResponses.
---

# Diagnostics API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Diagnostics API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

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

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/`.
