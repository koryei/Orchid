import { z } from "zod";
import {
  ApiError,
  TechPortClient,
  type ClientOptions,
  type Project,
  type ProjectSummary,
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

/** Semantic MCP server exposing every operation of the TechPort API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nasa.gov-asteroids-neows-3.4.0-openapi";
const SERVER_VERSION = "3.4.0";

const formatSchema = z
  .enum(["json", "xml"])
  .default("json")
  .describe("The response type desired (json or xml).");

const emptySchema = z.object({}).strict();

const getProjectSchema = z
  .object({
    id: z
      .number()
      .int()
      .positive()
      .describe("ID of project to fetch (TechPort project identifier)."),
    format: formatSchema,
  })
  .strict();

const listProjectsSchema = z
  .object({
    updatedSince: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "updatedSince must be an ISO 8601 full-date (YYYY-MM-DD)")
      .describe("ISO 8601 full-date (YYYY-MM-DD) filtering projects by their lastUpdated value."),
    format: formatSchema,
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
export function createMcpTools(client: TechPortClient): readonly McpTool[] {
  return [
    {
      name: "get_api_spec",
      description: "Return the TechPort API specification document from GET /api.",
      method: "GET",
      path: "/api",
      operationId: "get_api",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getApiSpec()),
    },
    {
      name: "get_project",
      description:
        "Fetch a single NASA technology project with all associated data from GET /api/projects/{id}{.format}.",
      method: "GET",
      path: "/api/projects/{id}{.format}",
      operationId: "get_project",
      inputSchema: getProjectSchema,
      handler: (input) =>
        run(getProjectSchema, input, async (parsed): Promise<Project | string> =>
          client.getProject(parsed.id, parsed.format)
        ),
    },
    {
      name: "list_projects",
      description:
        "List available technology project IDs updated since a date from GET /api/projects{.format}.",
      method: "GET",
      path: "/api/projects{.format}",
      operationId: "list_projects",
      inputSchema: listProjectsSchema,
      handler: (input) =>
        run(listProjectsSchema, input, async (parsed): Promise<readonly ProjectSummary[] | string> =>
          client.listProjects(parsed.updatedSince, parsed.format)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TechPortClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TechPortClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TechPortClient());

export type { ClientOptions };
