import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessKeys,
  type AuthorizationRule,
  type AuthorizationRuleListResult,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type HybridConnection,
  type HybridConnectionListResult,
  type OperationListResult,
  type RelayNamespace,
  type RelayNamespaceListResult,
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

/** Semantic MCP server exposing every operation of the Azure Relay RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-relay-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";
const NS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces";

const OPERATIONS_PATH = "/providers/Microsoft.Relay/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability";
const NAMESPACES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Relay/namespaces";
const NAMESPACES_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces";
const NAMESPACE_PATH = `${NS}/{namespaceName}`;
const NS_RULES_PATH = `${NAMESPACE_PATH}/authorizationRules`;
const NS_RULE_PATH = `${NS_RULES_PATH}/{authorizationRuleName}`;
const HC_PATH = `${NAMESPACE_PATH}/hybridConnections`;
const HC_ITEM_PATH = `${HC_PATH}/{hybridConnectionName}`;
const HC_RULES_PATH = `${HC_ITEM_PATH}/authorizationRules`;
const HC_RULE_PATH = `${HC_RULES_PATH}/{authorizationRuleName}`;
const RELAY_PATH = `${NAMESPACE_PATH}/wcfRelays`;
const RELAY_ITEM_PATH = `${RELAY_PATH}/{relayName}`;
const RELAY_RULES_PATH = `${RELAY_ITEM_PATH}/authorizationRules`;
const RELAY_RULE_PATH = `${RELAY_RULES_PATH}/{authorizationRuleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Resource group within the Azure subscription");
const namespaceNameSchema = z.string().min(6).max(50).describe("The namespace name");
const authorizationRuleNameSchema = z.string().min(1).describe("The authorization rule name");
const hybridConnectionNameSchema = z.string().min(1).describe("The hybrid connection name");
const relayNameSchema = z.string().min(1).describe("The relay name");

const subscriptionShape = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const resourceGroupShape = { ...subscriptionShape, resourceGroupName: resourceGroupNameSchema };
const namespaceShape = { ...resourceGroupShape, namespaceName: namespaceNameSchema };
const namespaceRuleShape = { ...namespaceShape, authorizationRuleName: authorizationRuleNameSchema };
const hybridConnectionShape = { ...namespaceShape, hybridConnectionName: hybridConnectionNameSchema };
const hybridConnectionRuleShape = {
  ...hybridConnectionShape,
  authorizationRuleName: authorizationRuleNameSchema,
};
const relayShape = { ...namespaceShape, relayName: relayNameSchema };
const relayRuleShape = { ...relayShape, authorizationRuleName: authorizationRuleNameSchema };

const skuSchema = z
  .object({
    name: z.literal("Standard").describe("Name of this SKU"),
    tier: z.literal("Standard").optional().describe("The tier of this SKU"),
  })
  .strict();

const namespaceBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    sku: skuSchema.optional(),
  })
  .strict();

const namespacePatchBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
    sku: skuSchema.optional(),
  })
  .strict();

const authorizationRuleBodySchema = z
  .object({
    properties: z
      .object({
        rights: z
          .array(z.enum(["Manage", "Send", "Listen"]))
          .min(1)
          .describe("The rights associated with the rule"),
      })
      .strict(),
  })
  .strict();

const regenerateKeyBodySchema = z
  .object({
    keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("The access key to regenerate"),
    key: z.string().optional().describe("Optional key value to set for the key type"),
  })
  .strict();

const checkNameBodySchema = z
  .object({
    name: z.string().min(1).describe("The namespace name to check for availability"),
  })
  .strict();

const hybridConnectionBodySchema = z
  .object({
    requiresClientAuthorization: z.boolean().optional(),
    userMetadata: z.string().optional(),
  })
  .strict();

const wcfRelayBodySchema = z
  .object({
    relayType: z.enum(["NetTcp", "Http"]).optional().describe("WCF relay type"),
    requiresClientAuthorization: z.boolean().optional(),
    requiresTransportSecurity: z.boolean().optional(),
    userMetadata: z.string().optional(),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();
  const checkNameSchema = z.object({ ...subscriptionShape, body: checkNameBodySchema }).strict();
  const subscriptionSchema = z.object(subscriptionShape).strict();
  const resourceGroupSchema = z.object(resourceGroupShape).strict();
  const namespaceSchema = z.object(namespaceShape).strict();
  const namespaceBodyInputSchema = z.object({ ...namespaceShape, body: namespaceBodySchema }).strict();
  const namespacePatchInputSchema = z.object({ ...namespaceShape, body: namespacePatchBodySchema }).strict();
  const namespaceRuleSchema = z.object(namespaceRuleShape).strict();
  const namespaceRuleBodySchema = z.object({ ...namespaceRuleShape, body: authorizationRuleBodySchema }).strict();
  const namespaceRegenerateSchema = z.object({ ...namespaceRuleShape, body: regenerateKeyBodySchema }).strict();
  const hybridConnectionSchema = z.object(hybridConnectionShape).strict();
  const hybridConnectionBodyInputSchema = z
    .object({ ...hybridConnectionShape, body: hybridConnectionBodySchema })
    .strict();
  const hybridConnectionRuleSchema = z.object(hybridConnectionRuleShape).strict();
  const hybridConnectionRuleBodySchema = z
    .object({ ...hybridConnectionRuleShape, body: authorizationRuleBodySchema })
    .strict();
  const hybridConnectionRegenerateSchema = z
    .object({ ...hybridConnectionRuleShape, body: regenerateKeyBodySchema })
    .strict();
  const relaySchema = z.object(relayShape).strict();
  const relayBodyInputSchema = z.object({ ...relayShape, body: wcfRelayBodySchema }).strict();
  const relayRuleSchema = z.object(relayRuleShape).strict();
  const relayRuleBodySchema = z.object({ ...relayRuleShape, body: authorizationRuleBodySchema }).strict();
  const relayRegenerateSchema = z.object({ ...relayRuleShape, body: regenerateKeyBodySchema }).strict();

  return [
    {
      name: "operations_list",
      description: "Lists all available Relay REST API operations from GET /providers/Microsoft.Relay/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(
          operationsSchema,
          input,
          async (p): Promise<OperationListResult> => client.operationsList({ apiVersion: p.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: `Checks the specified namespace name availability from POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          async (p): Promise<CheckNameAvailabilityResult> =>
            client.namespacesCheckNameAvailability(
              { subscriptionId: p.subscriptionId, apiVersion: p.apiVersion },
              p.body
            )
        ),
    },
    {
      name: "namespaces_list",
      description: `Lists all namespaces within the subscription from GET ${NAMESPACES_PATH}.`,
      method: "GET",
      path: NAMESPACES_PATH,
      operationId: "Namespaces_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (p): Promise<RelayNamespaceListResult> =>
            client.namespacesList({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: `Lists all namespaces within the resource group from GET ${NAMESPACES_BY_RG_PATH}.`,
      method: "GET",
      path: NAMESPACES_BY_RG_PATH,
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (p): Promise<RelayNamespaceListResult> =>
            client.namespacesListByResourceGroup({
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "namespaces_get",
      description: `Returns the description for the specified namespace from GET ${NAMESPACE_PATH}.`,
      method: "GET",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (p): Promise<RelayNamespace> =>
          client.namespacesGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_create_or_update",
      description: `Creates an Azure Relay namespace from PUT ${NAMESPACE_PATH}.`,
      method: "PUT",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceBodyInputSchema,
      handler: (input) =>
        run(namespaceBodyInputSchema, input, async (p): Promise<RelayNamespace> =>
          client.namespacesCreateOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "namespaces_update",
      description: `Creates or updates a namespace from PATCH ${NAMESPACE_PATH}.`,
      method: "PATCH",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Update",
      inputSchema: namespacePatchInputSchema,
      handler: (input) =>
        run(namespacePatchInputSchema, input, async (p): Promise<RelayNamespace> =>
          client.namespacesUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "namespaces_delete",
      description: `Deletes an existing namespace and all associated resources from DELETE ${NAMESPACE_PATH}.`,
      method: "DELETE",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (p): Promise<undefined> =>
          client.namespacesDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: `Lists authorization rules for a namespace from GET ${NS_RULES_PATH}.`,
      method: "GET",
      path: NS_RULES_PATH,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (p): Promise<AuthorizationRuleListResult> =>
          client.namespacesListAuthorizationRules({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: `Returns the namespace authorization rule by name from GET ${NS_RULE_PATH}.`,
      method: "GET",
      path: NS_RULE_PATH,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (p): Promise<AuthorizationRule> =>
          client.namespacesGetAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: `Creates or updates a namespace authorization rule from PUT ${NS_RULE_PATH}.`,
      method: "PUT",
      path: NS_RULE_PATH,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleBodySchema,
      handler: (input) =>
        run(namespaceRuleBodySchema, input, async (p): Promise<AuthorizationRule> =>
          client.namespacesCreateOrUpdateAuthorizationRule(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: `Deletes a namespace authorization rule from DELETE ${NS_RULE_PATH}.`,
      method: "DELETE",
      path: NS_RULE_PATH,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (p): Promise<undefined> =>
          client.namespacesDeleteAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_list_keys",
      description: `Returns primary and secondary connection strings to the namespace from POST ${NS_RULE_PATH}/listKeys.`,
      method: "POST",
      path: `${NS_RULE_PATH}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (p): Promise<AccessKeys> =>
          client.namespacesListKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: `Regenerates primary or secondary connection strings to the namespace from POST ${NS_RULE_PATH}/regenerateKeys.`,
      method: "POST",
      path: `${NS_RULE_PATH}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: namespaceRegenerateSchema,
      handler: (input) =>
        run(namespaceRegenerateSchema, input, async (p): Promise<AccessKeys> =>
          client.namespacesRegenerateKeys(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "hybrid_connections_list_by_namespace",
      description: `Lists the hybrid connections within the namespace from GET ${HC_PATH}.`,
      method: "GET",
      path: HC_PATH,
      operationId: "HybridConnections_ListByNamespace",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (p): Promise<HybridConnectionListResult> =>
          client.hybridConnectionsListByNamespace({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_get",
      description: `Returns the description for the specified hybrid connection from GET ${HC_ITEM_PATH}.`,
      method: "GET",
      path: HC_ITEM_PATH,
      operationId: "HybridConnections_Get",
      inputSchema: hybridConnectionSchema,
      handler: (input) =>
        run(hybridConnectionSchema, input, async (p): Promise<HybridConnection> =>
          client.hybridConnectionsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_create_or_update",
      description: `Creates or updates a service hybrid connection from PUT ${HC_ITEM_PATH}.`,
      method: "PUT",
      path: HC_ITEM_PATH,
      operationId: "HybridConnections_CreateOrUpdate",
      inputSchema: hybridConnectionBodyInputSchema,
      handler: (input) =>
        run(hybridConnectionBodyInputSchema, input, async (p): Promise<HybridConnection> =>
          client.hybridConnectionsCreateOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              hybridConnectionName: p.hybridConnectionName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "hybrid_connections_delete",
      description: `Deletes a hybrid connection from DELETE ${HC_ITEM_PATH}.`,
      method: "DELETE",
      path: HC_ITEM_PATH,
      operationId: "HybridConnections_Delete",
      inputSchema: hybridConnectionSchema,
      handler: (input) =>
        run(hybridConnectionSchema, input, async (p): Promise<undefined> =>
          client.hybridConnectionsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_list_authorization_rules",
      description: `Lists authorization rules for a hybrid connection from GET ${HC_RULES_PATH}.`,
      method: "GET",
      path: HC_RULES_PATH,
      operationId: "HybridConnections_ListAuthorizationRules",
      inputSchema: hybridConnectionSchema,
      handler: (input) =>
        run(hybridConnectionSchema, input, async (p): Promise<AuthorizationRuleListResult> =>
          client.hybridConnectionsListAuthorizationRules({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_get_authorization_rule",
      description: `Returns a hybrid connection authorization rule by name from GET ${HC_RULE_PATH}.`,
      method: "GET",
      path: HC_RULE_PATH,
      operationId: "HybridConnections_GetAuthorizationRule",
      inputSchema: hybridConnectionRuleSchema,
      handler: (input) =>
        run(hybridConnectionRuleSchema, input, async (p): Promise<AuthorizationRule> =>
          client.hybridConnectionsGetAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_create_or_update_authorization_rule",
      description: `Creates or updates a hybrid connection authorization rule from PUT ${HC_RULE_PATH}.`,
      method: "PUT",
      path: HC_RULE_PATH,
      operationId: "HybridConnections_CreateOrUpdateAuthorizationRule",
      inputSchema: hybridConnectionRuleBodySchema,
      handler: (input) =>
        run(hybridConnectionRuleBodySchema, input, async (p): Promise<AuthorizationRule> =>
          client.hybridConnectionsCreateOrUpdateAuthorizationRule(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              hybridConnectionName: p.hybridConnectionName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "hybrid_connections_delete_authorization_rule",
      description: `Deletes a hybrid connection authorization rule from DELETE ${HC_RULE_PATH}.`,
      method: "DELETE",
      path: HC_RULE_PATH,
      operationId: "HybridConnections_DeleteAuthorizationRule",
      inputSchema: hybridConnectionRuleSchema,
      handler: (input) =>
        run(hybridConnectionRuleSchema, input, async (p): Promise<undefined> =>
          client.hybridConnectionsDeleteAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_list_keys",
      description: `Returns primary and secondary connection strings to the hybrid connection from POST ${HC_RULE_PATH}/listKeys.`,
      method: "POST",
      path: `${HC_RULE_PATH}/listKeys`,
      operationId: "HybridConnections_ListKeys",
      inputSchema: hybridConnectionRuleSchema,
      handler: (input) =>
        run(hybridConnectionRuleSchema, input, async (p): Promise<AccessKeys> =>
          client.hybridConnectionsListKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            hybridConnectionName: p.hybridConnectionName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "hybrid_connections_regenerate_keys",
      description: `Regenerates primary or secondary connection strings to the hybrid connection from POST ${HC_RULE_PATH}/regenerateKeys.`,
      method: "POST",
      path: `${HC_RULE_PATH}/regenerateKeys`,
      operationId: "HybridConnections_RegenerateKeys",
      inputSchema: hybridConnectionRegenerateSchema,
      handler: (input) =>
        run(hybridConnectionRegenerateSchema, input, async (p): Promise<AccessKeys> =>
          client.hybridConnectionsRegenerateKeys(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              hybridConnectionName: p.hybridConnectionName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "wcf_relays_list_by_namespace",
      description: `Lists the WCF relays within the namespace from GET ${RELAY_PATH}.`,
      method: "GET",
      path: RELAY_PATH,
      operationId: "WCFRelays_ListByNamespace",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (p): Promise<WcfRelaysListResult> =>
          client.wcfRelaysListByNamespace({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_get",
      description: `Returns the description for the specified WCF relay from GET ${RELAY_ITEM_PATH}.`,
      method: "GET",
      path: RELAY_ITEM_PATH,
      operationId: "WCFRelays_Get",
      inputSchema: relaySchema,
      handler: (input) =>
        run(relaySchema, input, async (p): Promise<WcfRelay> =>
          client.wcfRelaysGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_create_or_update",
      description: `Creates or updates a WCF relay from PUT ${RELAY_ITEM_PATH}.`,
      method: "PUT",
      path: RELAY_ITEM_PATH,
      operationId: "WCFRelays_CreateOrUpdate",
      inputSchema: relayBodyInputSchema,
      handler: (input) =>
        run(relayBodyInputSchema, input, async (p): Promise<WcfRelay> =>
          client.wcfRelaysCreateOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              relayName: p.relayName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "wcf_relays_delete",
      description: `Deletes a WCF relay from DELETE ${RELAY_ITEM_PATH}.`,
      method: "DELETE",
      path: RELAY_ITEM_PATH,
      operationId: "WCFRelays_Delete",
      inputSchema: relaySchema,
      handler: (input) =>
        run(relaySchema, input, async (p): Promise<undefined> =>
          client.wcfRelaysDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_list_authorization_rules",
      description: `Lists authorization rules for a WCF relay from GET ${RELAY_RULES_PATH}.`,
      method: "GET",
      path: RELAY_RULES_PATH,
      operationId: "WCFRelays_ListAuthorizationRules",
      inputSchema: relaySchema,
      handler: (input) =>
        run(relaySchema, input, async (p): Promise<AuthorizationRuleListResult> =>
          client.wcfRelaysListAuthorizationRules({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_get_authorization_rule",
      description: `Returns the authorization rule for a WCF relay by name from GET ${RELAY_RULE_PATH}.`,
      method: "GET",
      path: RELAY_RULE_PATH,
      operationId: "WCFRelays_GetAuthorizationRule",
      inputSchema: relayRuleSchema,
      handler: (input) =>
        run(relayRuleSchema, input, async (p): Promise<AuthorizationRule> =>
          client.wcfRelaysGetAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_create_or_update_authorization_rule",
      description: `Creates or updates a WCF relay authorization rule from PUT ${RELAY_RULE_PATH}.`,
      method: "PUT",
      path: RELAY_RULE_PATH,
      operationId: "WCFRelays_CreateOrUpdateAuthorizationRule",
      inputSchema: relayRuleBodySchema,
      handler: (input) =>
        run(relayRuleBodySchema, input, async (p): Promise<AuthorizationRule> =>
          client.wcfRelaysCreateOrUpdateAuthorizationRule(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              relayName: p.relayName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "wcf_relays_delete_authorization_rule",
      description: `Deletes a WCF relay authorization rule from DELETE ${RELAY_RULE_PATH}.`,
      method: "DELETE",
      path: RELAY_RULE_PATH,
      operationId: "WCFRelays_DeleteAuthorizationRule",
      inputSchema: relayRuleSchema,
      handler: (input) =>
        run(relayRuleSchema, input, async (p): Promise<undefined> =>
          client.wcfRelaysDeleteAuthorizationRule({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_list_keys",
      description: `Returns primary and secondary connection strings to the WCF relay from POST ${RELAY_RULE_PATH}/listKeys.`,
      method: "POST",
      path: `${RELAY_RULE_PATH}/listKeys`,
      operationId: "WCFRelays_ListKeys",
      inputSchema: relayRuleSchema,
      handler: (input) =>
        run(relayRuleSchema, input, async (p): Promise<AccessKeys> =>
          client.wcfRelaysListKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            namespaceName: p.namespaceName,
            relayName: p.relayName,
            authorizationRuleName: p.authorizationRuleName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "wcf_relays_regenerate_keys",
      description: `Regenerates primary or secondary connection strings to the WCF relay from POST ${RELAY_RULE_PATH}/regenerateKeys.`,
      method: "POST",
      path: `${RELAY_RULE_PATH}/regenerateKeys`,
      operationId: "WCFRelays_RegenerateKeys",
      inputSchema: relayRegenerateSchema,
      handler: (input) =>
        run(relayRegenerateSchema, input, async (p): Promise<AccessKeys> =>
          client.wcfRelaysRegenerateKeys(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              namespaceName: p.namespaceName,
              relayName: p.relayName,
              authorizationRuleName: p.authorizationRuleName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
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

export type { ClientOptions };
