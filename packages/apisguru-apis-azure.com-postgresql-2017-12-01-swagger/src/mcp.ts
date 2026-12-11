import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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
import { assertSafeInput, FORBIDDEN_KEYS, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure PostgreSQL management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-2017-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_PATH = "/providers/Microsoft.DBforPostgreSQL";
const SUBSCRIPTION_PATH = `/subscriptions/{subscriptionId}${PROVIDER_PATH}`;
const SERVER_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/servers/{serverName}`;

/**
 * Bounded, linear-time key/value record schema. Rejects prototype-polluting keys
 * so hostile JSON can never reach `Object.prototype`.
 */
const safeRecordSchema = z
  .record(z.string())
  .superRefine((record, ctx) => {
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Forbidden key in record" });
      }
      if (key.length > 512 || record[key] === undefined || record[key].length > 4096) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Record entry exceeds size limit" });
      }
    }
    if (Object.keys(record).length > 64) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many record entries" });
    }
  });

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/i)
  .optional()
  .describe("Client API version override (defaults to 2017-12-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z][a-z0-9-]*$/)
  .describe("The name of the server");

const locationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The name of the location");

const childNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_.-]+$/)
  .describe("The name of the child resource");

const skuSchema = z
  .object({
    name: z.string().min(1).max(128).optional().describe("The name of the sku"),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional().describe("The sku tier"),
    capacity: z.number().int().min(0).max(1_000).optional().describe("The scale up/out capacity"),
    size: z.string().min(1).max(128).optional().describe("The size code"),
    family: z.string().min(1).max(128).optional().describe("The family of hardware"),
  })
  .strict();

const storageProfileSchema = z
  .object({
    backupRetentionDays: z.number().int().min(0).max(35).optional(),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional(),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional(),
    storageMB: z.number().int().min(0).max(16_777_472).optional(),
  })
  .strict();

const tagsSchema = safeRecordSchema.optional().describe("Application-specific metadata key-value pairs");

const serverPropertiesForCreateSchema = z
  .object({
    createMode: z.enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"]),
    sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
    storageProfile: storageProfileSchema.optional(),
    version: z.enum(["9.5", "9.6", "10", "10.0", "10.2", "11"]).optional(),
    administratorLogin: z.string().min(1).max(128).optional(),
    administratorLoginPassword: z.string().min(8).max(128).optional(),
    sourceServerId: z.string().min(1).max(1024).optional(),
    restorePointInTime: z.string().min(1).max(64).optional(),
  })
  .strict();

const serverForCreateSchema = z
  .object({
    location: z.string().min(1).max(128),
    properties: serverPropertiesForCreateSchema,
    sku: skuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: z.string().min(8).max(128).optional(),
        replicationRole: z.string().min(1).max(128).optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageProfile: storageProfileSchema.optional(),
        version: z.enum(["9.5", "9.6", "10", "10.0", "10.2", "11"]).optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().min(1).max(256).describe("Resource name to verify"),
    type: z.string().min(1).max(256).optional().describe("Resource type used for verification"),
  })
  .strict();

const proxyResourceSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
  })
  .strict();

const configurationSchema = proxyResourceSchema
  .extend({
    properties: z
      .object({
        value: z.string().max(4096).optional(),
        description: z.string().max(4096).optional(),
        defaultValue: z.string().max(4096).optional(),
        dataType: z.string().max(256).optional(),
        allowedValues: z.string().max(4096).optional(),
        source: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const databaseSchema = proxyResourceSchema
  .extend({
    properties: z
      .object({
        charset: z.string().max(256).optional(),
        collation: z.string().max(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallRuleSchema = proxyResourceSchema
  .extend({
    properties: z
      .object({
        startIpAddress: z.string().min(1).max(64),
        endIpAddress: z.string().min(1).max(64),
      })
      .strict(),
  })
  .strict();

const securityAlertPolicySchema = proxyResourceSchema
  .extend({
    properties: z
      .object({
        state: z.enum(["Enabled", "Disabled"]),
        disabledAlerts: z.array(z.string().max(256)).max(64).optional(),
        emailAddresses: z.array(z.string().max(320)).max(64).optional(),
        emailAccountAdmins: z.boolean().optional(),
        storageEndpoint: z.string().max(2048).optional(),
        storageAccountAccessKey: z.string().max(2048).optional(),
        retentionDays: z.number().int().min(0).max(365).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualNetworkRuleSchema = proxyResourceSchema
  .extend({
    properties: z
      .object({
        virtualNetworkSubnetId: z.string().min(1).max(2048),
        ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const providerOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverChildInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(1).max(256).describe("Resource name to verify"),
    type: z.string().min(1).max(256).optional().describe("Resource type used for verification"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const performanceTierSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createServerInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    server: serverForCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateServerInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    parameters: serverUpdateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const configurationInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    configuration: configurationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    database: databaseSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const firewallRuleInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    firewallRule: firewallRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const securityAlertPolicyInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    securityAlertPolicy: securityAlertPolicySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const virtualNetworkRuleInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    childName: childNameSchema,
    virtualNetworkRule: virtualNetworkRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${message}` }], isError: true };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsedResult = schema.safeParse(input);
  if (!parsedResult.success) {
    const summary = parsedResult.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${redactSecrets(summary)}` }], isError: true };
  }
  const parsed: z.infer<Schema> = parsedResult.data;
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function serverParams(parsed: z.infer<typeof serverInputSchema>): {
  resourceGroupName: string;
  serverName: string;
} {
  return { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName };
}

function childParams(parsed: z.infer<typeof serverChildInputSchema>): {
  resourceGroupName: string;
  serverName: string;
  childName: string;
} {
  return {
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    childName: parsed.childName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List all of the available REST API operations of the PostgreSQL provider.",
      method: "GET",
      path: `${PROVIDER_PATH}/operations`,
      operationId: "Operations_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_name_availability_execute",
      description: "Check the availability of a name for a PostgreSQL resource.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/checkNameAvailability`,
      operationId: "CheckNameAvailability_Execute",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<NameAvailability> => {
          const body: NameAvailabilityRequest = { name: parsed.name, type: parsed.type };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "location_based_performance_tier_list",
      description: "List all the performance tiers at the specified location in a given subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/locations/{locationName}/performanceTiers`,
      operationId: "LocationBasedPerformanceTier_List",
      inputSchema: performanceTierSchema,
      handler: (input) =>
        run(performanceTierSchema, input, async (parsed): Promise<PerformanceTierListResult> =>
          client.listPerformanceTiers(parsed.locationName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list",
      description: "List all the servers in a given subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/servers`,
      operationId: "Servers_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ServerListResult> =>
          client.listServers({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "List all the servers in a given resource group.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/servers`,
      operationId: "Servers_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ServerListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes a server (long running operation).",
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "Servers_Delete",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteServer(serverParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "servers_get",
      description: "Gets information about a server.",
      method: "GET",
      path: SERVER_PATH,
      operationId: "Servers_Get",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<Server> =>
          client.getServer(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_update",
      description: "Updates an existing server (long running operation).",
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "Servers_Update",
      inputSchema: updateServerInputSchema,
      handler: (input) =>
        run(updateServerInputSchema, input, async (parsed): Promise<Server> => {
          const body: ServerUpdateParameters = parsed.parameters;
          return client.updateServer(serverParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "servers_create",
      description: "Creates a new server or overwrites an existing server (long running operation).",
      method: "PUT",
      path: SERVER_PATH,
      operationId: "Servers_Create",
      inputSchema: createServerInputSchema,
      handler: (input) =>
        run(createServerInputSchema, input, async (parsed): Promise<Server> => {
          const body: ServerForCreate = parsed.server;
          return client.createServer(serverParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "replicas_list_by_server",
      description: "List all the replicas for a given server.",
      method: "GET",
      path: `${SERVER_PATH}/Replicas`,
      operationId: "Replicas_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<ServerListResult> =>
          client.listReplicas(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "configurations_list_by_server",
      description: "List all the configurations in a given server.",
      method: "GET",
      path: `${SERVER_PATH}/configurations`,
      operationId: "Configurations_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<ConfigurationListResult> =>
          client.listConfigurations(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "configurations_get",
      description: "Gets information about a configuration of a server.",
      method: "GET",
      path: `${SERVER_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_Get",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<Configuration> =>
          client.getConfiguration(childParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "configurations_create_or_update",
      description: "Updates a configuration of a server (long running operation).",
      method: "PUT",
      path: `${SERVER_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_CreateOrUpdate",
      inputSchema: configurationInputSchema,
      handler: (input) =>
        run(configurationInputSchema, input, async (parsed): Promise<Configuration> => {
          const body: Configuration = parsed.configuration;
          return client.updateConfiguration(childParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "databases_list_by_server",
      description: "List all the databases in a given server.",
      method: "GET",
      path: `${SERVER_PATH}/databases`,
      operationId: "Databases_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<DatabaseListResult> =>
          client.listDatabases(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes a database (long running operation).",
      method: "DELETE",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_Delete",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteDatabase(childParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "databases_get",
      description: "Gets information about a database.",
      method: "GET",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_Get",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<Database> =>
          client.getDatabase(childParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database (long running operation).",
      method: "PUT",
      path: `${SERVER_PATH}/databases/{databaseName}`,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseInputSchema,
      handler: (input) =>
        run(databaseInputSchema, input, async (parsed): Promise<Database> => {
          const body: Database = parsed.database;
          return client.createOrUpdateDatabase(childParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "firewall_rules_list_by_server",
      description: "List all the firewall rules in a given server.",
      method: "GET",
      path: `${SERVER_PATH}/firewallRules`,
      operationId: "FirewallRules_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<FirewallRuleListResult> =>
          client.listFirewallRules(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes a server firewall rule (long running operation).",
      method: "DELETE",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteFirewallRule(childParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "firewall_rules_get",
      description: "Gets information about a server firewall rule.",
      method: "GET",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Get",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<FirewallRule> =>
          client.getFirewallRule(childParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule (long running operation).",
      method: "PUT",
      path: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: firewallRuleInputSchema,
      handler: (input) =>
        run(firewallRuleInputSchema, input, async (parsed): Promise<FirewallRule> => {
          const body: FirewallRule = parsed.firewallRule;
          return client.createOrUpdateFirewallRule(childParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "log_files_list_by_server",
      description: "List all the log files in a given server.",
      method: "GET",
      path: `${SERVER_PATH}/logFiles`,
      operationId: "LogFiles_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<LogFileListResult> =>
          client.listLogFiles(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_restart",
      description: "Restarts a server (long running operation).",
      method: "POST",
      path: `${SERVER_PATH}/restart`,
      operationId: "Servers_Restart",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<null> => {
          await client.restartServer(serverParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "server_security_alert_policies_get",
      description: "Get a server's security alert policy.",
      method: "GET",
      path: `${SERVER_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_Get",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<ServerSecurityAlertPolicy> =>
          client.getSecurityAlertPolicy(childParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "server_security_alert_policies_create_or_update",
      description: "Creates or updates a threat detection policy (long running operation).",
      method: "PUT",
      path: `${SERVER_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: securityAlertPolicyInputSchema,
      handler: (input) =>
        run(securityAlertPolicyInputSchema, input, async (parsed): Promise<ServerSecurityAlertPolicy> => {
          const body: ServerSecurityAlertPolicy = parsed.securityAlertPolicy;
          return client.createOrUpdateSecurityAlertPolicy(childParams(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "virtual_network_rules_list_by_server",
      description: "Gets a list of virtual network rules in a server.",
      method: "GET",
      path: `${SERVER_PATH}/virtualNetworkRules`,
      operationId: "VirtualNetworkRules_ListByServer",
      inputSchema: serverInputSchema,
      handler: (input) =>
        run(serverInputSchema, input, async (parsed): Promise<VirtualNetworkRuleListResult> =>
          client.listVirtualNetworkRules(serverParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_rules_delete",
      description: "Deletes the virtual network rule with the given name (long running operation).",
      method: "DELETE",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Delete",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkRule(childParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "virtual_network_rules_get",
      description: "Gets a virtual network rule.",
      method: "GET",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Get",
      inputSchema: serverChildInputSchema,
      handler: (input) =>
        run(serverChildInputSchema, input, async (parsed): Promise<VirtualNetworkRule> =>
          client.getVirtualNetworkRule(childParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_rules_create_or_update",
      description: "Creates or updates an existing virtual network rule (long running operation).",
      method: "PUT",
      path: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      inputSchema: virtualNetworkRuleInputSchema,
      handler: (input) =>
        run(virtualNetworkRuleInputSchema, input, async (parsed): Promise<VirtualNetworkRule> => {
          const body: VirtualNetworkRule = parsed.virtualNetworkRule;
          return client.createOrUpdateVirtualNetworkRule(childParams(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
