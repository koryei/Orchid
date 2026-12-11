import { z } from "zod";
import {
  ApiError,
  TimeSeriesInsightsClient,
  type AccessPolicyCreateOrUpdateParameters,
  type AccessPolicyResource,
  type AccessPolicyUpdateParameters,
  type EnvironmentCreateOrUpdateParameters,
  type EnvironmentResource,
  type EnvironmentUpdateParameters,
  type EventSourceCreateOrUpdateParameters,
  type EventSourceResource,
  type EventSourceUpdateParameters,
  type ListResponse,
  type OperationListResult,
  type ReferenceDataSetCreateOrUpdateParameters,
  type ReferenceDataSetResource,
  type ReferenceDataSetUpdateParameters,
} from "./client";
import { UNSAFE_KEYS, decodeFully, inspectJson, redactSecrets } from "./security";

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

/** A semantic MCP server exposing every operation of the Time Series Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted path parameter, which bounds ReDoS and huge-payload work. */
const MAX_NAME_LENGTH = 256;

/** Longest accepted tag value. */
const MAX_TAG_LENGTH = 512;

/** A path parameter: bounded length, no traversal in any encoding depth. */
function nameSchema(what: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .refine((value) => {
      const decoded = decodeFully(value);
      const segments = decoded.split(/[\\/]/);
      return (
        !decoded.includes("/") &&
        !decoded.includes("\\") &&
        !segments.some((segment) => segment === "." || segment === "..")
      );
    }, "Path traversal is not allowed")
    .describe(what);
}

/** A JSON object free of prototype-pollution keys and excessive nesting. */
function safeRecord(description: string, maxDepth = 6, maxNodes = 500): z.ZodType<Record<string, unknown>> {
  return z
    .record(z.unknown())
    .refine((value) => inspectJson(value, maxDepth, maxNodes) === null, "Unsafe, too deep or oversized payload")
    .describe(description);
}

const subscriptionId = nameSchema("Azure Subscription ID.");
const resourceGroupName = nameSchema("Name of an Azure Resource group.");
const environmentName = nameSchema("The Time Series Insights environment name.");
const accessPolicyName = nameSchema("The Time Series Insights access policy name.");
const eventSourceName = nameSchema("The Time Series Insights event source name.");
const referenceDataSetName = nameSchema("The Time Series Insights reference data set name.");

const tags = z
  .record(z.string().max(MAX_TAG_LENGTH))
  .refine(
    (value) => Object.keys(value).every((key) => !UNSAFE_KEYS.has(key)) && inspectJson(value, 2, 200) === null,
    "Unsafe or oversized tag map"
  )
  .optional()
  .describe("Key-value pairs of additional properties.");

const skuSchema = z
  .object({
    name: z.enum(["S1", "S2"]).describe("The name of this SKU."),
    capacity: z.number().int().min(1).max(10).describe("The capacity of the sku."),
  })
  .strict();

const environmentCreationProperties = z
  .object({
    dataRetentionTime: z.string().min(1).max(64).describe("ISO8601 timespan of event availability."),
    storageLimitExceededBehavior: z
      .enum(["PurgeOldData", "PauseIngress"])
      .optional()
      .describe("Behavior when the environment capacity is exceeded."),
  })
  .strict();

const environmentCreateOrUpdateBody: z.ZodType<EnvironmentCreateOrUpdateParameters> = z
  .object({
    location: z.string().min(1).max(MAX_TAG_LENGTH),
    tags,
    sku: skuSchema,
    properties: environmentCreationProperties,
  })
  .strict();

const environmentUpdateBody: z.ZodType<EnvironmentUpdateParameters> = z
  .object({
    tags,
    sku: skuSchema.optional(),
    properties: z.object({ dataRetentionTime: z.string().min(1).max(64).optional() }).strict().optional(),
  })
  .strict();

const roleSchema = z.enum(["Reader", "Contributor"]);

const accessPolicyProperties = z
  .object({
    description: z.string().max(MAX_TAG_LENGTH).optional().describe("A description of the access policy."),
    principalObjectId: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("The objectId of the principal in Azure AD."),
    roles: z.array(roleSchema).max(16).optional().describe("The roles assigned on the environment."),
  })
  .strict();

const accessPolicyCreateOrUpdateBody: z.ZodType<AccessPolicyCreateOrUpdateParameters> = z
  .object({ properties: accessPolicyProperties })
  .strict();

const accessPolicyUpdateBody: z.ZodType<AccessPolicyUpdateParameters> = z
  .object({
    properties: z
      .object({ description: z.string().max(MAX_TAG_LENGTH).optional(), roles: z.array(roleSchema).max(16).optional() })
      .strict(),
  })
  .strict();

const eventSourceKind = z.enum(["Microsoft.EventHub", "Microsoft.IoTHub"]);

const eventSourceCreateOrUpdateBody: z.ZodType<EventSourceCreateOrUpdateParameters> = z
  .object({
    location: z.string().min(1).max(MAX_TAG_LENGTH),
    tags,
    kind: eventSourceKind,
    properties: safeRecord("Kind-specific event source properties."),
  })
  .strict();

const eventSourceUpdateBody: z.ZodType<EventSourceUpdateParameters> = z
  .object({ tags, properties: safeRecord("Kind-specific event source properties.").optional() })
  .strict();

const keyPropertySchema = z
  .object({
    name: z.string().max(MAX_NAME_LENGTH).optional().describe("The name of the key property."),
    type: z.enum(["String", "Double", "Bool", "DateTime"]).optional(),
  })
  .strict();

const referenceDataSetCreateOrUpdateBody: z.ZodType<ReferenceDataSetCreateOrUpdateParameters> = z
  .object({
    location: z.string().min(1).max(MAX_TAG_LENGTH),
    tags,
    properties: z.object({ keyProperties: z.array(keyPropertySchema).max(64) }).strict(),
  })
  .strict();

const referenceDataSetUpdateBody: z.ZodType<ReferenceDataSetUpdateParameters> = z.object({ tags }).strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId }).strict();
const environmentKeySchema = z.object({ subscriptionId, resourceGroupName, environmentName }).strict();
const accessPolicyKeySchema = z
  .object({ subscriptionId, resourceGroupName, environmentName, accessPolicyName })
  .strict();
const eventSourceKeySchema = z
  .object({ subscriptionId, resourceGroupName, environmentName, eventSourceName })
  .strict();
const referenceDataSetKeySchema = z
  .object({ subscriptionId, resourceGroupName, environmentName, referenceDataSetName })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secret);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function runGuarded<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  secret?: string
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")), secret);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error, secret);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TimeSeriesInsightsClient): readonly McpTool[] {
  const environmentsByResourceGroup = z.object({ subscriptionId, resourceGroupName }).strict();
  const environmentUpdateInput = z
    .object({ subscriptionId, resourceGroupName, environmentName, body: environmentUpdateBody })
    .strict();
  const environmentCreateInput = z
    .object({ subscriptionId, resourceGroupName, environmentName, body: environmentCreateOrUpdateBody })
    .strict();
  const accessPolicyUpdateInput = z
    .object({ subscriptionId, resourceGroupName, environmentName, accessPolicyName, body: accessPolicyUpdateBody })
    .strict();
  const accessPolicyCreateInput = z
    .object({
      subscriptionId,
      resourceGroupName,
      environmentName,
      accessPolicyName,
      body: accessPolicyCreateOrUpdateBody,
    })
    .strict();
  const eventSourceUpdateInput = z
    .object({ subscriptionId, resourceGroupName, environmentName, eventSourceName, body: eventSourceUpdateBody })
    .strict();
  const eventSourceCreateInput = z
    .object({
      subscriptionId,
      resourceGroupName,
      environmentName,
      eventSourceName,
      body: eventSourceCreateOrUpdateBody,
    })
    .strict();
  const referenceDataSetUpdateInput = z
    .object({
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
      body: referenceDataSetUpdateBody,
    })
    .strict();
  const referenceDataSetCreateInput = z
    .object({
      subscriptionId,
      resourceGroupName,
      environmentName,
      referenceDataSetName,
      body: referenceDataSetCreateOrUpdateBody,
    })
    .strict();

  return [
    {
      name: "operations_list",
      description: "Lists all of the available Time Series Insights related operations.",
      method: "GET",
      path: "/providers/Microsoft.TimeSeriesInsights/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        runGuarded(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "environments_list_by_subscription",
      description: "Lists all the available environments within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments",
      operationId: "Environments_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        runGuarded(subscriptionSchema, input, async (parsed): Promise<ListResponse<EnvironmentResource>> =>
          client.listEnvironmentsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "environments_list_by_resource_group",
      description: "Lists all environments associated with the subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments",
      operationId: "Environments_ListByResourceGroup",
      inputSchema: environmentsByResourceGroup,
      handler: (input) =>
        runGuarded(
          environmentsByResourceGroup,
          input,
          async (parsed): Promise<ListResponse<EnvironmentResource>> =>
            client.listEnvironmentsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "environments_delete",
      description: "Deletes the environment with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
      operationId: "Environments_Delete",
      inputSchema: environmentKeySchema,
      handler: (input) =>
        runGuarded(environmentKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteEnvironment(parsed.subscriptionId, parsed.resourceGroupName, parsed.environmentName);
          return null;
        }),
    },
    {
      name: "environments_get",
      description: "Gets the environment with the specified name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
      operationId: "Environments_Get",
      inputSchema: environmentKeySchema,
      handler: (input) =>
        runGuarded(environmentKeySchema, input, async (parsed): Promise<EnvironmentResource> =>
          client.getEnvironment(parsed.subscriptionId, parsed.resourceGroupName, parsed.environmentName)
        ),
    },
    {
      name: "environments_update",
      description: "Updates the environment with the specified name.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
      operationId: "Environments_Update",
      inputSchema: environmentUpdateInput,
      handler: (input) =>
        runGuarded(environmentUpdateInput, input, async (parsed): Promise<EnvironmentResource> =>
          client.updateEnvironment(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.body
          )
        ),
    },
    {
      name: "environments_create_or_update",
      description: "Create or update an environment in the specified subscription and resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}",
      operationId: "Environments_CreateOrUpdate",
      inputSchema: environmentCreateInput,
      handler: (input) =>
        runGuarded(environmentCreateInput, input, async (parsed): Promise<EnvironmentResource> =>
          client.createOrUpdateEnvironment(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.body
          )
        ),
    },
    {
      name: "access_policies_list_by_environment",
      description: "Lists all the available access policies associated with the environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies",
      operationId: "AccessPolicies_ListByEnvironment",
      inputSchema: environmentKeySchema,
      handler: (input) =>
        runGuarded(environmentKeySchema, input, async (parsed): Promise<ListResponse<AccessPolicyResource>> =>
          client.listAccessPolicies(parsed.subscriptionId, parsed.resourceGroupName, parsed.environmentName)
        ),
    },
    {
      name: "access_policies_delete",
      description: "Deletes the access policy with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
      operationId: "AccessPolicies_Delete",
      inputSchema: accessPolicyKeySchema,
      handler: (input) =>
        runGuarded(accessPolicyKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccessPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.accessPolicyName
          );
          return null;
        }),
    },
    {
      name: "access_policies_get",
      description: "Gets the access policy with the specified name in the specified environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
      operationId: "AccessPolicies_Get",
      inputSchema: accessPolicyKeySchema,
      handler: (input) =>
        runGuarded(accessPolicyKeySchema, input, async (parsed): Promise<AccessPolicyResource> =>
          client.getAccessPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.accessPolicyName
          )
        ),
    },
    {
      name: "access_policies_update",
      description: "Updates the access policy with the specified name.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
      operationId: "AccessPolicies_Update",
      inputSchema: accessPolicyUpdateInput,
      handler: (input) =>
        runGuarded(accessPolicyUpdateInput, input, async (parsed): Promise<AccessPolicyResource> =>
          client.updateAccessPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.accessPolicyName,
            parsed.body
          )
        ),
    },
    {
      name: "access_policies_create_or_update",
      description: "Create or update an access policy in the specified environment.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}",
      operationId: "AccessPolicies_CreateOrUpdate",
      inputSchema: accessPolicyCreateInput,
      handler: (input) =>
        runGuarded(accessPolicyCreateInput, input, async (parsed): Promise<AccessPolicyResource> =>
          client.createOrUpdateAccessPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.accessPolicyName,
            parsed.body
          )
        ),
    },
    {
      name: "event_sources_list_by_environment",
      description: "Lists all the available event sources associated with the environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources",
      operationId: "EventSources_ListByEnvironment",
      inputSchema: environmentKeySchema,
      handler: (input) =>
        runGuarded(environmentKeySchema, input, async (parsed): Promise<ListResponse<EventSourceResource>> =>
          client.listEventSources(parsed.subscriptionId, parsed.resourceGroupName, parsed.environmentName)
        ),
    },
    {
      name: "event_sources_delete",
      description: "Deletes the event source with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
      operationId: "EventSources_Delete",
      inputSchema: eventSourceKeySchema,
      handler: (input) =>
        runGuarded(eventSourceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteEventSource(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.eventSourceName
          );
          return null;
        }),
    },
    {
      name: "event_sources_get",
      description: "Gets the event source with the specified name in the specified environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
      operationId: "EventSources_Get",
      inputSchema: eventSourceKeySchema,
      handler: (input) =>
        runGuarded(eventSourceKeySchema, input, async (parsed): Promise<EventSourceResource> =>
          client.getEventSource(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.eventSourceName
          )
        ),
    },
    {
      name: "event_sources_update",
      description: "Updates the event source with the specified name.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
      operationId: "EventSources_Update",
      inputSchema: eventSourceUpdateInput,
      handler: (input) =>
        runGuarded(eventSourceUpdateInput, input, async (parsed): Promise<EventSourceResource> =>
          client.updateEventSource(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.eventSourceName,
            parsed.body
          )
        ),
    },
    {
      name: "event_sources_create_or_update",
      description: "Create or update an event source under the specified environment.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}",
      operationId: "EventSources_CreateOrUpdate",
      inputSchema: eventSourceCreateInput,
      handler: (input) =>
        runGuarded(eventSourceCreateInput, input, async (parsed): Promise<EventSourceResource> =>
          client.createOrUpdateEventSource(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.eventSourceName,
            parsed.body
          )
        ),
    },
    {
      name: "reference_data_sets_list_by_environment",
      description: "Lists all the available reference data sets associated with the environment.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets",
      operationId: "ReferenceDataSets_ListByEnvironment",
      inputSchema: environmentKeySchema,
      handler: (input) =>
        runGuarded(environmentKeySchema, input, async (parsed): Promise<ListResponse<ReferenceDataSetResource>> =>
          client.listReferenceDataSets(parsed.subscriptionId, parsed.resourceGroupName, parsed.environmentName)
        ),
    },
    {
      name: "reference_data_sets_delete",
      description: "Deletes the reference data set with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
      operationId: "ReferenceDataSets_Delete",
      inputSchema: referenceDataSetKeySchema,
      handler: (input) =>
        runGuarded(referenceDataSetKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteReferenceDataSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.referenceDataSetName
          );
          return null;
        }),
    },
    {
      name: "reference_data_sets_get",
      description: "Gets the reference data set with the specified name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
      operationId: "ReferenceDataSets_Get",
      inputSchema: referenceDataSetKeySchema,
      handler: (input) =>
        runGuarded(referenceDataSetKeySchema, input, async (parsed): Promise<ReferenceDataSetResource> =>
          client.getReferenceDataSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.referenceDataSetName
          )
        ),
    },
    {
      name: "reference_data_sets_update",
      description: "Updates the reference data set with the specified name.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
      operationId: "ReferenceDataSets_Update",
      inputSchema: referenceDataSetUpdateInput,
      handler: (input) =>
        runGuarded(referenceDataSetUpdateInput, input, async (parsed): Promise<ReferenceDataSetResource> =>
          client.updateReferenceDataSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.referenceDataSetName,
            parsed.body
          )
        ),
    },
    {
      name: "reference_data_sets_create_or_update",
      description: "Create or update a reference data set in the specified environment.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}",
      operationId: "ReferenceDataSets_CreateOrUpdate",
      inputSchema: referenceDataSetCreateInput,
      handler: (input) =>
        runGuarded(referenceDataSetCreateInput, input, async (parsed): Promise<ReferenceDataSetResource> =>
          client.createOrUpdateReferenceDataSet(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.environmentName,
            parsed.referenceDataSetName,
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TimeSeriesInsightsClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TimeSeriesInsightsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TimeSeriesInsightsClient());
