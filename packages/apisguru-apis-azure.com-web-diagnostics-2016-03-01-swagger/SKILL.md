---
name: apisguru-apis-azure-com-web-diagnostics-2016-03-01-swagger
description: Call the Azure Web Apps Diagnostics API (version 2016-03-01, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger. Use when a task mentions Diagnostics API Client or operations such as DiagnosticsListHostingEnvironmentDetectorResponses, DiagnosticsGetHostingEnvironmentDetectorResponse, DiagnosticsListSiteDetectorResponses.
---

# Diagnostics API Client

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task is about the health of an Azure Web App (a site), one of its deployment slots, or an App Service Environment (a shared hosting environment for several apps), and you want a typed client or ready-made MCP tools instead of writing raw HTTP calls.

A **detector** is a named built-in health check, such as `runtimeavailability`. An **analysis** is a deeper investigation inside a diagnostic category. A **diagnostic category** groups related detectors and analyses, for example `availability`.

Concrete triggers, all backed by real operations:

- "List the detector responses for my app" → `listSiteDetectorResponses`
- "Show the response of the `runtimeavailability` detector for site `SampleApp` in the last hour" → `getSiteDetectorResponse` with `timeGrain: "PT1H"`
- "What diagnostic categories does this site have?" → `listSiteDiagnosticCategories`
- "Which analyses belong to the `availability` category?" → `listSiteAnalyses`
- "Run analysis `analysis-1` of category `availability`" → `executeSiteAnalysis`
- "Run detector `runtimeavailability` for the last 24 hours" → `executeSiteDetector` with `startTime` and `endTime`
- "Do the same for the `staging` slot" → the `…Slot` variants, for example `listSiteDiagnosticCategoriesSlot` or `executeSiteDetectorSlot`
- "List detector responses for the hosting environment `SampleAppServiceEnvironment`" → `listHostingEnvironmentDetectorResponses`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/src/client.ts`. `OrchidClient` installs one typed method per operation, and `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each named in snake_case (for example `execute_site_detector`) with a strict input schema.
3. Base URL: `https://management.azure.com`. `subscriptionId` and `resourceGroupName` are taken from the client options and filled into every path.
4. Authentication: OAuth 2.0 (`azure_auth`, implicit flow, scope `user_impersonation`). Pass an Azure AD access token as `accessToken`.
5. Time windows: operations whose path ends in `/execute`, and the single-detector `GET`s, accept `startTime`, `endTime` and `timeGrain` (for example `PT1H`).
6. Errors: a non-2xx answer throws `ApiError` with `status` and `body`; the client retries `429`, `502`, `503` and `504` by default.

## Operations (22)

- `Diagnostics_ListHostingEnvironmentDetectorResponses` (`listHostingEnvironmentDetectorResponses`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors`: List Hosting Environment Detector Responses
- `Diagnostics_GetHostingEnvironmentDetectorResponse` (`getHostingEnvironmentDetectorResponse`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors/{detectorName}`: Get Hosting Environment Detector Response
- `Diagnostics_ListSiteDetectorResponses` (`listSiteDetectorResponses`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors`: List Site Detector Responses
- `Diagnostics_GetSiteDetectorResponse` (`getSiteDetectorResponse`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors/{detectorName}`: Get site detector response
- `Diagnostics_ListSiteDiagnosticCategories` (`listSiteDiagnosticCategories`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics`: Get Diagnostics Categories
- `Diagnostics_GetSiteDiagnosticCategory` (`getSiteDiagnosticCategory`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}`: Get Diagnostics Category
- `Diagnostics_ListSiteAnalyses` (`listSiteAnalyses`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses`: Get Site Analyses
- `Diagnostics_GetSiteAnalysis` (`getSiteAnalysis`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`: Get Site Analysis
- `Diagnostics_ExecuteSiteAnalysis` (`executeSiteAnalysis`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`: Execute Analysis
- `Diagnostics_ListSiteDetectors` (`listSiteDetectors`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors`: Get Detectors
- `Diagnostics_GetSiteDetector` (`getSiteDetector`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`: Get Detector
- `Diagnostics_ExecuteSiteDetector` (`executeSiteDetector`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`: Execute Detector
- `Diagnostics_ListSiteDetectorResponsesSlot` (`listSiteDetectorResponsesSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors`: List Site Detector Responses
- `Diagnostics_GetSiteDetectorResponseSlot` (`getSiteDetectorResponseSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors/{detectorName}`: Get site detector response
- `Diagnostics_ListSiteDiagnosticCategoriesSlot` (`listSiteDiagnosticCategoriesSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics`: Get Diagnostics Categories
- `Diagnostics_GetSiteDiagnosticCategorySlot` (`getSiteDiagnosticCategorySlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}`: Get Diagnostics Category
- `Diagnostics_ListSiteAnalysesSlot` (`listSiteAnalysesSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses`: Get Site Analyses
- `Diagnostics_GetSiteAnalysisSlot` (`getSiteAnalysisSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`: Get Site Analysis
- `Diagnostics_ExecuteSiteAnalysisSlot` (`executeSiteAnalysisSlot`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`: Execute Analysis
- `Diagnostics_ListSiteDetectorsSlot` (`listSiteDetectorsSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors`: Get Detectors
- `Diagnostics_GetSiteDetectorSlot` (`getSiteDetectorSlot`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`: Get Detector
- `Diagnostics_ExecuteSiteDetectorSlot` (`executeSiteDetectorSlot`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`: Execute Detector

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger/`.
