import { z } from "zod";
import {
  ApiError,
  ServiceBusClient,
  type ClientOptions,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceUpdateParameters,
  type MessagingPlan,
  type QueueCreateOrUpdateParameters,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  type SubscriptionCreateOrUpdateParameters,
  type TopicCreateOrUpdateParameters,
} from "./client";
import { assertSafeJson, redactSecret } from "./security";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Summary of a tool as reported by `tools/list`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Service Bus RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2014-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const NS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces/{namespaceName}";

/** Maximum number of keys accepted in a JSON request body. */
const MAX_BODY_KEYS = 128;

/** Build a Zod object schema that rejects unknown keys. */
function strictObject<T extends z.ZodRawShape>(shape: T): z.ZodObject<T, "strict"> {
  return z.object(shape).strict();
}

// ---- shared schema fragments -------------------------------------------------

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "api-version must look like YYYY-MM-DD")
  .optional()
  .describe("Client API version query parameter, defaults to 2014-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Resource group within the Azure subscription");

const namespaceNameSchema = z.string().min(6).max(50).describe("The namespace name");

const ruleNameSchema = z.string().min(1).max(50).describe("The authorization rule name");

const queueNameSchema = z.string().min(1).max(50).describe("The queue name");

const topicNameSchema = z.string().min(1).max(50).describe("The topic name");

const subscriptionNameSchema = z.string().min(1).max(50).describe("The subscription name");

const eventHubNameSchema = z.string().min(1).max(50).describe("The eventhub name");

const jsonObjectSchema = z
  .record(z.string(), z.unknown())
  .refine((value) => Object.keys(value).length <= MAX_BODY_KEYS, "JSON request body has too many keys")
  .describe("JSON request body object");

/** Normalise a Zod issue path so prototype-polluting keys are never echoed. */
function issuePath(path: ReadonlyArray<string | number>): string {
  if (path.length === 0) {
    return "input";
  }
  return path
    .map((part) => (typeof part === "number" ? `[${part}]` : String(part).replace(/[^\w-]/g, "_")))
    .join(".");
}

/** Serialise a value without recursing forever on circular structures. */
function safeStringify(value: unknown): string {
  if (value === undefined) {
    return "null";
  }
  if (typeof value === "string") {
    return value;
  }
  const seen = new Set<object>();
  try {
    return JSON.stringify(value, (_key, inner: unknown) => {
      if (inner === null || typeof inner !== "object") {
        return inner;
      }
      if (seen.has(inner)) {
        return "[Circular]";
      }
      seen.add(inner);
      if (Array.isArray(inner)) {
        return inner;
      }
      const plain: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(inner as Record<string, unknown>)) {
        plain[key] = entry;
      }
      return plain;
    });
  } catch {
    return "[Unserializable]";
  }
}

// ---- composed object schemas -------------------------------------------------

const operationsSchema = strictObject({ apiVersion: apiVersionSchema });

const checkNameSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  name: z.string().min(1).max(50).describe("The namespace name to check for availability"),
  apiVersion: apiVersionSchema,
});

const scopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
});

const groupScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
});

const namespaceScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  apiVersion: apiVersionSchema,
});

const namespaceRuleScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  authorizationRuleName: ruleNameSchema,
  apiVersion: apiVersionSchema,
});

const queueScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  queueName: queueNameSchema,
  apiVersion: apiVersionSchema,
});

const queueRuleScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  queueName: queueNameSchema,
  authorizationRuleName: ruleNameSchema,
  apiVersion: apiVersionSchema,
});

const topicScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  topicName: topicNameSchema,
  apiVersion: apiVersionSchema,
});

const topicRuleScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  topicName: topicNameSchema,
  authorizationRuleName: ruleNameSchema,
  apiVersion: apiVersionSchema,
});

const topicSubscriptionScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  topicName: topicNameSchema,
  subscriptionName: subscriptionNameSchema,
  apiVersion: apiVersionSchema,
});

const eventHubScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  eventhubName: eventHubNameSchema,
  apiVersion: apiVersionSchema,
});

const eventHubRuleScopeSchema = strictObject({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  namespaceName: namespaceNameSchema,
  eventhubName: eventHubNameSchema,
  authorizationRuleName: ruleNameSchema,
  apiVersion: apiVersionSchema,
});

// ---- helpers -----------------------------------------------------------------

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: safeStringify(data) }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issuePath(issue.path)}: ${issue.message}`);
    const text = redactSecret(`Invalid input: ${detail.join("; ")}`, secret);
    return { content: [{ type: "text", text }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = redactSecret(status > 0 ? `${status}: ${message}` : message, secret);
  return { content: [{ type: "text", text }], isError: true };
}

function asObject(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Request body must be a JSON object");
  }
  assertSafeJson(value, "request body");
  return value as Record<string, unknown>;
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = def.schema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await def.execute(parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function createTools(client: ServiceBusClient): readonly McpTool[] {
  interface NamespaceScopeInput {
    subscriptionId: string;
    resourceGroupName: string;
    namespaceName: string;
    apiVersion?: string;
  }

  const base = (
    input: NamespaceScopeInput
  ): { subscriptionId: string; resourceGroupName: string; namespaceName: string; apiVersion?: string } => ({
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    namespaceName: input.namespaceName,
    apiVersion: input.apiVersion,
  });

  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available ServiceBus REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ServiceBus/operations",
      operationId: "Operations_List",
      schema: operationsSchema,
      execute: (input) => client.operationsList({ apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "namespaces_check_name_availability",
      description: "Checks the availability of the given namespace name.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameAvailability",
      operationId: "Namespaces_CheckNameAvailability",
      schema: checkNameSchema,
      execute: (input) =>
        client.namespacesCheckNameAvailability({
          subscriptionId: input.subscriptionId,
          name: input.name,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "namespaces_check_namespace_availability",
      description: "Checks the availability of the given namespace name through the legacy CheckNameSpaceAvailability route.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/CheckNameSpaceAvailability",
      operationId: "Namespaces_CheckNameSpaceAvailability",
      schema: checkNameSchema,
      execute: (input) =>
        client.namespacesCheckNameSpaceAvailability({
          subscriptionId: input.subscriptionId,
          name: input.name,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "namespaces_list_by_subscription",
      description: "Gets all the available namespaces within the subscription, irrespective of resource groups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus/namespaces",
      operationId: "Namespaces_ListBySubscription",
      schema: scopeSchema,
      execute: (input) =>
        client.namespacesListBySubscription({ subscriptionId: input.subscriptionId, apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "namespaces_list_by_resource_group",
      description: "Gets the available namespaces within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus/namespaces",
      operationId: "Namespaces_ListByResourceGroup",
      schema: groupScopeSchema,
      execute: (input) =>
        client.namespacesListByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "namespaces_delete",
      description: "Deletes an existing namespace. This also removes all associated resources under the namespace.",
      method: "DELETE",
      path: NS_PATH,
      operationId: "Namespaces_Delete",
      schema: namespaceScopeSchema,
      execute: (input) => client.namespacesDelete(base(input)),
    }),
    defineTool({
      name: "namespaces_get",
      description: "Gets a description for the specified namespace.",
      method: "GET",
      path: NS_PATH,
      operationId: "Namespaces_Get",
      schema: namespaceScopeSchema,
      execute: (input) => client.namespacesGet(base(input)),
    }),
    defineTool({
      name: "namespaces_update",
      description: "Updates a service namespace. This operation is idempotent.",
      method: "PATCH",
      path: NS_PATH,
      operationId: "Namespaces_Update",
      schema: namespaceScopeSchema.extend({
        body: jsonObjectSchema.describe("NamespaceUpdateParameters"),
      }),
      execute: (input) =>
        client.namespacesUpdate(base(input), asObject(input.body) as unknown as NamespaceUpdateParameters),
    }),
    defineTool({
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace. This operation is idempotent.",
      method: "PUT",
      path: NS_PATH,
      operationId: "Namespaces_CreateOrUpdate",
      schema: namespaceScopeSchema.extend({
        body: jsonObjectSchema.describe("NamespaceCreateOrUpdateParameters"),
      }),
      execute: (input) =>
        client.namespacesCreateOrUpdate(
          base(input),
          asObject(input.body) as unknown as NamespaceCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: `${NS_PATH}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      schema: namespaceScopeSchema,
      execute: (input) => client.namespacesListAuthorizationRules(base(input)),
    }),
    defineTool({
      name: "namespaces_list_post_authorization_rules",
      description: "Gets the authorization rules for a namespace using POST.",
      method: "POST",
      path: `${NS_PATH}/AuthorizationRules`,
      operationId: "Namespaces_ListPostAuthorizationRules",
      schema: namespaceScopeSchema,
      execute: (input) => client.namespacesListPostAuthorizationRules(base(input)),
    }),
    defineTool({
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: `${NS_PATH}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_DeleteAuthorizationRule",
      schema: namespaceRuleScopeSchema,
      execute: (input) =>
        client.namespacesDeleteAuthorizationRule({
          ...base(input),
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by rule name.",
      method: "GET",
      path: `${NS_PATH}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_GetAuthorizationRule",
      schema: namespaceRuleScopeSchema,
      execute: (input) =>
        client.namespacesGetAuthorizationRule({
          ...base(input),
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "namespaces_post_authorization_rule",
      description: "Gets an authorization rule for a namespace by rule name using POST.",
      method: "POST",
      path: `${NS_PATH}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_PostAuthorizationRule",
      schema: namespaceRuleScopeSchema,
      execute: (input) =>
        client.namespacesPostAuthorizationRule({
          ...base(input),
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a namespace.",
      method: "PUT",
      path: `${NS_PATH}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      schema: namespaceRuleScopeSchema.extend({
        body: jsonObjectSchema.describe("SharedAccessAuthorizationRuleCreateOrUpdateParameters"),
      }),
      execute: (input) =>
        client.namespacesCreateOrUpdateAuthorizationRule(
          { ...base(input), authorizationRuleName: input.authorizationRuleName },
          asObject(input.body) as unknown as SharedAccessAuthorizationRuleCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "event_hub_list_authorization_rules",
      description: "Gets authorization rules for an event hub.",
      method: "GET",
      path: `${NS_PATH}/eventhubs/{eventhubName}/authorizationRules`,
      operationId: "EventHub_ListAuthorizationRules",
      schema: eventHubScopeSchema,
      execute: (input) =>
        client.eventHubListAuthorizationRules({ ...base(input), eventhubName: input.eventhubName }),
    }),
    defineTool({
      name: "event_hub_get_authorization_rule",
      description: "Returns the specified event hub authorization rule.",
      method: "GET",
      path: `${NS_PATH}/eventhubs/{eventhubName}/authorizationRules/{authorizationRuleName}`,
      operationId: "EventHub_GetAuthorizationRule",
      schema: eventHubRuleScopeSchema,
      execute: (input) =>
        client.eventHubGetAuthorizationRule({
          ...base(input),
          eventhubName: input.eventhubName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "messaging_plan_get",
      description: "Gets the messaging plan for the specified namespace.",
      method: "GET",
      path: `${NS_PATH}/messagingplan`,
      operationId: "MessagingPlan_Get",
      schema: namespaceScopeSchema,
      execute: (input) => client.messagingPlanGet(base(input)),
    }),
    defineTool({
      name: "messaging_plan_create_or_update",
      description: "Creates or updates a messaging plan for a namespace.",
      method: "PUT",
      path: `${NS_PATH}/messagingplan`,
      operationId: "MessagingPlan_CreateOrUpdate",
      schema: namespaceScopeSchema.extend({ body: jsonObjectSchema.describe("MessagingPlan") }),
      execute: (input) =>
        client.messagingPlanCreateOrUpdate(base(input), asObject(input.body) as unknown as MessagingPlan),
    }),
    defineTool({
      name: "queues_list_all",
      description: "Gets the queues within a namespace.",
      method: "GET",
      path: `${NS_PATH}/queues`,
      operationId: "Queues_ListAll",
      schema: namespaceScopeSchema,
      execute: (input) => client.queuesListAll(base(input)),
    }),
    defineTool({
      name: "queues_delete",
      description: "Deletes a queue from the specified namespace in a resource group.",
      method: "DELETE",
      path: `${NS_PATH}/queues/{queueName}`,
      operationId: "Queues_Delete",
      schema: queueScopeSchema,
      execute: (input) => client.queuesDelete({ ...base(input), queueName: input.queueName }),
    }),
    defineTool({
      name: "queues_get",
      description: "Returns a description for the specified queue.",
      method: "GET",
      path: `${NS_PATH}/queues/{queueName}`,
      operationId: "Queues_Get",
      schema: queueScopeSchema,
      execute: (input) => client.queuesGet({ ...base(input), queueName: input.queueName }),
    }),
    defineTool({
      name: "queues_create_or_update",
      description: "Creates or updates a Service Bus queue. This operation is idempotent.",
      method: "PUT",
      path: `${NS_PATH}/queues/{queueName}`,
      operationId: "Queues_CreateOrUpdate",
      schema: queueScopeSchema.extend({ body: jsonObjectSchema.describe("QueueCreateOrUpdateParameters") }),
      execute: (input) =>
        client.queuesCreateOrUpdate(
          { ...base(input), queueName: input.queueName },
          asObject(input.body) as unknown as QueueCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "queues_list_authorization_rules",
      description: "Gets all authorization rules for a queue.",
      method: "GET",
      path: `${NS_PATH}/queues/{queueName}/authorizationRules`,
      operationId: "Queues_ListAuthorizationRules",
      schema: queueScopeSchema,
      execute: (input) => client.queuesListAuthorizationRules({ ...base(input), queueName: input.queueName }),
    }),
    defineTool({
      name: "queues_delete_authorization_rule",
      description: "Deletes a queue authorization rule.",
      method: "DELETE",
      path: `${NS_PATH}/queues/{queueName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Queues_DeleteAuthorizationRule",
      schema: queueRuleScopeSchema,
      execute: (input) =>
        client.queuesDeleteAuthorizationRule({
          ...base(input),
          queueName: input.queueName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "queues_get_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name.",
      method: "GET",
      path: `${NS_PATH}/queues/{queueName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Queues_GetAuthorizationRule",
      schema: queueRuleScopeSchema,
      execute: (input) =>
        client.queuesGetAuthorizationRule({
          ...base(input),
          queueName: input.queueName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "queues_post_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name using POST.",
      method: "POST",
      path: `${NS_PATH}/queues/{queueName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Queues_PostAuthorizationRule",
      schema: queueRuleScopeSchema,
      execute: (input) =>
        client.queuesPostAuthorizationRule({
          ...base(input),
          queueName: input.queueName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "queues_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a queue.",
      method: "PUT",
      path: `${NS_PATH}/queues/{queueName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Queues_CreateOrUpdateAuthorizationRule",
      schema: queueRuleScopeSchema.extend({
        body: jsonObjectSchema.describe("SharedAccessAuthorizationRuleCreateOrUpdateParameters"),
      }),
      execute: (input) =>
        client.queuesCreateOrUpdateAuthorizationRule(
          { ...base(input), queueName: input.queueName, authorizationRuleName: input.authorizationRuleName },
          asObject(input.body) as unknown as SharedAccessAuthorizationRuleCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "topics_list_all",
      description: "Gets all the topics in a namespace.",
      method: "GET",
      path: `${NS_PATH}/topics`,
      operationId: "Topics_ListAll",
      schema: namespaceScopeSchema,
      execute: (input) => client.topicsListAll(base(input)),
    }),
    defineTool({
      name: "topics_delete",
      description: "Deletes a topic from the specified namespace and resource group.",
      method: "DELETE",
      path: `${NS_PATH}/topics/{topicName}`,
      operationId: "Topics_Delete",
      schema: topicScopeSchema,
      execute: (input) => client.topicsDelete({ ...base(input), topicName: input.topicName }),
    }),
    defineTool({
      name: "topics_get",
      description: "Returns a description for the specified topic.",
      method: "GET",
      path: `${NS_PATH}/topics/{topicName}`,
      operationId: "Topics_Get",
      schema: topicScopeSchema,
      execute: (input) => client.topicsGet({ ...base(input), topicName: input.topicName }),
    }),
    defineTool({
      name: "topics_create_or_update",
      description: "Creates a topic in the specified namespace.",
      method: "PUT",
      path: `${NS_PATH}/topics/{topicName}`,
      operationId: "Topics_CreateOrUpdate",
      schema: topicScopeSchema.extend({ body: jsonObjectSchema.describe("TopicCreateOrUpdateParameters") }),
      execute: (input) =>
        client.topicsCreateOrUpdate(
          { ...base(input), topicName: input.topicName },
          asObject(input.body) as unknown as TopicCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "topics_list_authorization_rules",
      description: "Gets authorization rules for a topic.",
      method: "GET",
      path: `${NS_PATH}/topics/{topicName}/authorizationRules`,
      operationId: "Topics_ListAuthorizationRules",
      schema: topicScopeSchema,
      execute: (input) => client.topicsListAuthorizationRules({ ...base(input), topicName: input.topicName }),
    }),
    defineTool({
      name: "topics_delete_authorization_rule",
      description: "Deletes a topic authorization rule.",
      method: "DELETE",
      path: `${NS_PATH}/topics/{topicName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Topics_DeleteAuthorizationRule",
      schema: topicRuleScopeSchema,
      execute: (input) =>
        client.topicsDeleteAuthorizationRule({
          ...base(input),
          topicName: input.topicName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "topics_get_authorization_rule",
      description: "Returns the specified topic authorization rule.",
      method: "GET",
      path: `${NS_PATH}/topics/{topicName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Topics_GetAuthorizationRule",
      schema: topicRuleScopeSchema,
      execute: (input) =>
        client.topicsGetAuthorizationRule({
          ...base(input),
          topicName: input.topicName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "topics_post_authorization_rule",
      description: "Returns the specified topic authorization rule using POST.",
      method: "POST",
      path: `${NS_PATH}/topics/{topicName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Topics_PostAuthorizationRule",
      schema: topicRuleScopeSchema,
      execute: (input) =>
        client.topicsPostAuthorizationRule({
          ...base(input),
          topicName: input.topicName,
          authorizationRuleName: input.authorizationRuleName,
        }),
    }),
    defineTool({
      name: "topics_create_or_update_authorization_rule",
      description: "Creates an authorization rule for the specified topic.",
      method: "PUT",
      path: `${NS_PATH}/topics/{topicName}/authorizationRules/{authorizationRuleName}`,
      operationId: "Topics_CreateOrUpdateAuthorizationRule",
      schema: topicRuleScopeSchema.extend({
        body: jsonObjectSchema.describe("SharedAccessAuthorizationRuleCreateOrUpdateParameters"),
      }),
      execute: (input) =>
        client.topicsCreateOrUpdateAuthorizationRule(
          { ...base(input), topicName: input.topicName, authorizationRuleName: input.authorizationRuleName },
          asObject(input.body) as unknown as SharedAccessAuthorizationRuleCreateOrUpdateParameters
        ),
    }),
    defineTool({
      name: "subscriptions_list_all",
      description: "Lists all the subscriptions under a specified topic.",
      method: "GET",
      path: `${NS_PATH}/topics/{topicName}/subscriptions`,
      operationId: "Subscriptions_ListAll",
      schema: topicScopeSchema,
      execute: (input) => client.subscriptionsListAll({ ...base(input), topicName: input.topicName }),
    }),
    defineTool({
      name: "subscriptions_delete",
      description: "Deletes a subscription from the specified topic.",
      method: "DELETE",
      path: `${NS_PATH}/topics/{topicName}/subscriptions/{subscriptionName}`,
      operationId: "Subscriptions_Delete",
      schema: topicSubscriptionScopeSchema,
      execute: (input) =>
        client.subscriptionsDelete({
          ...base(input),
          topicName: input.topicName,
          subscriptionName: input.subscriptionName,
        }),
    }),
    defineTool({
      name: "subscriptions_get",
      description: "Returns a subscription description for the specified topic.",
      method: "GET",
      path: `${NS_PATH}/topics/{topicName}/subscriptions/{subscriptionName}`,
      operationId: "Subscriptions_Get",
      schema: topicSubscriptionScopeSchema,
      execute: (input) =>
        client.subscriptionsGet({
          ...base(input),
          topicName: input.topicName,
          subscriptionName: input.subscriptionName,
        }),
    }),
    defineTool({
      name: "subscriptions_create_or_update",
      description: "Creates a topic subscription.",
      method: "PUT",
      path: `${NS_PATH}/topics/{topicName}/subscriptions/{subscriptionName}`,
      operationId: "Subscriptions_CreateOrUpdate",
      schema: topicSubscriptionScopeSchema.extend({
        body: jsonObjectSchema.describe("SubscriptionCreateOrUpdateParameters"),
      }),
      execute: (input) =>
        client.subscriptionsCreateOrUpdate(
          { ...base(input), topicName: input.topicName, subscriptionName: input.subscriptionName },
          asObject(input.body) as unknown as SubscriptionCreateOrUpdateParameters
        ),
    }),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceBusClient): readonly McpTool[] {
  return createTools(client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceBusClient): McpServer {
  const tools = createTools(client);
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createTools(new ServiceBusClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceBusClient());

/** Re-exported option type so consumers can configure the MCP server. */
export type { ClientOptions };
