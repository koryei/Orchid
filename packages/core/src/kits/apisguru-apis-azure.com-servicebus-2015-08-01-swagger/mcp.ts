/**
 * Semantic MCP server of the Azure Service Bus API: one tool per OpenAPI
 * operation, each bound to the SDK method of the same operation.
 */
import type { OrchidClient } from "./client";
import {
  NS,
  NS_RULE,
  NS_RULES,
  QUEUE,
  QUEUE_RULE,
  QUEUE_RULES,
  QUEUES,
  ROOT,
  SUB,
  RG,
  SUBSCRIPTION,
  SUBSCRIPTIONS,
  TOPIC,
  TOPIC_RULE,
  TOPIC_RULES,
  TOPICS,
  SERVER_NAME,
  SERVER_VERSION,
  errorResult,
  nameAvailabilitySchema,
  namespaceRuleRegenerateSchema,
  namespaceRuleScopeSchema,
  namespaceRuleWithBodySchema,
  namespaceScopeSchema,
  namespaceUpdateInputSchema,
  namespaceWithBodySchema,
  nsOf,
  operationsListSchema,
  queueOf,
  queueRuleRegenerateSchema,
  queueRuleScopeSchema,
  queueRuleWithBodySchema,
  queueScopeSchema,
  queueWithBodySchema,
  resourceGroupScopeSchema,
  run,
  subscriptionScopeOfTopicSchema,
  subscriptionScopeSchema,
  subscriptionWithBodySchema,
  topicOf,
  topicRuleRegenerateSchema,
  topicRuleScopeSchema,
  topicRuleWithBodySchema,
  topicScopeSchema,
  topicWithBodySchema,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp-schemas";
import type {
  CheckNameAvailability,
  CheckNameAvailabilityResult,
  NamespaceCreateOrUpdateParameters,
  NamespaceListResult,
  NamespaceResource,
  NamespaceUpdateParameters,
  OperationListResult,
  QueueCreateOrUpdateParameters,
  QueueListResult,
  QueueResource,
  RegenerateKeysParameters,
  ResourceListKeys,
  SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  SharedAccessAuthorizationRuleListResult,
  SharedAccessAuthorizationRuleResource,
  SubscriptionCreateOrUpdateParameters,
  SubscriptionListResult,
  SubscriptionResource,
  TopicCreateOrUpdateParameters,
  TopicListResult,
  TopicResource,
} from "./models";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available ServiceBus REST API operations.",
      method: "GET",
      path: `${ROOT}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: "Check the given namespace name availability.",
      method: "POST",
      path: `${SUB}/CheckNameAvailability`,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailability = { name: parsed.name };
          return client.checkNameAvailability({ subscriptionId: parsed.subscriptionId }, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "namespaces_list_by_subscription",
      description: "Gets all the available namespaces within the subscription.",
      method: "GET",
      path: `${SUB}/namespaces`,
      operationId: "Namespaces_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesBySubscription({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Gets the available namespaces within a resource group.",
      method: "GET",
      path: `${RG}/namespaces`,
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesByResourceGroup(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated resources under it.",
      method: "DELETE",
      path: NS,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespace(nsOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "namespaces_get",
      description: "Gets a description for the specified namespace.",
      method: "GET",
      path: NS,
      operationId: "Namespaces_Get",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.getNamespace(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_update",
      description: "Updates a service namespace resource manifest.",
      method: "PATCH",
      path: NS,
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateInputSchema,
      handler: (input) =>
        run(namespaceUpdateInputSchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceUpdateParameters = parsed.parameters;
          return client.updateNamespace(nsOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace.",
      method: "PUT",
      path: NS,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceWithBodySchema,
      handler: (input) =>
        run(namespaceWithBodySchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceCreateOrUpdateParameters = parsed.namespace;
          return client.createOrUpdateNamespace(nsOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: NS_RULES,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listNamespaceAuthorizationRules(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: NS_RULE,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by rule name.",
      method: "GET",
      path: NS_RULE,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a namespace.",
      method: "PUT",
      path: NS_RULE,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleWithBodySchema,
      handler: (input) =>
        run(namespaceRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "namespaces_list_keys",
      description: "Gets the primary and secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_RULE}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listNamespaceKeys(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_RULE}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: namespaceRuleRegenerateSchema,
      handler: (input) =>
        run(namespaceRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateNamespaceKeys(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "queues_list_all",
      description: "Gets the queues within a namespace.",
      method: "GET",
      path: QUEUES,
      operationId: "Queues_ListAll",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<QueueListResult> =>
          client.listQueues(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_delete",
      description: "Deletes a queue from the specified namespace in a resource group.",
      method: "DELETE",
      path: QUEUE,
      operationId: "Queues_Delete",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteQueue(queueOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "queues_get",
      description: "Returns a description for the specified queue.",
      method: "GET",
      path: QUEUE,
      operationId: "Queues_Get",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<QueueResource> =>
          client.getQueue(queueOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_create_or_update",
      description: "Creates or updates a Service Bus queue.",
      method: "PUT",
      path: QUEUE,
      operationId: "Queues_CreateOrUpdate",
      inputSchema: queueWithBodySchema,
      handler: (input) =>
        run(queueWithBodySchema, input, async (parsed): Promise<QueueResource> => {
          const body: QueueCreateOrUpdateParameters = parsed.queue;
          return client.createOrUpdateQueue(queueOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "queues_list_authorization_rules",
      description: "Gets all authorization rules for a queue.",
      method: "GET",
      path: QUEUE_RULES,
      operationId: "Queues_ListAuthorizationRules",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listQueueAuthorizationRules(queueOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_delete_authorization_rule",
      description: "Deletes a queue authorization rule.",
      method: "DELETE",
      path: QUEUE_RULE,
      operationId: "Queues_DeleteAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "queues_get_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name.",
      method: "GET",
      path: QUEUE_RULE,
      operationId: "Queues_GetAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_post_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name using POST.",
      method: "POST",
      path: QUEUE_RULE,
      operationId: "Queues_PostAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.postQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a queue.",
      method: "PUT",
      path: QUEUE_RULE,
      operationId: "Queues_CreateOrUpdateAuthorizationRule",
      inputSchema: queueRuleWithBodySchema,
      handler: (input) =>
        run(queueRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "queues_list_keys",
      description: "Primary and secondary connection strings to the queue.",
      method: "POST",
      path: `${QUEUE_RULE}/ListKeys`,
      operationId: "Queues_ListKeys",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listQueueKeys(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the queue.",
      method: "POST",
      path: `${QUEUE_RULE}/regenerateKeys`,
      operationId: "Queues_RegenerateKeys",
      inputSchema: queueRuleRegenerateSchema,
      handler: (input) =>
        run(queueRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateQueueKeys(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "topics_list_all",
      description: "Gets all the topics in a namespace.",
      method: "GET",
      path: TOPICS,
      operationId: "Topics_ListAll",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<TopicListResult> =>
          client.listTopics(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_delete",
      description: "Deletes a topic from the specified namespace and resource group.",
      method: "DELETE",
      path: TOPIC,
      operationId: "Topics_Delete",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteTopic(topicOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "topics_get",
      description: "Returns a description for the specified topic.",
      method: "GET",
      path: TOPIC,
      operationId: "Topics_Get",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<TopicResource> =>
          client.getTopic(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_create_or_update",
      description: "Creates a topic in the specified namespace.",
      method: "PUT",
      path: TOPIC,
      operationId: "Topics_CreateOrUpdate",
      inputSchema: topicWithBodySchema,
      handler: (input) =>
        run(topicWithBodySchema, input, async (parsed): Promise<TopicResource> => {
          const body: TopicCreateOrUpdateParameters = parsed.topic;
          return client.createOrUpdateTopic(topicOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "topics_list_authorization_rules",
      description: "Gets authorization rules for a topic.",
      method: "GET",
      path: TOPIC_RULES,
      operationId: "Topics_ListAuthorizationRules",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listTopicAuthorizationRules(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_delete_authorization_rule",
      description: "Deletes a topic authorization rule.",
      method: "DELETE",
      path: TOPIC_RULE,
      operationId: "Topics_DeleteAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "topics_get_authorization_rule",
      description: "Returns the specified authorization rule.",
      method: "GET",
      path: TOPIC_RULE,
      operationId: "Topics_GetAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_post_authorization_rule",
      description: "Returns the specified authorization rule using POST.",
      method: "POST",
      path: TOPIC_RULE,
      operationId: "Topics_PostAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.postTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_create_or_update_authorization_rule",
      description: "Creates an authorization rule for the specified topic.",
      method: "PUT",
      path: TOPIC_RULE,
      operationId: "Topics_CreateOrUpdateAuthorizationRule",
      inputSchema: topicRuleWithBodySchema,
      handler: (input) =>
        run(topicRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "topics_list_keys",
      description: "Gets the primary and secondary connection strings for the topic.",
      method: "POST",
      path: `${TOPIC_RULE}/ListKeys`,
      operationId: "Topics_ListKeys",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listTopicKeys(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_regenerate_keys",
      description: "Regenerates primary or secondary connection strings for the topic.",
      method: "POST",
      path: `${TOPIC_RULE}/regenerateKeys`,
      operationId: "Topics_RegenerateKeys",
      inputSchema: topicRuleRegenerateSchema,
      handler: (input) =>
        run(topicRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateTopicKeys(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "subscriptions_list_all",
      description: "List all the subscriptions under a specified topic.",
      method: "GET",
      path: SUBSCRIPTIONS,
      operationId: "Subscriptions_ListAll",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<SubscriptionListResult> =>
          client.listSubscriptions(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_delete",
      description: "Deletes a subscription from the specified topic.",
      method: "DELETE",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_Delete",
      inputSchema: subscriptionScopeOfTopicSchema,
      handler: (input) =>
        run(subscriptionScopeOfTopicSchema, input, async (parsed): Promise<null> => {
          await client.deleteSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "subscriptions_get",
      description: "Returns a subscription description for the specified topic.",
      method: "GET",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionScopeOfTopicSchema,
      handler: (input) =>
        run(subscriptionScopeOfTopicSchema, input, async (parsed): Promise<SubscriptionResource> =>
          client.getSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscriptions_create_or_update",
      description: "Creates a topic subscription.",
      method: "PUT",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_CreateOrUpdate",
      inputSchema: subscriptionWithBodySchema,
      handler: (input) =>
        run(subscriptionWithBodySchema, input, async (parsed): Promise<SubscriptionResource> => {
          const body: SubscriptionCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
    callTool: async (name, input): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

export type { McpServer, McpTool, McpToolResult, McpTextContent } from "./mcp-schemas";
