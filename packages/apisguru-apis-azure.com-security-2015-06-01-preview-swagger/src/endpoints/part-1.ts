import type { Row } from "./rows";

/** Operations rooted at the provider or at a subscription. */
export const PART_1: readonly Row[] = [
  ["GET /providers/Microsoft.Security/operations", "Operations_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", "Alerts_List", "o"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/allowedConnections", "AllowedConnections_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/discoveredSecuritySolutions", "DiscoveredSecuritySolutions_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/externalSecuritySolutions", "ExternalSecuritySolutions_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations", "Locations_List", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}", "Locations_Get", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/ExternalSecuritySolutions", "ExternalSecuritySolutions_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts", "Alerts_ListSubscriptionLevelAlertsByRegion", "o"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}", "Alerts_GetSubscriptionLevelAlert", ""],
  ["POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/{alertUpdateActionType}", "Alerts_UpdateSubscriptionLevelAlertState", "v"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/allowedConnections", "AllowedConnections_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/discoveredSecuritySolutions", "DiscoveredSecuritySolutions_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies", "JitNetworkAccessPolicies_ListByRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks", "Tasks_ListByHomeRegion", "f"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}", "Tasks_GetSubscriptionLevelTask", ""],
  ["POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/tasks/{taskName}/{taskUpdateActionType}", "Tasks_UpdateSubscriptionLevelTaskState", "v"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/topologies", "Topology_ListByHomeRegion", ""],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/tasks", "Tasks_List", "f"],
  ["GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/topologies", "Topology_List", ""],
];
