import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Service Bus management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ServiceBus/operations";
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus";
const CHECK_NAME_AVAILABILITY_PATH = `${SUBSCRIPTION_ROOT}/CheckNameAvailability`;
const SUBSCRIPTION_NAMESPACES_PATH = `${SUBSCRIPTION_ROOT}/namespaces`;
const PREMIUM_REGIONS_PATH = `${SUBSCRIPTION_ROOT}/premiumMessagingRegions`;
const SKU_REGIONS_PATH = `${SUBSCRIPTION_ROOT}/sku/{sku}/regions`;
const RG_NAMESPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces";
const NS = `${RG_NAMESPACES_PATH}/{namespaceName}`;
const NS_AUTH = `${NS}/AuthorizationRules`;
const NS_AUTH_RULE = `${NS_AUTH}/{authorizationRuleName}`;
const NS_ALIAS = `${NS}/disasterRecoveryConfigs/{alias}`;
const NS_ALIAS_AUTH = `${NS_ALIAS}/AuthorizationRules`;
const NS_ALIAS_AUTH_RULE = `${NS_ALIAS_AUTH}/{authorizationRuleName}`;
const NS_MIGRATION = `${NS}/migrationConfigurations`;
const NS_MIGRATION_CONFIG = `${NS_MIGRATION}/{configName}`;
const NS_NETWORK_RULES = `${NS}/networkRuleSets`;
const NS_QUEUE = `${NS}/queues/{queueName}`;
const NS_QUEUE_AUTH = `${NS_QUEUE}/authorizationRules`;
const NS_QUEUE_AUTH_RULE = `${NS_QUEUE_AUTH}/{authorizationRuleName}`;
const NS_TOPIC = `${NS}/topics/{topicName}`;
const NS_TOPIC_AUTH = `${NS_TOPIC}/authorizationRules`;
const NS_TOPIC_AUTH_RULE = `${NS_TOPIC_AUTH}/{authorizationRuleName}`;
const NS_TOPIC_SUB = `${NS_TOPIC}/subscriptions/{subscriptionName}`;
const NS_TOPIC_SUB_RULE = `${NS_TOPIC_SUB}/rules/{ruleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Resource group within the Azure subscription");

const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .describe("The Service Bus namespace name");

const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The authorization rule name");

const aliasSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The Disaster Recovery configuration (alias) name");

const configNameSchema = z
  .enum(["$default"])
  .describe('The configuration name. Should always be "$default"');

const queueNameSchema = z.string().min(1).describe("The queue name");

const topicNameSchema = z.string().min(1).describe("The topic name");

const subscriptionNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The subscription name");

const ruleNameSchema = z.string().min(1).max(50).describe("The rule name");

const skuSchema = z.string().min(1).max(50).describe("The sku type, e.g. Basic, Standard or Premium");

const availabilityNameSchema = z
  .string()
  .min(1)
  .describe("The namespace name whose availability should be checked");

const skipSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe("Skip token used to continue a previously returned partial result");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of results to return");

const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body sent to the management API");

const keysBodySchema = z
  .object({
    keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("The access key to regenerate"),
    key: z.string().optional().describe("Optional replacement key value"),
  })
  .strict()
  .describe("Parameters supplied to regenerate the authorization rule keys");

const rightsBodySchema = z
  .object({
    properties: z
      .object({
        rights: z.array(z.enum(["Manage", "Send", "Listen"])).min(1),
      })
      .strict()
      .optional(),
    name: z.string().optional(),
    id: z.string().optional(),
    type: z.string().optional(),
  })
  .describe("Shared access authorization rule payload");

const subscriptionFields = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const rgFields = {
  ...subscriptionFields,
  resourceGroupName: resourceGroupNameSchema,
};

const nsFields = {
  ...rgFields,
  namespaceName: namespaceNameSchema,
};

const nsAuthFields = {
  ...nsFields,
  authorizationRuleName: authorizationRuleNameSchema,
};

const aliasFields = {
  ...nsFields,
  alias: aliasSchema,
};

const aliasAuthFields = {
  ...aliasFields,
  authorizationRuleName: authorizationRuleNameSchema,
};

const migrationFields = {
  ...nsFields,
  configName: configNameSchema,
};

const queueFields = {
  ...nsFields,
  queueName: queueNameSchema,
};

const queueAuthFields = {
  ...queueFields,
  authorizationRuleName: authorizationRuleNameSchema,
};

const topicFields = {
  ...nsFields,
  topicName: topicNameSchema,
};

const topicAuthFields = {
  ...topicFields,
  authorizationRuleName: authorizationRuleNameSchema,
};

const entitySubscriptionFields = {
  ...topicFields,
  subscriptionName: subscriptionNameSchema,
};

const ruleFields = {
  ...entitySubscriptionFields,
  ruleName: ruleNameSchema,
};

const pagingFields = {
  skip: skipSchema,
  top: topSchema,
};

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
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

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool {
  const handler = async (input: unknown): Promise<McpToolResult> => {
    let parsed: z.infer<Schema>;
    try {
      parsed = spec.schema.parse(input);
    } catch (error) {
      return errorResult(error);
    }
    try {
      return textResult(await spec.invoke(client, parsed));
    } catch (error) {
      return errorResult(error);
    }
  };
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "operations_list",
      description: "Lists all of the available ServiceBus REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      schema: z.object({ apiVersion: apiVersionSchema }).strict(),
      invoke: (c, i) => c.operationsList({ apiVersion: i.apiVersion }),
    }),
    defineTool(client, {
      name: "namespaces_check_name_availability",
      description: "Checks whether the given namespace name is available.",
      method: "POST",
      path: CHECK_NAME_AVAILABILITY_PATH,
      operationId: "Namespaces_CheckNameAvailability",
      schema: z
        .object({
          ...subscriptionFields,
          name: availabilityNameSchema,
        })
        .strict(),
      invoke: (c, i) =>
        c.namespacesCheckNameAvailability({
          subscriptionId: i.subscriptionId,
          name: i.name,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_list",
      description: "Gets all the available namespaces within the subscription.",
      method: "GET",
      path: SUBSCRIPTION_NAMESPACES_PATH,
      operationId: "Namespaces_List",
      schema: z.object(subscriptionFields).strict(),
      invoke: (c, i) => c.namespacesList({ subscriptionId: i.subscriptionId, apiVersion: i.apiVersion }),
    }),
    defineTool(client, {
      name: "premium_messaging_regions_list",
      description: "Gets the available premium messaging regions for Service Bus.",
      method: "GET",
      path: PREMIUM_REGIONS_PATH,
      operationId: "PremiumMessagingRegions_List",
      schema: z.object(subscriptionFields).strict(),
      invoke: (c, i) =>
        c.premiumMessagingRegionsList({ subscriptionId: i.subscriptionId, apiVersion: i.apiVersion }),
    }),
    defineTool(client, {
      name: "regions_list_by_sku",
      description: "Gets the available regions for a given sku.",
      method: "GET",
      path: SKU_REGIONS_PATH,
      operationId: "Regions_ListBySku",
      schema: z
        .object({
          ...subscriptionFields,
          sku: skuSchema,
        })
        .strict(),
      invoke: (c, i) =>
        c.regionsListBySku({ subscriptionId: i.subscriptionId, sku: i.sku, apiVersion: i.apiVersion }),
    }),
    defineTool(client, {
      name: "namespaces_list_by_resource_group",
      description: "Gets the available namespaces within a resource group.",
      method: "GET",
      path: RG_NAMESPACES_PATH,
      operationId: "Namespaces_ListByResourceGroup",
      schema: z.object(rgFields).strict(),
      invoke: (c, i) =>
        c.namespacesListByResourceGroup({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated resources.",
      method: "DELETE",
      path: NS,
      operationId: "Namespaces_Delete",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.namespacesDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_get",
      description: "Gets a description for the specified namespace.",
      method: "GET",
      path: NS,
      operationId: "Namespaces_Get",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.namespacesGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_update",
      description: "Updates a service namespace; the operation is idempotent.",
      method: "PATCH",
      path: NS,
      operationId: "Namespaces_Update",
      schema: z.object({ ...nsFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace; the operation is idempotent.",
      method: "PUT",
      path: NS,
      operationId: "Namespaces_CreateOrUpdate",
      schema: z.object({ ...nsFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: NS_AUTH,
      operationId: "Namespaces_ListAuthorizationRules",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.namespacesListAuthorizationRules({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: NS_AUTH_RULE,
      operationId: "Namespaces_DeleteAuthorizationRule",
      schema: z.object(nsAuthFields).strict(),
      invoke: (c, i) =>
        c.namespacesDeleteAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by rule name.",
      method: "GET",
      path: NS_AUTH_RULE,
      operationId: "Namespaces_GetAuthorizationRule",
      schema: z.object(nsAuthFields).strict(),
      invoke: (c, i) =>
        c.namespacesGetAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a namespace.",
      method: "PUT",
      path: NS_AUTH_RULE,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      schema: z.object({ ...nsAuthFields, body: rightsBodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesCreateOrUpdateAuthorizationRule(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "namespaces_list_keys",
      description: "Gets the primary and secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_AUTH_RULE}/listKeys`,
      operationId: "Namespaces_ListKeys",
      schema: z.object(nsAuthFields).strict(),
      invoke: (c, i) =>
        c.namespacesListKeys({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_AUTH_RULE}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      schema: z.object({ ...nsAuthFields, body: keysBodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesRegenerateKeys(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_list",
      description: "Gets all Alias (Disaster Recovery configurations).",
      method: "GET",
      path: `${NS}/disasterRecoveryConfigs`,
      operationId: "DisasterRecoveryConfigs_List",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsList({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_check_name_availability",
      description: "Checks whether the given alias name is available.",
      method: "POST",
      path: `${NS}/disasterRecoveryConfigs/CheckNameAvailability`,
      operationId: "DisasterRecoveryConfigs_CheckNameAvailability",
      schema: z.object({ ...nsFields, name: availabilityNameSchema }).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsCheckNameAvailability({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          name: i.name,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_delete",
      description: "Deletes an Alias (Disaster Recovery configuration).",
      method: "DELETE",
      path: NS_ALIAS,
      operationId: "DisasterRecoveryConfigs_Delete",
      schema: z.object(aliasFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_get",
      description: "Retrieves an Alias (Disaster Recovery configuration) for a namespace.",
      method: "GET",
      path: NS_ALIAS,
      operationId: "DisasterRecoveryConfigs_Get",
      schema: z.object(aliasFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_create_or_update",
      description: "Creates or updates a new Alias (Disaster Recovery configuration).",
      method: "PUT",
      path: NS_ALIAS,
      operationId: "DisasterRecoveryConfigs_CreateOrUpdate",
      schema: z.object({ ...aliasFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            alias: i.alias,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_list_authorization_rules",
      description: "Gets the authorization rules for a disaster recovery configuration.",
      method: "GET",
      path: NS_ALIAS_AUTH,
      operationId: "DisasterRecoveryConfigs_ListAuthorizationRules",
      schema: z.object(aliasFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsListAuthorizationRules({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_get_authorization_rule",
      description: "Gets an authorization rule of a disaster recovery configuration by name.",
      method: "GET",
      path: NS_ALIAS_AUTH_RULE,
      operationId: "DisasterRecoveryConfigs_GetAuthorizationRule",
      schema: z.object(aliasAuthFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsGetAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_list_keys",
      description: "Gets the primary and secondary connection strings for the alias.",
      method: "POST",
      path: `${NS_ALIAS_AUTH_RULE}/listKeys`,
      operationId: "DisasterRecoveryConfigs_ListKeys",
      schema: z.object(aliasAuthFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsListKeys({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_break_pairing",
      description: "Disables disaster recovery and stops replicating changes to the secondary namespace.",
      method: "POST",
      path: `${NS_ALIAS}/breakPairing`,
      operationId: "DisasterRecoveryConfigs_BreakPairing",
      schema: z.object(aliasFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsBreakPairing({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "disaster_recovery_configs_fail_over",
      description: "Invokes GEO DR failover and reconfigures the alias to the secondary namespace.",
      method: "POST",
      path: `${NS_ALIAS}/failover`,
      operationId: "DisasterRecoveryConfigs_FailOver",
      schema: z.object(aliasFields).strict(),
      invoke: (c, i) =>
        c.disasterRecoveryConfigsFailOver({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          alias: i.alias,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "event_hubs_list_by_namespace",
      description: "Gets all the Event Hubs in a Service Bus namespace.",
      method: "GET",
      path: `${NS}/eventhubs`,
      operationId: "EventHubs_ListByNamespace",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.eventHubsListByNamespace({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_migrate",
      description: "Migrates the given namespace to the provided namespace type.",
      method: "POST",
      path: `${NS}/migrate`,
      operationId: "Namespaces_Migrate",
      schema: z.object({ ...nsFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesMigrate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "migration_configs_list",
      description: "Gets all migration configurations of a namespace.",
      method: "GET",
      path: NS_MIGRATION,
      operationId: "MigrationConfigs_List",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.migrationConfigsList({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "migration_configs_delete",
      description: "Deletes a migration configuration.",
      method: "DELETE",
      path: NS_MIGRATION_CONFIG,
      operationId: "MigrationConfigs_Delete",
      schema: z.object(migrationFields).strict(),
      invoke: (c, i) =>
        c.migrationConfigsDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          configName: i.configName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "migration_configs_get",
      description: "Retrieves a migration configuration.",
      method: "GET",
      path: NS_MIGRATION_CONFIG,
      operationId: "MigrationConfigs_Get",
      schema: z.object(migrationFields).strict(),
      invoke: (c, i) =>
        c.migrationConfigsGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          configName: i.configName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "migration_configs_create_and_start_migration",
      description: "Creates a migration configuration and starts migration from Standard to Premium.",
      method: "PUT",
      path: NS_MIGRATION_CONFIG,
      operationId: "MigrationConfigs_CreateAndStartMigration",
      schema: z.object({ ...migrationFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.migrationConfigsCreateAndStartMigration(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            configName: i.configName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "migration_configs_revert",
      description: "Reverts a migration configuration.",
      method: "POST",
      path: `${NS_MIGRATION_CONFIG}/revert`,
      operationId: "MigrationConfigs_Revert",
      schema: z.object(migrationFields).strict(),
      invoke: (c, i) =>
        c.migrationConfigsRevert({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          configName: i.configName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "migration_configs_complete_migration",
      description: "Completes migration by pointing the connection strings to the Premium namespace.",
      method: "POST",
      path: `${NS_MIGRATION_CONFIG}/upgrade`,
      operationId: "MigrationConfigs_CompleteMigration",
      schema: z.object(migrationFields).strict(),
      invoke: (c, i) =>
        c.migrationConfigsCompleteMigration({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          configName: i.configName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_list_network_rule_sets",
      description: "Gets the list of NetworkRuleSets for a namespace.",
      method: "GET",
      path: NS_NETWORK_RULES,
      operationId: "Namespaces_ListNetworkRuleSets",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.namespacesListNetworkRuleSets({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_get_network_rule_set",
      description: "Gets the NetworkRuleSet for a namespace.",
      method: "GET",
      path: `${NS_NETWORK_RULES}/default`,
      operationId: "Namespaces_GetNetworkRuleSet",
      schema: z.object(nsFields).strict(),
      invoke: (c, i) =>
        c.namespacesGetNetworkRuleSet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "namespaces_create_or_update_network_rule_set",
      description: "Creates or updates the NetworkRuleSet for a namespace.",
      method: "PUT",
      path: `${NS_NETWORK_RULES}/default`,
      operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
      schema: z.object({ ...nsFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.namespacesCreateOrUpdateNetworkRuleSet(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "queues_list_by_namespace",
      description: "Gets the queues within a namespace.",
      method: "GET",
      path: `${NS}/queues`,
      operationId: "Queues_ListByNamespace",
      schema: z.object({ ...nsFields, ...pagingFields }).strict(),
      invoke: (c, i) =>
        c.queuesListByNamespace({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
          skip: i.skip,
          top: i.top,
        }),
    }),
    defineTool(client, {
      name: "queues_delete",
      description: "Deletes a queue from the specified namespace in a resource group.",
      method: "DELETE",
      path: NS_QUEUE,
      operationId: "Queues_Delete",
      schema: z.object(queueFields).strict(),
      invoke: (c, i) =>
        c.queuesDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_get",
      description: "Returns a description for the specified queue.",
      method: "GET",
      path: NS_QUEUE,
      operationId: "Queues_Get",
      schema: z.object(queueFields).strict(),
      invoke: (c, i) =>
        c.queuesGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_create_or_update",
      description: "Creates or updates a Service Bus queue; the operation is idempotent.",
      method: "PUT",
      path: NS_QUEUE,
      operationId: "Queues_CreateOrUpdate",
      schema: z.object({ ...queueFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.queuesCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            queueName: i.queueName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "queues_list_authorization_rules",
      description: "Gets all authorization rules for a queue.",
      method: "GET",
      path: NS_QUEUE_AUTH,
      operationId: "Queues_ListAuthorizationRules",
      schema: z.object(queueFields).strict(),
      invoke: (c, i) =>
        c.queuesListAuthorizationRules({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_delete_authorization_rule",
      description: "Deletes a queue authorization rule.",
      method: "DELETE",
      path: NS_QUEUE_AUTH_RULE,
      operationId: "Queues_DeleteAuthorizationRule",
      schema: z.object(queueAuthFields).strict(),
      invoke: (c, i) =>
        c.queuesDeleteAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_get_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name.",
      method: "GET",
      path: NS_QUEUE_AUTH_RULE,
      operationId: "Queues_GetAuthorizationRule",
      schema: z.object(queueAuthFields).strict(),
      invoke: (c, i) =>
        c.queuesGetAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a queue.",
      method: "PUT",
      path: NS_QUEUE_AUTH_RULE,
      operationId: "Queues_CreateOrUpdateAuthorizationRule",
      schema: z.object({ ...queueAuthFields, body: rightsBodySchema }).strict(),
      invoke: (c, i) =>
        c.queuesCreateOrUpdateAuthorizationRule(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            queueName: i.queueName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "queues_list_keys",
      description: "Gets the primary and secondary connection strings to the queue.",
      method: "POST",
      path: `${NS_QUEUE_AUTH_RULE}/ListKeys`,
      operationId: "Queues_ListKeys",
      schema: z.object(queueAuthFields).strict(),
      invoke: (c, i) =>
        c.queuesListKeys({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          queueName: i.queueName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "queues_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the queue.",
      method: "POST",
      path: `${NS_QUEUE_AUTH_RULE}/regenerateKeys`,
      operationId: "Queues_RegenerateKeys",
      schema: z.object({ ...queueAuthFields, body: keysBodySchema }).strict(),
      invoke: (c, i) =>
        c.queuesRegenerateKeys(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            queueName: i.queueName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "topics_list_by_namespace",
      description: "Gets all the topics in a namespace.",
      method: "GET",
      path: `${NS}/topics`,
      operationId: "Topics_ListByNamespace",
      schema: z.object({ ...nsFields, ...pagingFields }).strict(),
      invoke: (c, i) =>
        c.topicsListByNamespace({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          apiVersion: i.apiVersion,
          skip: i.skip,
          top: i.top,
        }),
    }),
    defineTool(client, {
      name: "topics_delete",
      description: "Deletes a topic from the specified namespace and resource group.",
      method: "DELETE",
      path: NS_TOPIC,
      operationId: "Topics_Delete",
      schema: z.object(topicFields).strict(),
      invoke: (c, i) =>
        c.topicsDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_get",
      description: "Returns a description for the specified topic.",
      method: "GET",
      path: NS_TOPIC,
      operationId: "Topics_Get",
      schema: z.object(topicFields).strict(),
      invoke: (c, i) =>
        c.topicsGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_create_or_update",
      description: "Creates a topic in the specified namespace.",
      method: "PUT",
      path: NS_TOPIC,
      operationId: "Topics_CreateOrUpdate",
      schema: z.object({ ...topicFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.topicsCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            topicName: i.topicName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "topics_list_authorization_rules",
      description: "Gets authorization rules for a topic.",
      method: "GET",
      path: NS_TOPIC_AUTH,
      operationId: "Topics_ListAuthorizationRules",
      schema: z.object(topicFields).strict(),
      invoke: (c, i) =>
        c.topicsListAuthorizationRules({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_delete_authorization_rule",
      description: "Deletes a topic authorization rule.",
      method: "DELETE",
      path: NS_TOPIC_AUTH_RULE,
      operationId: "Topics_DeleteAuthorizationRule",
      schema: z.object(topicAuthFields).strict(),
      invoke: (c, i) =>
        c.topicsDeleteAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_get_authorization_rule",
      description: "Returns the specified topic authorization rule.",
      method: "GET",
      path: NS_TOPIC_AUTH_RULE,
      operationId: "Topics_GetAuthorizationRule",
      schema: z.object(topicAuthFields).strict(),
      invoke: (c, i) =>
        c.topicsGetAuthorizationRule({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_create_or_update_authorization_rule",
      description: "Creates an authorization rule for the specified topic.",
      method: "PUT",
      path: NS_TOPIC_AUTH_RULE,
      operationId: "Topics_CreateOrUpdateAuthorizationRule",
      schema: z.object({ ...topicAuthFields, body: rightsBodySchema }).strict(),
      invoke: (c, i) =>
        c.topicsCreateOrUpdateAuthorizationRule(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            topicName: i.topicName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "topics_list_keys",
      description: "Gets the primary and secondary connection strings for the topic.",
      method: "POST",
      path: `${NS_TOPIC_AUTH_RULE}/ListKeys`,
      operationId: "Topics_ListKeys",
      schema: z.object(topicAuthFields).strict(),
      invoke: (c, i) =>
        c.topicsListKeys({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          authorizationRuleName: i.authorizationRuleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "topics_regenerate_keys",
      description: "Regenerates primary or secondary connection strings for the topic.",
      method: "POST",
      path: `${NS_TOPIC_AUTH_RULE}/regenerateKeys`,
      operationId: "Topics_RegenerateKeys",
      schema: z.object({ ...topicAuthFields, body: keysBodySchema }).strict(),
      invoke: (c, i) =>
        c.topicsRegenerateKeys(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            topicName: i.topicName,
            authorizationRuleName: i.authorizationRuleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "subscriptions_list_by_topic",
      description: "Lists all the subscriptions under a specified topic.",
      method: "GET",
      path: `${NS_TOPIC}/subscriptions`,
      operationId: "Subscriptions_ListByTopic",
      schema: z.object({ ...topicFields, ...pagingFields }).strict(),
      invoke: (c, i) =>
        c.subscriptionsListByTopic({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          apiVersion: i.apiVersion,
          skip: i.skip,
          top: i.top,
        }),
    }),
    defineTool(client, {
      name: "subscriptions_delete",
      description: "Deletes a subscription from the specified topic.",
      method: "DELETE",
      path: NS_TOPIC_SUB,
      operationId: "Subscriptions_Delete",
      schema: z.object(entitySubscriptionFields).strict(),
      invoke: (c, i) =>
        c.subscriptionsDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          subscriptionName: i.subscriptionName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "subscriptions_get",
      description: "Returns a subscription description for the specified topic.",
      method: "GET",
      path: NS_TOPIC_SUB,
      operationId: "Subscriptions_Get",
      schema: z.object(entitySubscriptionFields).strict(),
      invoke: (c, i) =>
        c.subscriptionsGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          subscriptionName: i.subscriptionName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "subscriptions_create_or_update",
      description: "Creates a topic subscription.",
      method: "PUT",
      path: NS_TOPIC_SUB,
      operationId: "Subscriptions_CreateOrUpdate",
      schema: z.object({ ...entitySubscriptionFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.subscriptionsCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            topicName: i.topicName,
            subscriptionName: i.subscriptionName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
    }),
    defineTool(client, {
      name: "rules_list_by_subscriptions",
      description: "Lists all the rules within a given topic subscription.",
      method: "GET",
      path: `${NS_TOPIC_SUB}/rules`,
      operationId: "Rules_ListBySubscriptions",
      schema: z.object({ ...entitySubscriptionFields, ...pagingFields }).strict(),
      invoke: (c, i) =>
        c.rulesListBySubscriptions({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          subscriptionName: i.subscriptionName,
          apiVersion: i.apiVersion,
          skip: i.skip,
          top: i.top,
        }),
    }),
    defineTool(client, {
      name: "rules_delete",
      description: "Deletes an existing rule.",
      method: "DELETE",
      path: NS_TOPIC_SUB_RULE,
      operationId: "Rules_Delete",
      schema: z.object(ruleFields).strict(),
      invoke: (c, i) =>
        c.rulesDelete({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          subscriptionName: i.subscriptionName,
          ruleName: i.ruleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "rules_get",
      description: "Retrieves the description for the specified rule.",
      method: "GET",
      path: NS_TOPIC_SUB_RULE,
      operationId: "Rules_Get",
      schema: z.object(ruleFields).strict(),
      invoke: (c, i) =>
        c.rulesGet({
          subscriptionId: i.subscriptionId,
          resourceGroupName: i.resourceGroupName,
          namespaceName: i.namespaceName,
          topicName: i.topicName,
          subscriptionName: i.subscriptionName,
          ruleName: i.ruleName,
          apiVersion: i.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "rules_create_or_update",
      description: "Creates a new rule and updates an existing rule.",
      method: "PUT",
      path: NS_TOPIC_SUB_RULE,
      operationId: "Rules_CreateOrUpdate",
      schema: z.object({ ...ruleFields, body: bodySchema }).strict(),
      invoke: (c, i) =>
        c.rulesCreateOrUpdate(
          {
            subscriptionId: i.subscriptionId,
            resourceGroupName: i.resourceGroupName,
            namespaceName: i.namespaceName,
            topicName: i.topicName,
            subscriptionName: i.subscriptionName,
            ruleName: i.ruleName,
            apiVersion: i.apiVersion,
          },
          i.body
        ),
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
