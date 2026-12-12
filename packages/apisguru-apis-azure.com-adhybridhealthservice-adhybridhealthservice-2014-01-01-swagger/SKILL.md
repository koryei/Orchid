---
name: apisguru-apis-azure-com-adhybridhealthservice-adhybridheal-3bf55
description: Call the ADHybridHealthService API (version 2014-01-01, 74 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-adhybridhealthservice-adhybridhealthservice-2014-01-01-swagger. Use when a task mentions ADHybridHealthService or operations such as addsServiceslist, addsServicesadd, addsServiceslistPremiumServices.
---

# ADHybridHealthService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ADHybridHealthService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-adhybridhealthservice-adhybridhealthservice-2014-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-adhybridhealthservice-adhybridhealthservice-2014-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 74 shown)

- `addsServiceslist` — `GET /providers/Microsoft.ADHybridHealthService/addsservices`: Gets the details of Active Directory Domain Service, for a tenant, that are onboarded to Azure…
- `addsServicesadd` — `POST /providers/Microsoft.ADHybridHealthService/addsservices`: Onboards a service for a given tenant in Azure Active Directory Connect Health.
- `addsServiceslistPremiumServices` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/premiumCheck`: Gets the details of Active Directory Domain Services for a tenant having Azure AD Premium license…
- `addsServicesget` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}`: Gets the details of an Active Directory Domain Service for a tenant having Azure AD Premium…
- `addsServicesdelete` — `DELETE /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}`: Deletes an Active Directory Domain Service which is onboarded to Azure Active Directory Connect…
- `addsServicesupdate` — `PATCH /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}`: Updates an Active Directory Domain Service properties of an onboarded service.
- `adDomainServiceMemberslist` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/addomainservicemembers`: Gets the details of the servers, for a given Active Directory Domain Service, that are onboarded…
- `addsServiceMemberslist` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/addsservicemembers`: Gets the details of the Active Directory Domain servers, for a given Active Directory Domain…
- `alertslistAddsAlerts` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/alerts`: Gets the alerts for a given Active Directory Domain Service.
- `configurationlistAddsConfigurations` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/configuration`: Gets the service configurations.
- `dimensionslistAddsDimensions` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/dimensions/{dimension}`: Gets the dimensions for a given dimension type in a server.
- `addsServicesUserPreferenceget` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/features/{featureName}/userpreference`: Gets the user preferences for a given feature.
- `addsServicesUserPreferenceadd` — `POST /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/features/{featureName}/userpreference`: Adds the user preferences for a given feature.
- `addsServicesUserPreferencedelete` — `DELETE /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/features/{featureName}/userpreference`: Deletes the user preferences for a given feature.
- `addsServicesgetForestSummary` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/forestsummary`: Gets the forest summary for a given Active Directory Domain Service, that is onboarded to Azure…
- `addsServiceslistMetricMetadata` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metricmetadata`: Gets the service related metrics information.
- `addsServicesgetMetricMetadata` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metricmetadata/{metricName}`: Gets the service related metric information.
- `addsServicesgetMetricMetadataForGroup` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metricmetadata/{metricName}/groups/{groupName}`: Gets the service related metrics for a given metric and group combination.
- `addsServicegetMetrics` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metrics/{metricName}/groups/{groupName}`: Gets the server related metrics for a given metric and group combination.
- `addsServiceslistMetricsAverage` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metrics/{metricName}/groups/{groupName}/average`: Gets the average of the metric values for a given metric and group combination.
- `addsServiceslistMetricsSum` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/metrics/{metricName}/groups/{groupName}/sum`: Gets the sum of the metric values for a given metric and group combination.
- `addsServiceslistReplicationDetails` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/replicationdetails`: Gets complete domain controller list along with replication details for a given Active Directory…
- `addsServicesReplicationStatusget` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/replicationstatus`: Gets Replication status for a given Active Directory Domain Service, that is onboarded to Azure…
- `addsServiceslistReplicationSummary` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/replicationsummary`: Gets complete domain controller list along with replication details for a given Active Directory…
- `addsServicesServiceMemberslist` — `GET /providers/Microsoft.ADHybridHealthService/addsservices/{serviceName}/servicemembers`: Gets the details of the servers, for a given Active Directory Domain Controller service, that are…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-adhybridhealthservice-adhybridhealthservice-2014-01-01-swagger/`.
