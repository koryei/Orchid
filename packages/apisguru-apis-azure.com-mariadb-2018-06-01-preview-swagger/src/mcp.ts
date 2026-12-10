import { z } from "zod";
import {
  ApiError,
  MariaDBClient,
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
  type Server,
  type ServerForCreate,
  type ServerListResult,
  type ServerSecurityAlertPolicy,
  type ServerUpdateParameters,
  type VirtualNetworkRule,
  type VirtualNetworkRuleListResult,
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

/** Semantic MCP server exposing every operation of the Azure MariaDB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mariadb-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const configurationName = z.string().min(1).describe("The name of the server configuration.");
const databaseName = z.string().min(1).describe("The name of the database.");
const firewallRuleName = z.string().min(1).describe("The name of the server firewall rule.");
const virtualNetworkRuleName = z.string().min(1).describe("The name of the virtual network rule.");
const locationName = z.string().min(1).describe("The name of the Azure location.");
const securityAlertPolicyName = z
  .string()
  .min(1)
  .describe("The name of the security alert policy (Default).");

const serverKey = {
  subscriptionId,
  resourceGroupName,
  serverName,
} as const;

const subscriptionKey = { subscriptionId } as const;

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).optional().describe("The scale up/out capacity."),
    family: z.string().optional().describe("The family of hardware."),
    name: z.string().optional().describe("The name of the sku."),
    size: z.string().optional().describe("The size code."),
    tier: z.string().optional().describe("The tier of the particular SKU."),
  })
  .strict();

const storageProfileSchema = z
  .object({
    backupRetentionDays: z.number().int().optional().describe("Backup retention days."),
    geoRedundantBackup: z.string().optional().describe("Geo-redundant backup setting."),
    storageAutogrow: z.string().optional().describe("Storage auto grow setting."),
    storageMB: z.number().int().optional().describe("Max storage allowed for a server."),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Application-specific metadata key-value pairs.");

const serverForCreateSchema: z.ZodType<ServerForCreate> = z
  .object({
    location: z.string().min(1).describe("The location the resource resides in."),
    properties: z
      .object({
        createMode: z
          .string()
          .min(1)
          .describe("The mode to create a new server: Default, PointInTimeRestore, GeoRestore or Replica."),
        sslEnforcement: z.string().optional().describe("Enable ssl enforcement or not."),
        storageProfile: storageProfileSchema.optional(),
        version: z.string().optional().describe("The version of a server (5.6 or 5.7)."),
      })
      .strict(),
    sku: skuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const serverUpdateSchema: z.ZodType<ServerUpdateParameters> = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: z.string().optional().describe("The administrator password."),
        replicationRole: z.string().optional().describe("The replication role of the server."),
        sslEnforcement: z.string().optional().describe("Enable ssl enforcement or not."),
        storageProfile: storageProfileSchema.optional(),
        version: z.string().optional().describe("The version of a server."),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const configurationSchema: z.ZodType<Configuration> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        allowedValues: z.string().optional(),
        dataType: z.string().optional(),
        defaultValue: z.string().optional(),
        description: z.string().optional(),
        source: z.string().optional().describe("Source of the configuration."),
        value: z.string().optional().describe("Value of the configuration."),
      })
      .strict()
      .optional(),
  })
  .strict();

const databaseSchema: z.ZodType<Database> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        charset: z.string().optional().describe("The charset of the database."),
        collation: z.string().optional().describe("The collation of the database."),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallRuleSchema: z.ZodType<FirewallRule> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        startIpAddress: z.string().min(1).describe("The start IP address (IPv4)."),
        endIpAddress: z.string().min(1).describe("The end IP address (IPv4)."),
      })
      .strict(),
  })
  .strict();

const securityAlertPolicySchema: z.ZodType<ServerSecurityAlertPolicy> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        disabledAlerts: z.array(z.string()).optional(),
        emailAccountAdmins: z.boolean().optional(),
        emailAddresses: z.array(z.string()).optional(),
        retentionDays: z.number().int().optional(),
        state: z.enum(["Enabled", "Disabled"]).describe("The state of the policy."),
        storageAccountAccessKey: z.string().optional(),
        storageEndpoint: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualNetworkRuleSchema: z.ZodType<VirtualNetworkRule> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
        virtualNetworkSubnetId: z.string().min(1).describe("The ARM resource id of the subnet."),
      })
      .strict()
      .optional(),
  })
  .strict();

const nameAvailabilityRequestSchema: z.ZodType<NameAvailabilityRequest> = z
  .object({
    name: z.string().min(1).describe("Resource name to verify."),
    type: z.string().optional().describe("Resource type used for verification."),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const LIST_SERVERS = "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers";
const SERVERS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers";
const SERVER_BY_NAME = `${SERVERS_RG}/{serverName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MariaDBClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available MariaDB REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DBforMariaDB/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "check_name_availability_execute",
      description: "Checks the availability of a name for a MariaDB resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability",
      operationId: "CheckNameAvailability_Execute",
      inputSchema: z.object({ ...subscriptionKey, body: nameAvailabilityRequestSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...subscriptionKey, body: nameAvailabilityRequestSchema }).strict(),
          input,
          async (parsed): Promise<NameAvailability> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "location_based_performance_tier_list",
      description: "Lists all the performance tiers at a specified location in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/performanceTiers",
      operationId: "LocationBasedPerformanceTier_List",
      inputSchema: z.object({ subscriptionId, locationName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, locationName }).strict(),
          input,
          async (parsed): Promise<PerformanceTierListResult> =>
            client.listPerformanceTiers(parsed.subscriptionId, parsed.locationName)
        ),
    },
    {
      name: "servers_list",
      description: "Lists all the servers in a given subscription.",
      method: "GET",
      path: LIST_SERVERS,
      operationId: "Servers_List",
      inputSchema: z.object(subscriptionKey).strict(),
      handler: (input) =>
        run(z.object(subscriptionKey).strict(), input, async (parsed): Promise<ServerListResult> =>
          client.listServers(parsed.subscriptionId)
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Lists all the servers in a given resource group.",
      method: "GET",
      path: SERVERS_RG,
      operationId: "Servers_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName }).strict(),
          input,
          async (parsed): Promise<ServerListResult> =>
            client.listServersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "servers_get",
      description: "Gets information about a server.",
      method: "GET",
      path: SERVER_BY_NAME,
      operationId: "Servers_Get",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<Server> =>
          client.getServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "servers_create",
      description: "Creates a new server or updates an existing server.",
      method: "PUT",
      path: SERVER_BY_NAME,
      operationId: "Servers_Create",
      inputSchema: z.object({ ...serverKey, body: serverForCreateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, body: serverForCreateSchema }).strict(),
          input,
          async (parsed): Promise<Server> =>
            client.createServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body
            )
        ),
    },
    {
      name: "servers_update",
      description: "Updates an existing server with one to many updated properties.",
      method: "PATCH",
      path: SERVER_BY_NAME,
      operationId: "Servers_Update",
      inputSchema: z.object({ ...serverKey, body: serverUpdateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, body: serverUpdateSchema }).strict(),
          input,
          async (parsed): Promise<Server> =>
            client.updateServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body
            )
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes a server.",
      method: "DELETE",
      path: SERVER_BY_NAME,
      operationId: "Servers_Delete",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<null> => {
          await client.deleteServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
          return null;
        }),
    },
    {
      name: "servers_restart",
      description: "Restarts a server.",
      method: "POST",
      path: `${SERVER_BY_NAME}/restart`,
      operationId: "Servers_Restart",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<null> => {
          await client.restartServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName);
          return null;
        }),
    },
    {
      name: "configurations_list_by_server",
      description: "Lists all the configurations in a given server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/configurations`,
      operationId: "Configurations_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<ConfigurationListResult> =>
          client.listConfigurations(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "configurations_get",
      description: "Gets information about a configuration of a server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/configurations/{configurationName}`,
      operationId: "Configurations_Get",
      inputSchema: z.object({ ...serverKey, configurationName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, configurationName }).strict(),
          input,
          async (parsed): Promise<Configuration> =>
            client.getConfiguration(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.configurationName
            )
        ),
    },
    {
      name: "configurations_create_or_update",
      description: "Updates a configuration of a server.",
      method: "PUT",
      path: `${SERVER_BY_NAME}/configurations/{configurationName}`,
      operationId: "Configurations_CreateOrUpdate",
      inputSchema: z.object({ ...serverKey, configurationName, body: configurationSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, configurationName, body: configurationSchema }).strict(),
          input,
          async (parsed): Promise<Configuration> =>
            client.createOrUpdateConfiguration(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.configurationName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_list_by_server",
      description: "Lists all the databases in a given server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/databases`,
      operationId: "Databases_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<DatabaseListResult> =>
          client.listDatabases(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "databases_get",
      description: "Gets information about a database.",
      method: "GET",
      path: `${SERVER_BY_NAME}/databases/{databaseName}`,
      operationId: "Databases_Get",
      inputSchema: z.object({ ...serverKey, databaseName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, databaseName }).strict(),
          input,
          async (parsed): Promise<Database> =>
            client.getDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database.",
      method: "PUT",
      path: `${SERVER_BY_NAME}/databases/{databaseName}`,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: z.object({ ...serverKey, databaseName, body: databaseSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, databaseName, body: databaseSchema }).strict(),
          input,
          async (parsed): Promise<Database> =>
            client.createOrUpdateDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes a database.",
      method: "DELETE",
      path: `${SERVER_BY_NAME}/databases/{databaseName}`,
      operationId: "Databases_Delete",
      inputSchema: z.object({ ...serverKey, databaseName }).strict(),
      handler: (input) =>
        run(z.object({ ...serverKey, databaseName }).strict(), input, async (parsed): Promise<null> => {
          await client.deleteDatabase(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName
          );
          return null;
        }),
    },
    {
      name: "firewall_rules_list_by_server",
      description: "Lists all the firewall rules in a given server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/firewallRules`,
      operationId: "FirewallRules_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<FirewallRuleListResult> =>
          client.listFirewallRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "firewall_rules_get",
      description: "Gets information about a server firewall rule.",
      method: "GET",
      path: `${SERVER_BY_NAME}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Get",
      inputSchema: z.object({ ...serverKey, firewallRuleName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, firewallRuleName }).strict(),
          input,
          async (parsed): Promise<FirewallRule> =>
            client.getFirewallRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.firewallRuleName
            )
        ),
    },
    {
      name: "firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule.",
      method: "PUT",
      path: `${SERVER_BY_NAME}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: z.object({ ...serverKey, firewallRuleName, body: firewallRuleSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, firewallRuleName, body: firewallRuleSchema }).strict(),
          input,
          async (parsed): Promise<FirewallRule> =>
            client.createOrUpdateFirewallRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.firewallRuleName,
              parsed.body
            )
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes a server firewall rule.",
      method: "DELETE",
      path: `${SERVER_BY_NAME}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: z.object({ ...serverKey, firewallRuleName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, firewallRuleName }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteFirewallRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.firewallRuleName
            );
            return null;
          }
        ),
    },
    {
      name: "log_files_list_by_server",
      description: "Lists all the log files in a given server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/logFiles`,
      operationId: "LogFiles_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<LogFileListResult> =>
          client.listLogFiles(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "replicas_list_by_server",
      description: "Lists all the replicas for a given server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/replicas`,
      operationId: "Replicas_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<ServerListResult> =>
          client.listReplicas(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "server_security_alert_policies_get",
      description: "Gets a server's security alert policy.",
      method: "GET",
      path: `${SERVER_BY_NAME}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_Get",
      inputSchema: z.object({ ...serverKey, securityAlertPolicyName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, securityAlertPolicyName }).strict(),
          input,
          async (parsed): Promise<ServerSecurityAlertPolicy> =>
            client.getSecurityAlertPolicy(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.securityAlertPolicyName
            )
        ),
    },
    {
      name: "server_security_alert_policies_create_or_update",
      description: "Creates or updates a threat detection policy.",
      method: "PUT",
      path: `${SERVER_BY_NAME}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: z
        .object({ ...serverKey, securityAlertPolicyName, body: securityAlertPolicySchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, securityAlertPolicyName, body: securityAlertPolicySchema }).strict(),
          input,
          async (parsed): Promise<ServerSecurityAlertPolicy> =>
            client.createOrUpdateSecurityAlertPolicy(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.securityAlertPolicyName,
              parsed.body
            )
        ),
    },
    {
      name: "virtual_network_rules_list_by_server",
      description: "Gets a list of virtual network rules in a server.",
      method: "GET",
      path: `${SERVER_BY_NAME}/virtualNetworkRules`,
      operationId: "VirtualNetworkRules_ListByServer",
      inputSchema: z.object(serverKey).strict(),
      handler: (input) =>
        run(z.object(serverKey).strict(), input, async (parsed): Promise<VirtualNetworkRuleListResult> =>
          client.listVirtualNetworkRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "virtual_network_rules_get",
      description: "Gets a virtual network rule.",
      method: "GET",
      path: `${SERVER_BY_NAME}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Get",
      inputSchema: z.object({ ...serverKey, virtualNetworkRuleName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, virtualNetworkRuleName }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.getVirtualNetworkRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.virtualNetworkRuleName
            )
        ),
    },
    {
      name: "virtual_network_rules_create_or_update",
      description: "Creates or updates an existing virtual network rule.",
      method: "PUT",
      path: `${SERVER_BY_NAME}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      inputSchema: z.object({ ...serverKey, virtualNetworkRuleName, body: virtualNetworkRuleSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, virtualNetworkRuleName, body: virtualNetworkRuleSchema }).strict(),
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.createOrUpdateVirtualNetworkRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.virtualNetworkRuleName,
              parsed.body
            )
        ),
    },
    {
      name: "virtual_network_rules_delete",
      description: "Deletes the virtual network rule with the given name.",
      method: "DELETE",
      path: `${SERVER_BY_NAME}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Delete",
      inputSchema: z.object({ ...serverKey, virtualNetworkRuleName }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serverKey, virtualNetworkRuleName }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteVirtualNetworkRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.virtualNetworkRuleName
            );
            return null;
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MariaDBClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MariaDBClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MariaDBClient());
