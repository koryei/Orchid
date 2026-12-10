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
  type OperationListResult,
  type PerformanceTierListResult,
  type Server,
  type ServerForCreate,
  type ServerListResult,
  type ServerUpdateParameters,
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

/** Semantic MCP server exposing every operation of the PostgreSQL RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-postgresql-2017-04-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.DBforPostgreSQL/operations";
const SUB_PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL";
const CHECK_NAME_PATH = `${SUB_PREFIX}/checkNameAvailability`;
const LOCATION_TIERS_PATH = `${SUB_PREFIX}/locations/{locationName}/performanceTiers`;
const PERFORMANCE_TIERS_PATH = `${SUB_PREFIX}/performanceTiers`;
const SERVERS_PATH = `${SUB_PREFIX}/servers`;
const GROUP_SERVERS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers";
const SERVER_PATH = `${GROUP_SERVERS_PATH}/{serverName}`;
const CONFIGURATIONS_PATH = `${SERVER_PATH}/configurations`;
const CONFIGURATION_PATH = `${CONFIGURATIONS_PATH}/{configurationName}`;
const DATABASES_PATH = `${SERVER_PATH}/databases`;
const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
const FIREWALL_RULES_PATH = `${SERVER_PATH}/firewallRules`;
const FIREWALL_RULE_PATH = `${FIREWALL_RULES_PATH}/{firewallRuleName}`;
const LOG_FILES_PATH = `${SERVER_PATH}/logFiles`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-30-preview");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");
const serverNameSchema = z.string().min(1).describe("The name of the server");
const configurationNameSchema = z.string().min(1).describe("The name of the server configuration");
const databaseNameSchema = z.string().min(1).describe("The name of the database");
const firewallRuleNameSchema = z.string().min(1).describe("The name of the server firewall rule");
const locationNameSchema = z.string().min(1).describe("The name of the location");

const skuSchema = z
  .object({
    name: z.string().optional().describe("The name of the sku, e.g. PGSQLB100"),
    tier: z.enum(["Basic", "Standard"]).optional().describe("The tier of the particular SKU"),
    capacity: z.number().int().optional().describe("The scale up/out capacity in compute units"),
    size: z.string().optional().describe("The size code"),
    family: z.string().optional().describe("The family of hardware"),
  })
  .strict();

const serverPropertiesForCreateSchema = z
  .object({
    createMode: z.enum(["Default", "PointInTimeRestore"]).describe("The mode to create a new server"),
    sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
    storageMB: z.number().int().min(1024).optional(),
    version: z.enum(["9.5", "9.6"]).optional(),
    administratorLogin: z.string().optional().describe("Required for createMode Default"),
    administratorLoginPassword: z.string().optional().describe("Required for createMode Default"),
    sourceServerId: z.string().optional().describe("Required for createMode PointInTimeRestore"),
    restorePointInTime: z.string().optional().describe("ISO8601 restore point, required for PointInTimeRestore"),
  })
  .strict();

const serverForCreateSchema = z
  .object({
    location: z.string().min(1).describe("The location the resource resides in"),
    properties: serverPropertiesForCreateSchema,
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: z.string().optional(),
        sslEnforcement: z.enum(["Enabled", "Disabled"]).optional(),
        storageMB: z.number().int().min(1024).optional(),
        version: z.enum(["9.5", "9.6"]).optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const configurationSchema = z
  .object({
    properties: z
      .object({
        value: z.string().optional().describe("Value of the configuration"),
        source: z.string().optional().describe("Source of the configuration"),
      })
      .strict()
      .optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    properties: z
      .object({
        charset: z.string().optional(),
        collation: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    properties: z
      .object({
        startIpAddress: z.string().min(1).describe("The start IP address of the firewall rule"),
        endIpAddress: z.string().min(1).describe("The end IP address of the firewall rule"),
      })
      .strict(),
  })
  .strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().min(1).describe("Resource name to verify"),
    type: z.string().optional().describe("Resource type used for verification"),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const locationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const configurationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    configurationName: configurationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const databaseScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const firewallRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    firewallRuleName: firewallRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function serverArgs(parsed: z.infer<typeof serverScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  apiVersion?: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available REST API operations from GET /providers/Microsoft.DBforPostgreSQL/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_name_availability_execute",
      description: `Check the availability of a resource name from POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "CheckNameAvailability_Execute",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          apiVersion: apiVersionSchema,
          body: nameAvailabilityRequestSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            apiVersion: apiVersionSchema,
            body: nameAvailabilityRequestSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<NameAvailability> =>
          client.checkNameAvailabilityExecute(
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
            parsed.body
          )
        );
      },
    },
    {
      name: "location_based_performance_tier_list",
      description: `List all the performance tiers at a specified location from GET ${LOCATION_TIERS_PATH}.`,
      method: "GET",
      path: LOCATION_TIERS_PATH,
      operationId: "LocationBasedPerformanceTier_List",
      inputSchema: locationScopeSchema,
      handler: (input) =>
        run(locationScopeSchema, input, async (parsed): Promise<PerformanceTierListResult> =>
          client.locationBasedPerformanceTierList({
            subscriptionId: parsed.subscriptionId,
            locationName: parsed.locationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "performance_tiers_list",
      description: `List all the performance tiers in a given subscription from GET ${PERFORMANCE_TIERS_PATH}.`,
      method: "GET",
      path: PERFORMANCE_TIERS_PATH,
      operationId: "PerformanceTiers_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<PerformanceTierListResult> =>
          client.performanceTiersList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list",
      description: `List all the servers in a given subscription from GET ${SERVERS_PATH}.`,
      method: "GET",
      path: SERVERS_PATH,
      operationId: "Servers_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<ServerListResult> =>
          client.serversList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: `List all the servers in a given resource group from GET ${GROUP_SERVERS_PATH}.`,
      method: "GET",
      path: GROUP_SERVERS_PATH,
      operationId: "Servers_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema, apiVersion: apiVersionSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<ServerListResult> =>
          client.serversListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        );
      },
    },
    {
      name: "servers_get",
      description: `Gets information about a server from GET ${SERVER_PATH}.`,
      method: "GET",
      path: SERVER_PATH,
      operationId: "Servers_Get",
      inputSchema: serverScopeSchema,
      handler: (input) => run(serverScopeSchema, input, async (parsed): Promise<Server> => client.serversGet(serverArgs(parsed))),
    },
    {
      name: "servers_create",
      description: `Creates a new server, or overwrites an existing server, from PUT ${SERVER_PATH}.`,
      method: "PUT",
      path: SERVER_PATH,
      operationId: "Servers_Create",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
          apiVersion: apiVersionSchema,
          body: serverForCreateSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            resourceGroupName: resourceGroupNameSchema,
            serverName: serverNameSchema,
            apiVersion: apiVersionSchema,
            body: serverForCreateSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<Server> =>
          client.serversCreate(serverArgs(parsed), parsed.body as ServerForCreate)
        );
      },
    },
    {
      name: "servers_update",
      description: `Updates an existing server from PATCH ${SERVER_PATH}.`,
      method: "PATCH",
      path: SERVER_PATH,
      operationId: "Servers_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
          apiVersion: apiVersionSchema,
          body: serverUpdateParametersSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            resourceGroupName: resourceGroupNameSchema,
            serverName: serverNameSchema,
            apiVersion: apiVersionSchema,
            body: serverUpdateParametersSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<Server> =>
          client.serversUpdate(serverArgs(parsed), parsed.body as ServerUpdateParameters)
        );
      },
    },
    {
      name: "servers_delete",
      description: `Deletes a server from DELETE ${SERVER_PATH}.`,
      method: "DELETE",
      path: SERVER_PATH,
      operationId: "Servers_Delete",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<void> => client.serversDelete(serverArgs(parsed))),
    },
    {
      name: "configurations_list_by_server",
      description: `List all the configurations in a given server from GET ${CONFIGURATIONS_PATH}.`,
      method: "GET",
      path: CONFIGURATIONS_PATH,
      operationId: "Configurations_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<ConfigurationListResult> =>
          client.configurationsListByServer(serverArgs(parsed))
        ),
    },
    {
      name: "configurations_get",
      description: `Gets information about a configuration of a server from GET ${CONFIGURATION_PATH}.`,
      method: "GET",
      path: CONFIGURATION_PATH,
      operationId: "Configurations_Get",
      inputSchema: configurationScopeSchema,
      handler: (input) =>
        run(configurationScopeSchema, input, async (parsed): Promise<Configuration> =>
          client.configurationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "configurations_create_or_update",
      description: `Updates a configuration of a server from PUT ${CONFIGURATION_PATH}.`,
      method: "PUT",
      path: CONFIGURATION_PATH,
      operationId: "Configurations_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
          configurationName: configurationNameSchema,
          apiVersion: apiVersionSchema,
          body: configurationSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            resourceGroupName: resourceGroupNameSchema,
            serverName: serverNameSchema,
            configurationName: configurationNameSchema,
            apiVersion: apiVersionSchema,
            body: configurationSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<Configuration> =>
          client.configurationsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              configurationName: parsed.configurationName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Configuration
          )
        );
      },
    },
    {
      name: "databases_list_by_server",
      description: `List all the databases in a given server from GET ${DATABASES_PATH}.`,
      method: "GET",
      path: DATABASES_PATH,
      operationId: "Databases_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<DatabaseListResult> =>
          client.databasesListByServer(serverArgs(parsed))
        ),
    },
    {
      name: "databases_get",
      description: `Gets information about a database from GET ${DATABASE_PATH}.`,
      method: "GET",
      path: DATABASE_PATH,
      operationId: "Databases_Get",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<Database> =>
          client.databasesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_create_or_update",
      description: `Creates a new database or updates an existing database from PUT ${DATABASE_PATH}.`,
      method: "PUT",
      path: DATABASE_PATH,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
          databaseName: databaseNameSchema,
          apiVersion: apiVersionSchema,
          body: databaseSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            resourceGroupName: resourceGroupNameSchema,
            serverName: serverNameSchema,
            databaseName: databaseNameSchema,
            apiVersion: apiVersionSchema,
            body: databaseSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<Database> =>
          client.databasesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Database
          )
        );
      },
    },
    {
      name: "databases_delete",
      description: `Deletes a database from DELETE ${DATABASE_PATH}.`,
      method: "DELETE",
      path: DATABASE_PATH,
      operationId: "Databases_Delete",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<void> =>
          client.databasesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "firewall_rules_list_by_server",
      description: `List all the firewall rules in a given server from GET ${FIREWALL_RULES_PATH}.`,
      method: "GET",
      path: FIREWALL_RULES_PATH,
      operationId: "FirewallRules_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<FirewallRuleListResult> =>
          client.firewallRulesListByServer(serverArgs(parsed))
        ),
    },
    {
      name: "firewall_rules_get",
      description: `Gets information about a server firewall rule from GET ${FIREWALL_RULE_PATH}.`,
      method: "GET",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Get",
      inputSchema: firewallRuleScopeSchema,
      handler: (input) =>
        run(firewallRuleScopeSchema, input, async (parsed): Promise<FirewallRule> =>
          client.firewallRulesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            firewallRuleName: parsed.firewallRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "firewall_rules_create_or_update",
      description: `Creates a new firewall rule or updates an existing firewall rule from PUT ${FIREWALL_RULE_PATH}.`,
      method: "PUT",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
          firewallRuleName: firewallRuleNameSchema,
          apiVersion: apiVersionSchema,
          body: firewallRuleSchema,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            subscriptionId: subscriptionIdSchema,
            resourceGroupName: resourceGroupNameSchema,
            serverName: serverNameSchema,
            firewallRuleName: firewallRuleNameSchema,
            apiVersion: apiVersionSchema,
            body: firewallRuleSchema,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<FirewallRule> =>
          client.firewallRulesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              firewallRuleName: parsed.firewallRuleName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as FirewallRule
          )
        );
      },
    },
    {
      name: "firewall_rules_delete",
      description: `Deletes a server firewall rule from DELETE ${FIREWALL_RULE_PATH}.`,
      method: "DELETE",
      path: FIREWALL_RULE_PATH,
      operationId: "FirewallRules_Delete",
      inputSchema: firewallRuleScopeSchema,
      handler: (input) =>
        run(firewallRuleScopeSchema, input, async (parsed): Promise<void> =>
          client.firewallRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            firewallRuleName: parsed.firewallRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "log_files_list_by_server",
      description: `List all the log files in a given server from GET ${LOG_FILES_PATH}.`,
      method: "GET",
      path: LOG_FILES_PATH,
      operationId: "LogFiles_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(serverScopeSchema, input, async (parsed): Promise<LogFileListResult> =>
          client.logFilesListByServer(serverArgs(parsed))
        ),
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
