import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Industry,
  type JobFeedQuery,
  type JobFeedResponse,
  type JobType,
  type MajorProject,
  type Region,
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

/** Semantic MCP server exposing every operation of the Job Posting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-jobposting-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const regionIdSchema = z
  .number()
  .int()
  .min(0)
  .max(8)
  .describe("Region id within B.C. (0-8)");

const jobTypeIdSchema = z
  .number()
  .int()
  .min(0)
  .max(14)
  .describe("Job type id (0-14)");

const emptyInputSchema = z.object({}).strict();

const jobFeedInputSchema = z
  .object({
    city: z
      .enum(["Victoria", "Vancouver"])
      .optional()
      .describe("Only job postings located within this city are included"),
    jobTypes: z
      .array(jobTypeIdSchema)
      .min(1)
      .optional()
      .describe("Job type ids to filter on; postings must match all specified values"),
    lastRequestDate: z
      .string()
      .min(1)
      .optional()
      .describe("ISO date of the last request; only postings changed or deleted after it are returned"),
    majorProjects: z
      .boolean()
      .optional()
      .describe("true keeps postings with a Major Project, false keeps postings without one"),
    region: regionIdSchema.optional(),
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
      name: "list_industries",
      description:
        "List every industry and its sub industries defined in WorkBC's Job Board (GET /Industries).",
      method: "GET",
      path: "/Industries",
      operationId: "getIndustries",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<Industry[]> => client.getIndustries()),
    },
    {
      name: "list_job_types",
      description: "List every job type defined in WorkBC's Job Board (GET /jobTypes).",
      method: "GET",
      path: "/jobTypes",
      operationId: "getJobTypes",
      inputSchema: emptyInputSchema,
      handler: (input) => run(emptyInputSchema, input, async (): Promise<JobType[]> => client.getJobTypes()),
    },
    {
      name: "fetch_job_feed",
      description:
        "Fetch job postings matching optional city, job type, region, major project and last-request-date criteria (POST /jobs).",
      method: "POST",
      path: "/jobs",
      operationId: "postJobs",
      inputSchema: jobFeedInputSchema,
      handler: (input) =>
        run(jobFeedInputSchema, input, async (parsed): Promise<JobFeedResponse> => {
          const query: JobFeedQuery = {
            city: parsed.city,
            jobTypes: parsed.jobTypes,
            lastRequestDate: parsed.lastRequestDate,
            majorProjects: parsed.majorProjects,
            region: parsed.region,
          };
          return client.postJobs(query);
        }),
    },
    {
      name: "list_major_projects",
      description: "List every major project defined in WorkBC's Job Board (GET /majorProjects).",
      method: "GET",
      path: "/majorProjects",
      operationId: "getMajorProjects",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<MajorProject[]> => client.getMajorProjects()),
    },
    {
      name: "list_regions",
      description: "List every region defined in WorkBC's Job Board (GET /regions).",
      method: "GET",
      path: "/regions",
      operationId: "getRegions",
      inputSchema: emptyInputSchema,
      handler: (input) => run(emptyInputSchema, input, async (): Promise<Region[]> => client.getRegions()),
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

export type { Industry, JobFeedResponse, JobType, MajorProject, Region };
