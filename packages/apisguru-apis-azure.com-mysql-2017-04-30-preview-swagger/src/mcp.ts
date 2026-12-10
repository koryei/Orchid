import { z } from "zod";
import {
  MySQLManagementClient,
  type ClientOptions,
  type Configuration,
  type Database,
  type FirewallRule,
  type NameAvailabilityRequest,
  type ServerForCreate,
  type ServerUpdateParameters,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const configurationName = z.string().min(1).describe("The name of the server configuration.");
const databaseName = z.string().min(1).describe("The name of the database.");
const firewallRuleName = z.string().min(1).describe("The name of the server firewall rule.");
const locationName = z.string().min(1).describe("The name of the Azure location, e.g. WestUS.");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).optional().describe("The scale up/out capacity in compute units."),
    family: z.string().optional().describe("The family of hardware."),
    name: z.string().optional().describe("The name of the sku, e.g. MYSQLS3M100."),
    size: z.string().optional().describe("The size code interpreted by the resource."),
    tier: z.enum(["Basic", "Standard"]).optional().describe("The tier of the sku."),
  })
  .strict();

const sslEnforcementSchema = z.enum(["Enabled", "Disabled"]).describe("Enable ssl enforcement or not.");
const serverVersionSchema = z.enum(["5.6", "5.7"]).describe("The version of the MySQL server.");

const serverPropertiesForCreateSchema = z
  .object({
    createMode: z.enum(["Default", "PointInTimeRestore"]).describe("The mode to create a new server."),
    sslEnforcement: sslEnforcementSchema.optional(),
    storageMB: z.number().int().min(1024).optional().describe("The maximum storage allowed for a server."),
    version: serverVersionSchema.optional(),
    administratorLogin: z.string().optional().describe("The administrator login name, required for Default mode."),
    administratorLoginPassword: z
      .string()
      .optional()
      .describe("The administrator login password, required for Default mode."),
    restorePointInTime: z
      .string()
      .optional()
      .describe("Restore point creation time (ISO8601), required for PointInTimeRestore mode."),
    sourceServerId: z.string().optional().describe("The source server id to restore from."),
  })
  .strict();

const serverForCreateSchema = z
  .object({
    location: z.string().min(1).describe("The location the resource resides in."),
    properties: serverPropertiesForCreateSchema,
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Application-specific metadata as key-value pairs."),
  })
  .strict();

const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: z.string().optional().describe("The administrator login password."),
        sslEnforcement: sslEnforcementSchema.optional(),
        storageMB: z.number().int().min(1024).optional().describe("The max storage allowed for a server."),
        version: serverVersionSchema.optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().min(1).describe("Resource name to verify."),
    type: z.string().optional().describe("Resource type used for verification."),
  })
  .strict();

const configurationSchema = z
  .object({
    properties: z
      .object({
        source: z.string().optional().describe("Source of the configuration."),
        value: z.string().optional().describe("Value of the configuration."),
      })
      .strict()
      .optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    properties: z
      .object({
        charset: z.string().optional().describe("The charset of the database."),
        collation: z.string().optional().describe("The collation of the database."),
      })
      .strict()
      .optional(),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    properties: z
      .object({
        startIpAddress: z.string().min(1).describe("The start IP address of the firewall rule, IPv4 format."),
        endIpAddress: z.string().min(1).describe("The end IP address of the firewall rule, IPv4 format."),
      })
      .strict(),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const CheckNameAvailabilityInput = z.object({ subscriptionId, body: nameAvailabilityRequestSchema }).strict();
export const LocationBasedPerformanceTierListInput = z.object({ subscriptionId, locationName }).strict();
export const PerformanceTiersListInput = z.object({ subscriptionId }).strict();
export const ServersListInput = z.object({ subscriptionId }).strict();
export const ServersListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ServersDeleteInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ServersGetInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ServersUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, body: serverUpdateParametersSchema })
  .strict();
export const ServersCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, body: serverForCreateSchema })
  .strict();
export const ConfigurationsListByServerInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ConfigurationsGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, configurationName })
  .strict();
export const ConfigurationsCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, configurationName, body: configurationSchema })
  .strict();
export const DatabasesListByServerInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const DatabasesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();
export const DatabasesGetInput = z.object({ subscriptionId, resourceGroupName, serverName, databaseName }).strict();
export const DatabasesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, body: databaseSchema })
  .strict();
export const FirewallRulesListByServerInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const FirewallRulesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName })
  .strict();
export const FirewallRulesGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName })
  .strict();
export const FirewallRulesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName, body: firewallRuleSchema })
  .strict();
export const LogFilesListByServerInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MySQLManagementClient(options);
  return [
    {
      name: "mysql_operations_list",
      description: "Lists all of the available Azure MySQL REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.DBforMySQL/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "mysql_check_name_availability",
      description: "Checks the availability of a resource name for Azure MySQL.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability",
      operationId: "CheckNameAvailability_Execute",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability({
          subscriptionId: parsed.subscriptionId,
          body: parsed.body as NameAvailabilityRequest,
        });
      },
    },
    {
      name: "mysql_location_based_performance_tier_list",
      description: "Lists all the performance tiers at a specified location in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
      operationId: "LocationBasedPerformanceTier_List",
      inputSchema: LocationBasedPerformanceTierListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LocationBasedPerformanceTierListInput.parse(input);
        return client.listLocationPerformanceTiers(parsed);
      },
    },
    {
      name: "mysql_performance_tiers_list",
      description: "Lists all the performance tiers in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/performanceTiers",
      operationId: "PerformanceTiers_List",
      inputSchema: PerformanceTiersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PerformanceTiersListInput.parse(input);
        return client.listPerformanceTiers(parsed);
      },
    },
    {
      name: "mysql_servers_list",
      description: "Lists all the MySQL servers in a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers",
      operationId: "Servers_List",
      inputSchema: ServersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersListInput.parse(input);
        return client.listServers(parsed);
      },
    },
    {
      name: "mysql_servers_list_by_resource_group",
      description: "Lists all the MySQL servers in a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: ServersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersListByResourceGroupInput.parse(input);
        return client.listServersByResourceGroup(parsed);
      },
    },
    {
      name: "mysql_servers_delete",
      description: "Deletes a MySQL server.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
      operationId: "Servers_Delete",
      inputSchema: ServersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersDeleteInput.parse(input);
        await client.deleteServer(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_servers_get",
      description: "Gets information about a MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
      operationId: "Servers_Get",
      inputSchema: ServersGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersGetInput.parse(input);
        return client.getServer(parsed);
      },
    },
    {
      name: "mysql_servers_update",
      description: "Updates an existing MySQL server with the supplied partial properties.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
      operationId: "Servers_Update",
      inputSchema: ServersUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersUpdateInput.parse(input);
        return client.updateServer({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serverName: parsed.serverName,
          body: parsed.body as ServerUpdateParameters,
        });
      },
    },
    {
      name: "mysql_servers_create_or_update",
      description: "Creates a new MySQL server or updates an existing one, overwriting its definition.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
      operationId: "Servers_CreateOrUpdate",
      inputSchema: ServersCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersCreateOrUpdateInput.parse(input);
        return client.createOrUpdateServer({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serverName: parsed.serverName,
          body: parsed.body as ServerForCreate,
        });
      },
    },
    {
      name: "mysql_configurations_list_by_server",
      description: "Lists all the configurations in a given MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations",
      operationId: "Configurations_ListByServer",
      inputSchema: ConfigurationsListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsListByServerInput.parse(input);
        return client.listConfigurations(parsed);
      },
    },
    {
      name: "mysql_configurations_get",
      description: "Gets information about a configuration of a MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}",
      operationId: "Configurations_Get",
      inputSchema: ConfigurationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsGetInput.parse(input);
        return client.getConfiguration(parsed);
      },
    },
    {
      name: "mysql_configurations_create_or_update",
      description: "Updates a configuration of a MySQL server.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}",
      operationId: "Configurations_CreateOrUpdate",
      inputSchema: ConfigurationsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateConfiguration({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serverName: parsed.serverName,
          configurationName: parsed.configurationName,
          body: parsed.body as Configuration,
        });
      },
    },
    {
      name: "mysql_databases_list_by_server",
      description: "Lists all the databases in a given MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases",
      operationId: "Databases_ListByServer",
      inputSchema: DatabasesListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesListByServerInput.parse(input);
        return client.listDatabases(parsed);
      },
    },
    {
      name: "mysql_databases_delete",
      description: "Deletes a database from a MySQL server.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_Delete",
      inputSchema: DatabasesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesDeleteInput.parse(input);
        await client.deleteDatabase(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_databases_get",
      description: "Gets information about a database of a MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_Get",
      inputSchema: DatabasesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesGetInput.parse(input);
        return client.getDatabase(parsed);
      },
    },
    {
      name: "mysql_databases_create_or_update",
      description: "Creates a new database or updates an existing database on a MySQL server.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_CreateOrUpdate",
      inputSchema: DatabasesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateDatabase({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serverName: parsed.serverName,
          databaseName: parsed.databaseName,
          body: parsed.body as Database,
        });
      },
    },
    {
      name: "mysql_firewall_rules_list_by_server",
      description: "Lists all the firewall rules in a given MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules",
      operationId: "FirewallRules_ListByServer",
      inputSchema: FirewallRulesListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesListByServerInput.parse(input);
        return client.listFirewallRules(parsed);
      },
    },
    {
      name: "mysql_firewall_rules_delete",
      description: "Deletes a MySQL server firewall rule.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
      operationId: "FirewallRules_Delete",
      inputSchema: FirewallRulesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesDeleteInput.parse(input);
        await client.deleteFirewallRule(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_firewall_rules_get",
      description: "Gets information about a MySQL server firewall rule.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
      operationId: "FirewallRules_Get",
      inputSchema: FirewallRulesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesGetInput.parse(input);
        return client.getFirewallRule(parsed);
      },
    },
    {
      name: "mysql_firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule on a MySQL server.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: FirewallRulesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateFirewallRule({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serverName: parsed.serverName,
          firewallRuleName: parsed.firewallRuleName,
          body: parsed.body as FirewallRule,
        });
      },
    },
    {
      name: "mysql_log_files_list_by_server",
      description: "Lists all the log files in a given MySQL server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/logFiles",
      operationId: "LogFiles_ListByServer",
      inputSchema: LogFilesListByServerInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LogFilesListByServerInput.parse(input);
        return client.listLogFiles(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
