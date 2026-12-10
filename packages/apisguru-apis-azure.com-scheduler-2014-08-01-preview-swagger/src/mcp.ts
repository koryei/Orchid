import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JobCollectionDefinition,
  type JobCollectionListResult,
  type JobDefinition,
  type JobHistoryListResult,
  type JobListResult,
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

/** Semantic MCP server exposing every operation of the Scheduler Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-scheduler-2014-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}";
const JOB_PATH = `${COLLECTION_PATH}/jobs/{jobName}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).max(90).describe("Name of an Azure resource group");
const jobCollectionName = z.string().min(1).describe("The job collection name");
const jobName = z.string().min(1).describe("The job name");

const top = z.number().int().min(1).max(100).optional().describe("The number of entries to request, in [1..100]");
const skip = z.number().int().min(0).optional().describe("The (0-based) index from which to begin requesting entries");
const filter = z.string().optional().describe("The OData filter to apply on the collection");

const subscriptionSchema = z.object({ subscriptionId }).strict();

const resourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const collectionSchema = z.object({ resourceGroupName, jobCollectionName, subscriptionId }).strict();

const jobSchema = z.object({ resourceGroupName, jobCollectionName, jobName, subscriptionId }).strict();

const jobsListSchema = z.object({ resourceGroupName, jobCollectionName, subscriptionId, top, skip, filter }).strict();

const jobHistorySchema = z
  .object({ resourceGroupName, jobCollectionName, jobName, subscriptionId, top, skip, filter })
  .strict();

const skuSchema = z
  .object({ name: z.enum(["Standard", "Free", "Premium"]).optional().describe("Gets or sets the SKU name") })
  .strict();

const maxRecurrenceSchema = z
  .object({
    frequency: z.enum(["Minute", "Hour", "Day", "Week", "Month"]).optional(),
    interval: z.number().int().optional(),
  })
  .strict();

const quotaSchema = z
  .object({
    maxJobCount: z.number().int().optional().describe("Gets or sets the maximum job count"),
    maxJobOccurrence: z.number().int().optional().describe("Gets or sets the maximum job occurrence"),
    maxRecurrence: maxRecurrenceSchema.optional(),
  })
  .strict();

const collectionPropertiesSchema = z
  .object({
    quota: quotaSchema.optional(),
    sku: skuSchema.optional(),
    state: z.enum(["Enabled", "Disabled", "Suspended", "Deleted"]).optional(),
  })
  .strict();

const collectionBodyFields = {
  location: z.string().optional().describe("Gets or sets the storage account location"),
  name: z.string().optional().describe("Gets or sets the job collection resource name"),
  properties: collectionPropertiesSchema.optional(),
  tags: z.record(z.string()).optional().describe("Gets or sets the tags"),
};

const collectionBodySchema = z
  .object({ resourceGroupName, jobCollectionName, subscriptionId, ...collectionBodyFields })
  .strict();

const httpAuthenticationSchema = z
  .object({
    type: z.enum(["NotSpecified", "ClientCertificate", "ActiveDirectoryOAuth", "Basic"]).optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    tenant: z.string().optional(),
    audience: z.string().optional(),
    clientId: z.string().optional(),
    secret: z.string().optional(),
  })
  .strict();

const httpRequestSchema = z
  .object({
    authentication: httpAuthenticationSchema.optional(),
    body: z.string().optional(),
    headers: z.record(z.string()).optional(),
    method: z.string().optional(),
    uri: z.string().optional(),
  })
  .strict();

const retryPolicySchema = z
  .object({
    retryCount: z.number().int().optional(),
    retryInterval: z.string().optional(),
    retryType: z.enum(["None", "Fixed"]).optional(),
  })
  .strict();

const storageQueueMessageSchema = z
  .object({
    message: z.string().optional(),
    queueName: z.string().optional(),
    sasToken: z.string().optional(),
    storageAccount: z.string().optional(),
  })
  .strict();

const brokeredMessagePropertiesSchema = z
  .object({
    contentType: z.string().optional(),
    correlationId: z.string().optional(),
    forcePersistence: z.boolean().optional(),
    label: z.string().optional(),
    messageId: z.string().optional(),
    partitionKey: z.string().optional(),
    replyTo: z.string().optional(),
    replyToSessionId: z.string().optional(),
    scheduledEnqueueTimeUtc: z.string().optional(),
    sessionId: z.string().optional(),
    timeToLive: z.string().optional(),
    to: z.string().optional(),
    viaPartitionKey: z.string().optional(),
  })
  .strict();

const serviceBusAuthenticationSchema = z
  .object({
    sasKey: z.string().optional(),
    sasKeyName: z.string().optional(),
    type: z.enum(["NotSpecified", "SharedAccessKey"]).optional(),
  })
  .strict();

const serviceBusFields = {
  authentication: serviceBusAuthenticationSchema.optional(),
  brokeredMessageProperties: brokeredMessagePropertiesSchema.optional(),
  customMessageProperties: z.record(z.string()).optional(),
  message: z.string().optional(),
  namespace: z.string().optional(),
  transportType: z.enum(["NotSpecified", "NetMessaging", "AMQP"]).optional(),
};

const serviceBusQueueMessageSchema = z.object({ ...serviceBusFields, queueName: z.string().optional() }).strict();

const serviceBusTopicMessageSchema = z.object({ ...serviceBusFields, topicPath: z.string().optional() }).strict();

const actionTypeSchema = z.enum(["Http", "Https", "StorageQueue", "ServiceBusQueue", "ServiceBusTopic"]).optional();

const jobErrorActionSchema = z
  .object({
    queueMessage: storageQueueMessageSchema.optional(),
    request: httpRequestSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    type: actionTypeSchema,
  })
  .strict();

const jobActionSchema = z
  .object({
    errorAction: jobErrorActionSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    request: httpRequestSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    type: actionTypeSchema,
  })
  .strict();

const monthlyOccurrenceSchema = z
  .object({
    Occurrence: z.number().int().min(-5).max(5).optional(),
    day: z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]).optional(),
  })
  .strict();

const recurrenceScheduleSchema = z
  .object({
    hours: z.array(z.number().int()).optional(),
    minutes: z.array(z.number().int()).optional(),
    monthDays: z.array(z.number().int()).optional(),
    monthlyOccurrences: z.array(monthlyOccurrenceSchema).optional(),
    weekDays: z
      .array(z.enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]))
      .optional(),
  })
  .strict();

const recurrenceSchema = z
  .object({
    count: z.number().int().optional(),
    endTime: z.string().optional(),
    frequency: z.enum(["Minute", "Hour", "Day", "Week", "Month"]).optional(),
    interval: z.number().int().optional(),
    schedule: recurrenceScheduleSchema.optional(),
  })
  .strict();

const jobPropertiesSchema = z
  .object({
    action: jobActionSchema.optional(),
    recurrence: recurrenceSchema.optional(),
    startTime: z.string().optional(),
    state: z.enum(["Enabled", "Disabled", "Faulted", "Completed"]).optional(),
  })
  .strict();

const jobBodyFields = {
  name: z.string().optional().describe("Gets the job resource name"),
  properties: jobPropertiesSchema.optional(),
};

const jobBodySchema = z
  .object({
    resourceGroupName,
    jobCollectionName,
    jobName,
    subscriptionId,
    ...jobBodyFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "job_collections_list_by_subscription",
      description: "Gets all job collections under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
      operationId: "JobCollections_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<JobCollectionListResult> =>
          client.listJobCollectionsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "job_collections_list_by_resource_group",
      description: "Gets all job collections under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
      operationId: "JobCollections_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<JobCollectionListResult> =>
          client.listJobCollectionsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "job_collections_get",
      description: "Gets a job collection.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Get",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<JobCollectionDefinition> =>
          client.getJobCollection(parsed.resourceGroupName, parsed.jobCollectionName, parsed.subscriptionId)
        ),
    },
    {
      name: "job_collections_create_or_update",
      description: "Provisions a new job collection or updates an existing job collection.",
      method: "PUT",
      path: COLLECTION_PATH,
      operationId: "JobCollections_CreateOrUpdate",
      inputSchema: collectionBodySchema,
      handler: (input) =>
        run(collectionBodySchema, input, async (parsed): Promise<JobCollectionDefinition> => {
          const body: JobCollectionDefinition = {
            location: parsed.location,
            name: parsed.name,
            properties: parsed.properties,
            tags: parsed.tags,
          };
          return client.createOrUpdateJobCollection(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "job_collections_patch",
      description: "Patches an existing job collection.",
      method: "PATCH",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Patch",
      inputSchema: collectionBodySchema,
      handler: (input) =>
        run(collectionBodySchema, input, async (parsed): Promise<JobCollectionDefinition> => {
          const body: JobCollectionDefinition = {
            location: parsed.location,
            name: parsed.name,
            properties: parsed.properties,
            tags: parsed.tags,
          };
          return client.patchJobCollection(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "job_collections_delete",
      description: "Deletes a job collection.",
      method: "DELETE",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Delete",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteJobCollection(parsed.resourceGroupName, parsed.jobCollectionName, parsed.subscriptionId);
          return { deleted: true };
        }),
    },
    {
      name: "job_collections_enable",
      description: "Enables all of the jobs in the job collection.",
      method: "POST",
      path: `${COLLECTION_PATH}/enable`,
      operationId: "JobCollections_Enable",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<{ enabled: true }> => {
          await client.enableJobCollection(parsed.resourceGroupName, parsed.jobCollectionName, parsed.subscriptionId);
          return { enabled: true };
        }),
    },
    {
      name: "job_collections_disable",
      description: "Disables all of the jobs in the job collection.",
      method: "POST",
      path: `${COLLECTION_PATH}/disable`,
      operationId: "JobCollections_Disable",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<{ disabled: true }> => {
          await client.disableJobCollection(parsed.resourceGroupName, parsed.jobCollectionName, parsed.subscriptionId);
          return { disabled: true };
        }),
    },
    {
      name: "jobs_list",
      description: "Lists all jobs under the specified job collection.",
      method: "GET",
      path: `${COLLECTION_PATH}/jobs`,
      operationId: "Jobs_List",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(jobsListSchema, input, async (parsed): Promise<JobListResult> =>
          client.listJobs(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            { top: parsed.top, skip: parsed.skip, filter: parsed.filter, subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "jobs_get",
      description: "Gets a job.",
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<JobDefinition> =>
          client.getJob(parsed.resourceGroupName, parsed.jobCollectionName, parsed.jobName, parsed.subscriptionId)
        ),
    },
    {
      name: "jobs_create_or_update",
      description: "Provisions a new job or updates an existing job.",
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_CreateOrUpdate",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed): Promise<JobDefinition> => {
          const body: JobDefinition = { name: parsed.name, properties: parsed.properties };
          return client.createOrUpdateJob(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            parsed.jobName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "jobs_patch",
      description: "Patches an existing job.",
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Jobs_Patch",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed): Promise<JobDefinition> => {
          const body: JobDefinition = { name: parsed.name, properties: parsed.properties };
          return client.patchJob(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            parsed.jobName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "jobs_delete",
      description: "Deletes a job.",
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteJob(
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            parsed.jobName,
            parsed.subscriptionId
          );
          return { deleted: true };
        }),
    },
    {
      name: "jobs_list_job_history",
      description: "Lists job history.",
      method: "GET",
      path: `${JOB_PATH}/history`,
      operationId: "Jobs_ListJobHistory",
      inputSchema: jobHistorySchema,
      handler: (input) =>
        run(jobHistorySchema, input, async (parsed): Promise<JobHistoryListResult> =>
          client.listJobHistory(parsed.resourceGroupName, parsed.jobCollectionName, parsed.jobName, {
            top: parsed.top,
            skip: parsed.skip,
            filter: parsed.filter,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "jobs_run",
      description: "Runs a job.",
      method: "POST",
      path: `${JOB_PATH}/run`,
      operationId: "Jobs_Run",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<{ ran: true }> => {
          await client.runJob(parsed.resourceGroupName, parsed.jobCollectionName, parsed.jobName, parsed.subscriptionId);
          return { ran: true };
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
