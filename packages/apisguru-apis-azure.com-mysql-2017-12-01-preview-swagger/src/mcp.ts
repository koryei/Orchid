import { z } from "zod";
import { MySqlManagementClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");
const configurationName = z.string().min(1).describe("The name of the server configuration.");
const databaseName = z.string().min(1).describe("The name of the database.");
const firewallRuleName = z.string().min(1).describe("The name of the server firewall rule.");
const virtualNetworkRuleName = z.string().min(1).describe("The name of the virtual network rule.");
const securityAlertPolicyName = z
  .enum(["Default"])
  .describe("The name of the security alert policy.");
const locationName = z.string().min(1).describe("The name of the location, for example WestUS.");

const sslEnforcement = z.enum(["Enabled", "Disabled"]).describe("Enable SSL enforcement when connecting.");
const serverVersion = z.enum(["5.6", "5.7", "8.0"]).describe("The version of the server.");

const storageProfileSchema = z
  .object({
    backupRetentionDays: z.number().int().optional().describe("Backup retention days for the server."),
    geoRedundantBackup: z.enum(["Enabled", "Disabled"]).optional().describe("Enable geo-redundant backup."),
    storageAutogrow: z.enum(["Enabled", "Disabled"]).optional().describe("Enable storage auto grow."),
    storageMB: z.number().int().nonnegative().optional().describe("Max storage allowed for a server."),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().nonnegative().optional().describe("The scale up/out capacity."),
    family: z.string().optional().describe("The family of hardware."),
    name: z.string().optional().describe("The name of the sku, e.g. B_Gen4_1."),
    size: z.string().optional().describe("The size code."),
    tier: z.enum(["Basic", "GeneralPurpose", "MemoryOptimized"]).optional().describe("The sku tier."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Application-specific metadata as key-value pairs.");

const serverPropertiesForCreate = z
  .object({
    createMode: z
      .enum(["Default", "PointInTimeRestore", "GeoRestore", "Replica"])
      .describe("The mode used to create the server."),
    administratorLogin: z.string().min(1).optional().describe("The administrator login name."),
    administratorLoginPassword: z.string().min(1).optional().describe("The administrator login password."),
    sourceServerId: z.string().min(1).optional().describe("The source or master server id."),
    restorePointInTime: z.string().min(1).optional().describe("The restore point in time (ISO8601)."),
    sslEnforcement: sslEnforcement.optional(),
    storageProfile: storageProfileSchema.optional(),
    version: serverVersion.optional(),
  })
  .strict();

const serverForCreateSchema = z
  .object({
    location: z.string().min(1).describe("The location the resource resides in."),
    properties: serverPropertiesForCreate,
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const serverUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        administratorLoginPassword: z.string().min(1).optional().describe("The administrator password."),
        replicationRole: z.string().optional().describe("The replication role of the server."),
        sslEnforcement: sslEnforcement.optional(),
        storageProfile: storageProfileSchema.optional(),
        version: serverVersion.optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const nameAvailabilityRequestSchema = z
  .object({
    name: z.string().min(1).describe("Resource name to verify."),
    type: z.string().optional().describe("Resource type used for verification."),
  })
  .strict();

const serverAdministratorResourceSchema = z
  .object({
    properties: z
      .object({
        administratorType: z.literal("ActiveDirectory").describe("The type of administrator."),
        login: z.string().min(1).describe("The server administrator login value."),
        sid: z.string().min(1).describe("The server administrator secure id."),
        tenantId: z.string().min(1).describe("The server Active Directory tenant id."),
      })
      .strict()
      .optional(),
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
        endIpAddress: z.string().min(1).describe("The end IP address of the firewall rule."),
        startIpAddress: z.string().min(1).describe("The start IP address of the firewall rule."),
      })
      .strict()
      .describe("The properties of a server firewall rule."),
  })
  .strict();

const serverSecurityAlertPolicySchema = z
  .object({
    properties: z
      .object({
        disabledAlerts: z.array(z.string()).optional().describe("Alerts that are disabled."),
        emailAccountAdmins: z.boolean().optional().describe("Send the alert to account administrators."),
        emailAddresses: z.array(z.string()).optional().describe("E-mail addresses receiving the alert."),
        retentionDays: z.number().int().optional().describe("Days to keep the threat detection logs."),
        state: z.enum(["Enabled", "Disabled"]).describe("Whether the policy is enabled or disabled."),
        storageAccountAccessKey: z.string().optional().describe("Storage account identifier key."),
        storageEndpoint: z.string().optional().describe("Blob storage endpoint for audit logs."),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualNetworkRuleSchema = z
  .object({
    properties: z
      .object({
        ignoreMissingVnetServiceEndpoint: z
          .boolean()
          .optional()
          .describe("Create the rule before the vnet service endpoint is enabled."),
        virtualNetworkSubnetId: z.string().min(1).describe("The ARM resource id of the subnet."),
      })
      .strict()
      .optional(),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const CheckNameAvailabilityInput = z
  .object({ subscriptionId, body: nameAvailabilityRequestSchema })
  .strict();
export const PerformanceTiersListInput = z.object({ subscriptionId, locationName }).strict();
export const ServersListInput = z.object({ subscriptionId }).strict();
export const ServersListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ServersGetInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ServersCreateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, body: serverForCreateSchema })
  .strict();
export const ServersUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, body: serverUpdateParametersSchema })
  .strict();
export const ServersDeleteInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ServersRestartInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ServerAdministratorsGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict();
export const ServerAdministratorsCreateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    body: serverAdministratorResourceSchema,
  })
  .strict();
export const ServerAdministratorsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict();
export const ServerAdministratorsListInput = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict();
export const ConfigurationsListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ConfigurationsGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, configurationName })
  .strict();
export const ConfigurationsCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, configurationName, body: configurationSchema })
  .strict();
export const DatabasesListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const DatabasesGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();
export const DatabasesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, body: databaseSchema })
  .strict();
export const DatabasesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();
export const FirewallRulesListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const FirewallRulesGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName })
  .strict();
export const FirewallRulesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName, body: firewallRuleSchema })
  .strict();
export const FirewallRulesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName, firewallRuleName })
  .strict();
export const LogFilesListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const ReplicasListInput = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
export const SecurityAlertPoliciesGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, securityAlertPolicyName })
  .strict();
export const SecurityAlertPoliciesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    securityAlertPolicyName,
    body: serverSecurityAlertPolicySchema,
  })
  .strict();
export const VirtualNetworkRulesListInput = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict();
export const VirtualNetworkRulesGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName, virtualNetworkRuleName })
  .strict();
export const VirtualNetworkRulesCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    virtualNetworkRuleName,
    body: virtualNetworkRuleSchema,
  })
  .strict();
export const VirtualNetworkRulesDeleteInput = z
  .object({ subscriptionId, resourceGroupName, serverName, virtualNetworkRuleName })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SERVERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MySqlManagementClient(options);
  return [
    {
      name: "mysql_operations_list",
      description: "Lists all of the available REST API operations of Microsoft.DBforMySQL.",
      method: "GET",
      path: "/providers/Microsoft.DBforMySQL/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.operationsList();
      },
    },
    {
      name: "mysql_check_name_availability",
      description: "Checks the availability of a resource name before creating it.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability",
      operationId: "CheckNameAvailability_Execute",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "mysql_performance_tiers_list",
      description: "Lists all the performance tiers at a specified location in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
      operationId: "LocationBasedPerformanceTier_List",
      inputSchema: PerformanceTiersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = PerformanceTiersListInput.parse(input);
        return client.performanceTiersList(parsed);
      },
    },
    {
      name: "mysql_servers_list",
      description: "Lists all the MySQL servers in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers",
      operationId: "Servers_List",
      inputSchema: ServersListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersListInput.parse(input);
        return client.serversList(parsed);
      },
    },
    {
      name: "mysql_servers_list_by_resource_group",
      description: "Lists all the MySQL servers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: ServersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersListByResourceGroupInput.parse(input);
        return client.serversListByResourceGroup(parsed);
      },
    },
    {
      name: "mysql_servers_get",
      description: "Gets information about a server.",
      method: "GET",
      path: SERVERS_PATH,
      operationId: "Servers_Get",
      inputSchema: ServersGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersGetInput.parse(input);
        return client.serversGet(parsed);
      },
    },
    {
      name: "mysql_servers_create",
      description: "Creates a new server or updates an existing server.",
      method: "PUT",
      path: SERVERS_PATH,
      operationId: "Servers_Create",
      inputSchema: ServersCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersCreateInput.parse(input);
        return client.serversCreate(parsed);
      },
    },
    {
      name: "mysql_servers_update",
      description: "Updates an existing server with one to many changed properties.",
      method: "PATCH",
      path: SERVERS_PATH,
      operationId: "Servers_Update",
      inputSchema: ServersUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersUpdateInput.parse(input);
        return client.serversUpdate(parsed);
      },
    },
    {
      name: "mysql_servers_delete",
      description: "Deletes a server.",
      method: "DELETE",
      path: SERVERS_PATH,
      operationId: "Servers_Delete",
      inputSchema: ServersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersDeleteInput.parse(input);
        await client.serversDelete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_servers_restart",
      description: "Restarts a server.",
      method: "POST",
      path: `${SERVERS_PATH}/restart`,
      operationId: "Servers_Restart",
      inputSchema: ServersRestartInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServersRestartInput.parse(input);
        await client.serversRestart(parsed);
        return { restarted: true };
      },
    },
    {
      name: "mysql_administrators_get",
      description: "Gets information about an AAD server administrator.",
      method: "GET",
      path: `${SERVERS_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_Get",
      inputSchema: ServerAdministratorsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAdministratorsGetInput.parse(input);
        return client.serverAdministratorsGet(parsed);
      },
    },
    {
      name: "mysql_administrators_create_or_update",
      description: "Creates or updates the active directory administrator on an existing server.",
      method: "PUT",
      path: `${SERVERS_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_CreateOrUpdate",
      inputSchema: ServerAdministratorsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAdministratorsCreateInput.parse(input);
        return client.serverAdministratorsCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_administrators_delete",
      description: "Deletes the AAD administrator of a server.",
      method: "DELETE",
      path: `${SERVERS_PATH}/Administrators/activeDirectory`,
      operationId: "ServerAdministrators_Delete",
      inputSchema: ServerAdministratorsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAdministratorsDeleteInput.parse(input);
        await client.serverAdministratorsDelete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_administrators_list_by_server",
      description: "Returns a list of server administrators.",
      method: "GET",
      path: `${SERVERS_PATH}/administrators`,
      operationId: "ServerAdministrators_ListByServer",
      inputSchema: ServerAdministratorsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAdministratorsListInput.parse(input);
        return client.serverAdministratorsListByServer(parsed);
      },
    },
    {
      name: "mysql_configurations_list_by_server",
      description: "Lists all the configurations in a given server.",
      method: "GET",
      path: `${SERVERS_PATH}/configurations`,
      operationId: "Configurations_ListByServer",
      inputSchema: ConfigurationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsListInput.parse(input);
        return client.configurationsListByServer(parsed);
      },
    },
    {
      name: "mysql_configurations_get",
      description: "Gets information about a configuration of a server.",
      method: "GET",
      path: `${SERVERS_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_Get",
      inputSchema: ConfigurationsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsGetInput.parse(input);
        return client.configurationsGet(parsed);
      },
    },
    {
      name: "mysql_configurations_create_or_update",
      description: "Updates a configuration of a server.",
      method: "PUT",
      path: `${SERVERS_PATH}/configurations/{configurationName}`,
      operationId: "Configurations_CreateOrUpdate",
      inputSchema: ConfigurationsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConfigurationsCreateOrUpdateInput.parse(input);
        return client.configurationsCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_databases_list_by_server",
      description: "Lists all the databases in a given server.",
      method: "GET",
      path: `${SERVERS_PATH}/databases`,
      operationId: "Databases_ListByServer",
      inputSchema: DatabasesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesListInput.parse(input);
        return client.databasesListByServer(parsed);
      },
    },
    {
      name: "mysql_databases_get",
      description: "Gets information about a database.",
      method: "GET",
      path: `${SERVERS_PATH}/databases/{databaseName}`,
      operationId: "Databases_Get",
      inputSchema: DatabasesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesGetInput.parse(input);
        return client.databasesGet(parsed);
      },
    },
    {
      name: "mysql_databases_create_or_update",
      description: "Creates a new database or updates an existing database.",
      method: "PUT",
      path: `${SERVERS_PATH}/databases/{databaseName}`,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: DatabasesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesCreateOrUpdateInput.parse(input);
        return client.databasesCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_databases_delete",
      description: "Deletes a database.",
      method: "DELETE",
      path: `${SERVERS_PATH}/databases/{databaseName}`,
      operationId: "Databases_Delete",
      inputSchema: DatabasesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DatabasesDeleteInput.parse(input);
        await client.databasesDelete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_firewall_rules_list_by_server",
      description: "Lists all the firewall rules in a given server.",
      method: "GET",
      path: `${SERVERS_PATH}/firewallRules`,
      operationId: "FirewallRules_ListByServer",
      inputSchema: FirewallRulesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesListInput.parse(input);
        return client.firewallRulesListByServer(parsed);
      },
    },
    {
      name: "mysql_firewall_rules_get",
      description: "Gets information about a server firewall rule.",
      method: "GET",
      path: `${SERVERS_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Get",
      inputSchema: FirewallRulesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesGetInput.parse(input);
        return client.firewallRulesGet(parsed);
      },
    },
    {
      name: "mysql_firewall_rules_create_or_update",
      description: "Creates a new firewall rule or updates an existing firewall rule.",
      method: "PUT",
      path: `${SERVERS_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: FirewallRulesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesCreateOrUpdateInput.parse(input);
        return client.firewallRulesCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_firewall_rules_delete",
      description: "Deletes a server firewall rule.",
      method: "DELETE",
      path: `${SERVERS_PATH}/firewallRules/{firewallRuleName}`,
      operationId: "FirewallRules_Delete",
      inputSchema: FirewallRulesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = FirewallRulesDeleteInput.parse(input);
        await client.firewallRulesDelete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "mysql_log_files_list_by_server",
      description: "Lists all the log files in a given server.",
      method: "GET",
      path: `${SERVERS_PATH}/logFiles`,
      operationId: "LogFiles_ListByServer",
      inputSchema: LogFilesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LogFilesListInput.parse(input);
        return client.logFilesListByServer(parsed);
      },
    },
    {
      name: "mysql_replicas_list_by_server",
      description: "Lists all the replicas for a given server.",
      method: "GET",
      path: `${SERVERS_PATH}/replicas`,
      operationId: "Replicas_ListByServer",
      inputSchema: ReplicasListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ReplicasListInput.parse(input);
        return client.replicasListByServer(parsed);
      },
    },
    {
      name: "mysql_security_alert_policies_get",
      description: "Gets a server's security alert policy.",
      method: "GET",
      path: `${SERVERS_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_Get",
      inputSchema: SecurityAlertPoliciesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityAlertPoliciesGetInput.parse(input);
        return client.serverSecurityAlertPoliciesGet(parsed);
      },
    },
    {
      name: "mysql_security_alert_policies_create_or_update",
      description: "Creates or updates a threat detection policy.",
      method: "PUT",
      path: `${SERVERS_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
      operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
      inputSchema: SecurityAlertPoliciesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SecurityAlertPoliciesCreateOrUpdateInput.parse(input);
        return client.serverSecurityAlertPoliciesCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_virtual_network_rules_list_by_server",
      description: "Gets a list of virtual network rules in a server.",
      method: "GET",
      path: `${SERVERS_PATH}/virtualNetworkRules`,
      operationId: "VirtualNetworkRules_ListByServer",
      inputSchema: VirtualNetworkRulesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkRulesListInput.parse(input);
        return client.virtualNetworkRulesListByServer(parsed);
      },
    },
    {
      name: "mysql_virtual_network_rules_get",
      description: "Gets a virtual network rule.",
      method: "GET",
      path: `${SERVERS_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Get",
      inputSchema: VirtualNetworkRulesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkRulesGetInput.parse(input);
        return client.virtualNetworkRulesGet(parsed);
      },
    },
    {
      name: "mysql_virtual_network_rules_create_or_update",
      description: "Creates or updates an existing virtual network rule.",
      method: "PUT",
      path: `${SERVERS_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      inputSchema: VirtualNetworkRulesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkRulesCreateOrUpdateInput.parse(input);
        return client.virtualNetworkRulesCreateOrUpdate(parsed);
      },
    },
    {
      name: "mysql_virtual_network_rules_delete",
      description: "Deletes the virtual network rule with the given name.",
      method: "DELETE",
      path: `${SERVERS_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Delete",
      inputSchema: VirtualNetworkRulesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkRulesDeleteInput.parse(input);
        await client.virtualNetworkRulesDelete(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
