---
name: apisguru-apis-amazonaws-com-migrationhubstrategy-2020-02-1-540af
description: Call the Migration Hub Strategy Recommendations API (version 2020-02-19, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi. Use when a task mentions Migration Hub Strategy Recommendations or operations such as GetApplicationComponentDetails, GetApplicationComponentStrategies, GetAssessment.
---

# Migration Hub Strategy Recommendations

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Migration Hub Strategy Recommendations API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://migrationhub-strategy.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (21)

- `GetApplicationComponentDetails` — `GET /get-applicationcomponent-details/{applicationComponentId}`: Retrieves details about an application component.
- `GetApplicationComponentStrategies` — `GET /get-applicationcomponent-strategies/{applicationComponentId}`: Retrieves a list of all the recommended strategies and tools for an application component running…
- `GetAssessment` — `GET /get-assessment/{id}`: Retrieves the status of an on-going assessment.
- `GetImportFileTask` — `GET /get-import-file-task/{id}`: Retrieves the details about a specific import task.
- `GetLatestAssessmentId` — `GET /get-latest-assessment-id`: Retrieve the latest ID of a specific assessment task.
- `GetPortfolioPreferences` — `GET /get-portfolio-preferences`: Retrieves your migration and modernization preferences.
- `GetPortfolioSummary` — `GET /get-portfolio-summary`: Retrieves overall summary including the number of servers to rehost and the overall number of…
- `GetRecommendationReportDetails` — `GET /get-recommendation-report-details/{id}`: Retrieves detailed information about the specified recommendation report.
- `GetServerDetails` — `GET /get-server-details/{serverId}`: Retrieves detailed information about a specified server.
- `GetServerStrategies` — `GET /get-server-strategies/{serverId}`: Retrieves recommended strategies and tools for the specified server.
- `ListApplicationComponents` — `POST /list-applicationcomponents`: Retrieves a list of all the application components (processes).
- `ListCollectors` — `GET /list-collectors`: Retrieves a list of all the installed collectors.
- `ListImportFileTask` — `GET /list-import-file-task`: Retrieves a list of all the imports performed.
- `ListServers` — `POST /list-servers`: Returns a list of all the servers.
- `PutPortfolioPreferences` — `POST /put-portfolio-preferences`: Saves the specified migration and modernization preferences.
- `StartAssessment` — `POST /start-assessment`: Starts the assessment of an on-premises environment.
- `StartImportFileTask` — `POST /start-import-file-task`: Starts a file import.
- `StartRecommendationReportGeneration` — `POST /start-recommendation-report-generation`: Starts generating a recommendation report.
- `StopAssessment` — `POST /stop-assessment`: Stops the assessment of an on-premises environment.
- `UpdateApplicationComponentConfig` — `POST /update-applicationcomponent-config/`: Updates the configuration of an application component.
- `UpdateServerConfig` — `POST /update-server-config/`: Updates the configuration of the specified server.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi/`.
