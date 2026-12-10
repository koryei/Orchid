import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type Empty,
  type Job,
  type JobTemplate,
  type ListJobsResponse,
  type ListJobTemplatesResponse,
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

/** Semantic MCP server exposing every operation of the Transcoder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-transcoder-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  quotaUser: z.string().max(40).optional().describe("Quota-purpose opaque string"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
};

/** Shape shared by every tool input (the Google system query parameters). */
interface CommonInput {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
}

const resourceName = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .describe(
      `${label}, e.g. projects/{project}/locations/{location}/jobTemplates/{job_template}`
    );

const jsonObject = z.record(z.string(), z.unknown());

const nameSchema = z
  .object({
    name: resourceName("Required. Full resource name"),
    ...commonFields,
  })
  .strict();

const listJobTemplatesSchema = z
  .object({
    parent: resourceName("Required. Parent location"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    pageToken: z.string().min(1).optional().describe("Pagination token from a previous list call"),
    ...commonFields,
  })
  .strict();

const createJobTemplateSchema = z
  .object({
    parent: resourceName("Required. Parent location"),
    jobTemplateId: z
      .string()
      .min(1)
      .optional()
      .describe("The ID to use for the job template, 4-63 characters"),
    body: jsonObject.describe("JobTemplate request body"),
    ...commonFields,
  })
  .strict();

const listJobsSchema = z
  .object({
    parent: resourceName("Required. Parent location"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of items to return"),
    pageToken: z.string().min(1).optional().describe("Pagination token from a previous list call"),
    ...commonFields,
  })
  .strict();

const createJobSchema = z
  .object({
    parent: resourceName("Required. Parent location"),
    body: jsonObject.describe("Job request body"),
    ...commonFields,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

function callOptions(parsed: CommonInput): CallOptions {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadType: parsed.uploadType,
    uploadProtocol: parsed.uploadProtocol,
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
      name: "transcoder_job_templates_delete",
      description:
        "Deletes a job template (DELETE /v1beta1/{name}) identified by its full resource name.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "transcoder.projects.locations.jobTemplates.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> =>
          client.deleteJobTemplate(parsed.name, callOptions(parsed))
        ),
    },
    {
      name: "transcoder_job_templates_get",
      description: "Returns the job template data (GET /v1beta1/{name}) for a full resource name.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "transcoder.projects.locations.jobTemplates.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<JobTemplate> =>
          client.getJobTemplate(parsed.name, callOptions(parsed))
        ),
    },
    {
      name: "transcoder_job_templates_list",
      description: "Lists job templates in the specified region (GET /v1beta1/{parent}/jobTemplates).",
      method: "GET",
      path: "/v1beta1/{parent}/jobTemplates",
      operationId: "transcoder.projects.locations.jobTemplates.list",
      inputSchema: listJobTemplatesSchema,
      handler: (input) =>
        run(listJobTemplatesSchema, input, async (parsed): Promise<ListJobTemplatesResponse> =>
          client.listJobTemplates(parsed.parent, {
            ...callOptions(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "transcoder_job_templates_create",
      description:
        "Creates a job template in the specified region (POST /v1beta1/{parent}/jobTemplates).",
      method: "POST",
      path: "/v1beta1/{parent}/jobTemplates",
      operationId: "transcoder.projects.locations.jobTemplates.create",
      inputSchema: createJobTemplateSchema,
      handler: (input) =>
        run(createJobTemplateSchema, input, async (parsed): Promise<JobTemplate> =>
          client.createJobTemplate(parsed.parent, parsed.body as JobTemplate, {
            ...callOptions(parsed),
            jobTemplateId: parsed.jobTemplateId,
          })
        ),
    },
    {
      name: "transcoder_jobs_list",
      description: "Lists jobs in the specified region (GET /v1beta1/{parent}/jobs).",
      method: "GET",
      path: "/v1beta1/{parent}/jobs",
      operationId: "transcoder.projects.locations.jobs.list",
      inputSchema: listJobsSchema,
      handler: (input) =>
        run(listJobsSchema, input, async (parsed): Promise<ListJobsResponse> =>
          client.listJobs(parsed.parent, {
            ...callOptions(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "transcoder_jobs_create",
      description: "Creates and processes a job in the specified region (POST /v1beta1/{parent}/jobs).",
      method: "POST",
      path: "/v1beta1/{parent}/jobs",
      operationId: "transcoder.projects.locations.jobs.create",
      inputSchema: createJobSchema,
      handler: (input) =>
        run(createJobSchema, input, async (parsed): Promise<Job> =>
          client.createJob(parsed.parent, parsed.body as Job, callOptions(parsed))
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

export type { ClientOptions };
