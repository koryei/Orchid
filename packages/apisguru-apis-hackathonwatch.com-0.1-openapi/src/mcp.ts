import { z } from "zod";
import {
  ApiError,
  HackathonWatchClient,
  type ClientOptions,
  type Hackathon,
  type HackathonList,
  type SwaggerDoc,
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

/** Semantic MCP server exposing every operation of the HackathonWatch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hackathonwatch.com-0.1-openapi";
const SERVER_VERSION = "0.1";

const emptySchema = z.object({}).strict();

const comingSchema = z
  .object({
    page: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Page of coming hackathons to return (default 1)"),
  })
  .strict();

const hackathonIdSchema = z
  .object({
    id: z.number().int().positive().describe("ID of the hackathon for detail information"),
  })
  .strict();

const swaggerDocNameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "name must be a plain identifier")
      .describe("Resource name of the mounted API (example: hackathons)"),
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
export function createMcpTools(client: HackathonWatchClient): readonly McpTool[] {
  return [
    {
      name: "get_coming_hackathons",
      description:
        "Return a list of coming hackathons from GET /hackathons/coming.json, optionally paged.",
      method: "GET",
      path: "/hackathons/coming.json",
      operationId: "GET-hackathons-coming---format-",
      inputSchema: comingSchema,
      handler: (input) =>
        run(comingSchema, input, async (parsed): Promise<HackathonList> =>
          client.getComingHackathons({ page: parsed.page })
        ),
    },
    {
      name: "get_hackathon",
      description: "Return the detail of a given hackathon from GET /hackathons/{id}.json.",
      method: "GET",
      path: "/hackathons/{id}.json",
      operationId: "GET-hackathons--id---format-",
      inputSchema: hackathonIdSchema,
      handler: (input) =>
        run(hackathonIdSchema, input, async (parsed): Promise<Hackathon> =>
          client.getHackathon(parsed.id)
        ),
    },
    {
      name: "get_swagger_doc",
      description: "Return the swagger compatible API description from GET /swagger_doc.json.",
      method: "GET",
      path: "/swagger_doc.json",
      operationId: "GET-swagger_doc---format-",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<SwaggerDoc> => client.getSwaggerDoc()),
    },
    {
      name: "get_swagger_doc_by_name",
      description:
        "Return the swagger compatible API description for a specific API from GET /swagger_doc/{name}.json.",
      method: "GET",
      path: "/swagger_doc/{name}.json",
      operationId: "GET-swagger_doc--name---format-",
      inputSchema: swaggerDocNameSchema,
      handler: (input) =>
        run(swaggerDocNameSchema, input, async (parsed): Promise<SwaggerDoc> =>
          client.getSwaggerDocByName(parsed.name)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HackathonWatchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HackathonWatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HackathonWatchClient());

export type { ClientOptions };
