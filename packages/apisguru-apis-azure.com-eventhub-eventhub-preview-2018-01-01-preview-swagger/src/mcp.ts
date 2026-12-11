import { z } from "zod";
import {
  ApiError,
  EventHubClient,
  assertSafePayload,
  type Cluster,
  type ClusterQuotaConfigurationProperties,
  type EHNamespace,
  type EHNamespaceIdListResult,
  type EHNamespaceListResult,
  type IpFilterRule,
  type IpFilterRuleListResult,
  type NetworkRuleSet,
  type OperationListResult,
  type AvailableClustersList,
  type ClusterListResult,
  type VirtualNetworkRule,
  type VirtualNetworkRuleListResult,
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

/** Semantic MCP server exposing every operation of the Event Hub management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-preview-2018-01-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_INPUT_BYTES = 262_144;
const MAX_INPUT_DEPTH = 16;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Short allow-listed token pattern: linear time, no ReDoS ambiguity. */
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Guard a Zod string field with a length cap, a path-safe allow-list and a
 * linear-time pattern so hostile payloads cannot traverse, inject or blow up.
 */
function safeName(min: number, max: number, description: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(min)
    .max(max)
    .regex(NAME_PATTERN, "must be a path-safe name (letters, digits, dot, dash, underscore)")
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .refine((value) => !value.includes(".."), "path traversal segments are not allowed")
    .describe(description);
}

/** Bounded JSON scalar map that rejects prototype-pollution keys. */
function safeRecord(maxEntries: number, description: string): z.ZodType<Record<string, string>> {
  return z
    .record(
      z
        .string()
        .max(64)
        .refine((key) => !FORBIDDEN_KEYS.has(key), "prototype pollution key rejected"),
      z.string().max(512)
    )
    .refine((value) => Object.keys(value).length <= maxEntries, `at most ${maxEntries} entries`)
    .describe(description);
}

/**
 * Enforce the request-size, nesting-depth and prototype-pollution limits on a
 * raw MCP tool input before any schema work happens.
 */
export function assertSafeMcpInput(input: unknown): void {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Input is not JSON-serializable");
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    throw new Error("Input exceeds the maximum payload size");
  }
  const seen: unknown[] = [];
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting exceeds the maximum depth");
    }
    if (value === null || typeof value !== "object") {
      return;
    }
    if (seen.includes(value)) {
      throw new Error("Cyclic input rejected");
    }
    seen.push(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else {
      for (const key of Object.keys(value)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        walk((value as Record<string, unknown>)[key], depth + 1);
      }
    }
    seen.pop();
  };
  walk(input, 0);
}

const subscriptionIdSchema = safeName(
  1,
  64,
  "Subscription credentials that uniquely identify a Microsoft Azure subscription."
);
const resourceGroupNameSchema = safeName(1, 90, "Name of the resource group within the Azure subscription.");
const namespaceNameSchema = safeName(6, 50, "The Event Hubs Namespace name.");
const clusterNameSchema = safeName(6, 50, "The name of the Event Hubs Cluster.");
const ipFilterRuleNameSchema = safeName(1, 50, "The IP Filter Rule name.");
const virtualNetworkRuleNameSchema = safeName(1, 50, "The Virtual Network Rule name.");

const clusterSkuSchema = z
  .object({
    name: z.literal("Dedicated").describe("Name of this SKU."),
    capacity: z.number().int().min(1).max(32).optional().describe("Quantity of cluster capacity units."),
  })
  .strict();

const clusterSchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id."),
    name: z.string().max(256).optional().describe("Resource name."),
    type: z.string().max(256).optional().describe("Resource type."),
    location: z.string().max(256).optional().describe("Resource location."),
    tags: safeRecord(64, "Resource tags.").optional(),
    sku: clusterSkuSchema.optional().describe("SKU parameters particular to a cluster instance."),
    properties: z
      .object({
        created: z.string().max(64).optional().describe("The UTC time when the Cluster was created."),
        metricId: z.string().max(512).optional().describe("The metric ID of the cluster resource."),
        status: z.string().max(64).optional().describe("Status of the Cluster resource."),
        updated: z.string().max(64).optional().describe("The UTC time when the Cluster was last updated."),
      })
      .strict()
      .optional()
      .describe("Event Hubs Cluster properties."),
  })
  .strict();

const quotaConfigurationSchema = z
  .object({
    settings: safeRecord(64, "Cluster settings as a key/value collection.").optional(),
  })
  .strict();

const namespaceSkuSchema = z
  .object({
    name: z.enum(["Basic", "Standard"]).describe("Name of this SKU."),
    tier: z.enum(["Basic", "Standard"]).optional().describe("The billing tier of this particular SKU."),
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units."),
  })
  .strict();

const encryptionSchema = z
  .object({
    keySource: z.literal("Microsoft.KeyVault").optional().describe("The encryption key source."),
    keyVaultProperties: z
      .object({
        keyName: z.string().max(256).optional().describe("Name of the Key from KeyVault."),
        keyVaultUri: z.string().max(512).optional().describe("Uri of KeyVault."),
      })
      .strict()
      .optional()
      .describe("Properties of the KeyVault key."),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().max(128).optional().describe("ObjectId from the KeyVault."),
    tenantId: z.string().max(128).optional().describe("TenantId from the KeyVault."),
    type: z.literal("SystemAssigned").optional().describe("Identity type."),
  })
  .strict();

const ehNamespaceSchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id."),
    name: z.string().max(256).optional().describe("Resource name."),
    type: z.string().max(256).optional().describe("Resource type."),
    location: z.string().max(256).optional().describe("Resource location."),
    tags: safeRecord(64, "Resource tags.").optional(),
    sku: namespaceSkuSchema.optional().describe("SKU parameters supplied to the create namespace operation."),
    properties: z
      .object({
        clusterArmId: z.string().max(512).optional().describe("Cluster ARM ID of the Namespace."),
        createdAt: z.string().max(64).optional().describe("The time the Namespace was created."),
        encryption: encryptionSchema.optional().describe("Encryption properties."),
        identity: identitySchema.optional().describe("Identity properties."),
        isAutoInflateEnabled: z.boolean().optional().describe("Whether AutoInflate is enabled."),
        kafkaEnabled: z.boolean().optional().describe("Whether Kafka is enabled."),
        maximumThroughputUnits: z
          .number()
          .int()
          .min(0)
          .max(20)
          .optional()
          .describe("Upper limit of throughput units when AutoInflate is enabled."),
        metricId: z.string().max(512).optional().describe("Identifier for Azure Insights metrics."),
        provisioningState: z.string().max(64).optional().describe("Provisioning state of the Namespace."),
        serviceBusEndpoint: z.string().max(512).optional().describe("Endpoint for Service Bus operations."),
        updatedAt: z.string().max(64).optional().describe("The time the Namespace was updated."),
        zoneRedundant: z.boolean().optional().describe("Whether the namespace is zone redundant."),
      })
      .strict()
      .optional()
      .describe("Namespace properties supplied for create namespace operation."),
  })
  .strict();

const ipFilterRuleSchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id."),
    name: z.string().max(256).optional().describe("Resource name."),
    type: z.string().max(256).optional().describe("Resource type."),
    properties: z
      .object({
        action: z.enum(["Accept", "Reject"]).optional().describe("The IP Filter Action."),
        filterName: z.string().max(256).optional().describe("IP Filter name."),
        ipMask: z.string().max(64).optional().describe("IP Mask."),
      })
      .strict()
      .optional()
      .describe("Properties supplied to create or update IpFilterRules."),
  })
  .strict();

const networkRuleSetSchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id."),
    name: z.string().max(256).optional().describe("Resource name."),
    type: z.string().max(256).optional().describe("Resource type."),
    properties: z
      .object({
        defaultAction: z.enum(["Allow", "Deny"]).optional().describe("Default Action for Network Rule Set."),
        ipRules: z
          .array(
            z
              .object({
                action: z.literal("Allow").optional().describe("The IP Filter Action."),
                ipMask: z.string().max(64).optional().describe("IP Mask."),
              })
              .strict()
          )
          .max(128)
          .optional()
          .describe("List of IpRules."),
        virtualNetworkRules: z
          .array(
            z
              .object({
                ignoreMissingVnetServiceEndpoint: z
                  .boolean()
                  .optional()
                  .describe("Whether to ignore a missing Vnet Service Endpoint."),
                subnet: z
                  .object({ id: z.string().max(512).optional().describe("Resource ID of Virtual Network Subnet.") })
                  .strict()
                  .optional()
                  .describe("Properties supplied for Subnet."),
              })
              .strict()
          )
          .max(128)
          .optional()
          .describe("List of VirtualNetwork Rules."),
      })
      .strict()
      .optional()
      .describe("NetworkRuleSet properties."),
  })
  .strict();

const virtualNetworkRuleSchema = z
  .object({
    id: z.string().max(512).optional().describe("Resource Id."),
    name: z.string().max(256).optional().describe("Resource name."),
    type: z.string().max(256).optional().describe("Resource type."),
    properties: z
      .object({
        virtualNetworkSubnetId: z.string().max(512).optional().describe("ARM ID of Virtual Network Subnet."),
      })
      .strict()
      .optional()
      .describe("Properties supplied to create or update VirtualNetworkRules."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const clusterScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();

const namespaceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
  })
  .strict();

const ipFilterRuleScopeSchema = namespaceScopeSchema.extend({ ipFilterRuleName: ipFilterRuleNameSchema }).strict();

const virtualNetworkRuleScopeSchema = namespaceScopeSchema
  .extend({ virtualNetworkRuleName: virtualNetworkRuleNameSchema })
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
  try {
    assertSafeMcpInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    assertSafePayload(parsed.data);
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EventHubClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Event Hub REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.EventHub/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "clusters_list_available_clusters",
      description: "Lists the quantity of available pre-provisioned Event Hubs Clusters, indexed by Azure region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/availableClusterRegions",
      operationId: "Clusters_ListAvailableClusters",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<AvailableClustersList> =>
            client.clustersListAvailableClusters(parsed.subscriptionId)
        ),
    },
    {
      name: "namespaces_list",
      description: "Lists all the available Namespaces within a subscription, irrespective of resource groups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces",
      operationId: "Namespaces_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<EHNamespaceListResult> => client.namespacesList(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists the available Event Hubs Clusters within an ARM resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.clustersListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes an existing Event Hubs Cluster. This operation is idempotent.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      operationId: "Clusters_Delete",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, async (parsed): Promise<null> => {
          await client.clustersDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_get",
      description: "Gets the resource description of the specified Event Hubs Cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      operationId: "Clusters_Get",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "clusters_patch",
      description: "Modifies mutable properties on the Event Hubs Cluster. This operation is idempotent.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      operationId: "Clusters_Patch",
      inputSchema: clusterScopeSchema.extend({ body: clusterSchema }).strict(),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({ body: clusterSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersPatch(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName, parsed.body)
        );
      },
    },
    {
      name: "clusters_put",
      description: "Creates or updates an instance of an Event Hubs Cluster.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}",
      operationId: "Clusters_Put",
      inputSchema: clusterScopeSchema.extend({ body: clusterSchema }).strict(),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({ body: clusterSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersPut(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName, parsed.body)
        );
      },
    },
    {
      name: "clusters_list_namespaces",
      description: "List all Event Hubs Namespace IDs in an Event Hubs Dedicated Cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/namespaces",
      operationId: "Clusters_ListNamespaces",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<EHNamespaceIdListResult> =>
            client.clustersListNamespaces(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "configuration_get",
      description:
        "Get all Event Hubs Cluster settings - a collection of key/value pairs representing quotas and settings.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      operationId: "Configuration_Get",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<ClusterQuotaConfigurationProperties> =>
            client.configurationGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "configuration_patch",
      description:
        "Replace all specified Event Hubs Cluster settings with those contained in the request body.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/clusters/{clusterName}/quotaConfiguration/default",
      operationId: "Configuration_Patch",
      inputSchema: clusterScopeSchema.extend({ body: quotaConfigurationSchema }).strict(),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({ body: quotaConfigurationSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<ClusterQuotaConfigurationProperties> =>
            client.configurationPatch(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        );
      },
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Lists the available Namespaces within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
          input,
          async (parsed): Promise<EHNamespaceListResult> =>
            client.namespacesListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace. This operation also removes all associated resources.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      operationId: "Namespaces_Delete",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<null> => {
          await client.namespacesDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.namespaceName);
          return null;
        }),
    },
    {
      name: "namespaces_get",
      description: "Gets the description of the specified namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      operationId: "Namespaces_Get",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(
          namespaceScopeSchema,
          input,
          async (parsed): Promise<EHNamespace> =>
            client.namespacesGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.namespaceName)
        ),
    },
    {
      name: "namespaces_update",
      description: "Creates or updates a namespace. Once created, the namespace manifest is immutable.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      operationId: "Namespaces_Update",
      inputSchema: namespaceScopeSchema.extend({ body: ehNamespaceSchema }).strict(),
      handler: (input) => {
        const schema = namespaceScopeSchema.extend({ body: ehNamespaceSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<EHNamespace> =>
            client.namespacesUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.body
            )
        );
      },
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a namespace. Once created, the namespace manifest is immutable.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}",
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceScopeSchema.extend({ body: ehNamespaceSchema }).strict(),
      handler: (input) => {
        const schema = namespaceScopeSchema.extend({ body: ehNamespaceSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<EHNamespace> =>
            client.namespacesCreateOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.body
            )
        );
      },
    },
    {
      name: "namespaces_list_ip_filter_rules",
      description: "Gets a list of IP Filter rules for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules",
      operationId: "Namespaces_ListIPFilterRules",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(
          namespaceScopeSchema,
          input,
          async (parsed): Promise<IpFilterRuleListResult> =>
            client.namespacesListIpFilterRules(parsed.subscriptionId, parsed.resourceGroupName, parsed.namespaceName)
        ),
    },
    {
      name: "namespaces_delete_ip_filter_rule",
      description: "Deletes an IpFilterRule for a Namespace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_DeleteIpFilterRule",
      inputSchema: ipFilterRuleScopeSchema,
      handler: (input) =>
        run(ipFilterRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.namespacesDeleteIpFilterRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.namespaceName,
            parsed.ipFilterRuleName
          );
          return null;
        }),
    },
    {
      name: "namespaces_get_ip_filter_rule",
      description: "Gets an IpFilterRule for a Namespace by rule name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_GetIpFilterRule",
      inputSchema: ipFilterRuleScopeSchema,
      handler: (input) =>
        run(
          ipFilterRuleScopeSchema,
          input,
          async (parsed): Promise<IpFilterRule> =>
            client.namespacesGetIpFilterRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.ipFilterRuleName
            )
        ),
    },
    {
      name: "namespaces_create_or_update_ip_filter_rule",
      description: "Creates or updates an IpFilterRule for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/ipfilterrules/{ipFilterRuleName}",
      operationId: "Namespaces_CreateOrUpdateIpFilterRule",
      inputSchema: ipFilterRuleScopeSchema.extend({ body: ipFilterRuleSchema }).strict(),
      handler: (input) => {
        const schema = ipFilterRuleScopeSchema.extend({ body: ipFilterRuleSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<IpFilterRule> =>
            client.namespacesCreateOrUpdateIpFilterRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.ipFilterRuleName,
              parsed.body
            )
        );
      },
    },
    {
      name: "namespaces_get_network_rule_set",
      description: "Gets NetworkRuleSet for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      operationId: "Namespaces_GetNetworkRuleSet",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(
          namespaceScopeSchema,
          input,
          async (parsed): Promise<NetworkRuleSet> =>
            client.namespacesGetNetworkRuleSet(parsed.subscriptionId, parsed.resourceGroupName, parsed.namespaceName)
        ),
    },
    {
      name: "namespaces_create_or_update_network_rule_set",
      description: "Create or update NetworkRuleSet for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/networkRuleSets/default",
      operationId: "Namespaces_CreateOrUpdateNetworkRuleSet",
      inputSchema: namespaceScopeSchema.extend({ body: networkRuleSetSchema }).strict(),
      handler: (input) => {
        const schema = namespaceScopeSchema.extend({ body: networkRuleSetSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkRuleSet> =>
            client.namespacesCreateOrUpdateNetworkRuleSet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.body
            )
        );
      },
    },
    {
      name: "namespaces_list_virtual_network_rules",
      description: "Gets a list of VirtualNetwork rules for a Namespace.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules",
      operationId: "Namespaces_ListVirtualNetworkRules",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(
          namespaceScopeSchema,
          input,
          async (parsed): Promise<VirtualNetworkRuleListResult> =>
            client.namespacesListVirtualNetworkRules(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName
            )
        ),
    },
    {
      name: "namespaces_delete_virtual_network_rule",
      description: "Deletes a VirtualNetworkRule for a Namespace.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_DeleteVirtualNetworkRule",
      inputSchema: virtualNetworkRuleScopeSchema,
      handler: (input) =>
        run(virtualNetworkRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.namespacesDeleteVirtualNetworkRule(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.namespaceName,
            parsed.virtualNetworkRuleName
          );
          return null;
        }),
    },
    {
      name: "namespaces_get_virtual_network_rule",
      description: "Gets a VirtualNetworkRule for a Namespace by rule name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_GetVirtualNetworkRule",
      inputSchema: virtualNetworkRuleScopeSchema,
      handler: (input) =>
        run(
          virtualNetworkRuleScopeSchema,
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.namespacesGetVirtualNetworkRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.virtualNetworkRuleName
            )
        ),
    },
    {
      name: "namespaces_create_or_update_virtual_network_rule",
      description: "Creates or updates a VirtualNetworkRule for a Namespace.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/virtualnetworkrules/{virtualNetworkRuleName}",
      operationId: "Namespaces_CreateOrUpdateVirtualNetworkRule",
      inputSchema: virtualNetworkRuleScopeSchema.extend({ body: virtualNetworkRuleSchema }).strict(),
      handler: (input) => {
        const schema = virtualNetworkRuleScopeSchema.extend({ body: virtualNetworkRuleSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.namespacesCreateOrUpdateVirtualNetworkRule(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.namespaceName,
              parsed.virtualNetworkRuleName,
              parsed.body
            )
        );
      },
    },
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EventHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EventHubClient());
