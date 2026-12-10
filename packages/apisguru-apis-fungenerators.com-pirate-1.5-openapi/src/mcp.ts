import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PiratePayload } from "./client";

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

/** Semantic MCP server exposing every operation of the Pirates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-pirate-1.5-openapi";
const SERVER_VERSION = "0.0.1";

const limitField = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Number of elements to generate");

const insultSchema = z
  .object({
    limit: limitField,
  })
  .strict();

const loremIpsumSchema = z
  .object({
    type: z
      .enum(["paragraphs", "sentences", "words"])
      .optional()
      .describe("Type of element to generate: paragraphs, sentences or words"),
    limit: limitField,
  })
  .strict();

const nameSchema = z
  .object({
    variation: z.enum(["male", "female"]).optional().describe("Name variation to generate: male or female"),
    limit: limitField,
  })
  .strict();

const translateSchema = z
  .object({
    text: z.string().min(1).describe("Text to translate to pirate lingo"),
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
      name: "generate_pirate_insult",
      description:
        "Generate random pirate insults from GET /pirate/generate/insult, optionally limited by count.",
      method: "GET",
      path: "/pirate/generate/insult",
      operationId: "get_pirate_generate_insult",
      inputSchema: insultSchema,
      handler: (input) =>
        run(insultSchema, input, async (parsed): Promise<PiratePayload> =>
          client.generateInsult({ limit: parsed.limit })
        ),
    },
    {
      name: "generate_pirate_lorem_ipsum",
      description:
        "Generate pirate lorem ipsum filler text from GET /pirate/generate/lorem-ipsum by element type and count.",
      method: "GET",
      path: "/pirate/generate/lorem-ipsum",
      operationId: "get_pirate_generate_lorem_ipsum",
      inputSchema: loremIpsumSchema,
      handler: (input) =>
        run(loremIpsumSchema, input, async (parsed): Promise<PiratePayload> =>
          client.generateLoremIpsum({ type: parsed.type, limit: parsed.limit })
        ),
    },
    {
      name: "generate_pirate_name",
      description:
        "Generate random male or female pirate names from GET /pirate/generate/name, optionally limited by count.",
      method: "GET",
      path: "/pirate/generate/name",
      operationId: "get_pirate_generate_name",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<PiratePayload> =>
          client.generateName({ variation: parsed.variation, limit: parsed.limit })
        ),
    },
    {
      name: "translate_to_pirate",
      description: "Translate English text into pirate lingo using GET /pirate/translate.",
      method: "GET",
      path: "/pirate/translate",
      operationId: "get_pirate_translate",
      inputSchema: translateSchema,
      handler: (input) =>
        run(translateSchema, input, async (parsed): Promise<PiratePayload> =>
          client.translate({ text: parsed.text })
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
