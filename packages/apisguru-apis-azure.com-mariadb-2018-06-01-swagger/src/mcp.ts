import { z } from "zod";
import * as P from "./paths";
import {
  ApiError,
  OrchidClient,
  type Advisor,
  type AdvisorsResultList,
  type ClientOptions,
  type Configuration,
  type ConfigurationListResult,
  type Database,
  type DatabaseListResult,
  type FirewallRule,
  type FirewallRuleListResult,
  type LogFileListResult,
  type NameAvailability,
  type NameAvailabilityRequest,
  type OperationListResult,
  type PerformanceTierListResult,
  type QueryStatistic,
  type QueryText,
  type QueryTextsResultList,
  type RecommendationAction,
  type RecommendationActionsResultList,
  type RecommendedActionSessionsOperationStatus,
  type Server,
  type ServerForCreate,
  type ServerListResult,
  type ServerSecurityAlertPolicy,
  type ServerUpdateParameters,
  type TopQueryStatisticsInput,
  type TopQueryStatisticsResultList,
  type VirtualNetworkRule,
  type VirtualNetworkRuleListResult,
  type WaitStatistic,
  type WaitStatisticsInput,
  type WaitStatisticsResultList,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the MariaDB management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z.string().min(1).optional().describe("api-version query parameter (default 2018-06-01)");
const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Resource group that contains the server");
const serverName = z.string().min(1).describe("MariaDB server name");
const locationName = z.string().min(1).describe("Azure location, e.g. westus");
const operationId = z.string().min(1).describe("Long running operation identifier");
const jsonBody = z.record(z.unknown()).describe("JSON request body");

function named(label: string): z.ZodString {
  return z.string().min(1).describe(label);
}

const subscriptionScoped = z.object({ subscriptionId, apiVersion }).strict();
const serverScoped = z.object({ subscriptionId, resourceGroupName, serverName, apiVersion }).strict();

function childScoped(name: z.ZodString) {
  return z.object({ subscriptionId, resourceGroupName, serverName, resourceName: name, apiVersion }).strict();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await run(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny, Out>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  run: (parsed: z.infer<Schema>) => Promise<Out>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => execute(config.schema, input, config.run),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available REST API operations of the MariaDB provider.",
      method: "GET",
      path: P.OPERATIONS_PATH,
      operationId: "Operations_List",
      schema: z.object({ apiVersion }).strict(),
      run: (p): Promise<OperationListResult> => client.operationsList({ apiVersion: p.apiVersion }),
    }),
    defineTool({
      name: "check_name_availability_execute",
      description: "Checks whether a MariaDB resource name is available in the subscription.",
      method: "POST",
      path: P.CHECK_NAME_AVAILABILITY_PATH,
      operationId: "CheckNameAvailability_Execute",
      schema: z.object({ subscriptionId, body: jsonBody, apiVersion }).strict(),
      run: (p): Promise<NameAvailability> =>
        client.checkNameAvailabilityExecute({
          subscriptionId: p.subscriptionId,
          body: p.body as unknown as NameAvailabilityRequest,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "location_based_performance_tier_list",
      description: "Lists all performance tiers available at a location for the subscription.",
      method: "GET",
      path: P.PERFORMANCE_TIERS_PATH,
      operationId: "LocationBasedPerformanceTier_List",
      schema: z.object({ subscriptionId, locationName, apiVersion }).strict(),
      run: (p): Promise<PerformanceTierListResult> =>
        client.locationBasedPerformanceTierList({
          subscriptionId: p.subscriptionId,
          locationName: p.locationName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "location_based_recommended_action_sessions_operation_status_get",
      description: "Returns the status of a recommendation action session operation.",
      method: "GET",
      path: P.RECOMMENDED_ACTION_SESSION_STATUS_PATH,
      operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
      schema: z.object({ subscriptionId, locationName, operationId, apiVersion }).strict(),
      run: (p): Promise<RecommendedActionSessionsOperationStatus> =>
        client.locationBasedRecommendedActionSessionsOperationStatusGet({
          subscriptionId: p.subscriptionId,
          locationName: p.locationName,
          operationId: p.operationId,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "location_based_recommended_action_sessions_result_list",
      description: "Returns the result of a recommendation action session operation.",
      method: "GET",
      path: P.RECOMMENDED_ACTION_SESSION_RESULT_PATH,
      operationId: "LocationBasedRecommendedActionSessionsResult_List",
      schema: z.object({ subscriptionId, locationName, operationId, apiVersion }).strict(),
      run: (p): Promise<RecommendationActionsResultList> =>
        client.locationBasedRecommendedActionSessionsResultList({
          subscriptionId: p.subscriptionId,
          locationName: p.locationName,
          operationId: p.operationId,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_list",
      description: "Lists every MariaDB server in the subscription.",
      method: "GET",
      path: P.SERVERS_SUBSCRIPTION_PATH,
      operationId: "Servers_List",
      schema: subscriptionScoped,
      run: (p): Promise<ServerListResult> =>
        client.serversList({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion }),
    }),
    defineTool({
      name: "servers_list_by_resource_group",
      description: "Lists every MariaDB server in a resource group.",
      method: "GET",
      path: P.SERVERS_RESOURCE_GROUP_PATH,
      operationId: "Servers_ListByResourceGroup",
      schema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      run: (p): Promise<ServerListResult> =>
        client.serversListByResourceGroup({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_delete",
      description: "Deletes a MariaDB server.",
      method: "DELETE",
      path: P.SERVER_PATH,
      operationId: "Servers_Delete",
      schema: serverScoped,
      run: (p): Promise<void> =>
        client.serversDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_get",
      description: "Gets information about a MariaDB server.",
      method: "GET",
      path: P.SERVER_PATH,
      operationId: "Servers_Get",
      schema: serverScoped,
      run: (p): Promise<Server> =>
        client.serversGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_update",
      description: "Updates an existing MariaDB server with the given partial definition.",
      method: "PATCH",
      path: P.SERVER_PATH,
      operationId: "Servers_Update",
      schema: z.object({ subscriptionId, resourceGroupName, serverName, body: jsonBody, apiVersion }).strict(),
      run: (p): Promise<Server> =>
        client.serversUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          body: p.body as unknown as ServerUpdateParameters,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_create",
      description: "Creates a new MariaDB server or overwrites an existing one.",
      method: "PUT",
      path: P.SERVER_PATH,
      operationId: "Servers_Create",
      schema: z.object({ subscriptionId, resourceGroupName, serverName, body: jsonBody, apiVersion }).strict(),
      run: (p): Promise<Server> =>
        client.serversCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          body: p.body as unknown as ServerForCreate,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "advisors_list_by_server",
      description: "Lists recommendation action advisors of a server.",
      method: "GET",
      path: P.ADVISORS_PATH,
      operationId: "Advisors_ListByServer",
      schema: serverScoped,
      run: (p): Promise<AdvisorsResultList> =>
        client.advisorsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "advisors_get",
      description: "Gets a recommendation action advisor of a server.",
      method: "GET",
      path: P.ADVISOR_PATH,
      operationId: "Advisors_Get",
      schema: childScoped(named("Advisor name, e.g. Index")),
      run: (p): Promise<Advisor> =>
        client.advisorsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "create_recommended_action_session",
      description: "Creates a recommendation action session for an advisor on a server.",
      method: "POST",
      path: P.RECOMMENDED_ACTION_SESSION_PATH,
      operationId: "CreateRecommendedActionSession",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          advisorName: named("Advisor name"),
          databaseName: named("Database name"),
          apiVersion,
        })
        .strict(),
      run: (p): Promise<void> =>
        client.createRecommendedActionSession({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.advisorName,
          databaseName: p.databaseName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "recommended_actions_list_by_server",
      description: "Retrieves recommended actions from an advisor, optionally for one session.",
      method: "GET",
      path: P.RECOMMENDED_ACTIONS_PATH,
      operationId: "RecommendedActions_ListByServer",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          advisorName: named("Advisor name"),
          sessionId: z.string().min(1).optional().describe("Recommendation action session identifier"),
          apiVersion,
        })
        .strict(),
      run: (p): Promise<RecommendationActionsResultList> =>
        client.recommendedActionsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.advisorName,
          sessionId: p.sessionId,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "recommended_actions_get",
      description: "Retrieves a single recommended action of an advisor.",
      method: "GET",
      path: P.RECOMMENDED_ACTION_PATH,
      operationId: "RecommendedActions_Get",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          advisorName: named("Advisor name"),
          recommendedActionName: named("Recommended action name"),
          apiVersion,
        })
        .strict(),
      run: (p): Promise<RecommendationAction> =>
        client.recommendedActionsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          advisorName: p.advisorName,
          recommendedActionName: p.recommendedActionName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "configurations_list_by_server",
      description: "Lists all configurations of a server.",
      method: "GET",
      path: P.CONFIGURATIONS_PATH,
      operationId: "Configurations_ListByServer",
      schema: serverScoped,
      run: (p): Promise<ConfigurationListResult> =>
        client.configurationsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "configurations_get",
      description: "Gets one configuration of a server.",
      method: "GET",
      path: P.CONFIGURATION_PATH,
      operationId: "Configurations_Get",
      schema: childScoped(named("Configuration name, e.g. event_scheduler")),
      run: (p): Promise<Configuration> =>
        client.configurationsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "configurations_create_or_update",
      description: "Updates a configuration of a server.",
      method: "PUT",
      path: P.CONFIGURATION_PATH,
      operationId: "Configurations_CreateOrUpdate",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          configurationName: named("Configuration name"),
          body: jsonBody,
          apiVersion,
        })
        .strict(),
      run: (p): Promise<Configuration> =>
        client.configurationsCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.configurationName,
          body: p.body as unknown as Configuration,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "databases_list_by_server",
      description: "Lists all databases of a server.",
      method: "GET",
      path: P.DATABASES_PATH,
      operationId: "Databases_ListByServer",
      schema: serverScoped,
      run: (p): Promise<DatabaseListResult> =>
        client.databasesListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "databases_delete",
      description: "Deletes a database.",
      method: "DELETE",
      path: P.DATABASE_PATH,
      operationId: "Databases_Delete",
      schema: childScoped(named("Database name")),
      run: (p): Promise<void> =>
        client.databasesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "databases_get",
      description: "Gets information about a database.",
      method: "GET",
      path: P.DATABASE_PATH,
      operationId: "Databases_Get",
      schema: childScoped(named("Database name")),
      run: (p): Promise<Database> =>
        client.databasesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database.",
      method: "PUT",
      path: P.DATABASE_PATH,
      operationId: "Databases_CreateOrUpdate",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          databaseName: named("Database name"),
          body: jsonBody,
          apiVersion,
        })
        .strict(),
      run: (p): Promise<Database> =>
        client.databasesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.databaseName,
          body: p.body as unknown as Database,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "firewall_rules_list_by_server",
      description: "Lists all firewall rules of a server.",
      method: "GET",
      path: P.FIREWALL_RULES_PATH,
      operationId: "FirewallRules_ListByServer",
      schema: serverScoped,
      run: (p): Promise<FirewallRuleListResult> =>
        client.firewallRulesListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "firewall_rules_delete",
      description: "Deletes a server firewall rule.",
      method: "DELETE",
      path: P.FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Delete",
      schema: childScoped(named("Firewall rule name")),
      run: (p): Promise<void> =>
        client.firewallRulesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "firewall_rules_get",
      description: "Gets information about a server firewall rule.",
      method: "GET",
      path: P.FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Get",
      schema: childScoped(named("Firewall rule name")),
      run: (p): Promise<FirewallRule> =>
        client.firewallRulesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule.",
      method: "PUT",
      path: P.FIREWALL_RULE_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          firewallRuleName: named("Firewall rule name"),
          body: jsonBody,
          apiVersion,
        })
        .strict(),
      run: (p): Promise<FirewallRule> =>
        client.firewallRulesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.firewallRuleName,
          body: p.body as unknown as FirewallRule,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "log_files_list_by_server",
      description: "Lists all log files of a server.",
      method: "GET",
      path: P.LOG_FILES_PATH,
      operationId: "LogFiles_ListByServer",
      schema: serverScoped,
      run: (p): Promise<LogFileListResult> =>
        client.logFilesListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "query_texts_list_by_server",
      description: "Retrieves Query-Store query texts for the specified query identifiers.",
      method: "GET",
      path: P.QUERY_TEXTS_PATH,
      operationId: "QueryTexts_ListByServer",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          queryIds: z.array(z.string().min(1)).min(1).describe("Query identifiers"),
          apiVersion,
        })
        .strict(),
      run: (p): Promise<QueryTextsResultList> =>
        client.queryTextsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          queryIds: p.queryIds,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "query_texts_get",
      description: "Retrieves the Query-Store query text for one query identifier.",
      method: "GET",
      path: P.QUERY_TEXT_PATH,
      operationId: "QueryTexts_Get",
      schema: childScoped(named("Query identifier")),
      run: (p): Promise<QueryText> =>
        client.queryTextsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "replicas_list_by_server",
      description: "Lists all replicas of a server.",
      method: "GET",
      path: P.REPLICAS_PATH,
      operationId: "Replicas_ListByServer",
      schema: serverScoped,
      run: (p): Promise<ServerListResult> =>
        client.replicasListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "servers_restart",
      description: "Restarts a MariaDB server.",
      method: "POST",
      path: P.RESTART_PATH,
      operationId: "Servers_Restart",
      schema: serverScoped,
      run: (p): Promise<void> =>
        client.serversRestart({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "server_security_alert_policies_get",
      description: "Gets the security alert (threat detection) policy of a server.",
      method: "GET",
      path: P.SECURITY_ALERT_POLICY_PATH,
      operationId: "ServerSecurityAlertPolicies_Get",
      schema: childScoped(named("Security alert policy name, e.g. Default")),
      run: (p): Promise<ServerSecurityAlertPolicy> =>
        client.serverSecurityAlertPoliciesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "server_security_alert_policies_create_or_update",
      description: "Creates or updates the security alert policy of a server.",
      method: "PUT",
      path: P.SECURITY_ALERT_POLICY_PATH,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          securityAlertPolicyName: named("Security alert policy name"),
          body: jsonBody,
          apiVersion,
        })
        .strict(),
      run: (p): Promise<ServerSecurityAlertPolicy> =>
        client.serverSecurityAlertPoliciesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.securityAlertPolicyName,
          body: p.body as unknown as ServerSecurityAlertPolicy,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "top_query_statistics_list_by_server",
      description: "Retrieves Query-Store top queries for a metric and aggregation window.",
      method: "GET",
      path: P.TOP_QUERY_STATISTICS_PATH,
      operationId: "TopQueryStatistics_ListByServer",
      schema: z.object({ subscriptionId, resourceGroupName, serverName, body: jsonBody, apiVersion }).strict(),
      run: (p): Promise<TopQueryStatisticsResultList> =>
        client.topQueryStatisticsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          body: p.body as unknown as TopQueryStatisticsInput,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "top_query_statistics_get",
      description: "Retrieves one query statistic by identifier.",
      method: "GET",
      path: P.TOP_QUERY_STATISTIC_PATH,
      operationId: "TopQueryStatistics_Get",
      schema: childScoped(named("Query statistic identifier")),
      run: (p): Promise<QueryStatistic> =>
        client.topQueryStatisticsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "virtual_network_rules_list_by_server",
      description: "Lists the virtual network rules of a server.",
      method: "GET",
      path: P.VIRTUAL_NETWORK_RULES_PATH,
      operationId: "VirtualNetworkRules_ListByServer",
      schema: serverScoped,
      run: (p): Promise<VirtualNetworkRuleListResult> =>
        client.virtualNetworkRulesListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "virtual_network_rules_delete",
      description: "Deletes the virtual network rule with the given name.",
      method: "DELETE",
      path: P.VIRTUAL_NETWORK_RULE_PATH,
      operationId: "VirtualNetworkRules_Delete",
      schema: childScoped(named("Virtual network rule name")),
      run: (p): Promise<void> =>
        client.virtualNetworkRulesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "virtual_network_rules_get",
      description: "Gets a virtual network rule.",
      method: "GET",
      path: P.VIRTUAL_NETWORK_RULE_PATH,
      operationId: "VirtualNetworkRules_Get",
      schema: childScoped(named("Virtual network rule name")),
      run: (p): Promise<VirtualNetworkRule> =>
        client.virtualNetworkRulesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "virtual_network_rules_create_or_update",
      description: "Creates or updates an existing virtual network rule.",
      method: "PUT",
      path: P.VIRTUAL_NETWORK_RULE_PATH,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      schema: z
        .object({
          subscriptionId,
          resourceGroupName,
          serverName,
          virtualNetworkRuleName: named("Virtual network rule name"),
          body: jsonBody,
          apiVersion,
        })
        .strict(),
      run: (p): Promise<VirtualNetworkRule> =>
        client.virtualNetworkRulesCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.virtualNetworkRuleName,
          body: p.body as unknown as VirtualNetworkRule,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "wait_statistics_list_by_server",
      description: "Retrieves wait statistics for an aggregation window.",
      method: "GET",
      path: P.WAIT_STATISTICS_PATH,
      operationId: "WaitStatistics_ListByServer",
      schema: z.object({ subscriptionId, resourceGroupName, serverName, body: jsonBody, apiVersion }).strict(),
      run: (p): Promise<WaitStatisticsResultList> =>
        client.waitStatisticsListByServer({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          body: p.body as unknown as WaitStatisticsInput,
          apiVersion: p.apiVersion,
        }),
    }),
    defineTool({
      name: "wait_statistics_get",
      description: "Retrieves one wait statistic by identifier.",
      method: "GET",
      path: P.WAIT_STATISTIC_PATH,
      operationId: "WaitStatistics_Get",
      schema: childScoped(named("Wait statistic identifier")),
      run: (p): Promise<WaitStatistic> =>
        client.waitStatisticsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          serverName: p.serverName,
          resourceName: p.resourceName,
          apiVersion: p.apiVersion,
        }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
