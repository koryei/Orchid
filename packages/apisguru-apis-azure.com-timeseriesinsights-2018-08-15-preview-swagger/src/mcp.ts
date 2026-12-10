import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessPolicyCreateOrUpdateParameters,
  type AccessPolicyListResponse,
  type AccessPolicyResource,
  type AccessPolicyUpdateParameters,
  type ClientOptions,
  type EnvironmentListResponse,
  type EnvironmentResource,
  type EventSourceListResponse,
  type EventSourceResource,
  type OperationListResult,
  type ReferenceDataSetCreateOrUpdateParameters,
  type ReferenceDataSetListResponse,
  type ReferenceDataSetResource,
  type ReferenceDataSetUpdateParameters,
  type StandardEnvironmentUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Time Series Insights management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-timeseriesinsights-2018-08-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ENVIRONMENTS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments";
const ENVIRONMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments";
const ENVIRONMENT = `${ENVIRONMENTS}/{environmentName}`;
const ACCESS_POLICIES = `${ENVIRONMENT}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{accessPolicyName}`;
const EVENT_SOURCES = `${ENVIRONMENT}/eventSources`;
const EVENT_SOURCE = `${EVENT_SOURCES}/{eventSourceName}`;
const REFERENCE_DATA_SETS = `${ENVIRONMENT}/referenceDataSets`;
const REFERENCE_DATA_SET = `${REFERENCE_DATA_SETS}/{referenceDataSetName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the Time Series Insights resource belongs");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights environment");

const accessPolicyNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights access policy");

const eventSourceNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Time Series Insights event source");

const referenceDataSetNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[A-Za-z0-9]/)
  .describe("The name of the Time Series Insights reference data set");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-08-15-preview)");

const providerSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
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
    expand: z
      .string()
      .min(1)
      .optional()
      .describe("Set to status to include the status of the environment's internal services"),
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

const tagsSchema = z.record(z.string()).optional().describe("Key-value pairs of additional properties");

const skuSchema = z
  .object({
    name: z.enum(["S1", "S2", "P1", "L1"]).describe("The name of the SKU"),
    capacity: z
      .number()
      .int()
      .min(1)
      .max(10)
      .describe("The capacity of the SKU; can be scaled out after creation"),
  })
  .strict();

const timeSeriesIdPropertySchema = z
  .object({
    name: z.string().min(1).describe("The name of the property"),
    type: z.enum(["String"]).optional().describe("The type of the property"),
  })
  .strict();

const standardEnvironmentPropertiesSchema = z
  .object({
    dataRetentionTime: z
      .string()
      .min(1)
      .describe("ISO8601 timespan with the minimum number of days events are retained"),
    partitionKeyProperties: z.array(timeSeriesIdPropertySchema).optional(),
    storageLimitExceededBehavior: z.enum(["PurgeOldData", "PauseIngress"]).optional(),
  })
  .strict();

const longTermEnvironmentPropertiesSchema = z
  .object({
    storageConfiguration: z
      .object({
        accountName: z.string().min(1).describe("The storage account holding long term data"),
        managementKey: z.string().min(1).describe("The management key granting write access"),
      })
      .strict(),
    timeSeriesIdProperties: z.array(timeSeriesIdPropertySchema),
    warmStoreConfiguration: z
      .object({ dataRetention: z.string().min(1) })
      .strict()
      .optional(),
  })
  .strict();

const environmentBodySchema = z.discriminatedUnion("kind", [
  z
    .object({
      location: z.string().min(1).describe("The location of the resource"),
      tags: tagsSchema,
      kind: z.literal("Standard"),
      sku: skuSchema,
      properties: standardEnvironmentPropertiesSchema,
    })
    .strict(),
  z
    .object({
      location: z.string().min(1).describe("The location of the resource"),
      tags: tagsSchema,
      kind: z.literal("LongTerm"),
      sku: skuSchema,
      properties: longTermEnvironmentPropertiesSchema,
    })
    .strict(),
]);

const environmentCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    environment: environmentBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const environmentUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    sku: skuSchema.optional(),
    properties: z
      .object({
        dataRetentionTime: z.string().min(1).optional(),
        partitionKeyProperties: z.array(timeSeriesIdPropertySchema).optional(),
        storageLimitExceededBehavior: z.enum(["PurgeOldData", "PauseIngress"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const environmentUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    parameters: environmentUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accessPolicyPropertiesSchema = z
  .object({
    description: z.string().optional().describe("A description of the access policy"),
    roles: z.array(z.enum(["Reader", "Contributor"])).optional(),
    principalObjectId: z.string().min(1).optional().describe("The AAD objectId of the principal"),
  })
  .strict();

const accessPolicyCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    parameters: z.object({ properties: accessPolicyPropertiesSchema }).strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const accessPolicyUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    accessPolicyName: accessPolicyNameSchema,
    parameters: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            roles: z.array(z.enum(["Reader", "Contributor"])).optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const localTimestampSchema = z
  .object({
    format: z.enum(["Embedded", "Iana", "TimeSpan"]).optional(),
    timeZoneOffset: z.object({ propertyName: z.string().min(1).optional() }).strict().optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    eventSourceResourceId: z.string().min(1).describe("The ARM resource id of the event source"),
    serviceBusNamespace: z.string().min(1),
    eventHubName: z.string().min(1),
    consumerGroupName: z.string().min(1),
    keyName: z.string().min(1),
    sharedAccessKey: z.string().min(1).describe("The SAS key granting read access"),
    timestampPropertyName: z.string().optional(),
  })
  .strict();

const iotHubPropertiesSchema = z
  .object({
    eventSourceResourceId: z.string().min(1).describe("The ARM resource id of the event source"),
    iotHubName: z.string().min(1),
    consumerGroupName: z.string().min(1),
    keyName: z.string().min(1),
    sharedAccessKey: z.string().min(1).describe("The SAS key granting read access"),
    timestampPropertyName: z.string().optional(),
  })
  .strict();

const eventSourceBodySchema = z.discriminatedUnion("kind", [
  z
    .object({
      location: z.string().min(1),
      tags: tagsSchema,
      kind: z.literal("Microsoft.EventHub"),
      properties: eventHubPropertiesSchema,
    })
    .strict(),
  z
    .object({
      location: z.string().min(1),
      tags: tagsSchema,
      kind: z.literal("Microsoft.IoTHub"),
      properties: iotHubPropertiesSchema,
    })
    .strict(),
]);

const eventSourceCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    eventSource: eventSourceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventSourceUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    properties: z
      .object({
        sharedAccessKey: z.string().min(1).optional(),
        timestampPropertyName: z.string().optional(),
        localTimestamp: localTimestampSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const eventSourceUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    eventSourceName: eventSourceNameSchema,
    parameters: eventSourceUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const referenceDataSetKeyPropertySchema = z
  .object({
    name: z.string().min(1).describe("The name of the key property"),
    type: z.enum(["String", "Double", "Bool", "DateTime"]).optional(),
  })
  .strict();

const referenceDataSetPropertiesSchema = z
  .object({
    dataStringComparisonBehavior: z.enum(["Ordinal", "OrdinalIgnoreCase"]).optional(),
    keyProperties: z.array(referenceDataSetKeyPropertySchema),
  })
  .strict();

const referenceDataSetCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    parameters: z
      .object({
        location: z.string().min(1),
        tags: tagsSchema,
        properties: referenceDataSetPropertiesSchema,
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const referenceDataSetUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    environmentName: environmentNameSchema,
    referenceDataSetName: referenceDataSetNameSchema,
    parameters: z.object({ tags: tagsSchema }).strict(),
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

function environmentParams(parsed: {
  resourceGroupName: string;
  environmentName: string;
}): { resourceGroupName: string; environmentName: string } {
  return { resourceGroupName: parsed.resourceGroupName, environmentName: parsed.environmentName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Time Series Insights related operations.",
      method: "GET",
      path: "/providers/Microsoft.TimeSeriesInsights/operations",
      operationId: "Operations_List",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_list_by_subscription",
      description: "Lists all the available environments within a subscription, irrespective of resource groups.",
      method: "GET",
      path: ENVIRONMENTS_BY_SUBSCRIPTION,
      operationId: "Environments_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<EnvironmentListResponse> =>
          client.listEnvironmentsBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_list_by_resource_group",
      description: "Lists all the available environments within the specified resource group.",
      method: "GET",
      path: ENVIRONMENTS,
      operationId: "Environments_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EnvironmentListResponse> =>
            client.listEnvironmentsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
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
        run(environmentGetSchema, input, async (parsed): Promise<EnvironmentResource> =>
          client.getEnvironment(environmentParams(parsed), parsed.expand, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "environments_create_or_update",
      description: "Creates or updates an environment in the specified subscription and resource group.",
      method: "PUT",
      path: ENVIRONMENT,
      operationId: "Environments_CreateOrUpdate",
      inputSchema: environmentCreateSchema,
      handler: (input) =>
        run(environmentCreateSchema, input, async (parsed): Promise<EnvironmentResource> => {
          const environment = parsed.environment;
          const body =
            environment.kind === "LongTerm"
              ? {
                  location: environment.location,
                  tags: environment.tags,
                  kind: environment.kind,
                  sku: environment.sku,
                  properties: environment.properties,
                }
              : {
                  location: environment.location,
                  tags: environment.tags,
                  kind: environment.kind,
                  sku: environment.sku,
                  properties: environment.properties,
                };
          return client.createOrUpdateEnvironment(environmentParams(parsed), body, {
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
      inputSchema: environmentUpdateSchema,
      handler: (input) =>
        run(environmentUpdateSchema, input, async (parsed): Promise<EnvironmentResource> => {
          const body: StandardEnvironmentUpdateParameters = {
            tags: parsed.parameters.tags,
            sku: parsed.parameters.sku,
            properties: parsed.parameters.properties,
          };
          return client.updateEnvironment(environmentParams(parsed), body, { apiVersion: parsed.apiVersion });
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
          await client.deleteEnvironment(environmentParams(parsed), { apiVersion: parsed.apiVersion });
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
        run(environmentSchema, input, async (parsed): Promise<AccessPolicyListResponse> =>
          client.listAccessPolicies(environmentParams(parsed), { apiVersion: parsed.apiVersion })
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
        run(accessPolicySchema, input, async (parsed): Promise<AccessPolicyResource> =>
          client.getAccessPolicy({ ...environmentParams(parsed), accessPolicyName: parsed.accessPolicyName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "access_policies_create_or_update",
      description: "Creates or updates an access policy in the specified environment.",
      method: "PUT",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_CreateOrUpdate",
      inputSchema: accessPolicyCreateSchema,
      handler: (input) =>
        run(accessPolicyCreateSchema, input, async (parsed): Promise<AccessPolicyResource> => {
          const body: AccessPolicyCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateAccessPolicy(
            { ...environmentParams(parsed), accessPolicyName: parsed.accessPolicyName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "access_policies_update",
      description: "Updates the access policy with the specified name in the specified environment.",
      method: "PATCH",
      path: ACCESS_POLICY,
      operationId: "AccessPolicies_Update",
      inputSchema: accessPolicyUpdateSchema,
      handler: (input) =>
        run(accessPolicyUpdateSchema, input, async (parsed): Promise<AccessPolicyResource> => {
          const body: AccessPolicyUpdateParameters = parsed.parameters;
          return client.updateAccessPolicy(
            { ...environmentParams(parsed), accessPolicyName: parsed.accessPolicyName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
          await client.deleteAccessPolicy(
            { ...environmentParams(parsed), accessPolicyName: parsed.accessPolicyName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "event_sources_list_by_environment",
      description: "Lists all the available event sources associated with the environment.",
      method: "GET",
      path: EVENT_SOURCES,
      operationId: "EventSources_ListByEnvironment",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, async (parsed): Promise<EventSourceListResponse> =>
          client.listEventSources(environmentParams(parsed), { apiVersion: parsed.apiVersion })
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
        run(eventSourceSchema, input, async (parsed): Promise<EventSourceResource> =>
          client.getEventSource({ ...environmentParams(parsed), eventSourceName: parsed.eventSourceName }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_sources_create_or_update",
      description: "Creates or updates an event source under the specified environment.",
      method: "PUT",
      path: EVENT_SOURCE,
      operationId: "EventSources_CreateOrUpdate",
      inputSchema: eventSourceCreateSchema,
      handler: (input) =>
        run(eventSourceCreateSchema, input, async (parsed): Promise<EventSourceResource> => {
          const eventSource = parsed.eventSource;
          const body =
            eventSource.kind === "Microsoft.IoTHub"
              ? {
                  location: eventSource.location,
                  tags: eventSource.tags,
                  kind: eventSource.kind,
                  properties: eventSource.properties,
                }
              : {
                  location: eventSource.location,
                  tags: eventSource.tags,
                  kind: eventSource.kind,
                  properties: eventSource.properties,
                };
          return client.createOrUpdateEventSource(
            { ...environmentParams(parsed), eventSourceName: parsed.eventSourceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "event_sources_update",
      description: "Updates the event source with the specified name in the specified environment.",
      method: "PATCH",
      path: EVENT_SOURCE,
      operationId: "EventSources_Update",
      inputSchema: eventSourceUpdateSchema,
      handler: (input) =>
        run(eventSourceUpdateSchema, input, async (parsed): Promise<EventSourceResource> =>
          client.updateEventSource(
            { ...environmentParams(parsed), eventSourceName: parsed.eventSourceName },
            { tags: parsed.parameters.tags, properties: parsed.parameters.properties },
            { apiVersion: parsed.apiVersion }
          )
        ),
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
          await client.deleteEventSource(
            { ...environmentParams(parsed), eventSourceName: parsed.eventSourceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "reference_data_sets_list_by_environment",
      description: "Lists all the available reference data sets associated with the environment.",
      method: "GET",
      path: REFERENCE_DATA_SETS,
      operationId: "ReferenceDataSets_ListByEnvironment",
      inputSchema: environmentSchema,
      handler: (input) =>
        run(environmentSchema, input, async (parsed): Promise<ReferenceDataSetListResponse> =>
          client.listReferenceDataSets(environmentParams(parsed), { apiVersion: parsed.apiVersion })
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
        run(referenceDataSetSchema, input, async (parsed): Promise<ReferenceDataSetResource> =>
          client.getReferenceDataSet(
            { ...environmentParams(parsed), referenceDataSetName: parsed.referenceDataSetName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reference_data_sets_create_or_update",
      description: "Creates or updates a reference data set in the specified environment.",
      method: "PUT",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_CreateOrUpdate",
      inputSchema: referenceDataSetCreateSchema,
      handler: (input) =>
        run(referenceDataSetCreateSchema, input, async (parsed): Promise<ReferenceDataSetResource> => {
          const body: ReferenceDataSetCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateReferenceDataSet(
            { ...environmentParams(parsed), referenceDataSetName: parsed.referenceDataSetName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "reference_data_sets_update",
      description: "Updates the reference data set with the specified name in the specified environment.",
      method: "PATCH",
      path: REFERENCE_DATA_SET,
      operationId: "ReferenceDataSets_Update",
      inputSchema: referenceDataSetUpdateSchema,
      handler: (input) =>
        run(referenceDataSetUpdateSchema, input, async (parsed): Promise<ReferenceDataSetResource> => {
          const body: ReferenceDataSetUpdateParameters = parsed.parameters;
          return client.updateReferenceDataSet(
            { ...environmentParams(parsed), referenceDataSetName: parsed.referenceDataSetName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
          await client.deleteReferenceDataSet(
            { ...environmentParams(parsed), referenceDataSetName: parsed.referenceDataSetName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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

export type { ClientOptions };
