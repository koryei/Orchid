import { z } from "zod";
import {
  ApiError,
  MySqlClient,
  type ClientOptions,
  type Configuration,
  type Database,
  type FirewallRule,
  type ServerAdministratorResource,
  type ServerForCreate,
  type ServerSecurityAlertPolicy,
  type ServerUpdateParameters,
  type TopQueryStatisticsInput,
  type VirtualNetworkRule,
  type WaitStatisticsInput,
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

/** Semantic MCP server exposing every operation of the Azure MySQL management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Definition used to build one {@link McpTool}. */
interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly run: (client: MySqlClient, input: z.infer<Schema>) => Promise<unknown>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-2017-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers";

/** Maximum nesting depth accepted from an MCP caller. */
const MAX_INPUT_DEPTH = 32;
/** Maximum number of values walked in an MCP payload. */
const MAX_INPUT_NODES = 10_000;
/** Maximum length of any single string accepted from an MCP caller. */
const MAX_INPUT_STRING = 4_096;
/** Keys that could mutate a prototype chain if merged downstream. */
const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

const IDENTIFIER = 512;
const LONG_TEXT = 4_096;
const MAX_COLLECTION = 64;

function safeText(max: number, message?: string): z.ZodString {
  const base = z.string().max(max);
  return message === undefined ? base : base.describe(message);
}

const resourceId = safeText(IDENTIFIER, "Azure resource identifier").min(1);
const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/;

const serverScope = {
  subscriptionId: resourceId.describe("The subscription ID that identifies an Azure subscription"),
  resourceGroupName: resourceId.describe("The name of the resource group that contains the resource"),
  serverName: resourceId.describe("The name of the server"),
};

/** Reject a record carrying a prototype-polluting key. */
function hasUnsafeKey(value: Readonly<Record<string, unknown>>): boolean {
  return Object.keys(value).some((key) => UNSAFE_KEYS.includes(key));
}

const storageProfileSchema = z
  .object({
    backupRetentionDays: z.number().int().min(0).max(35).optional(),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional(),
    storageMB: z.number().int().min(0).max(16_777_472).optional(),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

const skuSchema = z
  .object({
    name: safeText(IDENTIFIER).min(1).optional(),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional(),
    capacity: z.number().int().min(0).max(1_000).optional(),
    size: safeText(IDENTIFIER).min(1).optional(),
    family: safeText(IDENTIFIER).min(1).optional(),
  })
  .strict();

const tagsSchema = z
  .record(safeText(128), safeText(1024))
  .refine((tags) => Object.keys(tags).length <= MAX_COLLECTION, "Too many tags")
  .refine((tags) => !hasUnsafeKey(tags), "Unsafe tag key");

const nameAvailabilityRequestSchema = z
  .object({
    name: safeText(IDENTIFIER).min(1).describe("Resource name to verify"),
    type: safeText(IDENTIFIER).min(1).optional().describe("Resource type used for verification"),
  })
  .strict();

const serverForCreateSchema = z
  .object({
    location: safeText(IDENTIFIER).min(1),
    properties: z
      .object({
        createMode: z.enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"]),
        version: z.enum(["5.6", "5.7"]).optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageProfile: storageProfileSchema.optional(),
        administratorLogin: safeText(IDENTIFIER).min(1).optional(),
        administratorLoginPassword: safeText(LONG_TEXT).min(1).optional(),
        sourceServerId: resourceId.optional(),
        restorePointInTime: safeText(64).min(1).optional(),
      })
      .strict(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: safeText(LONG_TEXT).min(1).optional(),
        replicationRole: safeText(IDENTIFIER).min(1).optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageProfile: storageProfileSchema.optional(),
        version: z.enum(["5.6", "5.7"]).optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const serverAdministratorResourceSchema = z
  .object({
    properties: z
      .object({
        administratorType: z.literal("ActiveDirectory"),
        login: safeText(IDENTIFIER).min(1),
        sid: safeText(IDENTIFIER).min(1),
        tenantId: safeText(IDENTIFIER).min(1),
      })
      .strict(),
  })
  .strict();

const configurationSchema = z
  .object({
    properties: z
      .object({
        source: safeText(IDENTIFIER).min(1).optional(),
        value: safeText(LONG_TEXT).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    properties: z
      .object({
        charset: safeText(64).min(1).optional(),
        collation: safeText(64).min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    properties: z
      .object({
        startIpAddress: z.string().max(15).regex(ipv4, "Must be an IPv4 address"),
        endIpAddress: z.string().max(15).regex(ipv4, "Must be an IPv4 address"),
      })
      .strict(),
  })
  .strict();

const securityAlertPolicySchema = z
  .object({
    properties: z
      .object({
        state: z.enum(["Enabled", "Disabled"]),
        disabledAlerts: z.array(safeText(IDENTIFIER).min(1)).max(MAX_COLLECTION).optional(),
        emailAccountAdmins: z.boolean().optional(),
        emailAddresses: z.array(safeText(IDENTIFIER).min(1)).max(MAX_COLLECTION).optional(),
        retentionDays: z.number().int().min(0).max(3650).optional(),
        storageAccountAccessKey: safeText(LONG_TEXT).optional(),
        storageEndpoint: safeText(LONG_TEXT).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const timestampSchema = z
  .string()
  .max(64)
  .regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/, "Must be an ISO-8601 timestamp");

const topQueryStatisticsInputSchema = z
  .object({
    properties: z
      .object({
        aggregationFunction: safeText(128).min(1),
        aggregationWindow: safeText(64).min(1),
        numberOfTopQueries: z.number().int().min(0).max(100).finite(),
        observationEndTime: timestampSchema,
        observationStartTime: timestampSchema,
        observedMetric: safeText(128).min(1),
      })
      .strict(),
  })
  .strict();

const waitStatisticsInputSchema = z
  .object({
    properties: z
      .object({
        aggregationWindow: safeText(64).min(1),
        observationEndTime: timestampSchema,
        observationStartTime: timestampSchema,
      })
      .strict(),
  })
  .strict();

const virtualNetworkRuleSchema = z
  .object({
    properties: z
      .object({
        virtualNetworkSubnetId: resourceId,
        ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

const sessionIdSchema = z.string().max(IDENTIFIER).min(1).optional().describe("The recommendation action session identifier");

/**
 * Bound an untrusted MCP payload before Zod walks it: reject excessive
 * nesting, oversized strings and unbounded node counts so a hostile caller
 * cannot exhaust the event loop or the stack.
 */
function boundedInput(input: unknown): string | null {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "payload has too many values";
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return "payload is nested too deeply";
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_INPUT_STRING) {
        return "payload contains an oversized string";
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_INPUT_NODES) {
        return "payload has too many values";
      }
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current)) {
      if (UNSAFE_KEYS.includes(key)) {
        return `payload contains an unsafe key: ${key}`;
      }
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return null;
}

const TOOL_DEFS: readonly ToolDef<z.ZodTypeAny>[] = [
  {
    name: "list_operations",
    description: "List all of the available REST API operations of the Azure MySQL resource provider.",
    method: "GET",
    path: "/providers/Microsoft.DBforMySQL/operations",
    operationId: "Operations_List",
    schema: z.object({}).strict(),
    run: (client) => client.listOperations(),
  },
  {
    name: "check_name_availability",
    description: "Check the availability of a name for a MySQL server or database resource.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability",
    operationId: "CheckNameAvailability_Execute",
    schema: z.object({ subscriptionId: resourceId, body: nameAvailabilityRequestSchema }).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; body: { name: string; type?: string } };
      return client.checkNameAvailability(parsed.subscriptionId, parsed.body);
    },
  },
  {
    name: "list_performance_tiers",
    description: "List all the performance tiers at a specified location in a given subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
    operationId: "LocationBasedPerformanceTier_List",
    schema: z.object({ subscriptionId: resourceId, locationName: resourceId }).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; locationName: string };
      return client.listPerformanceTiers(parsed.subscriptionId, parsed.locationName);
    },
  },
  {
    name: "get_recommended_action_session_operation_status",
    description: "Get the status of a recommendation action session operation.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
    schema: z
      .object({
        subscriptionId: resourceId,
        locationName: resourceId,
        operationId: resourceId.describe("The operation identifier"),
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; locationName: string; operationId: string };
      return client.getRecommendedActionSessionOperationStatus(
        parsed.subscriptionId,
        parsed.locationName,
        parsed.operationId
      );
    },
  },
  {
    name: "list_recommended_action_session_results",
    description: "List the recommendation action session results for an operation.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsResult_List",
    schema: z
      .object({
        subscriptionId: resourceId,
        locationName: resourceId,
        operationId: resourceId.describe("The operation identifier"),
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; locationName: string; operationId: string };
      return client.listRecommendedActionSessionResults(parsed.subscriptionId, parsed.locationName, parsed.operationId);
    },
  },
  {
    name: "list_servers",
    description: "List all the MySQL servers in a given subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers",
    operationId: "Servers_List",
    schema: z.object({ subscriptionId: resourceId }).strict(),
    run: (client, input) => client.listServers((input as { subscriptionId: string }).subscriptionId),
  },
  {
    name: "list_servers_by_resource_group",
    description: "List all the MySQL servers in a given resource group.",
    method: "GET",
    path: SERVERS,
    operationId: "Servers_ListByResourceGroup",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string };
      return client.listServersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName);
    },
  },
  {
    name: "delete_server",
    description: "Delete an existing MySQL server.",
    method: "DELETE",
    path: `${SERVERS}/{serverName}`,
    operationId: "Servers_Delete",
    schema: z.object(serverScope).strict(),
    run: async (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      await client.deleteServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
      return { status: "deleted", serverName: parsed.serverName };
    },
  },
  {
    name: "get_server",
    description: "Get information about a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}`,
    operationId: "Servers_Get",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.getServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "update_server",
    description:
      "Update an existing MySQL server. The request body may contain one or many properties of the server definition.",
    method: "PATCH",
    path: `${SERVERS}/{serverName}`,
    operationId: "Servers_Update",
    schema: z.object({ ...serverScope, body: serverUpdateParametersSchema }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        body: ServerUpdateParameters;
      };
      return client.updateServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName, parsed.body);
    },
  },
  {
    name: "create_server",
    description: "Create a new MySQL server or update an existing server, overwriting its current definition.",
    method: "PUT",
    path: `${SERVERS}/{serverName}`,
    operationId: "Servers_Create",
    schema: z.object({ ...serverScope, body: serverForCreateSchema }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        body: ServerForCreate;
      };
      return client.createServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName, parsed.body);
    },
  },
  {
    name: "delete_server_administrator",
    description: "Delete the Azure Active Directory administrator of a MySQL server.",
    method: "DELETE",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_Delete",
    schema: z.object(serverScope).strict(),
    run: async (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      await client.deleteServerAdministrator(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
      return { status: "deleted", serverName: parsed.serverName };
    },
  },
  {
    name: "get_server_administrator",
    description: "Get information about the Azure Active Directory administrator of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_Get",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.getServerAdministrator(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "create_or_update_server_administrator",
    description: "Create or update the Azure Active Directory administrator on an existing MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_CreateOrUpdate",
    schema: z.object({ ...serverScope, body: serverAdministratorResourceSchema }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        body: ServerAdministratorResource;
      };
      return client.createOrUpdateServerAdministrator(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.body
      );
    },
  },
  {
    name: "list_server_administrators",
    description: "List the Azure Active Directory administrators of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/administrators`,
    operationId: "ServerAdministrators_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listServerAdministrators(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "list_advisors",
    description: "List the recommendation action advisors of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors`,
    operationId: "Advisors_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listAdvisors(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "get_advisor",
    description: "Get a recommendation action advisor of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}`,
    operationId: "Advisors_Get",
    schema: z
      .object({ ...serverScope, advisorName: resourceId.describe("The advisor name for recommendation action") })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        advisorName: string;
      };
      return client.getAdvisor(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.advisorName
      );
    },
  },
  {
    name: "create_recommended_action_session",
    description: "Create a recommendation action session for an advisor on a MySQL server.",
    method: "POST",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/createRecommendedActionSession`,
    operationId: "CreateRecommendedActionSession",
    schema: z
      .object({
        ...serverScope,
        advisorName: resourceId.describe("The advisor name for recommendation action"),
        databaseName: resourceId.describe("The name of the database"),
      })
      .strict(),
    run: async (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        advisorName: string;
        databaseName: string;
      };
      await client.createRecommendedActionSession(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.advisorName,
        parsed.databaseName
      );
      return { status: "accepted", advisorName: parsed.advisorName, databaseName: parsed.databaseName };
    },
  },
  {
    name: "list_recommended_actions",
    description: "Retrieve recommended actions from an advisor of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions`,
    operationId: "RecommendedActions_ListByServer",
    schema: z
      .object({
        ...serverScope,
        advisorName: resourceId.describe("The advisor name for recommendation action"),
        sessionId: sessionIdSchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        advisorName: string;
        sessionId?: string;
      };
      return client.listRecommendedActions(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.advisorName,
        { sessionId: parsed.sessionId }
      );
    },
  },
  {
    name: "get_recommended_action",
    description: "Retrieve one recommended action from an advisor of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`,
    operationId: "RecommendedActions_Get",
    schema: z
      .object({
        ...serverScope,
        advisorName: resourceId.describe("The advisor name for recommendation action"),
        recommendedActionName: resourceId.describe("The recommended action name"),
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        advisorName: string;
        recommendedActionName: string;
      };
      return client.getRecommendedAction(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.advisorName,
        parsed.recommendedActionName
      );
    },
  },
  {
    name: "list_configurations",
    description: "List all the configurations in a given MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/configurations`,
    operationId: "Configurations_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listConfigurations(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "get_configuration",
    description: "Get information about a configuration of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/configurations/{configurationName}`,
    operationId: "Configurations_Get",
    schema: z
      .object({ ...serverScope, configurationName: resourceId.describe("The name of the server configuration") })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        configurationName: string;
      };
      return client.getConfiguration(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.configurationName
      );
    },
  },
  {
    name: "create_or_update_configuration",
    description: "Update a configuration of a MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/configurations/{configurationName}`,
    operationId: "Configurations_CreateOrUpdate",
    schema: z
      .object({
        ...serverScope,
        configurationName: resourceId.describe("The name of the server configuration"),
        body: configurationSchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        configurationName: string;
        body: Configuration;
      };
      return client.createOrUpdateConfiguration(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.configurationName,
        parsed.body
      );
    },
  },
  {
    name: "list_databases",
    description: "List all the databases in a given MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/databases`,
    operationId: "Databases_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listDatabases(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "delete_database",
    description: "Delete a database from a MySQL server.",
    method: "DELETE",
    path: `${SERVERS}/{serverName}/databases/{databaseName}`,
    operationId: "Databases_Delete",
    schema: z.object({ ...serverScope, databaseName: resourceId.describe("The name of the database") }).strict(),
    run: async (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        databaseName: string;
      };
      await client.deleteDatabase(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.databaseName
      );
      return { status: "deleted", databaseName: parsed.databaseName };
    },
  },
  {
    name: "get_database",
    description: "Get information about a database of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/databases/{databaseName}`,
    operationId: "Databases_Get",
    schema: z.object({ ...serverScope, databaseName: resourceId.describe("The name of the database") }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        databaseName: string;
      };
      return client.getDatabase(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.databaseName
      );
    },
  },
  {
    name: "create_or_update_database",
    description: "Create a new database or update an existing database on a MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/databases/{databaseName}`,
    operationId: "Databases_CreateOrUpdate",
    schema: z
      .object({
        ...serverScope,
        databaseName: resourceId.describe("The name of the database"),
        body: databaseSchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        databaseName: string;
        body: Database;
      };
      return client.createOrUpdateDatabase(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.databaseName,
        parsed.body
      );
    },
  },
  {
    name: "list_firewall_rules",
    description: "List all the firewall rules in a given MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/firewallRules`,
    operationId: "FirewallRules_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listFirewallRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "delete_firewall_rule",
    description: "Delete a firewall rule from a MySQL server.",
    method: "DELETE",
    path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`,
    operationId: "FirewallRules_Delete",
    schema: z
      .object({ ...serverScope, firewallRuleName: resourceId.describe("The name of the server firewall rule") })
      .strict(),
    run: async (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        firewallRuleName: string;
      };
      await client.deleteFirewallRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.firewallRuleName
      );
      return { status: "deleted", firewallRuleName: parsed.firewallRuleName };
    },
  },
  {
    name: "get_firewall_rule",
    description: "Get information about a firewall rule of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`,
    operationId: "FirewallRules_Get",
    schema: z
      .object({ ...serverScope, firewallRuleName: resourceId.describe("The name of the server firewall rule") })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        firewallRuleName: string;
      };
      return client.getFirewallRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.firewallRuleName
      );
    },
  },
  {
    name: "create_or_update_firewall_rule",
    description: "Create a new firewall rule or update an existing firewall rule on a MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`,
    operationId: "FirewallRules_CreateOrUpdate",
    schema: z
      .object({
        ...serverScope,
        firewallRuleName: resourceId.describe("The name of the server firewall rule"),
        body: firewallRuleSchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        firewallRuleName: string;
        body: FirewallRule;
      };
      return client.createOrUpdateFirewallRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.firewallRuleName,
        parsed.body
      );
    },
  },
  {
    name: "list_log_files",
    description: "List all the log files in a given MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/logFiles`,
    operationId: "LogFiles_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listLogFiles(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "list_query_texts",
    description: "Retrieve the Query-Store query texts for the specified query identifiers.",
    method: "GET",
    path: `${SERVERS}/{serverName}/queryTexts`,
    operationId: "QueryTexts_ListByServer",
    schema: z
      .object({
        ...serverScope,
        queryIds: z.array(safeText(IDENTIFIER).min(1)).min(1).max(MAX_COLLECTION).describe("The query identifiers"),
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        queryIds: readonly string[];
      };
      return client.listQueryTexts(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.queryIds
      );
    },
  },
  {
    name: "get_query_text",
    description: "Retrieve the Query-Store query text for one query identifier.",
    method: "GET",
    path: `${SERVERS}/{serverName}/queryTexts/{queryId}`,
    operationId: "QueryTexts_Get",
    schema: z.object({ ...serverScope, queryId: resourceId.describe("The Query-Store query identifier") }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        queryId: string;
      };
      return client.getQueryText(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName, parsed.queryId);
    },
  },
  {
    name: "list_replicas",
    description: "List all the replicas for a given MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/replicas`,
    operationId: "Replicas_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listReplicas(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "restart_server",
    description: "Restart a MySQL server.",
    method: "POST",
    path: `${SERVERS}/{serverName}/restart`,
    operationId: "Servers_Restart",
    schema: z.object(serverScope).strict(),
    run: async (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      await client.restartServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
      return { status: "restarted", serverName: parsed.serverName };
    },
  },
  {
    name: "get_security_alert_policy",
    description: "Get the security alert (threat detection) policy of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`,
    operationId: "ServerSecurityAlertPolicies_Get",
    schema: z
      .object({
        ...serverScope,
        securityAlertPolicyName: z.enum(["Default"]).describe("The name of the security alert policy"),
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        securityAlertPolicyName: string;
      };
      return client.getSecurityAlertPolicy(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.securityAlertPolicyName
      );
    },
  },
  {
    name: "create_or_update_security_alert_policy",
    description: "Create or update the threat detection policy of a MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`,
    operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
    schema: z
      .object({
        ...serverScope,
        securityAlertPolicyName: z.enum(["Default"]).describe("The name of the security alert policy"),
        body: securityAlertPolicySchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        securityAlertPolicyName: string;
        body: ServerSecurityAlertPolicy;
      };
      return client.createOrUpdateSecurityAlertPolicy(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.securityAlertPolicyName,
        parsed.body
      );
    },
  },
  {
    name: "list_top_query_statistics",
    description: "Retrieve the Query-Store top queries for a specified metric and aggregation window.",
    method: "GET",
    path: `${SERVERS}/{serverName}/topQueryStatistics`,
    operationId: "TopQueryStatistics_ListByServer",
    schema: z.object({ ...serverScope, body: topQueryStatisticsInputSchema }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        body: TopQueryStatisticsInput;
      };
      return client.listTopQueryStatistics(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.body
      );
    },
  },
  {
    name: "get_top_query_statistic",
    description: "Retrieve the query statistic for a specified identifier.",
    method: "GET",
    path: `${SERVERS}/{serverName}/topQueryStatistics/{queryStatisticId}`,
    operationId: "TopQueryStatistics_Get",
    schema: z
      .object({ ...serverScope, queryStatisticId: resourceId.describe("The Query Statistic identifier") })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        queryStatisticId: string;
      };
      return client.getTopQueryStatistic(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.queryStatisticId
      );
    },
  },
  {
    name: "list_virtual_network_rules",
    description: "List the virtual network rules of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/virtualNetworkRules`,
    operationId: "VirtualNetworkRules_ListByServer",
    schema: z.object(serverScope).strict(),
    run: (client, input) => {
      const parsed = input as { subscriptionId: string; resourceGroupName: string; serverName: string };
      return client.listVirtualNetworkRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
    },
  },
  {
    name: "delete_virtual_network_rule",
    description: "Delete the virtual network rule with the given name from a MySQL server.",
    method: "DELETE",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_Delete",
    schema: z
      .object({ ...serverScope, virtualNetworkRuleName: resourceId.describe("The name of the virtual network rule") })
      .strict(),
    run: async (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        virtualNetworkRuleName: string;
      };
      await client.deleteVirtualNetworkRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.virtualNetworkRuleName
      );
      return { status: "deleted", virtualNetworkRuleName: parsed.virtualNetworkRuleName };
    },
  },
  {
    name: "get_virtual_network_rule",
    description: "Get a virtual network rule of a MySQL server.",
    method: "GET",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_Get",
    schema: z
      .object({ ...serverScope, virtualNetworkRuleName: resourceId.describe("The name of the virtual network rule") })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        virtualNetworkRuleName: string;
      };
      return client.getVirtualNetworkRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.virtualNetworkRuleName
      );
    },
  },
  {
    name: "create_or_update_virtual_network_rule",
    description: "Create or update an existing virtual network rule of a MySQL server.",
    method: "PUT",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_CreateOrUpdate",
    schema: z
      .object({
        ...serverScope,
        virtualNetworkRuleName: resourceId.describe("The name of the virtual network rule"),
        body: virtualNetworkRuleSchema,
      })
      .strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        virtualNetworkRuleName: string;
        body: VirtualNetworkRule;
      };
      return client.createOrUpdateVirtualNetworkRule(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.virtualNetworkRuleName,
        parsed.body
      );
    },
  },
  {
    name: "list_wait_statistics",
    description: "Retrieve wait statistics for a specified aggregation window.",
    method: "GET",
    path: `${SERVERS}/{serverName}/waitStatistics`,
    operationId: "WaitStatistics_ListByServer",
    schema: z.object({ ...serverScope, body: waitStatisticsInputSchema }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        body: WaitStatisticsInput;
      };
      return client.listWaitStatistics(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.body
      );
    },
  },
  {
    name: "get_wait_statistic",
    description: "Retrieve one wait statistic for a specified identifier.",
    method: "GET",
    path: `${SERVERS}/{serverName}/waitStatistics/{waitStatisticsId}`,
    operationId: "WaitStatistics_Get",
    schema: z.object({ ...serverScope, waitStatisticsId: resourceId.describe("The Wait Statistic identifier") }).strict(),
    run: (client, input) => {
      const parsed = input as {
        subscriptionId: string;
        resourceGroupName: string;
        serverName: string;
        waitStatisticsId: string;
      };
      return client.getWaitStatistic(
        parsed.subscriptionId,
        parsed.resourceGroupName,
        parsed.serverName,
        parsed.waitStatisticsId
      );
    },
  },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, client?: MySqlClient): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const safe = client === undefined ? message : client.redact(message);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function bindTool<Schema extends z.ZodTypeAny>(client: MySqlClient, def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const rejection = boundedInput(input);
      if (rejection !== null) {
        return errorResult(new Error(`Invalid input: ${rejection}`), client);
      }
      const parsed = def.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((i) => i.message).join("; ")}`), client);
      }
      try {
        return textResult(await def.run(client, parsed.data));
      } catch (error) {
        return errorResult(error, client);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MySqlClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => bindTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MySqlClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MySqlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MySqlClient());

export type { ClientOptions };
