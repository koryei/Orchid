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
import { MAX_PAYLOAD_BYTES, MAX_PAYLOAD_DEPTH, assertSafeKey, byteLength, redactSecrets } from "./security";
import {
  jobBodySchema,
  jobCollectionBodySchema,
  jobCollectionKeySchema,
  jobKeySchema,
  listByResourceGroupSchema,
  listBySubscriptionSchema,
  listJobHistorySchema,
  listJobsSchema,
} from "./schemas/tools";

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

/**
 * Iterative (non-recursive) depth and key check of a tool payload, so a deeply
 * nested hostile payload cannot exhaust the stack and `__proto__` /
 * `constructor` / `prototype` keys never reach a handler.
 */
function assertSafeInput(input: unknown): void {
  const queue: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  const seen = new Set<object>();
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === undefined) {
      break;
    }
    const { value, depth } = current;
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (seen.has(value)) {
      continue;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        queue.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    for (const [key, item] of Object.entries(value)) {
      assertSafeKey(key);
      queue.push({ value: item, depth: depth + 1 });
    }
  }
  const text = JSON.stringify(input);
  if (text !== undefined && byteLength(text) > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload too large");
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SchedulerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SchedulerClient());
