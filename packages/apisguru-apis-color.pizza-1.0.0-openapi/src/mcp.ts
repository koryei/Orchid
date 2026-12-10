import { z } from "zod";
import {
  ApiError,
  COLOR_LISTS,
  ColorPizzaClient,
  type ClientOptions,
  type ColorsResponse,
  type ListsResponse,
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

/** Semantic MCP server exposing every operation of the Color Name API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-color.pizza-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const listSchema = z.enum(COLOR_LISTS).describe("Color name list to use (default: default)");

const hexSchema = z
  .string()
  .regex(/^#?[0-9a-fA-F]{3,8}$/, "hex color without the leading '#'")
  .describe("Hex color value without '#' (example: ff0000)");

const colorsSchema = z
  .object({
    list: listSchema.optional(),
    values: z
      .string()
      .regex(/^[0-9a-fA-F,]+$/, "comma separated hex values without '#'")
      .optional()
      .describe("Comma separated hex values of the colors to retrieve"),
    noduplicates: z.boolean().optional().describe("Allow duplicate names or not"),
  })
  .strict();

const listsSchema = z.object({}).strict();

const namesSchema = z
  .object({
    name: z
      .string()
      .min(3)
      .max(255)
      .describe("Name of the color to retrieve (minimum 3 characters)"),
    list: listSchema.optional(),
  })
  .strict();

const swatchSchema = z
  .object({
    color: hexSchema,
    name: z.string().min(1).max(255).optional().describe("Optional name of the color"),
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
export function createMcpTools(client: ColorPizzaClient): readonly McpTool[] {
  return [
    {
      name: "get_colors",
      description:
        "Get all colors of a color name list, optionally filtered to specific hex values, from GET /.",
      method: "GET",
      path: "/",
      operationId: "get_",
      inputSchema: colorsSchema,
      handler: (input) =>
        run(colorsSchema, input, async (parsed): Promise<ColorsResponse> => client.getColors(parsed)),
    },
    {
      name: "get_lists",
      description:
        "Describe every available color name list with counts, licenses and sources from GET /lists/.",
      method: "GET",
      path: "/lists/",
      operationId: "get_lists_",
      inputSchema: listsSchema,
      handler: (input) =>
        run(listsSchema, input, async (): Promise<ListsResponse> => client.getLists()),
    },
    {
      name: "get_colors_by_name",
      description:
        "Find colors whose name matches the given text (minimum 3 characters) from GET /names/.",
      method: "GET",
      path: "/names/",
      operationId: "get_names_",
      inputSchema: namesSchema,
      handler: (input) =>
        run(namesSchema, input, async (parsed): Promise<ColorsResponse> => client.getByName(parsed)),
    },
    {
      name: "get_swatch",
      description: "Generate an SVG color swatch for any hex color from GET /swatch/.",
      method: "GET",
      path: "/swatch/",
      operationId: "get_swatch_",
      inputSchema: swatchSchema,
      handler: (input) =>
        run(swatchSchema, input, async (parsed): Promise<string> => client.getSwatch(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ColorPizzaClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ColorPizzaClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ColorPizzaClient());

export type { ClientOptions };
