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

/** Semantic MCP server exposing every operation of the Azure Scheduler API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-scheduler-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription id.");
const resourceGroupNameSchema = z.string().min(1).describe("The resource group name.");
const jobCollectionNameSchema = z.string().min(1).describe("The job collection name.");
const jobNameSchema = z.string().min(1).describe("The job name.");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The number of entries to request, in the range of [1..100].");
const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The (0-based) index from which to begin requesting entries.");
const filterSchema = z.string().optional().describe("The OData filter to apply.");

const httpAuthenticationSchema = z
  .object({
    type: z
      .enum(["NotSpecified", "ClientCertificate", "ActiveDirectoryOAuth", "Basic"])
      .describe("Gets or sets the HTTP authentication type."),
    username: z.string().optional().describe("Basic authentication username."),
    password: z.string().optional().describe("Basic authentication password."),
    tenant: z.string().optional().describe("Active Directory tenant."),
    audience: z.string().optional().describe("Active Directory audience."),
    clientId: z.string().optional().describe("Active Directory client identifier."),
    secret: z.string().optional().describe("Active Directory secret."),
    pfx: z.string().optional().describe("Base64 encoded client certificate."),
    certificateThumbprint: z.string().optional().describe("Client certificate thumbprint."),
    certificateSubjectName: z.string().optional().describe("Client certificate subject name."),
    certificateExpirationDate: z.string().optional().describe("Client certificate expiration date."),
  })
  .strict();

const retryPolicySchema = z
  .object({
    retryType: z.enum(["None", "Fixed"]).optional().describe("Gets or sets the retry strategy to be used."),
    retryInterval: z
      .string()
      .optional()
      .describe("Gets or sets the retry interval between retries, in ISO 8601 duration format."),
    retryCount: z.number().int().optional().describe("Gets or sets the number of times a retry should be attempted."),
  })
  .strict();

const httpRequestSchema = z
  .object({
    authentication: httpAuthenticationSchema.optional(),
    uri: z.string().optional().describe("Gets or sets the URI of the request."),
    method: z.string().optional().describe("Gets or sets the method of the request."),
    headers: z.record(z.string()).optional().describe("Gets or sets the headers of the request."),
    body: z.string().optional().describe("Gets or sets the request body."),
  })
  .strict();

const storageQueueMessageSchema = z
  .object({
    storageAccount: z.string().optional().describe("Gets or sets the storage account name."),
    queueName: z.string().optional().describe("Gets or sets the queue name."),
    sasToken: z.string().optional().describe("Gets or sets the SAS key."),
    message: z.string().optional().describe("Gets or sets the message."),
  })
  .strict();

const serviceBusMessageFields = {
  authentication: z
    .object({
      sasKey: z.string().optional().describe("Gets or sets the SAS key."),
      sasKeyName: z.string().optional().describe("Gets or sets the SAS key name."),
      type: z.enum(["NotSpecified", "SharedAccessKey"]).optional().describe("Gets or sets the authentication type."),
    })
    .strict()
    .optional(),
  brokeredMessageProperties: z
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
    .strict()
    .optional(),
  customMessageProperties: z
    .record(z.string())
    .optional()
    .describe("Gets or sets the custom message properties."),
  message: z.string().optional().describe("Gets or sets the message."),
  namespace: z.string().optional().describe("Gets or sets the namespace."),
  transportType: z.enum(["NotSpecified", "NetMessaging", "AMQP"]).optional(),
};

const serviceBusQueueMessageSchema = z
  .object({ ...serviceBusMessageFields, queueName: z.string().optional() })
  .strict();

const serviceBusTopicMessageSchema = z
  .object({ ...serviceBusMessageFields, topicPath: z.string().optional() })
  .strict();

const jobActionTypeSchema = z.enum(["Http", "Https", "StorageQueue", "ServiceBusQueue", "ServiceBusTopic"]);

const jobErrorActionSchema = z
  .object({
    type: jobActionTypeSchema.optional(),
    request: httpRequestSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
  })
  .strict();

const jobActionSchema = z
  .object({
    type: jobActionTypeSchema.optional(),
    request: httpRequestSchema.optional(),
    queueMessage: storageQueueMessageSchema.optional(),
    serviceBusQueueMessage: serviceBusQueueMessageSchema.optional(),
    serviceBusTopicMessage: serviceBusTopicMessageSchema.optional(),
    retryPolicy: retryPolicySchema.optional(),
    errorAction: jobErrorActionSchema.optional(),
  })
  .strict();

const recurrenceFrequencySchema = z.enum(["Minute", "Hour", "Day", "Week", "Month"]);

const jobRecurrenceSchema = z
  .object({
    frequency: recurrenceFrequencySchema.optional(),
    interval: z.number().int().optional(),
    count: z.number().int().optional(),
    endTime: z.string().optional(),
    schedule: z
      .object({
        minutes: z.array(z.number().int()).optional(),
        hours: z.array(z.number().int()).optional(),
        monthDays: z.array(z.number().int()).optional(),
        weekDays: z
          .array(z.enum(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]))
          .optional(),
        monthlyOccurrences: z
          .array(
            z
              .object({
                day: z
                  .enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
                  .optional(),
                Occurrence: z.number().int().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const jobDefinitionSchema: z.ZodType<JobDefinition> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        startTime: z.string().optional(),
        action: jobActionSchema.optional(),
        recurrence: jobRecurrenceSchema.optional(),
        state: z.enum(["Enabled", "Disabled", "Faulted", "Completed"]).optional(),
        status: z
          .object({
            executionCount: z.number().int().optional(),
            failureCount: z.number().int().optional(),
            faultedCount: z.number().int().optional(),
            lastExecutionTime: z.string().optional(),
            nextExecutionTime: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const jobCollectionDefinitionSchema: z.ZodType<JobCollectionDefinition> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        sku: z
          .object({ name: z.enum(["Standard", "Free", "P10Premium", "P20Premium"]).optional() })
          .strict()
          .optional(),
        state: z.enum(["Enabled", "Disabled", "Suspended", "Deleted"]).optional(),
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
      })
      .strict()
      .optional(),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const jobCollectionKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
  })
  .strict();

const jobCollectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    body: jobCollectionDefinitionSchema.describe("The job collection definition."),
  })
  .strict();

const listJobsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();

const jobKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
  })
  .strict();

const jobBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
    body: jobDefinitionSchema.describe("The job definition."),
  })
  .strict();

const listJobHistorySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobCollectionName: jobCollectionNameSchema,
    jobName: jobNameSchema,
    top: topSchema,
    skip: skipSchema,
    filter: filterSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}";
const JOB_PATH = `${COLLECTION_PATH}/jobs/{jobName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SchedulerClient): readonly McpTool[] {
  return [
    {
      name: "job_collections_list_by_subscription",
      description: "Gets all job collections under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
      operationId: "JobCollections_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<JobCollectionListResult> =>
            client.listJobCollectionsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "job_collections_list_by_resource_group",
      description: "Gets all job collections under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
      operationId: "JobCollections_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<JobCollectionListResult> =>
            client.listJobCollectionsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "job_collections_delete",
      description: "Deletes a job collection.",
      method: "DELETE",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Delete",
      inputSchema: jobCollectionKeySchema,
      handler: (input) =>
        run(jobCollectionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteJobCollection(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName);
          return null;
        }),
    },
    {
      name: "job_collections_get",
      description: "Gets a job collection.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Get",
      inputSchema: jobCollectionKeySchema,
      handler: (input) =>
        run(
          jobCollectionKeySchema,
          input,
          async (parsed): Promise<JobCollectionDefinition> =>
            client.getJobCollection(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName)
        ),
    },
    {
      name: "job_collections_patch",
      description: "Patches an existing job collection.",
      method: "PATCH",
      path: COLLECTION_PATH,
      operationId: "JobCollections_Patch",
      inputSchema: jobCollectionBodySchema,
      handler: (input) =>
        run(
          jobCollectionBodySchema,
          input,
          async (parsed): Promise<JobCollectionDefinition> =>
            client.patchJobCollection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobCollectionName,
              parsed.body
            )
        ),
    },
    {
      name: "job_collections_create_or_update",
      description: "Provisions a new job collection or updates an existing job collection.",
      method: "PUT",
      path: COLLECTION_PATH,
      operationId: "JobCollections_CreateOrUpdate",
      inputSchema: jobCollectionBodySchema,
      handler: (input) =>
        run(
          jobCollectionBodySchema,
          input,
          async (parsed): Promise<JobCollectionDefinition> =>
            client.createOrUpdateJobCollection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobCollectionName,
              parsed.body
            )
        ),
    },
    {
      name: "job_collections_disable",
      description: "Disables all of the jobs in the job collection.",
      method: "POST",
      path: `${COLLECTION_PATH}/disable`,
      operationId: "JobCollections_Disable",
      inputSchema: jobCollectionKeySchema,
      handler: (input) =>
        run(jobCollectionKeySchema, input, async (parsed): Promise<null> => {
          await client.disableJobCollection(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName);
          return null;
        }),
    },
    {
      name: "job_collections_enable",
      description: "Enables all of the jobs in the job collection.",
      method: "POST",
      path: `${COLLECTION_PATH}/enable`,
      operationId: "JobCollections_Enable",
      inputSchema: jobCollectionKeySchema,
      handler: (input) =>
        run(jobCollectionKeySchema, input, async (parsed): Promise<null> => {
          await client.enableJobCollection(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName);
          return null;
        }),
    },
    {
      name: "jobs_list",
      description: "Lists all jobs under the specified job collection.",
      method: "GET",
      path: `${COLLECTION_PATH}/jobs`,
      operationId: "Jobs_List",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(
          listJobsSchema,
          input,
          async (parsed): Promise<JobListResult> =>
            client.listJobs(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName, {
              top: parsed.top,
              skip: parsed.skip,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "jobs_delete",
      description: "Deletes a job.",
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(jobKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            parsed.jobName
          );
          return null;
        }),
    },
    {
      name: "jobs_get",
      description: "Gets a job.",
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(
          jobKeySchema,
          input,
          async (parsed): Promise<JobDefinition> =>
            client.getJob(parsed.subscriptionId, parsed.resourceGroupName, parsed.jobCollectionName, parsed.jobName)
        ),
    },
    {
      name: "jobs_patch",
      description: "Patches an existing job.",
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Jobs_Patch",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(
          jobBodySchema,
          input,
          async (parsed): Promise<JobDefinition> =>
            client.patchJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobCollectionName,
              parsed.jobName,
              parsed.body
            )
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
        run(
          jobBodySchema,
          input,
          async (parsed): Promise<JobDefinition> =>
            client.createOrUpdateJob(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobCollectionName,
              parsed.jobName,
              parsed.body
            )
        ),
    },
    {
      name: "jobs_list_job_history",
      description: "Lists job history.",
      method: "GET",
      path: `${JOB_PATH}/history`,
      operationId: "Jobs_ListJobHistory",
      inputSchema: listJobHistorySchema,
      handler: (input) =>
        run(
          listJobHistorySchema,
          input,
          async (parsed): Promise<JobHistoryListResult> =>
            client.listJobHistory(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.jobCollectionName,
              parsed.jobName,
              { top: parsed.top, skip: parsed.skip, filter: parsed.filter }
            )
        ),
    },
    {
      name: "jobs_run",
      description: "Runs a job.",
      method: "POST",
      path: `${JOB_PATH}/run`,
      operationId: "Jobs_Run",
      inputSchema: jobKeySchema,
      handler: (input) =>
        run(jobKeySchema, input, async (parsed): Promise<null> => {
          await client.runJob(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.jobCollectionName,
            parsed.jobName
          );
          return null;
        }),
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
