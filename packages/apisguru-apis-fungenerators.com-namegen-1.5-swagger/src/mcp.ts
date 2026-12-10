import { z } from "zod";
import {
  ApiError,
  NamegenClient,
  type CategoriesResponse,
  type GenerateResponse,
  type NameCategory,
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

/** Semantic MCP server exposing every operation of the Name Generation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-namegen-1.5-swagger";
const SERVER_VERSION = "1.5.0";

const startSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Offset of the first item to return (pagination start)");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of items to return (pagination limit)");

const categoriesInputSchema = z.object({ start: startSchema, limit: limitSchema }).strict();

const generateInputSchema = z
  .object({
    category: z
      .string()
      .min(1)
      .describe("Category to generate names from, e.g. ninja, elf, dragon or super-hero"),
    suggest: z
      .string()
      .optional()
      .describe("Suggestion string, when supported by this category generator"),
    start: startSchema,
    limit: limitSchema,
    variation: z
      .enum(["male", "female", "any"])
      .optional()
      .describe("Variation selector, when supported by this category generator"),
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
export function createMcpTools(client: NamegenClient): readonly McpTool[] {
  return [
    {
      name: "list_name_categories",
      description:
        "List the available name generation categories with their titles, whether a suggestion is supported and whether the generator is unisex (GET /name/categories).",
      method: "GET",
      path: "/name/categories",
      operationId: "getNameCategories",
      inputSchema: categoriesInputSchema,
      handler: (input) =>
        run(categoriesInputSchema, input, async (parsed): Promise<CategoriesResponse> =>
          client.getCategories({ start: parsed.start, limit: parsed.limit })
        ),
    },
    {
      name: "generate_names",
      description:
        "Generate random names for a category, optionally with a suggestion string, pagination and a male/female/any variation (GET /name/generate).",
      method: "GET",
      path: "/name/generate",
      operationId: "generateName",
      inputSchema: generateInputSchema,
      handler: (input) =>
        run(generateInputSchema, input, async (parsed): Promise<GenerateResponse> =>
          client.generateName({
            category: parsed.category,
            suggest: parsed.suggest,
            start: parsed.start,
            limit: parsed.limit,
            variation: parsed.variation,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NamegenClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NamegenClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NamegenClient());

export type { NameCategory };
