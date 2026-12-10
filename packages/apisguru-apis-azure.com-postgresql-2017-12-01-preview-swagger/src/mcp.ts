import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConfigurationInput,
  type DatabaseInput,
  type FirewallRuleInput,
  type NameAvailabilityRequest,
  type SecurityAlertPolicyInput,
  type ServerAdministratorInput,
  type ServerForCreate,
  type ServerUpdateParameters,
  type VirtualNetworkRuleInput,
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

/** Semantic MCP server exposing every operation of the PostgreSQL management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-2017-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The resource group that contains the resource, e.g. TestGroup.");
const serverName = z.string().min(1).describe("The name of the server, e.g. testserver.");

const subscriptionScope = z.object({ subscriptionId }).strict();
const resourceGroupScope = z.object({ subscriptionId, resourceGroupName }).strict();
const serverScope = z.object({ subscriptionId, resourceGroupName, serverName }).strict();

const skuSchema = z
  .object({
    name: z.string().optional(),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional(),
    capacity: z.number().int().min(0).optional(),
    size: z.string().optional(),
    family: z.string().optional(),
  })
  .strict();

const storageProfileSchema = z
  .object({
    storageMB: z.number().int().optional(),
    backupRetentionDays: z.number().int().optional(),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional(),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

const serverVersionSchema = z.enum(["9.5", "9.6", "10", "10.0", "10.2", "11"]);
const sslEnforcementSchema = z.enum(["Enabled", "Disabled"]);

const nameAvailabilityBody = z
  .object({
    name: z.string().min(1).describe("Resource name to verify."),
    type: z.string().optional().describe("Resource type used for verification."),
  })
  .strict();

const serverForCreateBody = z
  .object({
    location: z.string().min(1),
    properties: z
      .object({
        createMode: z.enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"]),
        version: serverVersionSchema.optional(),
        sslEnforcement: sslEnforcementSchema.optional(),
        storageProfile: storageProfileSchema.optional(),
        administratorLogin: z.string().optional(),
        administratorLoginPassword: z.string().optional(),
        sourceServerId: z.string().optional(),
        restorePointInTime: z.string().optional(),
      })
      .strict(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const serverUpdateBody = z
  .object({
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        administratorLoginPassword: z.string().optional(),
        replicationRole: z.string().optional(),
        sslEnforcement: sslEnforcementSchema.optional(),
        storageProfile: storageProfileSchema.optional(),
        version: serverVersionSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const configurationBody = z
  .object({
    properties: z
      .object({ value: z.string().optional(), source: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const databaseBody = z
  .object({
    properties: z
      .object({ charset: z.string().optional(), collation: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const ipv4 = z
  .string()
  .regex(
    /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/,
    "Must be a dotted-quad IPv4 address"
  );

const firewallRuleBody = z
  .object({ properties: z.object({ startIpAddress: ipv4, endIpAddress: ipv4 }).strict() })
  .strict();

const virtualNetworkRuleBody = z
  .object({
    properties: z
      .object({
        virtualNetworkSubnetId: z.string().min(1),
        ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

const securityAlertPolicyBody = z
  .object({
    properties: z
      .object({
        state: z.enum(["Enabled", "Disabled"]),
        disabledAlerts: z.array(z.string()).optional(),
        emailAccountAdmins: z.boolean().optional(),
        emailAddresses: z.array(z.string()).optional(),
        retentionDays: z.number().int().optional(),
        storageAccountAccessKey: z.string().optional(),
        storageEndpoint: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const serverAdministratorBody = z
  .object({
    properties: z
      .object({
        administratorType: z.literal("ActiveDirectory"),
        login: z.string().min(1),
        sid: z.string().min(1),
        tenantId: z.string().min(1),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  handler: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input: unknown) => run(definition.schema, input, definition.handler),
  };
}

const ok = (): { ok: boolean } => ({ ok: true });

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available PostgreSQL management REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DBforPostgreSQL/operations",
      operationId: "Operations_List",
      schema: z.object({}).strict(),
      handler: async () => client.operationsList(),
    }),
    defineTool({
      name: "check_name_availability_execute",
      description: "Checks whether a resource name is available for a PostgreSQL server resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability",
      operationId: "CheckNameAvailability_Execute",
      schema: subscriptionScope.extend({ body: nameAvailabilityBody }).strict(),
      handler: async (parsed) =>
        client.checkNameAvailabilityExecute(parsed, parsed.body as NameAvailabilityRequest),
    }),
    defineTool({
      name: "location_based_performance_tier_list",
      description: "Lists every performance tier available at a location for a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/locations/{locationName}/performanceTiers",
      operationId: "LocationBasedPerformanceTier_List",
      schema: subscriptionScope
        .extend({ locationName: z.string().min(1).describe("The name of the location, e.g. WestUS.") })
        .strict(),
      handler: async (parsed) => client.locationBasedPerformanceTierList(parsed),
    }),
    defineTool({
      name: "servers_list",
      description: "Lists all PostgreSQL servers in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers",
      operationId: "Servers_List",
      schema: subscriptionScope,
      handler: async (parsed) => client.serversList(parsed),
    }),
    defineTool({
      name: "servers_list_by_resource_group",
      description: "Lists all PostgreSQL servers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers",
      operationId: "Servers_ListByResourceGroup",
      schema: resourceGroupScope,
      handler: async (parsed) => client.serversListByResourceGroup(parsed),
    }),
    defineTool({
      name: "servers_get",
      description: "Gets information about a single PostgreSQL server.",
      method: "GET",
      path: SERVER_PATH,
      operationId: "Servers_Get",
      schema: serverScope,
      handler: async (parsed) => client.serversGet(parsed),
    }),
    defineTool({
      name: "servers_create",
      description:
        "Creates a new PostgreSQL server, or overwrites an existing one, supporting Default, PointInTimeRestore, GeoRestore and Replica create modes.",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "Servers_Create",
      schema: serverScope.extend({ body: serverForCreateBody }).strict(),
      handler: async (parsed) => client.serversCreate(parsed, parsed.body as ServerForCreate),
    }),
    defineTool({
      name: "servers_update",
      description: "Updates an existing PostgreSQL server with one or more mutable properties.",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "Servers_Update",
      schema: serverScope.extend({ body: serverUpdateBody }).strict(),
      handler: async (parsed) => client.serversUpdate(parsed, parsed.body as ServerUpdateParameters),
    }),
    defineTool({
      name: "servers_delete",
      description: "Deletes a PostgreSQL server.",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "Servers_Delete",
      schema: serverScope,
      handler: async (parsed) => {
        await client.serversDelete(parsed);
        return ok();
      },
    }),
    defineTool({
      name: "servers_restart",
      description: "Restarts a PostgreSQL server.",
      method: "POST",
      path: `${SERVER_PATH}/restart`,
      operationId: "Servers_Restart",
      schema: serverScope,
      handler: async (parsed) => {
        await client.serversRestart(parsed);
        return ok();
      },
    }),
    defineTool({
      name: "server_administrators_list_by_server",
      description: "Returns the list of Active Directory administrators for a server.",
      method: "GET",
      path: `${SERVER_PATH}/administrators`,
      operationId: "ServerAdministrators_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.serverAdministratorsListByServer(parsed),
    }),
    defineTool({
      name: "server_administrators_get",
      description: "Gets information about the Active Directory administrator of a server.",
      method: "GET",
      path: `${SERVER_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_Get",
      schema: serverScope,
      handler: async (parsed) => client.serverAdministratorsGet(parsed),
    }),
    defineTool({
      name: "server_administrators_create_or_update",
      description: "Creates or overwrites the Active Directory administrator on an existing server.",
      method: "PUT",
      path: `${SERVER_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_CreateOrUpdate",
      schema: serverScope.extend({ body: serverAdministratorBody }).strict(),
      handler: async (parsed) =>
        client.serverAdministratorsCreateOrUpdate(parsed, parsed.body as ServerAdministratorInput),
    }),
    defineTool({
      name: "server_administrators_delete",
      description: "Deletes the Active Directory administrator of a server.",
      method: "DELETE",
      path: `${SERVER_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_Delete",
      schema: serverScope,
      handler: async (parsed) => {
        await client.serverAdministratorsDelete(parsed);
        return ok();
      },
    }),
    defineTool({
      name: "replicas_list_by_server",
      description: "Lists all read replicas of a given PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/Replicas`,
      operationId: "Replicas_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.replicasListByServer(parsed),
    }),
    defineTool({
      name: "configurations_list_by_server",
      description: "Lists all server configurations (parameters) of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/configurations`,
      operationId: "Configurations_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.configurationsListByServer(parsed),
    }),
    defineTool({
      name: "configurations_get",
      description: "Gets a single configuration of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_Get",
      schema: serverScope
        .extend({ configurationName: z.string().min(1).describe("The name of the server configuration.") })
        .strict(),
      handler: async (parsed) => client.configurationsGet(parsed),
    }),
    defineTool({
      name: "configurations_create_or_update",
      description: "Updates the value of a configuration on a PostgreSQL server.",
      method: "PUT",
      path: `${SERVER_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_CreateOrUpdate",
      schema: serverScope
        .extend({
          configurationName: z.string().min(1).describe("The name of the server configuration."),
          body: configurationBody,
        })
        .strict(),
      handler: async (parsed) =>
        client.configurationsCreateOrUpdate(parsed, parsed.body as ConfigurationInput),
    }),
    defineTool({
      name: "databases_list_by_server",
      description: "Lists all databases hosted on a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/databases`,
      operationId: "Databases_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.databasesListByServer(parsed),
    }),
    defineTool({
      name: "databases_get",
      description: "Gets a single database of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_Get",
      schema: serverScope.extend({ databaseName: z.string().min(1) }).strict(),
      handler: async (parsed) => client.databasesGet(parsed),
    }),
    defineTool({
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database on a PostgreSQL server.",
      method: "PUT",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_CreateOrUpdate",
      schema: serverScope.extend({ databaseName: z.string().min(1), body: databaseBody }).strict(),
      handler: async (parsed) => client.databasesCreateOrUpdate(parsed, parsed.body as DatabaseInput),
    }),
    defineTool({
      name: "databases_delete",
      description: "Deletes a database from a PostgreSQL server.",
      method: "DELETE",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_Delete",
      schema: serverScope.extend({ databaseName: z.string().min(1) }).strict(),
      handler: async (parsed) => {
        await client.databasesDelete(parsed);
        return ok();
      },
    }),
    defineTool({
      name: "firewall_rules_list_by_server",
      description: "Lists all firewall rules of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/firewallRules`,
      operationId: "FirewallRules_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.firewallRulesListByServer(parsed),
    }),
    defineTool({
      name: "firewall_rules_get",
      description: "Gets a single firewall rule of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Get",
      schema: serverScope.extend({ firewallRuleName: z.string().min(1) }).strict(),
      handler: async (parsed) => client.firewallRulesGet(parsed),
    }),
    defineTool({
      name: "firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule.",
      method: "PUT",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      schema: serverScope.extend({ firewallRuleName: z.string().min(1), body: firewallRuleBody }).strict(),
      handler: async (parsed) => client.firewallRulesCreateOrUpdate(parsed, parsed.body as FirewallRuleInput),
    }),
    defineTool({
      name: "firewall_rules_delete",
      description: "Deletes a firewall rule of a PostgreSQL server.",
      method: "DELETE",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      schema: serverScope.extend({ firewallRuleName: z.string().min(1) }).strict(),
      handler: async (parsed) => {
        await client.firewallRulesDelete(parsed);
        return ok();
      },
    }),
    defineTool({
      name: "log_files_list_by_server",
      description: "Lists all log files available on a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/logFiles`,
      operationId: "LogFiles_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.logFilesListByServer(parsed),
    }),
    defineTool({
      name: "server_security_alert_policies_get",
      description: "Gets the threat detection (security alert) policy of a server.",
      method: "GET",
      path: `${SERVER_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_Get",
      schema: serverScope
        .extend({
          securityAlertPolicyName: z
            .string()
            .min(1)
            .describe("The name of the security alert policy."),
        })
        .strict(),
      handler: async (parsed) => client.serverSecurityAlertPoliciesGet(parsed),
    }),
    defineTool({
      name: "server_security_alert_policies_create_or_update",
      description: "Creates or updates the threat detection (security alert) policy of a server.",
      method: "PUT",
      path: `${SERVER_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      schema: serverScope
        .extend({
          securityAlertPolicyName: z
            .string()
            .min(1)
            .describe("The name of the security alert policy."),
          body: securityAlertPolicyBody,
        })
        .strict(),
      handler: async (parsed) =>
        client.serverSecurityAlertPoliciesCreateOrUpdate(parsed, parsed.body as SecurityAlertPolicyInput),
    }),
    defineTool({
      name: "virtual_network_rules_list_by_server",
      description: "Lists the virtual network rules configured on a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/virtualNetworkRules`,
      operationId: "VirtualNetworkRules_ListByServer",
      schema: serverScope,
      handler: async (parsed) => client.virtualNetworkRulesListByServer(parsed),
    }),
    defineTool({
      name: "virtual_network_rules_get",
      description: "Gets a single virtual network rule of a PostgreSQL server.",
      method: "GET",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Get",
      schema: serverScope.extend({ virtualNetworkRuleName: z.string().min(1) }).strict(),
      handler: async (parsed) => client.virtualNetworkRulesGet(parsed),
    }),
    defineTool({
      name: "virtual_network_rules_create_or_update",
      description: "Creates or updates a virtual network rule on a PostgreSQL server.",
      method: "PUT",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      schema: serverScope
        .extend({ virtualNetworkRuleName: z.string().min(1), body: virtualNetworkRuleBody })
        .strict(),
      handler: async (parsed) =>
        client.virtualNetworkRulesCreateOrUpdate(parsed, parsed.body as VirtualNetworkRuleInput),
    }),
    defineTool({
      name: "virtual_network_rules_delete",
      description: "Deletes a virtual network rule from a PostgreSQL server.",
      method: "DELETE",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Delete",
      schema: serverScope.extend({ virtualNetworkRuleName: z.string().min(1) }).strict(),
      handler: async (parsed) => {
        await client.virtualNetworkRulesDelete(parsed);
        return ok();
      },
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
