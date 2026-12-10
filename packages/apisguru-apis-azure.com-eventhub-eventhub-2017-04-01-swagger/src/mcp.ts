import { z } from "zod";
import { ApiError, EventHubClient } from "./client";
import { guardPayload, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Event Hubs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_ERROR_TEXT = 512;
const MAX_ISSUES = 8;

const NAMESPACES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}";
const EVENT_HUBS = `${NAMESPACES}/eventhubs`;
const CONSUMER_GROUPS = `${EVENT_HUBS}/{eventHubName}/consumergroups`;
const NAMESPACE_RULES = `${NAMESPACES}/AuthorizationRules`;
const EVENT_HUB_RULES = `${EVENT_HUBS}/{eventHubName}/authorizationRules`;
const DISASTER_RECOVERY = `${NAMESPACES}/disasterRecoveryConfigs`;
const DISASTER_RECOVERY_RULES = `${DISASTER_RECOVERY}/{alias}/AuthorizationRules`;

/**
 * A path parameter must stay a single URL segment: no separators, no dot
 * segments and no control characters (which would enable CRLF injection).
 */
const SAFE_SEGMENT = /^[^/\\\u0000-\u001f\u007f]+$/;

const subscriptionId = z
  .string()
  .min(1)
  .max(64)
  .regex(SAFE_SEGMENT)
  .describe("Subscription credentials that uniquely identify an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(SAFE_SEGMENT)
  .describe("Name of the resource group within the Azure subscription.");
const namespaceName = z
  .string()
  .min(6)
  .max(50)
  .regex(SAFE_SEGMENT)
  .describe("The Event Hubs namespace name.");
const eventHubName = z
  .string()
  .min(1)
  .max(50)
  .regex(SAFE_SEGMENT)
  .describe("The Event Hub name.");
const authorizationRuleName = z
  .string()
  .min(1)
  .max(50)
  .regex(SAFE_SEGMENT)
  .describe("The authorization rule name.");
const alias = z
  .string()
  .min(1)
  .max(50)
  .regex(SAFE_SEGMENT)
  .describe("The disaster recovery configuration (alias) name.");
const consumerGroupName = z
  .string()
  .min(1)
  .max(50)
  .regex(SAFE_SEGMENT)
  .describe("The consumer group name.");

const namespaceScope = { subscriptionId, resourceGroupName, namespaceName };
const eventHubScope = { ...namespaceScope, eventHubName };

const noInput = z.object({}).strict();
const namespaceOnly = z.object(namespaceScope).strict();
const eventHubOnly = z.object(eventHubScope).strict();
const pagingSchema = z
  .object({
    skip: z.number().int().min(0).max(1000).optional().describe("Offset of the first result."),
    top: z.number().int().min(1).max(1000).optional().describe("Maximum number of results to return."),
  })
  .strict();
const eventHubPaged = z.object({ ...eventHubScope, ...pagingSchema.shape }).strict();

const authorizationRuleBody = z
  .object({
    properties: z
      .object({
        rights: z
          .array(z.enum(["Manage", "Send", "Listen"]))
          .max(3)
          .describe("The rights associated with the rule."),
      })
      .strict()
      .describe("Properties supplied to create or update AuthorizationRule"),
  })
  .strict()
  .describe("The shared access AuthorizationRule.");

const regenerateKeyBody = z
  .object({
    key: z.string().max(256).optional().describe("Optional key value; auto-generated when omitted."),
    keyType: z.enum(["PrimaryKey", "SecondaryKey"]).describe("The access key to regenerate."),
  })
  .strict()
  .describe("Parameters supplied to the regenerate Authorization Rule operation.");

const nameAvailabilityBody = z
  .object({
    name: z.string().min(1).max(256).describe("Name to check the namespace name availability."),
  })
  .strict()
  .describe("Parameters supplied to check Namespace name availability.");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units."),
    name: z.enum(["Basic", "Standard"]).optional().describe("Name of this SKU."),
    tier: z.enum(["Basic", "Standard"]).optional().describe("The billing tier of this particular SKU."),
  })
  .strict();

const namespaceBody = z
  .object({
    location: z.string().max(256).optional().describe("Resource location."),
    tags: z.record(z.string().max(256)).optional().describe("Resource tags."),
    sku: skuSchema.optional(),
    properties: z
      .object({
        isAutoInflateEnabled: z.boolean().optional().describe("Whether AutoInflate is enabled."),
        kafkaEnabled: z.boolean().optional().describe("Whether Kafka is enabled."),
        maximumThroughputUnits: z
          .number()
          .int()
          .min(0)
          .max(20)
          .optional()
          .describe("Upper limit of throughput units when AutoInflate is enabled."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create or update a namespace.");

const captureDescriptionSchema = z
  .object({
    enabled: z.boolean().optional().describe("Whether capture description is enabled."),
    encoding: z.enum(["Avro", "AvroDeflate"]).optional(),
    intervalInSeconds: z.number().int().min(60).max(900).optional(),
    sizeLimitInBytes: z.number().int().min(10485760).max(524288000).optional(),
    skipEmptyArchives: z.boolean().optional(),
    destination: z
      .object({
        name: z.string().max(256).optional(),
        properties: z
          .object({
            archiveNameFormat: z.string().max(1024).optional(),
            blobContainer: z.string().max(256).optional(),
            storageAccountResourceId: z.string().max(2048).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const eventHubBody = z
  .object({
    properties: z
      .object({
        captureDescription: captureDescriptionSchema.optional(),
        messageRetentionInDays: z.number().int().min(1).optional(),
        partitionCount: z.number().int().min(1).optional(),
        status: z
          .enum([
            "Active",
            "Disabled",
            "Restoring",
            "SendDisabled",
            "ReceiveDisabled",
            "Creating",
            "Deleting",
            "Renaming",
            "Unknown",
          ])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create an Event Hub resource.");

const consumerGroupBody = z
  .object({
    properties: z
      .object({
        userMetadata: z
          .string()
          .max(1024)
          .optional()
          .describe("User-defined metadata placeholder with maximum length 1024."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to create or update a consumer group resource.");

const disasterRecoveryBody = z
  .object({
    properties: z
      .object({
        alternateName: z
          .string()
          .max(50)
          .optional()
          .describe("Alternate name when alias and namespace names are the same."),
        partnerNamespace: z.string().max(2048).optional().describe("ARM id of the partner namespace."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters to create or update an Alias(Disaster Recovery configuration).");

const networkRuleSetBody = z
  .object({
    properties: z
      .object({
        defaultAction: z.enum(["Allow", "Deny"]).optional().describe("Default action for the network rule set."),
        ipRules: z
          .array(
            z
              .object({ action: z.enum(["Allow"]).optional(), ipMask: z.string().max(64).optional() })
              .strict()
          )
          .max(128)
          .optional()
          .describe("List of IP rules."),
        virtualNetworkRules: z
          .array(
            z
              .object({
                ignoreMissingVnetServiceEndpoint: z.boolean().optional(),
                subnet: z.object({ id: z.string().min(1).max(2048) }).strict().optional(),
              })
              .strict()
          )
          .max(128)
          .optional()
          .describe("List of virtual network rules."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Description of a NetworkRuleSet resource.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const hostile = guardPayload(input);
  if (hostile !== undefined) {
    return errorResult(new Error(hostile));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(
        parsed.error.issues
          .slice(0, MAX_ISSUES)
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ")
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
}

function makeTool<Schema extends z.ZodTypeAny>(
  client: EventHubClient,
  spec: ToolSpec<Schema>,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input: unknown) => run(spec.schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EventHubClient): readonly McpTool[] {
  return [
    makeTool(
      client,
      {
        name: "operations_list",
        description: "Lists all of the available Event Hub REST API operations.",
        method: "GET",
        path: "/providers/Microsoft.EventHub/operations",
        operationId: "Operations_List",
        schema: noInput,
      },
      async () => client.listOperations()
    ),
    makeTool(
      client,
      {
        name: "namespaces_check_name_availability",
        description: "Checks the availability of a namespace name within a subscription.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability",
        operationId: "Namespaces_CheckNameAvailability",
        schema: z.object({ subscriptionId, body: nameAvailabilityBody }).strict(),
      },
      async (input) => client.checkNameAvailability(input.subscriptionId, input.body)
    ),
    makeTool(
      client,
      {
        name: "namespaces_list",
        description: "Lists all available namespaces within a subscription, irrespective of resource groups.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces",
        operationId: "Namespaces_List",
        schema: z.object({ subscriptionId }).strict(),
      },
      async (input) => client.listNamespaces(input.subscriptionId)
    ),
    makeTool(
      client,
      {
        name: "regions_list_by_sku",
        description: "Gets the available regions for a given SKU.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/sku/{sku}/regions",
        operationId: "Regions_ListBySku",
        schema: z
          .object({
            subscriptionId,
            sku: z.string().min(1).max(50).regex(SAFE_SEGMENT).describe("The SKU type."),
          })
          .strict(),
      },
      async (input) => client.listRegionsBySku(input.subscriptionId, input.sku)
    ),
    makeTool(
      client,
      {
        name: "namespaces_list_by_resource_group",
        description: "Lists the available namespaces within a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
        operationId: "Namespaces_ListByResourceGroup",
        schema: z.object({ subscriptionId, resourceGroupName }).strict(),
      },
      async (input) => client.listNamespacesByResourceGroup(input.subscriptionId, input.resourceGroupName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_delete",
        description: "Deletes an existing namespace and all associated resources under it.",
        method: "DELETE",
        path: NAMESPACES,
        operationId: "Namespaces_Delete",
        schema: namespaceOnly,
      },
      async (input) => {
        await client.deleteNamespace(input.subscriptionId, input.resourceGroupName, input.namespaceName);
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "namespaces_get",
        description: "Gets the description of the specified namespace.",
        method: "GET",
        path: NAMESPACES,
        operationId: "Namespaces_Get",
        schema: namespaceOnly,
      },
      async (input) => client.getNamespace(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_update",
        description: "Creates or updates a namespace; the resource manifest is immutable once created.",
        method: "PATCH",
        path: NAMESPACES,
        operationId: "Namespaces_Update",
        schema: z.object({ ...namespaceScope, body: namespaceBody }).strict(),
      },
      async (input) =>
        client.updateNamespace(input.subscriptionId, input.resourceGroupName, input.namespaceName, input.body)
    ),
    makeTool(
      client,
      {
        name: "namespaces_create_or_update",
        description: "Creates or updates a namespace (idempotent).",
        method: "PUT",
        path: NAMESPACES,
        operationId: "Namespaces_CreateOrUpdate",
        schema: z.object({ ...namespaceScope, body: namespaceBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateNamespace(input.subscriptionId, input.resourceGroupName, input.namespaceName, input.body)
    ),
    makeTool(
      client,
      {
        name: "namespaces_list_authorization_rules",
        description: "Gets a list of authorization rules for a namespace.",
        method: "GET",
        path: NAMESPACE_RULES,
        operationId: "Namespaces_ListAuthorizationRules",
        schema: namespaceOnly,
      },
      async (input) =>
        client.listNamespaceAuthorizationRules(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_delete_authorization_rule",
        description: "Deletes an authorization rule for a namespace.",
        method: "DELETE",
        path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
        operationId: "Namespaces_DeleteAuthorizationRule",
        schema: z.object({ ...namespaceScope, authorizationRuleName }).strict(),
      },
      async (input) => {
        await client.deleteNamespaceAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.authorizationRuleName
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "namespaces_get_authorization_rule",
        description: "Gets an authorization rule for a namespace by rule name.",
        method: "GET",
        path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
        operationId: "Namespaces_GetAuthorizationRule",
        schema: z.object({ ...namespaceScope, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.getNamespaceAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "namespaces_create_or_update_authorization_rule",
        description: "Creates or updates an authorization rule for a namespace.",
        method: "PUT",
        path: `${NAMESPACE_RULES}/{authorizationRuleName}`,
        operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
        schema: z.object({ ...namespaceScope, authorizationRuleName, body: authorizationRuleBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateNamespaceAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.authorizationRuleName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "namespaces_list_keys",
        description: "Gets the primary and secondary connection strings for the namespace.",
        method: "POST",
        path: `${NAMESPACE_RULES}/{authorizationRuleName}/listKeys`,
        operationId: "Namespaces_ListKeys",
        schema: z.object({ ...namespaceScope, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.listNamespaceKeys(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "namespaces_regenerate_keys",
        description: "Regenerates the primary or secondary connection strings for the namespace.",
        method: "POST",
        path: `${NAMESPACE_RULES}/{authorizationRuleName}/regenerateKeys`,
        operationId: "Namespaces_RegenerateKeys",
        schema: z
          .object({ ...namespaceScope, authorizationRuleName, body: regenerateKeyBody })
          .strict(),
      },
      async (input) =>
        client.regenerateNamespaceKeys(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.authorizationRuleName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_list",
        description: "Gets all Alias (Disaster Recovery configurations) of a namespace.",
        method: "GET",
        path: DISASTER_RECOVERY,
        operationId: "DisasterRecoveryConfigs_List",
        schema: namespaceOnly,
      },
      async (input) =>
        client.listDisasterRecoveryConfigs(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_check_name_availability",
        description: "Checks the availability of a given Alias name.",
        method: "POST",
        path: `${DISASTER_RECOVERY}/CheckNameAvailability`,
        operationId: "DisasterRecoveryConfigs_CheckNameAvailability",
        schema: z.object({ ...namespaceScope, body: nameAvailabilityBody }).strict(),
      },
      async (input) =>
        client.checkDisasterRecoveryNameAvailability(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_delete",
        description: "Deletes an Alias (Disaster Recovery configuration).",
        method: "DELETE",
        path: `${DISASTER_RECOVERY}/{alias}`,
        operationId: "DisasterRecoveryConfigs_Delete",
        schema: z.object({ ...namespaceScope, alias }).strict(),
      },
      async (input) => {
        await client.deleteDisasterRecoveryConfig(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_get",
        description: "Retrieves an Alias (Disaster Recovery configuration) for a primary or secondary namespace.",
        method: "GET",
        path: `${DISASTER_RECOVERY}/{alias}`,
        operationId: "DisasterRecoveryConfigs_Get",
        schema: z.object({ ...namespaceScope, alias }).strict(),
      },
      async (input) =>
        client.getDisasterRecoveryConfig(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_create_or_update",
        description: "Creates or updates a new Alias (Disaster Recovery configuration).",
        method: "PUT",
        path: `${DISASTER_RECOVERY}/{alias}`,
        operationId: "DisasterRecoveryConfigs_CreateOrUpdate",
        schema: z.object({ ...namespaceScope, alias, body: disasterRecoveryBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateDisasterRecoveryConfig(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_list_authorization_rules",
        description: "Gets a list of authorization rules for a namespace alias.",
        method: "GET",
        path: DISASTER_RECOVERY_RULES,
        operationId: "DisasterRecoveryConfigs_ListAuthorizationRules",
        schema: z.object({ ...namespaceScope, alias }).strict(),
      },
      async (input) =>
        client.listDisasterRecoveryAuthorizationRules(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_get_authorization_rule",
        description: "Gets an authorization rule for a namespace alias by rule name.",
        method: "GET",
        path: `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}`,
        operationId: "DisasterRecoveryConfigs_GetAuthorizationRule",
        schema: z.object({ ...namespaceScope, alias, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.getDisasterRecoveryAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_list_keys",
        description: "Gets the primary and secondary connection strings for the namespace alias.",
        method: "POST",
        path: `${DISASTER_RECOVERY_RULES}/{authorizationRuleName}/listKeys`,
        operationId: "DisasterRecoveryConfigs_ListKeys",
        schema: z.object({ ...namespaceScope, alias, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.listDisasterRecoveryKeys(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_break_pairing",
        description: "Disables Disaster Recovery and stops replicating changes from primary to secondary.",
        method: "POST",
        path: `${DISASTER_RECOVERY}/{alias}/breakPairing`,
        operationId: "DisasterRecoveryConfigs_BreakPairing",
        schema: z.object({ ...namespaceScope, alias }).strict(),
      },
      async (input) => {
        await client.breakPairing(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "disaster_recovery_configs_fail_over",
        description: "Invokes GEO DR failover and reconfigures the alias to point to the secondary namespace.",
        method: "POST",
        path: `${DISASTER_RECOVERY}/{alias}/failover`,
        operationId: "DisasterRecoveryConfigs_FailOver",
        schema: z.object({ ...namespaceScope, alias }).strict(),
      },
      async (input) => {
        await client.failOverDisasterRecovery(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.alias
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "event_hubs_list_by_namespace",
        description: "Gets all the Event Hubs in a namespace.",
        method: "GET",
        path: EVENT_HUBS,
        operationId: "EventHubs_ListByNamespace",
        schema: eventHubPaged,
      },
      async (input) =>
        client.listEventHubs(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          { skip: input.skip, top: input.top }
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_delete",
        description: "Deletes an Event Hub from the specified namespace and resource group.",
        method: "DELETE",
        path: `${EVENT_HUBS}/{eventHubName}`,
        operationId: "EventHubs_Delete",
        schema: eventHubOnly,
      },
      async (input) => {
        await client.deleteEventHub(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "event_hubs_get",
        description: "Gets an Event Hub description for the specified Event Hub.",
        method: "GET",
        path: `${EVENT_HUBS}/{eventHubName}`,
        operationId: "EventHubs_Get",
        schema: eventHubOnly,
      },
      async (input) =>
        client.getEventHub(input.subscriptionId, input.resourceGroupName, input.namespaceName, input.eventHubName)
    ),
    makeTool(
      client,
      {
        name: "event_hubs_create_or_update",
        description: "Creates or updates a new Event Hub as a nested resource within a namespace.",
        method: "PUT",
        path: `${EVENT_HUBS}/{eventHubName}`,
        operationId: "EventHubs_CreateOrUpdate",
        schema: z.object({ ...eventHubScope, body: eventHubBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateEventHub(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_list_authorization_rules",
        description: "Gets the authorization rules for an Event Hub.",
        method: "GET",
        path: EVENT_HUB_RULES,
        operationId: "EventHubs_ListAuthorizationRules",
        schema: eventHubOnly,
      },
      async (input) =>
        client.listEventHubAuthorizationRules(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_delete_authorization_rule",
        description: "Deletes an Event Hub authorization rule.",
        method: "DELETE",
        path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
        operationId: "EventHubs_DeleteAuthorizationRule",
        schema: z.object({ ...eventHubScope, authorizationRuleName }).strict(),
      },
      async (input) => {
        await client.deleteEventHubAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.authorizationRuleName
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "event_hubs_get_authorization_rule",
        description: "Gets an authorization rule for an Event Hub by rule name.",
        method: "GET",
        path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
        operationId: "EventHubs_GetAuthorizationRule",
        schema: z.object({ ...eventHubScope, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.getEventHubAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_create_or_update_authorization_rule",
        description: "Creates or updates an authorization rule for the specified Event Hub.",
        method: "PUT",
        path: `${EVENT_HUB_RULES}/{authorizationRuleName}`,
        operationId: "EventHubs_CreateOrUpdateAuthorizationRule",
        schema: z.object({ ...eventHubScope, authorizationRuleName, body: authorizationRuleBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateEventHubAuthorizationRule(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.authorizationRuleName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_list_keys",
        description: "Gets the ACS and SAS connection strings for the Event Hub.",
        method: "POST",
        path: `${EVENT_HUB_RULES}/{authorizationRuleName}/ListKeys`,
        operationId: "EventHubs_ListKeys",
        schema: z.object({ ...eventHubScope, authorizationRuleName }).strict(),
      },
      async (input) =>
        client.listEventHubKeys(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.authorizationRuleName
        )
    ),
    makeTool(
      client,
      {
        name: "event_hubs_regenerate_keys",
        description: "Regenerates the ACS and SAS connection strings for the Event Hub.",
        method: "POST",
        path: `${EVENT_HUB_RULES}/{authorizationRuleName}/regenerateKeys`,
        operationId: "EventHubs_RegenerateKeys",
        schema: z.object({ ...eventHubScope, authorizationRuleName, body: regenerateKeyBody }).strict(),
      },
      async (input) =>
        client.regenerateEventHubKeys(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.authorizationRuleName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "consumer_groups_list_by_event_hub",
        description: "Gets all the consumer groups in a namespace for an Event Hub.",
        method: "GET",
        path: CONSUMER_GROUPS,
        operationId: "ConsumerGroups_ListByEventHub",
        schema: eventHubPaged,
      },
      async (input) =>
        client.listConsumerGroups(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          { skip: input.skip, top: input.top }
        )
    ),
    makeTool(
      client,
      {
        name: "consumer_groups_delete",
        description: "Deletes a consumer group from the specified Event Hub and resource group.",
        method: "DELETE",
        path: `${CONSUMER_GROUPS}/{consumerGroupName}`,
        operationId: "ConsumerGroups_Delete",
        schema: z.object({ ...eventHubScope, consumerGroupName }).strict(),
      },
      async (input) => {
        await client.deleteConsumerGroup(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.consumerGroupName
        );
        return null;
      }
    ),
    makeTool(
      client,
      {
        name: "consumer_groups_get",
        description: "Gets a description for the specified consumer group.",
        method: "GET",
        path: `${CONSUMER_GROUPS}/{consumerGroupName}`,
        operationId: "ConsumerGroups_Get",
        schema: z.object({ ...eventHubScope, consumerGroupName }).strict(),
      },
      async (input) =>
        client.getConsumerGroup(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.consumerGroupName
        )
    ),
    makeTool(
      client,
      {
        name: "consumer_groups_create_or_update",
        description: "Creates or updates an Event Hubs consumer group as a nested resource within a namespace.",
        method: "PUT",
        path: `${CONSUMER_GROUPS}/{consumerGroupName}`,
        operationId: "ConsumerGroups_CreateOrUpdate",
        schema: z.object({ ...eventHubScope, consumerGroupName, body: consumerGroupBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateConsumerGroup(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.eventHubName,
          input.consumerGroupName,
          input.body
        )
    ),
    makeTool(
      client,
      {
        name: "namespaces_get_messaging_plan",
        description: "Gets the messaging plan for the specified namespace.",
        method: "GET",
        path: `${NAMESPACES}/messagingplan`,
        operationId: "Namespaces_GetMessagingPlan",
        schema: namespaceOnly,
      },
      async (input) =>
        client.getMessagingPlan(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_list_network_rule_sets",
        description: "Gets the list of NetworkRuleSets for a namespace.",
        method: "GET",
        path: `${NAMESPACES}/networkRuleSets`,
        operationId: "Namespaces_ListNetworkRuleSets",
        schema: namespaceOnly,
      },
      async (input) =>
        client.listNetworkRuleSets(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_get_network_rule_set",
        description: "Gets the NetworkRuleSet for a namespace.",
        method: "GET",
        path: `${NAMESPACES}/networkRuleSets/default`,
        operationId: "Namespaces_GetNetworkRuleSet",
        schema: namespaceOnly,
      },
      async (input) =>
        client.getNetworkRuleSet(input.subscriptionId, input.resourceGroupName, input.namespaceName)
    ),
    makeTool(
      client,
      {
        name: "namespaces_create_or_update_network_rule_set",
        description: "Creates or updates the NetworkRuleSet for a namespace.",
        method: "PUT",
        path: `${NAMESPACES}/networkRuleSets/default`,
        operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
        schema: z.object({ ...namespaceScope, body: networkRuleSetBody }).strict(),
      },
      async (input) =>
        client.createOrUpdateNetworkRuleSet(
          input.subscriptionId,
          input.resourceGroupName,
          input.namespaceName,
          input.body
        )
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EventHubClient): McpServer {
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
        const safeName = name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 64);
        return { content: [{ type: "text", text: `Unknown tool: ${safeName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EventHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EventHubClient());
