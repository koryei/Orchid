import { z } from "zod";
import {
  ApiError,
  SchedulerClient,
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

/** Semantic MCP server exposing every operation of Azure Scheduler. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-scheduler-2016-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_COLLECTIONS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections";
const COLLECTIONS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections";
const COLLECTION_PATH = `${COLLECTIONS_PATH}/{jobCollectionName}`;
const JOBS_PATH = `${COLLECTION_PATH}/jobs`;
const JOB_PATH = `${JOBS_PATH}/{jobName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use with the HTTP request, e.g. 2016-01-01");

const subscriptionIdSchema = z.string().min(1).describe("The subscription id");

const resourceGroupNameSchema = z.string().min(1).describe("The resource group name");

const jobCollectionNameSchema = z.string().min(1).describe("The job collection name");

const jobNameSchema = z.string().min(1).describe("The job name");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of entries to request, in the range [1..100]");

const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The (0-based) index of the list from which to begin requesting entries");

const filterSchema = z.string().optional().describe("The filter to apply on the job state");

const httpAuthenticationSchema = z
  .object({
    type: z.enum(["NotSpecified", "ClientCertificate", "ActiveDirectoryOAuth", "Basic"]).optional(),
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

const serviceBusAuthenticationSchema = z
  .object({
    sasKey: z.string().optional(),
    sasKeyName: z.string().optional(),
    type: z.enum(["NotSpecified", "SharedAccessKey"]).optional(),
  })
  .strict();

const serviceBusBrokeredMessagePropertiesSchema = z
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

const serviceBusMessageShape = {
  authentication: serviceBusAuthenticationSchema.optional(),
  brokeredMessageProperties: serviceBusBrokeredMessagePropertiesSchema.optional(),
  customMessageProperties: z.record(z.string()).optional(),
  message: z.string().optional(),
  namespace: z.string().optional(),
  transportType: z.enum(["NotSpecified", "NetMessaging", "AMQP"]).optional(),
};

const jobActionTypeSchema = z.enum(["Http", "Https", "StorageQueue", "ServiceBusQueue", "ServiceBusTopic"]);

const jobErrorActionSchema = z
  .object({
    queueMessage: storageQueueMessageSchema.optional(),
    request: httpRequestSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    serviceBusQueueMessage: z
      .object({ ...serviceBusMessageShape, queueName: z.string().optional() })
      .strict()
      .optional(),
    serviceBusTopicMessage: z
      .object({ ...serviceBusMessageShape, topicPath: z.string().optional() })
      .strict()
      .optional(),
    type: jobActionTypeSchema.optional(),
  })
  .strict();

const jobActionSchema = z
  .object({
    errorAction: jobErrorActionSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    request: httpRequestSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    serviceBusQueueMessage: z
      .object({ ...serviceBusMessageShape, queueName: z.string().optional() })
      .strict()
      .optional(),
    serviceBusTopicMessage: z
      .object({ ...serviceBusMessageShape, topicPath: z.string().optional() })
      .strict()
      .optional(),
    type: jobActionTypeSchema.optional(),
  })
  .strict();

const recurrenceFrequencySchema = z.enum(["Minute", "Hour", "Day", "Week", "Month"]);

const dayOfWeekSchema = z.enum([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

const jobRecurrenceScheduleSchema = z
  .object({
    hours: z.array(z.number().int()).optional(),
    minutes: z.array(z.number().int()).optional(),
    monthDays: z.array(z.number().int()).optional(),
    monthlyOccurrences: z
      .array(
        z
          .object({
            Occurrence: z.number().int().optional(),
            day: z
              .enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
              .optional(),
          })
          .strict()
      )
      .optional(),
    weekDays: z.array(dayOfWeekSchema).optional(),
  })
  .strict();

const jobRecurrenceSchema = z
  .object({
    count: z.number().int().optional(),
    endTime: z.string().optional(),
    frequency: recurrenceFrequencySchema.optional(),
    interval: z.number().int().optional(),
    schedule: jobRecurrenceScheduleSchema.optional(),
  })
  .strict();

const jobStateSchema = z.enum(["Enabled", "Disabled", "Faulted", "Completed"]);

const jobStatusSchema = z
  .object({
    executionCount: z.number().int().optional(),
    failureCount: z.number().int().optional(),
    faultedCount: z.number().int().optional(),
    lastExecutionTime: z.string().optional(),
    nextExecutionTime: z.string().optional(),
  })
  .strict();

const jobDefinitionBodySchema = z
  .object({
    properties: z
      .object({
        action: jobActionSchema.optional(),
        recurrence: jobRecurrenceSchema.optional(),
        startTime: z.string().optional(),
        state: jobStateSchema.optional(),
        status: jobStatusSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The job definition");

const jobCollectionDefinitionBodySchema = z
  .object({
    location: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        quota: z
          .object({
            maxJobCount: z.number().int().optional(),
            maxJobOccurrence: z.number().int().optional(),
            maxRecurrence: z
              .object({
                frequency: recurrenceFrequencySchema.optional(),
                interval: z.number().int().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        sku: z.object({ name: z.enum(["Standard", "Free", "Premium"]).optional() }).strict().optional(),
        state: z.enum(["Enabled", "Disabled", "Suspended", "Deleted"]).optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict()
  .describe("The job collection definition");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobsListSchema = collectionSchema
  .extend({
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();

const jobHistorySchema = jobSchema
  .extend({
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();

const collectionBodySchema = collectionSchema
  .extend({ body: jobCollectionDefinitionBodySchema })
  .strict();

const jobBodySchema = jobSchema.extend({ body: jobDefinitionBodySchema }).strict();

type SubscriptionInput = z.infer<typeof subscriptionSchema>;
type ResourceGroupInput = z.infer<typeof resourceGroupSchema>;
type CollectionInput = z.infer<typeof collectionSchema>;
type JobInput = z.infer<typeof jobSchema>;
type JobsListInput = z.infer<typeof jobsListSchema>;
type JobHistoryInput = z.infer<typeof jobHistorySchema>;
type CollectionBodyInput = z.infer<typeof collectionBodySchema>;
type JobBodyInput = z.infer<typeof jobBodySchema>;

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
export function createMcpTools(client: SchedulerClient): readonly McpTool[] {
  return [
    {
      name: "job_collections_list_by_subscription",
      description: `Gets all job collections under specified subscription from GET ${SUBSCRIPTION_COLLECTIONS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_COLLECTIONS_PATH,
      operationId: "JobCollections_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed: SubscriptionInput): Promise<JobCollectionListResult> =>
          client.jobCollectionsListBySubscription(parsed)
        ),
    },
    {
      name: "job_collections_list_by_resource_group",
      description: `Gets all job collections under specified resource group from GET ${COLLECTIONS_PATH}.`,
      method: "GET",
      path: COLLECTIONS_PATH,
      operationId: "JobCollections_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed: ResourceGroupInput): Promise<JobCollectionListResult> =>
          client.jobCollectionsListByResourceGroup(parsed)
        ),
    },
    {
      name: "job_collections_get",
      description: `Gets a job collection from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Get",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed: CollectionInput): Promise<JobCollectionDefinition> =>
          client.jobCollectionsGet(parsed)
        ),
    },
    {
      name: "job_collections_create_or_update",
      description: `Provisions a new job collection or updates an existing job collection with PUT ${COLLECTION_PATH}.`,
      method: "PUT",
      path: COLLECTION_PATH,
      operationId: "JobCollections_CreateOrUpdate",
      inputSchema: collectionBodySchema,
      handler: (input) =>
        run(collectionBodySchema, input, async (parsed: CollectionBodyInput): Promise<JobCollectionDefinition> =>
          client.jobCollectionsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "job_collections_patch",
      description: `Patches an existing job collection with PATCH ${COLLECTION_PATH}.`,
      method: "PATCH",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Patch",
      inputSchema: collectionBodySchema,
      handler: (input) =>
        run(collectionBodySchema, input, async (parsed: CollectionBodyInput): Promise<JobCollectionDefinition> =>
          client.jobCollectionsPatch(parsed)
        ),
    },
    {
      name: "job_collections_delete",
      description: `Deletes a job collection with DELETE ${COLLECTION_PATH}.`,
      method: "DELETE",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Delete",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed: CollectionInput): Promise<void> =>
          client.jobCollectionsDelete(parsed)
        ),
    },
    {
      name: "job_collections_disable",
      description: `Disables all of the jobs in the job collection with POST ${COLLECTION_PATH}/disable.`,
      method: "POST",
      path: `${COLLECTION_PATH}/disable`,
      operationId: "JobCollections_Disable",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed: CollectionInput): Promise<void> =>
          client.jobCollectionsDisable(parsed)
        ),
    },
    {
      name: "job_collections_enable",
      description: `Enables all of the jobs in the job collection with POST ${COLLECTION_PATH}/enable.`,
      method: "POST",
      path: `${COLLECTION_PATH}/enable`,
      operationId: "JobCollections_Enable",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed: CollectionInput): Promise<void> =>
          client.jobCollectionsEnable(parsed)
        ),
    },
    {
      name: "jobs_list",
      description: `Lists all jobs under the specified job collection from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "Jobs_List",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(jobsListSchema, input, async (parsed: JobsListInput): Promise<JobListResult> =>
          client.jobsList(parsed)
        ),
    },
    {
      name: "jobs_get",
      description: `Gets a job from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<JobDefinition> => client.jobsGet(parsed)),
    },
    {
      name: "jobs_create_or_update",
      description: `Provisions a new job or updates an existing job with PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_CreateOrUpdate",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed: JobBodyInput): Promise<JobDefinition> =>
          client.jobsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "jobs_patch",
      description: `Patches an existing job with PATCH ${JOB_PATH}.`,
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Jobs_Patch",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed: JobBodyInput): Promise<JobDefinition> =>
          client.jobsPatch(parsed)
        ),
    },
    {
      name: "jobs_delete",
      description: `Deletes a job with DELETE ${JOB_PATH}.`,
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<void> => client.jobsDelete(parsed)),
    },
    {
      name: "jobs_list_job_history",
      description: `Lists job history from GET ${JOB_PATH}/history.`,
      method: "GET",
      path: `${JOB_PATH}/history`,
      operationId: "Jobs_ListJobHistory",
      inputSchema: jobHistorySchema,
      handler: (input) =>
        run(jobHistorySchema, input, async (parsed: JobHistoryInput): Promise<JobHistoryListResult> =>
          client.jobsListJobHistory(parsed)
        ),
    },
    {
      name: "jobs_run",
      description: `Runs a job with POST ${JOB_PATH}/run.`,
      method: "POST",
      path: `${JOB_PATH}/run`,
      operationId: "Jobs_Run",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed: JobInput): Promise<void> => client.jobsRun(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SchedulerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SchedulerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SchedulerClient());
