import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Job,
  type NewJob,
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

/** Semantic MCP server exposing every operation of the CodeScan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-code-scan.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const getJobSchema = z
  .object({
    jobId: z.string().min(1).describe("Id of the Job to retrieve"),
  })
  .strict();

const queueJobSchema = z
  .object({
    projectKey: z.string().min(1).describe("The key of the project to start"),
    analysisMode: z
      .string()
      .min(1)
      .optional()
      .describe("When set to preview, analysis is not added to the database"),
    commitOverride: z
      .string()
      .min(1)
      .optional()
      .describe("Git commit this job should run instead of the project default"),
    emailReportTo: z
      .string()
      .min(1)
      .optional()
      .describe("List of usernames to email the report to"),
    projectBranch: z
      .string()
      .min(1)
      .optional()
      .describe("The project branch that this job is evaluating"),
    version: z
      .string()
      .min(1)
      .optional()
      .describe("Analysis version; on success the project's default version is set to this"),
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
      name: "get_job",
      description:
        "Fetches the status of a CodeScan analysis job by id from GET /job, returning job status, quality gate alert and report url.",
      method: "GET",
      path: "/job",
      operationId: "getJob",
      inputSchema: getJobSchema,
      handler: (input) =>
        run(getJobSchema, input, async (parsed): Promise<Job> => client.getJob({ jobId: parsed.jobId })),
    },
    {
      name: "queue_job",
      description:
        "Creates (queues) a new CodeScan analysis job for a project from POST /job, returning the queued jobId, status and warnings.",
      method: "POST",
      path: "/job",
      operationId: "queueJob",
      inputSchema: queueJobSchema,
      handler: (input) =>
        run(queueJobSchema, input, async (parsed): Promise<Job> => {
          const body: NewJob = {
            projectKey: parsed.projectKey,
            analysisMode: parsed.analysisMode,
            commitOverride: parsed.commitOverride,
            emailReportTo: parsed.emailReportTo,
            projectBranch: parsed.projectBranch,
            version: parsed.version,
          };
          return client.queueJob(body);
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
