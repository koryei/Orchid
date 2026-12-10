import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationRule,
  type AuthorizationRuleKeys,
  type AuthorizationRuleListResult,
  type CheckNameAvailability,
  type CheckNameAvailabilityResult,
  type HybridConnection,
  type HybridConnectionListResult,
  type OperationListResult,
  type RegenerateKeysParameters,
  type RelayNamespace,
  type RelayNamespaceListResult,
  type RelayNamespaceUpdateParameter,
  type WcfRelay,
  type WcfRelaysListResult,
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

/** Semantic MCP server exposing every operation of the Azure Relay Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-relay-2016-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const NS_BASE = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}`;
const HC_BASE = `${NS_BASE}/HybridConnections/{hybridConnectionName}`;
const WR_BASE = `${NS_BASE}/WcfRelays/{relayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-07-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the Resource group within the Azure subscription");

const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .describe("The Namespace Name");

const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The authorizationRule name");

const hybridConnectionNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The hybrid connection name");

const relayNameSchema = z.string().min(1).max(50).describe("The relay name");

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .describe("The rights associated with the rule");

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const skuSchema = z
  .object({
    name: z.literal("Standard").describe("Name of this Sku"),
    tier: z.literal("Standard").describe("The tier of this particular SKU"),
  })
  .strict();

const namespacePropertiesSchema = z
  .object({
    createdAt: z.string().optional(),
    updatedAt: z.string().optional(),
    metricId: z.string().optional(),
    provisioningState: z.string().optional(),
    serviceBusEndpoint: z.string().optional(),
  })
  .strict()
  .optional();

const relayNamespaceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema,
    sku: skuSchema.optional(),
    properties: namespacePropertiesSchema,
  })
  .strict();

const relayNamespaceUpdateSchema = z
  .object({
    tags: tagsSchema,
    sku: skuSchema.optional(),
  })
  .strict();

const authorizationRuleSchema = z
  .object({
    properties: z.object({ rights: rightsSchema }).strict(),
  })
  .strict();

const keysSchema = z
  .object({
    policyKey: z.enum(["PrimaryKey", "SecondaryKey"]).optional().describe("Key that needs to be regenerated"),
  })
  .strict();

const hybridConnectionSchema = z
  .object({
    properties: z
      .object({
        requiresClientAuthorization: z.boolean().optional(),
        userMetadata: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const wcfRelaySchema = z
  .object({
    properties: z
      .object({
        relayType: z.enum(["NetTcp", "Http"]).optional(),
        requiresClientAuthorization: z.boolean().optional(),
        requiresTransportSecurity: z.boolean().optional(),
        userMetadata: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z
      .string()
      .min(6)
      .max(50)
      .optional()
      .describe("The name to check namespace name availability"),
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

const namespaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    namespace: relayNamespaceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceUpdateBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: relayNamespaceUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    authorizationRule: authorizationRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: keysSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hybridSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    hybridConnectionName: hybridConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hybridBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    hybridConnectionName: hybridConnectionNameSchema,
    hybridConnection: hybridConnectionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hybridRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    hybridConnectionName: hybridConnectionNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hybridRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    hybridConnectionName: hybridConnectionNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    authorizationRule: authorizationRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hybridRuleKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    hybridConnectionName: hybridConnectionNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: keysSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const wcfSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    relayName: relayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const wcfBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    relayName: relayNameSchema,
    relay: wcfRelaySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const wcfRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    relayName: relayNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const wcfRuleBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    relayName: relayNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    authorizationRule: authorizationRuleSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const wcfRuleKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    relayName: relayNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: keysSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function ns(parsed: { resourceGroupName: string; namespaceName: string }): {
  resourceGroupName: string;
  namespaceName: string;
} {
  return { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Relay REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Relay/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: "Check the give namespace name availability.",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Relay/CheckNameAvailability`,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailability = { name: parsed.name ?? "" };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_list",
      description: "Lists all the available namespaces within the subscription irrespective of the resourceGroups.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Relay/Namespaces`,
      operationId: "Namespaces_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<RelayNamespaceListResult> =>
          client.listNamespaces({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Lists all the available namespaces within the ResourceGroup.",
      method: "GET",
      path: `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/Namespaces`,
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<RelayNamespaceListResult> =>
          client.listNamespacesByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated resources under the namespace.",
      method: "DELETE",
      path: NS_BASE,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespace(ns(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "namespaces_get",
      description: "Returns the description for the specified namespace.",
      method: "GET",
      path: NS_BASE,
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<RelayNamespace> =>
          client.getNamespace(ns(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_update",
      description: "Creates or updates a namespace. This operation is idempotent.",
      method: "PATCH",
      path: NS_BASE,
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateBodySchema,
      handler: (input) =>
        run(namespaceUpdateBodySchema, input, async (parsed): Promise<RelayNamespace> => {
          const body: RelayNamespaceUpdateParameter = parsed.parameters;
          return client.updateNamespace(ns(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_create_or_update",
      description: "Create Azure Relay namespace.",
      method: "PUT",
      path: NS_BASE,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceBodySchema,
      handler: (input) =>
        run(namespaceBodySchema, input, async (parsed): Promise<RelayNamespace> => {
          const body: RelayNamespace = parsed.namespace;
          return client.createOrUpdateNamespace(ns(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: "Authorization rules for a namespace.",
      method: "GET",
      path: `${NS_BASE}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.listNamespaceAuthorizationRules(ns(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list_post_authorization_rules",
      description: "Authorization rules for a namespace (POST variant).",
      method: "POST",
      path: `${NS_BASE}/AuthorizationRules`,
      operationId: "Namespaces_ListPostAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.postNamespaceAuthorizationRules(ns(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespaceAuthorizationRule(parsed, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: "Authorization rule for a namespace by name.",
      method: "GET",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.getNamespaceAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_post_authorization_rule",
      description: "Authorization rule for a namespace by name (POST variant).",
      method: "POST",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_PostAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.postNamespaceAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a namespace.",
      method: "PUT",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleBodySchema,
      handler: (input) =>
        run(namespaceRuleBodySchema, input, async (parsed): Promise<AuthorizationRule> => {
          const body: AuthorizationRule = parsed.authorizationRule;
          return client.createOrUpdateNamespaceAuthorizationRule(parsed, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "namespaces_list_keys",
      description: "Primary and secondary connection strings to the namespace.",
      method: "POST",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<AuthorizationRuleKeys> =>
          client.listNamespaceKeys(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the namespace.",
      method: "POST",
      path: `${NS_BASE}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: namespaceRuleKeysSchema,
      handler: (input) =>
        run(namespaceRuleKeysSchema, input, async (parsed): Promise<AuthorizationRuleKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateNamespaceKeys(parsed, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "hybrid_connections_list_by_namespace",
      description: "Lists the HybridConnection within the namespace.",
      method: "GET",
      path: `${NS_BASE}/HybridConnections`,
      operationId: "HybridConnections_ListByNamespace",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<HybridConnectionListResult> =>
          client.listHybridConnections(ns(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_delete",
      description: "Deletes a HybridConnection.",
      method: "DELETE",
      path: HC_BASE,
      operationId: "HybridConnections_Delete",
      inputSchema: hybridSchema,
      handler: (input) =>
        run(hybridSchema, input, async (parsed): Promise<null> => {
          await client.deleteHybridConnection(parsed, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "hybrid_connections_get",
      description: "Returns the description for the specified HybridConnection.",
      method: "GET",
      path: HC_BASE,
      operationId: "HybridConnections_Get",
      inputSchema: hybridSchema,
      handler: (input) =>
        run(hybridSchema, input, async (parsed): Promise<HybridConnection> =>
          client.getHybridConnection(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_create_or_update",
      description: "Creates or updates a service HybridConnection. This operation is idempotent.",
      method: "PUT",
      path: HC_BASE,
      operationId: "HybridConnections_CreateOrUpdate",
      inputSchema: hybridBodySchema,
      handler: (input) =>
        run(hybridBodySchema, input, async (parsed): Promise<HybridConnection> => {
          const body: HybridConnection = parsed.hybridConnection;
          return client.createOrUpdateHybridConnection(parsed, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "hybrid_connections_list_authorization_rules",
      description: "Authorization rules for a HybridConnection.",
      method: "GET",
      path: `${HC_BASE}/authorizationRules`,
      operationId: "HybridConnections_ListAuthorizationRules",
      inputSchema: hybridSchema,
      handler: (input) =>
        run(hybridSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.listHybridConnectionAuthorizationRules(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_list_post_authorization_rules",
      description: "Authorization rules for a HybridConnection (POST variant).",
      method: "POST",
      path: `${HC_BASE}/authorizationRules`,
      operationId: "HybridConnections_ListPostAuthorizationRules",
      inputSchema: hybridSchema,
      handler: (input) =>
        run(hybridSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.postHybridConnectionAuthorizationRules(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_delete_authorization_rule",
      description: "Deletes a HybridConnection authorization rule.",
      method: "DELETE",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "HybridConnections_DeleteAuthorizationRule",
      inputSchema: hybridRuleSchema,
      handler: (input) =>
        run(hybridRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteHybridConnectionAuthorizationRule(parsed, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "hybrid_connections_get_authorization_rule",
      description: "HybridConnection authorizationRule for a HybridConnection by name.",
      method: "GET",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "HybridConnections_GetAuthorizationRule",
      inputSchema: hybridRuleSchema,
      handler: (input) =>
        run(hybridRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.getHybridConnectionAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_post_authorization_rule",
      description: "HybridConnection authorizationRule for a HybridConnection by name (POST variant).",
      method: "POST",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "HybridConnections_PostAuthorizationRule",
      inputSchema: hybridRuleSchema,
      handler: (input) =>
        run(hybridRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.postHybridConnectionAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a HybridConnection.",
      method: "PUT",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "HybridConnections_CreateOrUpdateAuthorizationRule",
      inputSchema: hybridRuleBodySchema,
      handler: (input) =>
        run(hybridRuleBodySchema, input, async (parsed): Promise<AuthorizationRule> => {
          const body: AuthorizationRule = parsed.authorizationRule;
          return client.createOrUpdateHybridConnectionAuthorizationRule(parsed, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "hybrid_connections_list_keys",
      description: "Primary and secondary connection strings to the HybridConnection.",
      method: "POST",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}/ListKeys`,
      operationId: "HybridConnections_ListKeys",
      inputSchema: hybridRuleSchema,
      handler: (input) =>
        run(hybridRuleSchema, input, async (parsed): Promise<AuthorizationRuleKeys> =>
          client.listHybridConnectionKeys(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "hybrid_connections_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the HybridConnection.",
      method: "POST",
      path: `${HC_BASE}/authorizationRules/{authorizationRuleName}/regenerateKeys`,
      operationId: "HybridConnections_RegenerateKeys",
      inputSchema: hybridRuleKeysSchema,
      handler: (input) =>
        run(hybridRuleKeysSchema, input, async (parsed): Promise<AuthorizationRuleKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateHybridConnectionKeys(parsed, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "wcf_relays_list_by_namespace",
      description: "Lists the WCFRelays within the namespace.",
      method: "GET",
      path: `${NS_BASE}/WcfRelays`,
      operationId: "WCFRelays_ListByNamespace",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<WcfRelaysListResult> =>
          client.listWcfRelays(ns(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_delete",
      description: "Deletes a WCFRelay.",
      method: "DELETE",
      path: WR_BASE,
      operationId: "WCFRelays_Delete",
      inputSchema: wcfSchema,
      handler: (input) =>
        run(wcfSchema, input, async (parsed): Promise<null> => {
          await client.deleteWcfRelay(parsed, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "wcf_relays_get",
      description: "Returns the description for the specified WCFRelay.",
      method: "GET",
      path: WR_BASE,
      operationId: "WCFRelays_Get",
      inputSchema: wcfSchema,
      handler: (input) =>
        run(wcfSchema, input, async (parsed): Promise<WcfRelay> =>
          client.getWcfRelay(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_create_or_update",
      description: "Creates or updates a WCFRelay. This operation is idempotent.",
      method: "PUT",
      path: WR_BASE,
      operationId: "WCFRelays_CreateOrUpdate",
      inputSchema: wcfBodySchema,
      handler: (input) =>
        run(wcfBodySchema, input, async (parsed): Promise<WcfRelay> => {
          const body: WcfRelay = parsed.relay;
          return client.createOrUpdateWcfRelay(parsed, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "wcf_relays_list_authorization_rules",
      description: "Authorization rules for a WCFRelay.",
      method: "GET",
      path: `${WR_BASE}/authorizationRules`,
      operationId: "WCFRelays_ListAuthorizationRules",
      inputSchema: wcfSchema,
      handler: (input) =>
        run(wcfSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.listWcfRelayAuthorizationRules(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_list_post_authorization_rules",
      description: "Authorization rules for a WCFRelay (POST variant).",
      method: "POST",
      path: `${WR_BASE}/authorizationRules`,
      operationId: "WCFRelays_ListPostAuthorizationRules",
      inputSchema: wcfSchema,
      handler: (input) =>
        run(wcfSchema, input, async (parsed): Promise<AuthorizationRuleListResult> =>
          client.postWcfRelayAuthorizationRules(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_delete_authorization_rule",
      description: "Deletes a WCFRelay authorization rule.",
      method: "DELETE",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "WCFRelays_DeleteAuthorizationRule",
      inputSchema: wcfRuleSchema,
      handler: (input) =>
        run(wcfRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteWcfRelayAuthorizationRule(parsed, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "wcf_relays_get_authorization_rule",
      description: "Get authorizationRule for a WCFRelay by name.",
      method: "GET",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "WCFRelays_GetAuthorizationRule",
      inputSchema: wcfRuleSchema,
      handler: (input) =>
        run(wcfRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.getWcfRelayAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_post_authorization_rule",
      description: "Get authorizationRule for a WCFRelay by name (POST variant).",
      method: "POST",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "WCFRelays_PostAuthorizationRule",
      inputSchema: wcfRuleSchema,
      handler: (input) =>
        run(wcfRuleSchema, input, async (parsed): Promise<AuthorizationRule> =>
          client.postWcfRelayAuthorizationRule(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a WCFRelay.",
      method: "PUT",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}`,
      operationId: "WCFRelays_CreateOrUpdateAuthorizationRule",
      inputSchema: wcfRuleBodySchema,
      handler: (input) =>
        run(wcfRuleBodySchema, input, async (parsed): Promise<AuthorizationRule> => {
          const body: AuthorizationRule = parsed.authorizationRule;
          return client.createOrUpdateWcfRelayAuthorizationRule(parsed, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "wcf_relays_list_keys",
      description: "Primary and secondary connection strings to the WCFRelay.",
      method: "POST",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}/ListKeys`,
      operationId: "WCFRelays_ListKeys",
      inputSchema: wcfRuleSchema,
      handler: (input) =>
        run(wcfRuleSchema, input, async (parsed): Promise<AuthorizationRuleKeys> =>
          client.listWcfRelayKeys(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "wcf_relays_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the WCFRelay.",
      method: "POST",
      path: `${WR_BASE}/authorizationRules/{authorizationRuleName}/regenerateKeys`,
      operationId: "WCFRelays_RegenerateKeys",
      inputSchema: wcfRuleKeysSchema,
      handler: (input) =>
        run(wcfRuleKeysSchema, input, async (parsed): Promise<AuthorizationRuleKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateWcfRelayKeys(parsed, body, { apiVersion: parsed.apiVersion });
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
