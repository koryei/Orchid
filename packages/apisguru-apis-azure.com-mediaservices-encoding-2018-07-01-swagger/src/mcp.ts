import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Job,
  type JobCollection,
  type Transform,
  type TransformCollection,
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

/** Semantic MCP server exposing every operation of the Encoding API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-encoding-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}";
const TRANSFORMS_PATH = `${ACCOUNT_PREFIX}/transforms`;
const TRANSFORM_PATH = `${TRANSFORMS_PATH}/{transformName}`;
const JOBS_PATH = `${TRANSFORM_PATH}/jobs`;
const JOB_PATH = `${JOBS_PATH}/{jobName}`;
const CANCEL_JOB_PATH = `${JOB_PATH}/cancelJob`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the API to use with the client request, e.g. 2018-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription");

const accountNameSchema = z.string().min(1).describe("The Media Services account name");

const transformNameSchema = z.string().min(1).describe("The Transform name");

const jobNameSchema = z.string().min(1).describe("The Job name");

const filterSchema = z.string().min(1).optional().describe("Restricts the set of items returned");

const orderbySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Specifies the key by which the result collection should be ordered");

const accountShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const transformShape = {
  ...accountShape,
  transformName: transformNameSchema,
};

const jobShape = {
  ...transformShape,
  jobName: jobNameSchema,
};

const jsonObjectSchema = z.record(z.string(), z.unknown());

const transformsListSchema = z
  .object({ ...accountShape, filter: filterSchema, orderby: orderbySchema })
  .strict();

const transformParamsSchema = z.object(transformShape).strict();

const transformBodySchema = z
  .object({ ...transformShape, body: jsonObjectSchema.describe("The Transform request parameters") })
  .strict();

const jobsListSchema = z
  .object({ ...transformShape, filter: filterSchema, orderby: orderbySchema })
  .strict();

const jobParamsSchema = z.object(jobShape).strict();

const jobBodySchema = z
  .object({ ...jobShape, body: jsonObjectSchema.describe("The Job request parameters") })
  .strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "transforms_list",
      description: `Lists the Transforms in the account from GET ${TRANSFORMS_PATH}.`,
      method: "GET",
      path: TRANSFORMS_PATH,
      operationId: "Transforms_List",
      inputSchema: transformsListSchema,
      handler: (input) =>
        run(transformsListSchema, input, async (parsed): Promise<TransformCollection> =>
          client.transformsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            orderby: parsed.orderby,
          })
        ),
    },
    {
      name: "transforms_get",
      description: `Gets a Transform from GET ${TRANSFORM_PATH}.`,
      method: "GET",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Get",
      inputSchema: transformParamsSchema,
      handler: (input) =>
        run(transformParamsSchema, input, async (parsed): Promise<Transform> =>
          client.transformsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "transforms_create_or_update",
      description: `Creates or updates a Transform with PUT ${TRANSFORM_PATH}.`,
      method: "PUT",
      path: TRANSFORM_PATH,
      operationId: "Transforms_CreateOrUpdate",
      inputSchema: transformBodySchema,
      handler: (input) =>
        run(transformBodySchema, input, async (parsed): Promise<Transform> =>
          client.transformsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as Transform,
          })
        ),
    },
    {
      name: "transforms_update",
      description: `Updates a Transform with PATCH ${TRANSFORM_PATH}.`,
      method: "PATCH",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Update",
      inputSchema: transformBodySchema,
      handler: (input) =>
        run(transformBodySchema, input, async (parsed): Promise<Transform> =>
          client.transformsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as Transform,
          })
        ),
    },
    {
      name: "transforms_delete",
      description: `Deletes a Transform with DELETE ${TRANSFORM_PATH}.`,
      method: "DELETE",
      path: TRANSFORM_PATH,
      operationId: "Transforms_Delete",
      inputSchema: transformParamsSchema,
      handler: (input) =>
        run(transformParamsSchema, input, async (parsed): Promise<void> =>
          client.transformsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jobs_list",
      description: `Lists all of the Jobs for the Transform from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "Jobs_List",
      inputSchema: jobsListSchema,
      handler: (input) =>
        run(jobsListSchema, input, async (parsed): Promise<JobCollection> =>
          client.jobsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            orderby: parsed.orderby,
          })
        ),
    },
    {
      name: "jobs_get",
      description: `Gets a Job from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      inputSchema: jobParamsSchema,
      handler: (input) =>
        run(jobParamsSchema, input, async (parsed): Promise<Job> =>
          client.jobsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jobs_create",
      description: `Creates a Job with PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_Create",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed): Promise<Job> =>
          client.jobsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as Job,
          })
        ),
    },
    {
      name: "jobs_update",
      description: `Updates the description and priority of a Job with PATCH ${JOB_PATH}.`,
      method: "PATCH",
      path: JOB_PATH,
      operationId: "Jobs_Update",
      inputSchema: jobBodySchema,
      handler: (input) =>
        run(jobBodySchema, input, async (parsed): Promise<Job> =>
          client.jobsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as Job,
          })
        ),
    },
    {
      name: "jobs_delete",
      description: `Deletes a Job with DELETE ${JOB_PATH}.`,
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      inputSchema: jobParamsSchema,
      handler: (input) =>
        run(jobParamsSchema, input, async (parsed): Promise<void> =>
          client.jobsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "jobs_cancel_job",
      description: `Cancels a Job with POST ${CANCEL_JOB_PATH}.`,
      method: "POST",
      path: CANCEL_JOB_PATH,
      operationId: "Jobs_CancelJob",
      inputSchema: jobParamsSchema,
      handler: (input) =>
        run(jobParamsSchema, input, async (parsed): Promise<void> =>
          client.jobsCancelJob({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            transformName: parsed.transformName,
            jobName: parsed.jobName,
            apiVersion: parsed.apiVersion,
          })
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
