import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessPolicyCreateOrUpdateParameters,
  type AccessPolicyResource,
  type AccessPolicyUpdateParameters,
  type ClientOptions,
  type EnvironmentCreateOrUpdateParameters,
  type EnvironmentResource,
  type EnvironmentUpdateParameters,
  type EventHubEventSourceCreationProperties,
  type EventHubEventSourceMutableProperties,
  type EventSourceCreateOrUpdateParameters,
  type EventSourceResource,
  type EventSourceUpdateParameters,
  type IoTHubEventSourceCreationProperties,
  type IoTHubEventSourceMutableProperties,
  type OperationListResult,
  type ReferenceDataSetCreateOrUpdateParameters,
  type ReferenceDataSetResource,
  type ReferenceDataSetUpdateParameters,
} from "./client";
import { MAX_INPUT_BYTES, assertSafeKeys, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Time Series Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-timeseriesinsights-2017-11-15-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER = "/providers/Microsoft.TimeSeriesInsights";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ENVIRONMENTS_BY_SUBSCRIPTION = `${SUB}/providers/Microsoft.TimeSeriesInsights/environments`;
const ENVIRONMENTS_BY_GROUP = `${RG}/providers/Microsoft.TimeSeriesInsights/environments`;
const ENVIRONMENT = `${ENVIRONMENTS_BY_GROUP}/{environmentName}`;
const ACCESS_POLICIES = `${ENVIRONMENT}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{accessPolicyName}`;
const EVENT_SOURCES = `${ENVIRONMENT}/eventSources`;
const EVENT_SOURCE = `${EVENT_SOURCES}/{eventSourceName}`;
const REFERENCE_DATA_SETS = `${ENVIRONMENT}/referenceDataSets`;
const REFERENCE_DATA_SET = `${REFERENCE_DATA_SETS}/{referenceDataSetName}`;

/** Short, bounded text used for names, descriptions and identifiers. */
const shortText = (max: number) => z.string().min(1).max(max);

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Azure Subscription ID.");

const apiVersionSchema = shortText(32)
  .optional()
  .describe("Version of the API to be used with the client request (defaults to 2017-11-15).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of an Azure Resource group.");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights environment associated with the specified resource group.");

const accessPolicyNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights access policy associated with the specified environment.");

const eventSourceNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights event source associated with the specified environment.");

const referenceDataSetNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[A-Za-z0-9]/)
  .describe("The name of the Time Series Insights reference data set associated with the specified environment.");

const expandSchema = shortText(64)
  .optional()
  .describe(
    "Setting $expand=status will include the status of the internal services of the environment in the Time Series Insights service."
  );

const skuSchema = z
  .object({
    name: z.enum(["S1", "S2"]).describe("The name of this SKU."),
    capacity: z
      .number()
      .int()
      .min(1)
      .max(10)
      .describe("The capacity of the sku; can be changed to scale out after creation."),
  })
  .strict();

const partitionKeySchema = z
  .object({
    name: shortText(256).optional().describe("The name of the property."),
    type: z.enum(["String"]).optional().describe("The type of the property."),
  })
  .strict();

const storageLimitSchema = z
  .enum(["PurgeOldData", "PauseIngress"])
  .describe("Behaviour when the environment capacity is exceeded.");

const creationPropertiesSchema = z
  .object({
    dataRetentionTime: shortText(64).describe(
      "ISO8601 timespan specifying the minimum number of days events remain available for query."
    ),
    partitionKeyProperties: z
      .array(partitionKeySchema)
      .max(16)
      .optional()
      .describe("Partition keys according to which the environment data is ordered."),
    storageLimitExceededBehavior: storageLimitSchema.optional(),
  })
  .strict();

const mutablePropertiesSchema = z
  .object({
    dataRetentionTime: shortText(64).optional(),
    partitionKeyProperties: z.array(partitionKeySchema).max(16).optional(),
    storageLimitExceededBehavior: storageLimitSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accessPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventSourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const referenceDataSetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsSchema = z.record(z.string().max(256)).optional().describe("Key-value pairs of additional properties.");
const locationSchema = shortText(256).describe("The location of the resource.");

const environmentBodySchema = z
  .object({
    location: locationSchema,
    tags: tagsSchema,
    sku: skuSchema,
    properties: creationPropertiesSchema,
  })
  .strict();

const environmentUpdateSchema = z
  .object({
    tags: tagsSchema,
    sku: skuSchema.optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const environmentWriteSchema = environmentSchema.extend({ body: environmentBodySchema }).strict();
const environmentPatchSchema = environmentSchema.extend({ body: environmentUpdateSchema }).strict();

const accessPolicyRoleSchema = z.enum(["Reader", "Contributor"]);

const accessPolicyPropertiesSchema = z
  .object({
    description: z.string().max(1_024).optional().describe("A description of the access policy."),
    principalObjectId: shortText(128)
      .optional()
      .describe("The objectId of the principal in Azure Active Directory."),
    roles: z.array(accessPolicyRoleSchema).max(8).optional().describe("The roles assigned to the principal."),
  })
  .strict();

const accessPolicyMutableSchema = z
  .object({
    description: z.string().max(1_024).optional(),
    roles: z.array(accessPolicyRoleSchema).max(8).optional(),
  })
  .strict();

const accessPolicyWriteSchema = accessPolicySchema
  .extend({ body: z.object({ properties: accessPolicyPropertiesSchema }).strict() })
  .strict();

const accessPolicyPatchSchema = accessPolicySchema
  .extend({ body: z.object({ properties: accessPolicyMutableSchema.optional() }).strict() })
  .strict();

const eventSourceKindSchema = z.enum(["Microsoft.EventHub", "Microsoft.IoTHub"]);

const localTimestampSchema = z
  .object({
    format: z.enum(["Embedded", "Iana", "TimeSpan"]).optional(),
    timeZoneOffset: z.object({ propertyName: shortText(256).optional() }).strict().optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    eventSourceResourceId: shortText(1_024).describe("The resource id of the event source in Azure Resource Manager."),
    serviceBusNamespace: shortText(256).describe("The name of the service bus that contains the event hub."),
    eventHubName: shortText(256).describe("The name of the event hub."),
    consumerGroupName: shortText(256).describe("The consumer group holding the partitions to read from."),
    keyName: shortText(256).describe("The SAS key granting access to the event hub."),
    sharedAccessKey: shortText(1_024).describe("The value of the shared access key."),
    timestampPropertyName: shortText(256).optional(),
  })
  .strict();

const ioTHubPropertiesSchema = z
  .object({
    eventSourceResourceId: shortText(1_024).describe("The resource id of the event source in Azure Resource Manager."),
    iotHubName: shortText(256).describe("The name of the iot hub."),
    consumerGroupName: shortText(256).describe("The consumer group holding the partitions to read from."),
    keyName: shortText(256).describe("The shared access policy key granting access to the iot hub."),
    sharedAccessKey: shortText(1_024).describe("The value of the shared access key."),
    timestampPropertyName: shortText(256).optional(),
  })
  .strict();

const eventSourceWriteSchema = eventSourceSchema
  .extend({
    kind: eventSourceKindSchema,
    location: locationSchema,
    tags: tagsSchema,
    properties: z.union([eventHubPropertiesSchema, ioTHubPropertiesSchema]),
  })
  .strict();

const eventSourcePatchSchema = eventSourceSchema
  .extend({
    tags: tagsSchema,
    properties: z
      .object({
        localTimestamp: localTimestampSchema.optional(),
        timestampPropertyName: shortText(256).optional(),
        sharedAccessKey: shortText(1_024).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const referenceDataSetKeyPropertySchema = z
  .object({
    name: shortText(256).optional().describe("The name of the key property."),
    type: z.enum(["String", "Double", "Bool", "DateTime"]).optional(),
  })
  .strict();

const referenceDataSetPropertiesSchema = z
  .object({
    dataStringComparisonBehavior: z.enum(["Ordinal", "OrdinalIgnoreCase"]).optional(),
    keyProperties: z.array(referenceDataSetKeyPropertySchema).min(1).max(3),
  })
  .strict();

const referenceDataSetWriteSchema = referenceDataSetSchema
  .extend({
    location: locationSchema,
    tags: tagsSchema,
    properties: referenceDataSetPropertiesSchema,
  })
  .strict();

const referenceDataSetPatchSchema = referenceDataSetSchema.extend({ tags: tagsSchema }).strict();

const operationsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

type EventSourceCreateBody = EventSourceCreateOrUpdateParameters & {
  readonly properties: EventHubEventSourceCreationProperties | IoTHubEventSourceCreationProperties;
};

type EventSourcePatchBody = EventSourceUpdateParameters & {
  readonly properties?: EventHubEventSourceMutableProperties | IoTHubEventSourceMutableProperties;
};

interface EnvironmentKey {
  readonly resourceGroupName: string;
  readonly environmentName: string;
}

interface AccessPolicyKey extends EnvironmentKey {
  readonly accessPolicyName: string;
}

interface EventSourceKey extends EnvironmentKey {
  readonly eventSourceName: string;
}

interface ReferenceDataSetKey extends EnvironmentKey {
  readonly referenceDataSetName: string;
}

function environmentKey(parsed: EnvironmentKey): EnvironmentKey {
  return { resourceGroupName: parsed.resourceGroupName, environmentName: parsed.environmentName };
}

function accessPolicyKey(parsed: AccessPolicyKey): AccessPolicyKey {
  return {
    resourceGroupName: parsed.resourceGroupName,
    environmentName: parsed.environmentName,
    accessPolicyName: parsed.accessPolicyName,
  };
}

function eventSourceKey(parsed: EventSourceKey): EventSourceKey {
  return {
    resourceGroupName: parsed.resourceGroupName,
    environmentName: parsed.environmentName,
    eventSourceName: parsed.eventSourceName,
  };
}

function referenceDataSetKey(parsed: ReferenceDataSetKey): ReferenceDataSetKey {
  return {
    resourceGroupName: parsed.resourceGroupName,
    environmentName: parsed.environmentName,
    referenceDataSetName: parsed.referenceDataSetName,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject oversize or deeply nested caller input before any schema work. */
function guardInput(input: unknown): void {
  if (typeof input === "string") {
    if (input.length > MAX_INPUT_BYTES) {
      throw new Error("Input too large");
    }
    return;
  }
  if (input !== null && typeof input === "object") {
    assertSafeKeys(input);
    const serialized = JSON.stringify(input);
    if (serialized !== undefined && serialized.length > MAX_INPUT_BYTES) {
      throw new Error("Input too large");
    }
  }
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    guardInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const validated = schema.safeParse(input);
  if (!validated.success) {
    const issues = validated.error.issues
      .slice(0, 4)
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${issues})`));
  }
  try {
    return textResult(await execute(validated.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Time Series Insights related operations.",
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_list_by_subscription",
      description: "Lists all the available environments within a subscription, irrespective of resource groups.",
      method: "GET",
      path: ENVIRONMENTS_BY_SUBSCRIPTION,
      operationId: "Environments_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, (parsed) =>
          client.environmentsListBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_list_by_resource_group",
      description: "Lists all the available environments within the specified resource group.",
      method: "GET",
      path: ENVIRONMENTS_BY_GROUP,
      operationId: "Environments_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, (parsed) =>
          client.environmentsListByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_get",
      description: "Gets the environment with the specified name in the specified subscription and resource group.",
      method: "GET",
      path: ENVIRONMENT,
      operationId: "Environments_Get",
      inputSchema: environmentGetSchema,
      handler: (input) =>
        run(environmentGetSchema, input, (parsed) =>
          client.environmentsGet(environmentKey(parsed), { apiVersion: parsed.apiVersion, expand: parsed.expand })
        ),
    },
    {
      name: "environments_create_or_update",
      description: "Create or update an environment in the specified subscription and resource group.",
      method: "PUT",
      path: ENVIRONMENT,
      operationId: "Environments_CreateOrUpdate",
      inputSchema: environmentWriteSchema,
      handler: (input) =>
        run(environmentWriteSchema, input, (parsed): Promise<EnvironmentResource> => {
          const body: EnvironmentCreateOrUpdateParameters = parsed.body;
          return client.environmentsCreateOrUpdate(environmentKey(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "environments_update",
      description: "Updates the environment with the specified name in the specified subscription and resource group.",
      method: "PATCH",
      path: ENVIRONMENT,
      operationId: "Environments_Update",
      inputSchema: environmentPatchSchema,
      handler: (input) =>
        run(environmentPatchSchema, input, (parsed): Promise<EnvironmentResource> => {
          const body: EnvironmentUpdateParameters = parsed.body;
          return client.environmentsUpdate(environmentKey(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "environments_delete",
      description: "Deletes the environment with the specified name in the specified subscription and resource group.",
      method: "DELETE",
      path: ENVIRONMENT,
      operationId: "Environments_Delete",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, async (parsed): Promise<null> => {
          await client.environmentsDelete(environmentKey(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "access_policies_list_by_environment",
      description: "Lists all the available access policies associated with the environment.",
      method: "GET",
      path: ACCESS_POLICIES,
      operationId: "AccessPolicies_ListByEnvironment",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, (parsed) =>
          client.accessPoliciesListByEnvironment(environmentKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "access_policies_get",
      description: "Gets the access policy with the specified name in the specified environment.",
      method: "GET",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_Get",
      inputSchema: accessPolicySchema,
      handler: (input) =>
        run(accessPolicySchema, input, (parsed): Promise<AccessPolicyResource> =>
          client.accessPoliciesGet(accessPolicyKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "access_policies_create_or_update",
      description: "Create or update an access policy in the specified environment.",
      method: "PUT",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_CreateOrUpdate",
      inputSchema: accessPolicyWriteSchema,
      handler: (input) =>
        run(accessPolicyWriteSchema, input, (parsed): Promise<AccessPolicyResource> => {
          const body: AccessPolicyCreateOrUpdateParameters = parsed.body;
          return client.accessPoliciesCreateOrUpdate(accessPolicyKey(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "access_policies_update",
      description: "Updates the access policy with the specified name in the specified environment.",
      method: "PATCH",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_Update",
      inputSchema: accessPolicyPatchSchema,
      handler: (input) =>
        run(accessPolicyPatchSchema, input, (parsed): Promise<AccessPolicyResource> => {
          const body: AccessPolicyUpdateParameters = parsed.body;
          return client.accessPoliciesUpdate(accessPolicyKey(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "access_policies_delete",
      description: "Deletes the access policy with the specified name in the specified environment.",
      method: "DELETE",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_Delete",
      inputSchema: accessPolicySchema,
      handler: (input) =>
        run(accessPolicySchema, input, async (parsed): Promise<null> => {
          await client.accessPoliciesDelete(accessPolicyKey(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
  ];
}

/** Additional MCP tools for the event source and reference data set families. */
export function createNestedMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "event_sources_list_by_environment",
      description: "Lists all the available event sources within the specified resource group and environment.",
      method: "GET",
      path: EVENT_SOURCES,
      operationId: "EventSources_ListByEnvironment",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, (parsed) =>
          client.eventSourcesListByEnvironment(environmentKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "event_sources_get",
      description: "Gets the event source with the specified name in the specified environment.",
      method: "GET",
      path: EVENT_SOURCE,
      operationId: "EventSources_Get",
      inputSchema: eventSourceSchema,
      handler: (input) =>
        run(eventSourceSchema, input, (parsed): Promise<EventSourceResource> =>
          client.eventSourcesGet(eventSourceKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "event_sources_create_or_update",
      description: "Create or update an event source under the specified environment.",
      method: "PUT",
      path: EVENT_SOURCE,
      operationId: "EventSources_CreateOrUpdate",
      inputSchema: eventSourceWriteSchema,
      handler: (input) =>
        run(eventSourceWriteSchema, input, (parsed): Promise<EventSourceResource> => {
          const body: EventSourceCreateBody = {
            kind: parsed.kind,
            location: parsed.location,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.eventSourcesCreateOrUpdate(eventSourceKey(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "event_sources_update",
      description: "Updates the event source with the specified name in the specified environment.",
      method: "PATCH",
      path: EVENT_SOURCE,
      operationId: "EventSources_Update",
      inputSchema: eventSourcePatchSchema,
      handler: (input) =>
        run(eventSourcePatchSchema, input, (parsed): Promise<EventSourceResource> => {
          const body: EventSourcePatchBody = { tags: parsed.tags, properties: parsed.properties };
          return client.eventSourcesUpdate(eventSourceKey(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "event_sources_delete",
      description: "Deletes the event source with the specified name in the specified environment.",
      method: "DELETE",
      path: EVENT_SOURCE,
      operationId: "EventSources_Delete",
      inputSchema: eventSourceSchema,
      handler: (input) =>
        run(eventSourceSchema, input, async (parsed): Promise<null> => {
          await client.eventSourcesDelete(eventSourceKey(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "reference_data_sets_list_by_environment",
      description: "Lists all the available reference data sets within the specified resource group and environment.",
      method: "GET",
      path: REFERENCE_DATA_SETS,
      operationId: "ReferenceDataSets_ListByEnvironment",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, (parsed) =>
          client.referenceDataSetsListByEnvironment(environmentKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reference_data_sets_get",
      description: "Gets the reference data set with the specified name in the specified environment.",
      method: "GET",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_Get",
      inputSchema: referenceDataSetSchema,
      handler: (input) =>
        run(referenceDataSetSchema, input, (parsed): Promise<ReferenceDataSetResource> =>
          client.referenceDataSetsGet(referenceDataSetKey(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reference_data_sets_create_or_update",
      description: "Create or update a reference data set in the specified environment.",
      method: "PUT",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_CreateOrUpdate",
      inputSchema: referenceDataSetWriteSchema,
      handler: (input) =>
        run(referenceDataSetWriteSchema, input, (parsed): Promise<ReferenceDataSetResource> => {
          const body: ReferenceDataSetCreateOrUpdateParameters = {
            location: parsed.location,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.referenceDataSetsCreateOrUpdate(referenceDataSetKey(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "reference_data_sets_update",
      description: "Updates the reference data set with the specified name in the specified environment.",
      method: "PATCH",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_Update",
      inputSchema: referenceDataSetPatchSchema,
      handler: (input) =>
        run(referenceDataSetPatchSchema, input, (parsed): Promise<ReferenceDataSetResource> => {
          const body: ReferenceDataSetUpdateParameters = { tags: parsed.tags };
          return client.referenceDataSetsUpdate(referenceDataSetKey(parsed), body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "reference_data_sets_delete",
      description: "Deletes the reference data set with the specified name in the specified environment.",
      method: "DELETE",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_Delete",
      inputSchema: referenceDataSetSchema,
      handler: (input) =>
        run(referenceDataSetSchema, input, async (parsed): Promise<null> => {
          await client.referenceDataSetsDelete(referenceDataSetKey(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
  ];
}

/** Every MCP tool: environments/access policies plus the nested families. */
export function createAllMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...createMcpTools(client), ...createNestedMcpTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createAllMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createAllMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
