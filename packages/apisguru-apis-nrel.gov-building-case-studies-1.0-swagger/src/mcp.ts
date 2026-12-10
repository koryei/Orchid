import { z } from "zod";
import {
  ApiError,
  CLIMATE_REGIONS,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the Building Database API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nrel.gov-building-case-studies-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const outputFormatSchema = z.enum(["json", "xml"]).describe("Response format: json or xml");

const regionSchema = z
  .string()
  .refine((value) => Object.prototype.hasOwnProperty.call(CLIMATE_REGIONS, value), {
    message: "Unknown climate region code, expected 256-272",
  })
  .describe("Climate region code (256-272); see CLIMATE_REGIONS for the labels");

const projectListSchema = z
  .object({
    outputFormat: outputFormatSchema.optional().describe("Defaults to xml per the specification"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
    search: z.string().min(1).optional().describe("Search text matched against projects"),
    portal: z.string().min(1).optional().describe("Portal identifier"),
    page: z.number().int().nonnegative().optional().describe("Page number of the result set"),
    city: z.string().min(1).optional().describe("City filter, e.g. Denver"),
    province: z.string().min(1).optional().describe("State or province code, e.g. CO"),
    region: regionSchema.optional(),
  })
  .strict();

const projectDetailsSchema = z
  .object({
    projectId: z.number().int().positive().describe("Numeric project identifier"),
    outputFormat: outputFormatSchema.optional().describe("Defaults to json per the specification"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "list_projects",
      description:
        "List building case-study projects, optionally filtered by search text, portal, page, city, state/province and climate region (GET /project.{output_format}).",
      method: "GET",
      path: "/project.{output_format}",
      operationId: "project",
      inputSchema: projectListSchema,
      handler: (input) =>
        run(projectListSchema, input, async (parsed): Promise<JsonValue> =>
          client.listProjects<JsonValue>({
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
            search: parsed.search,
            portal: parsed.portal,
            page: parsed.page,
            city: parsed.city,
            province: parsed.province,
            region: parsed.region,
          })
        ),
    },
    {
      name: "get_project",
      description:
        "Fetch the detailed record of a single building case-study project by numeric id (GET /project/{project_id}.{output_format}).",
      method: "GET",
      path: "/project/{project_id}.{output_format}",
      operationId: "document",
      inputSchema: projectDetailsSchema,
      handler: (input) =>
        run(projectDetailsSchema, input, async (parsed): Promise<JsonValue> =>
          client.getProject<JsonValue>({
            projectId: parsed.projectId,
            outputFormat: parsed.outputFormat,
            apiKey: parsed.apiKey,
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

/** Re-exported client options for MCP consumers. */
export type { ClientOptions };
