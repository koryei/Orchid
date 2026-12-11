import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redact,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ConsumerGroupListResult,
  type ConsumerGroupResource,
  type EventHubListResult,
  type EventHubResource,
  type NamespaceListResult,
  type NamespaceResource,
  type OperationListResult,
  type ResourceListKeys,
  type SharedAccessAuthorizationRuleListResult,
  type SharedAccessAuthorizationRuleResource,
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

/** Semantic MCP server exposing every operation of the Azure Event Hubs RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2015-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard ceiling on tool input nodes so a hostile caller cannot exhaust memory. */
const MAX_INPUT_NODES = 2_000;
/** Hard ceiling on tool input nesting so recursive payloads are rejected early. */
const MAX_INPUT_DEPTH = 12;

const OPERATIONS_PATH = "/providers/Microsoft.EventHub/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability";
const NAMESPACES_SUB_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces";
const NAMESPACES_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces";
const NAMESPACE_PATH = `${NAMESPACES_RG_PATH}/{namespaceName}`;
const NS_RULES_PATH = `${NAMESPACE_PATH}/AuthorizationRules`;
const NS_RULE_PATH = `${NS_RULES_PATH}/{authorizationRuleName}`;
const EVENTHUBS_PATH = `${NAMESPACE_PATH}/eventhubs`;
const EVENTHUB_PATH = `${EVENTHUBS_PATH}/{eventHubName}`;
const EH_RULES_PATH = `${EVENTHUB_PATH}/authorizationRules`;
const EH_RULE_PATH = `${EH_RULES_PATH}/{authorizationRuleName}`;
const CONSUMER_GROUPS_PATH = `${EVENTHUB_PATH}/consumergroups`;
const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{consumerGroupName}`;

/**
 * A bounded, control-character free string. Length caps keep validation
 * linear in the input size, so no regex can be driven into ReDoS.
 */
const safeString = (max: number, label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), `${label} must not contain control characters`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal`)
    .refine((value) => !value.includes("/") && !value.includes("\\"), `${label} must not contain path separators`);

const apiVersionSchema = safeString(32, "apiVersion")
  .optional()
  .describe("Client API version query parameter, e.g. 2015-08-01");

const subscriptionIdSchema = safeString(200, "subscriptionId").describe(
  "Subscription credentials that uniquely identify a Microsoft Azure subscription"
);

const resourceGroupNameSchema = safeString(90, "resourceGroupName").describe(
  "Name of the resource group within the azure subscription"
);

const namespaceNameSchema = safeString(50, "namespaceName").describe("The Namespace name");

const eventHubNameSchema = safeString(50, "eventHubName").describe("The Event Hub name");

const authorizationRuleNameSchema = safeString(50, "authorizationRuleName").describe("The authorization rule name");

const consumerGroupNameSchema = safeString(50, "consumerGroupName").describe("The consumer group name");

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .max(3)
  .describe("The rights associated with the rule");

const policyKeySchema = z.enum(["PrimaryKey", "SecondaryKey"]).describe("Key that needs to be regenerated");

const tagsSchema = z
  .record(z.string().min(1).max(64), z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 50, "at most 50 tags")
  .refine(
    (tags) => Object.keys(tags).every((key) => !/[\u0000-\u001f\u007f]/.test(key)),
    "tag keys must not contain control characters"
  )
  .optional()
  .describe("Resource tags");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units"),
    name: z.enum(["Basic", "Standard"]).optional().describe("Name of this SKU"),
    tier: z.enum(["Basic", "Standard", "Premium"]).describe("The billing tier of this particular SKU"),
  })
  .strict();

const namespacePropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("The time the Namespace was created"),
    enabled: z.boolean().optional().describe("Specifies whether this instance is enabled"),
    provisioningState: z.string().max(64).optional().describe("Provisioning state of the Namespace"),
    serviceBusEndpoint: z.string().max(512).optional().describe("Endpoint used to perform Service Bus operations"),
    status: z
      .enum([
        "Unknown",
        "Creating",
        "Created",
        "Activating",
        "Enabling",
        "Active",
        "Disabling",
        "Disabled",
        "SoftDeleting",
        "SoftDeleted",
        "Removing",
        "Removed",
        "Failed",
      ])
      .optional()
      .describe("State of the Namespace"),
    updatedAt: z.string().max(64).optional().describe("The time the Namespace was updated"),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    messageRetentionInDays: z.number().int().min(1).max(7).optional().describe("Number of days to retain the events"),
    partitionCount: z.number().int().min(1).max(32).optional().describe("Number of partitions created for the Event Hub"),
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
      .optional()
      .describe("Enumerates the possible values for the status of the Event Hub"),
  })
  .strict();

const consumerGroupPropertiesSchema = z
  .object({ userMetadata: z.string().max(1024).optional().describe("The user metadata") })
  .strict();

const rulePropertiesSchema = z.object({ rights: rightsSchema }).strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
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

const namespaceRuleSchema = namespaceSchema
  .extend({ authorizationRuleName: authorizationRuleNameSchema })
  .strict();

const eventHubSchema = namespaceSchema.extend({ eventHubName: eventHubNameSchema }).strict();

const eventHubRuleSchema = eventHubSchema
  .extend({ authorizationRuleName: authorizationRuleNameSchema })
  .strict();

const consumerGroupSchema = eventHubSchema
  .extend({ consumerGroupName: consumerGroupNameSchema })
  .strict();

const checkNameSchema = subscriptionSchema
  .extend({ name: safeString(50, "name").describe("Name to check the namespace name availability") })
  .strict();

const namespaceBodySchema = namespaceSchema
  .extend({
    location: z.string().min(1).max(64).describe("Namespace location"),
    sku: skuSchema.optional().describe("SKU parameters supplied to the create Namespace operation"),
    tags: tagsSchema,
    properties: namespacePropertiesSchema.optional(),
  })
  .strict();

const namespaceUpdateSchema = namespaceSchema
  .extend({ sku: skuSchema.optional(), tags: tagsSchema })
  .strict();

const namespaceRuleBodySchema = namespaceRuleSchema
  .extend({
    location: z.string().max(64).optional().describe("Data center location"),
    name: z.string().max(50).optional().describe("Name of the AuthorizationRule"),
    properties: rulePropertiesSchema
      .optional()
      .describe("Properties supplied to create or update a shared access authorization rule"),
  })
  .strict();

const eventHubBodySchema = eventHubSchema
  .extend({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the Event Hub"),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
    properties: eventHubPropertiesSchema.optional(),
  })
  .strict();

const eventHubRuleBodySchema = eventHubRuleSchema
  .extend({
    location: z.string().max(64).optional().describe("Data center location"),
    name: z.string().max(50).optional().describe("Name of the AuthorizationRule"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const consumerGroupBodySchema = consumerGroupSchema
  .extend({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the consumer group"),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
    properties: consumerGroupPropertiesSchema.optional(),
  })
  .strict();

const regenerateKeysSchema = z.object({ policykey: policyKeySchema.optional() }).strict();

const namespaceRegenerateSchema = namespaceRuleSchema.merge(regenerateKeysSchema);
const eventHubRegenerateSchema = eventHubRuleSchema.merge(regenerateKeysSchema);

/**
 * Cheap pre-parse guard: rejects oversized or deeply nested payloads before
 * Zod walks them, so a hostile caller cannot trigger quadratic work.
 */
function assertBoundedInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return `Input rejected: more than ${MAX_INPUT_NODES} nodes`;
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      return `Input rejected: nesting deeper than ${MAX_INPUT_DEPTH} levels`;
    }
    const current = item.value;
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const entry of Object.values(current)) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
  return null;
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
    return { content: [{ type: "text", text: redact(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redact(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const bounded = assertBoundedInput(input);
  if (bounded !== null) {
    return { content: [{ type: "text", text: bounded }], isError: true };
  }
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
  return [
    {
      name: "operations_list",
      description: `Lists all of the available Event Hub REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          (parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: `Checks whether the given Namespace name is available from POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          (parsed): Promise<CheckNameAvailabilityResult> =>
            client.namespacesCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: { name: parsed.name },
            })
        ),
    },
    {
      name: "namespaces_list_by_subscription",
      description: `Lists all Namespaces within a subscription from GET ${NAMESPACES_SUB_PATH}.`,
      method: "GET",
      path: NAMESPACES_SUB_PATH,
      operationId: "Namespaces_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          (parsed): Promise<NamespaceListResult> =>
            client.namespacesListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: `Lists the Namespaces within a resource group from GET ${NAMESPACES_RG_PATH}.`,
      method: "GET",
      path: NAMESPACES_RG_PATH,
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          (parsed): Promise<NamespaceListResult> =>
            client.namespacesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "namespaces_get",
      description: `Gets the description of a Namespace from GET ${NAMESPACE_PATH}.`,
      method: "GET",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, (parsed): Promise<NamespaceResource> => client.namespacesGet(parsed)),
    },
    {
      name: "namespaces_create_or_update",
      description: `Creates or updates a Namespace (idempotent) from PUT ${NAMESPACE_PATH}.`,
      method: "PUT",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceBodySchema,
      handler: (input) =>
        run(
          namespaceBodySchema,
          input,
          (parsed): Promise<NamespaceResource> =>
            client.namespacesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              apiVersion: parsed.apiVersion,
              body: {
                location: parsed.location,
                sku: parsed.sku,
                tags: parsed.tags,
                properties: parsed.properties,
              },
            })
        ),
    },
    {
      name: "namespaces_update",
      description: `Patches an existing Namespace from PATCH ${NAMESPACE_PATH}.`,
      method: "PATCH",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateSchema,
      handler: (input) =>
        run(
          namespaceUpdateSchema,
          input,
          (parsed): Promise<NamespaceResource> =>
            client.namespacesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              apiVersion: parsed.apiVersion,
              body: { sku: parsed.sku, tags: parsed.tags },
            })
        ),
    },
    {
      name: "namespaces_delete",
      description: `Deletes a Namespace and every associated resource from DELETE ${NAMESPACE_PATH}.`,
      method: "DELETE",
      path: NAMESPACE_PATH,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, (parsed): Promise<void> => client.namespacesDelete(parsed)),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: `Gets a list of authorization rules for a Namespace from GET ${NS_RULES_PATH}.`,
      method: "GET",
      path: NS_RULES_PATH,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(
          namespaceSchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
            client.namespacesListAuthorizationRules(parsed)
        ),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: `Gets an AuthorizationRule of a Namespace by rule name from GET ${NS_RULE_PATH}.`,
      method: "GET",
      path: NS_RULE_PATH,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(
          namespaceRuleSchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
            client.namespacesGetAuthorizationRule(parsed)
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: `Creates or updates an AuthorizationRule for a Namespace from PUT ${NS_RULE_PATH}.`,
      method: "PUT",
      path: NS_RULE_PATH,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleBodySchema,
      handler: (input) =>
        run(
          namespaceRuleBodySchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
            client.namespacesCreateOrUpdateAuthorizationRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
              apiVersion: parsed.apiVersion,
              body: { location: parsed.location, name: parsed.name, properties: parsed.properties },
            })
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: `Deletes an AuthorizationRule for a Namespace from DELETE ${NS_RULE_PATH}.`,
      method: "DELETE",
      path: NS_RULE_PATH,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(
          namespaceRuleSchema,
          input,
          (parsed): Promise<void> => client.namespacesDeleteAuthorizationRule(parsed)
        ),
    },
    {
      name: "namespaces_list_keys",
      description: `Gets the primary and secondary connection strings for the Namespace from POST ${NS_RULE_PATH}/listKeys.`,
      method: "POST",
      path: `${NS_RULE_PATH}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(
          namespaceRuleSchema,
          input,
          (parsed): Promise<ResourceListKeys> => client.namespacesListKeys(parsed)
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: `Regenerates the primary or secondary connection strings for the Namespace from POST ${NS_RULE_PATH}/regenerateKeys.`,
      method: "POST",
      path: `${NS_RULE_PATH}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: namespaceRegenerateSchema,
      handler: (input) =>
        run(
          namespaceRegenerateSchema,
          input,
          (parsed): Promise<ResourceListKeys> =>
            client.namespacesRegenerateKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
              apiVersion: parsed.apiVersion,
              body: { policykey: parsed.policykey },
            })
        ),
    },
    {
      name: "event_hubs_list_all",
      description: `Gets all the Event Hubs in a Namespace from GET ${EVENTHUBS_PATH}.`,
      method: "GET",
      path: EVENTHUBS_PATH,
      operationId: "EventHubs_ListAll",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(
          namespaceSchema,
          input,
          (parsed): Promise<EventHubListResult> => client.eventHubsListAll(parsed)
        ),
    },
    {
      name: "event_hubs_get",
      description: `Gets an Event Hub description from GET ${EVENTHUB_PATH}.`,
      method: "GET",
      path: EVENTHUB_PATH,
      operationId: "EventHubs_Get",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, (parsed): Promise<EventHubResource> => client.eventHubsGet(parsed)),
    },
    {
      name: "event_hubs_create_or_update",
      description: `Creates or updates an Event Hub within a Namespace from PUT ${EVENTHUB_PATH}.`,
      method: "PUT",
      path: EVENTHUB_PATH,
      operationId: "EventHubs_CreateOrUpdate",
      inputSchema: eventHubBodySchema,
      handler: (input) =>
        run(
          eventHubBodySchema,
          input,
          (parsed): Promise<EventHubResource> =>
            client.eventHubsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              apiVersion: parsed.apiVersion,
              body: {
                location: parsed.location,
                name: parsed.name,
                type: parsed.type,
                properties: parsed.properties,
              },
            })
        ),
    },
    {
      name: "event_hubs_delete",
      description: `Deletes an Event Hub from the specified Namespace and resource group from DELETE ${EVENTHUB_PATH}.`,
      method: "DELETE",
      path: EVENTHUB_PATH,
      operationId: "EventHubs_Delete",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, (parsed): Promise<void> => client.eventHubsDelete(parsed)),
    },
    {
      name: "event_hubs_list_authorization_rules",
      description: `Gets the authorization rules for an Event Hub from GET ${EH_RULES_PATH}.`,
      method: "GET",
      path: EH_RULES_PATH,
      operationId: "EventHubs_ListAuthorizationRules",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(
          eventHubSchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
            client.eventHubsListAuthorizationRules(parsed)
        ),
    },
    {
      name: "event_hubs_get_authorization_rule",
      description: `Gets an AuthorizationRule for an Event Hub by rule name from GET ${EH_RULE_PATH}.`,
      method: "GET",
      path: EH_RULE_PATH,
      operationId: "EventHubs_GetAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(
          eventHubRuleSchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
            client.eventHubsGetAuthorizationRule(parsed)
        ),
    },
    {
      name: "event_hubs_post_authorization_rule",
      description: `Posts an AuthorizationRule for an Event Hub by rule name from POST ${EH_RULE_PATH}.`,
      method: "POST",
      path: EH_RULE_PATH,
      operationId: "EventHubs_PostAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(
          eventHubRuleSchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
            client.eventHubsPostAuthorizationRule(parsed)
        ),
    },
    {
      name: "event_hubs_create_or_update_authorization_rule",
      description: `Creates or updates an AuthorizationRule for an Event Hub from PUT ${EH_RULE_PATH}.`,
      method: "PUT",
      path: EH_RULE_PATH,
      operationId: "EventHubs_CreateOrUpdateAuthorizationRule",
      inputSchema: eventHubRuleBodySchema,
      handler: (input) =>
        run(
          eventHubRuleBodySchema,
          input,
          (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
            client.eventHubsCreateOrUpdateAuthorizationRule({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
              apiVersion: parsed.apiVersion,
              body: { location: parsed.location, name: parsed.name, properties: parsed.properties },
            })
        ),
    },
    {
      name: "event_hubs_delete_authorization_rule",
      description: `Deletes an Event Hub AuthorizationRule from DELETE ${EH_RULE_PATH}.`,
      method: "DELETE",
      path: EH_RULE_PATH,
      operationId: "EventHubs_DeleteAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(
          eventHubRuleSchema,
          input,
          (parsed): Promise<void> => client.eventHubsDeleteAuthorizationRule(parsed)
        ),
    },
    {
      name: "event_hubs_list_keys",
      description: `Gets the ACS and SAS connection strings for the Event Hub from POST ${EH_RULE_PATH}/ListKeys.`,
      method: "POST",
      path: `${EH_RULE_PATH}/ListKeys`,
      operationId: "EventHubs_ListKeys",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(
          eventHubRuleSchema,
          input,
          (parsed): Promise<ResourceListKeys> => client.eventHubsListKeys(parsed)
        ),
    },
    {
      name: "event_hubs_regenerate_keys",
      description: `Regenerates the ACS and SAS connection strings for the Event Hub from POST ${EH_RULE_PATH}/regenerateKeys.`,
      method: "POST",
      path: `${EH_RULE_PATH}/regenerateKeys`,
      operationId: "EventHubs_RegenerateKeys",
      inputSchema: eventHubRegenerateSchema,
      handler: (input) =>
        run(
          eventHubRegenerateSchema,
          input,
          (parsed): Promise<ResourceListKeys> =>
            client.eventHubsRegenerateKeys({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
              apiVersion: parsed.apiVersion,
              body: { policykey: parsed.policykey },
            })
        ),
    },
    {
      name: "consumer_groups_list_all",
      description: `Gets all the consumer groups in an Event Hub from GET ${CONSUMER_GROUPS_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUPS_PATH,
      operationId: "ConsumerGroups_ListAll",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(
          eventHubSchema,
          input,
          (parsed): Promise<ConsumerGroupListResult> => client.consumerGroupsListAll(parsed)
        ),
    },
    {
      name: "consumer_groups_get",
      description: `Gets a description for the specified consumer group from GET ${CONSUMER_GROUP_PATH}.`,
      method: "GET",
      path: CONSUMER_GROUP_PATH,
      operationId: "ConsumerGroups_Get",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          (parsed): Promise<ConsumerGroupResource> => client.consumerGroupsGet(parsed)
        ),
    },
    {
      name: "consumer_groups_create_or_update",
      description: `Creates or updates a consumer group within a Namespace from PUT ${CONSUMER_GROUP_PATH}.`,
      method: "PUT",
      path: CONSUMER_GROUP_PATH,
      operationId: "ConsumerGroups_CreateOrUpdate",
      inputSchema: consumerGroupBodySchema,
      handler: (input) =>
        run(
          consumerGroupBodySchema,
          input,
          (parsed): Promise<ConsumerGroupResource> =>
            client.consumerGroupsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              consumerGroupName: parsed.consumerGroupName,
              apiVersion: parsed.apiVersion,
              body: {
                location: parsed.location,
                name: parsed.name,
                type: parsed.type,
                properties: parsed.properties,
              },
            })
        ),
    },
    {
      name: "consumer_groups_delete",
      description: `Deletes a consumer group from the specified Event Hub and resource group from DELETE ${CONSUMER_GROUP_PATH}.`,
      method: "DELETE",
      path: CONSUMER_GROUP_PATH,
      operationId: "ConsumerGroups_Delete",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(
          consumerGroupSchema,
          input,
          (parsed): Promise<void> => client.consumerGroupsDelete(parsed)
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
        return { content: [{ type: "text", text: redact(`Unknown tool: ${name}`) }], isError: true };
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
