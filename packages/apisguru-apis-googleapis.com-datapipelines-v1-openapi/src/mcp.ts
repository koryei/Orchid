import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Pipeline } from "./client";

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

/** Semantic MCP server exposing every operation of the Data Pipelines API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datapipelines-v1-openapi";
const SERVER_VERSION = "0.0.1";

const pipelineSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    type: z.enum(["PIPELINE_TYPE_UNSPECIFIED", "PIPELINE_TYPE_BATCH", "PIPELINE_TYPE_STREAMING"]).optional(),
    state: z
      .enum([
        "STATE_UNSPECIFIED",
        "STATE_RESUMING",
        "STATE_ACTIVE",
        "STATE_STOPPING",
        "STATE_ARCHIVED",
        "STATE_PAUSED",
      ])
      .optional(),
    schedulerServiceAccountEmail: z.string().optional(),
    pipelineSources: z.record(z.string()).optional(),
    scheduleInfo: z
      .object({
        schedule: z.string().optional(),
        timeZone: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Pipeline name: projects/PROJECT/locations/LOCATION/pipelines/PIPELINE"),
  })
  .strict();

const updateSchema = z
  .object({
    name: z.string().min(1).describe("Pipeline name: projects/PROJECT/locations/LOCATION/pipelines/PIPELINE"),
    updateMask: z.string().min(1).optional().describe("Comma separated list of fields to update"),
    body: pipelineSchema.optional().describe("Pipeline fields to write"),
  })
  .strict();

const runSchema = z
  .object({
    name: z.string().min(1).describe("Pipeline name to run"),
    body: z.record(z.unknown()).optional().describe("RunPipeline request body"),
  })
  .strict();

const stopSchema = z
  .object({
    name: z.string().min(1).describe("Pipeline name to stop"),
    body: z.record(z.unknown()).optional().describe("StopPipeline request body"),
  })
  .strict();

const listPipelinesSchema = z
  .object({
    parent: z.string().min(1).describe("Location name: projects/PROJECT/locations/LOCATION"),
    filter: z.string().optional().describe("Filter such as type:BATCH,status:ACTIVE"),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Location name: projects/PROJECT/locations/LOCATION"),
    body: pipelineSchema.optional().describe("Pipeline to create"),
  })
  .strict();

const listJobsSchema = z
  .object({
    parent: z.string().min(1).describe("Pipeline name whose jobs are listed"),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().optional(),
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
      name: "datapipelines_pipelines_delete",
      description: "Deletes a pipeline, and its scheduler job when one is attached, from DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "datapipelines.projects.locations.pipelines.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<unknown> => client.deletePipeline({ name: parsed.name })),
    },
    {
      name: "datapipelines_pipelines_get",
      description: "Looks up a single pipeline by resource name from GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "datapipelines.projects.locations.pipelines.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Pipeline> => client.getPipeline({ name: parsed.name })),
    },
    {
      name: "datapipelines_pipelines_patch",
      description: "Updates a pipeline and returns the updated resource from PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "datapipelines.projects.locations.pipelines.patch",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Pipeline> =>
          client.updatePipeline({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body,
          })
        ),
    },
    {
      name: "datapipelines_pipelines_run",
      description: "Creates a job for the specified pipeline directly from POST /v1/{name}:run.",
      method: "POST",
      path: "/v1/{name}:run",
      operationId: "datapipelines.projects.locations.pipelines.run",
      inputSchema: runSchema,
      handler: (input) =>
        run(runSchema, input, async (parsed): Promise<unknown> =>
          client.runPipeline({ name: parsed.name, body: parsed.body })
        ),
    },
    {
      name: "datapipelines_pipelines_stop",
      description: "Freezes pipeline execution permanently from POST /v1/{name}:stop.",
      method: "POST",
      path: "/v1/{name}:stop",
      operationId: "datapipelines.projects.locations.pipelines.stop",
      inputSchema: stopSchema,
      handler: (input) =>
        run(stopSchema, input, async (parsed): Promise<Pipeline> =>
          client.stopPipeline({ name: parsed.name, body: parsed.body })
        ),
    },
    {
      name: "datapipelines_pipelines_jobs_list",
      description: "Lists jobs for a given pipeline from GET /v1/{parent}/jobs.",
      method: "GET",
      path: "/v1/{parent}/jobs",
      operationId: "datapipelines.projects.locations.pipelines.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<unknown> =>
          client.listJobs({ parent: parsed.parent, pageSize: parsed.pageSize, pageToken: parsed.pageToken })
        ),
    },
    {
      name: "datapipelines_pipelines_list",
      description: "Lists pipelines under a location from GET /v1/{parent}/pipelines.",
      method: "GET",
      path: "/v1/{parent}/pipelines",
      operationId: "datapipelines.projects.locations.pipelines.list",
      inputSchema: listPipelinesSchema,
      handler: (input) =>
        run(listPipelinesSchema, input, async (parsed): Promise<unknown> =>
          client.listPipelines({
            parent: parsed.parent,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "datapipelines_pipelines_create",
      description: "Creates a pipeline under a location from POST /v1/{parent}/pipelines.",
      method: "POST",
      path: "/v1/{parent}/pipelines",
      operationId: "datapipelines.projects.locations.pipelines.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Pipeline> =>
          client.createPipeline({ parent: parsed.parent, body: parsed.body })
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
