import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CategoriesResult,
  type GenerateResult,
  type TauntCategory,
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

/** Semantic MCP server exposing every operation of the Taunt API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-taunt-1.5-swagger";
const SERVER_VERSION = "1.5.0";

const startSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Offset of the first category to return (default 0)");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of items to return");

const categorySchema = z
  .string()
  .min(1)
  .max(120)
  .describe("Taunt category name, e.g. shakespeare or pirate-insult");

const categoriesInputSchema = z.object({ start: startSchema, limit: limitSchema }).strict();

const generateInputSchema = z.object({ category: categorySchema, limit: limitSchema }).strict();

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
      name: "list_taunt_categories",
      description:
        "List the available taunt generation categories with their titles and descriptions, paginated by start/limit (GET /taunt/categories).",
      method: "GET",
      path: "/taunt/categories",
      operationId: "get_/taunt/categories",
      inputSchema: categoriesInputSchema,
      handler: (input) =>
        run(categoriesInputSchema, input, async (parsed): Promise<CategoriesResult> =>
          client.getTauntCategories({ start: parsed.start, limit: parsed.limit })
        ),
    },
    {
      name: "generate_taunts",
      description:
        "Generate random taunts or insults for a category such as shakespeare or pirate-insult, optionally limiting how many are returned (GET /taunt/generate).",
      method: "GET",
      path: "/taunt/generate",
      operationId: "get_/taunt/generate",
      inputSchema: generateInputSchema,
      handler: (input) =>
        run(generateInputSchema, input, async (parsed): Promise<GenerateResult> =>
          client.generateTaunts({ category: parsed.category, limit: parsed.limit })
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

export type { TauntCategory };
