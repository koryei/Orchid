import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SECTIONS,
  type Article,
  type Multimedia,
  type RelatedUrl,
  type TopStoriesResponse,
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

/** Semantic MCP server exposing every operation of the Top Stories API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-top_stories-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const sectionSchema = z
  .enum(SECTIONS)
  .describe("The section the stories appear in, e.g. home, world or technology");

const formatSchema = z
  .enum(["json", "jsonp"])
  .describe("Response serialisation: JSON (default) or JSONP");

const callbackSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, "callback must be a valid JavaScript identifier")
  .optional()
  .describe(
    "JSONP callback name, required when format is jsonp. The only valid value per section is {section_name}TopStoriesCallback"
  );

const topStoriesInputSchema = z
  .object({
    section: sectionSchema.optional(),
    format: formatSchema.optional(),
    callback: callbackSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.format === "jsonp" && !value.callback) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["callback"],
        message: "callback is required when format is jsonp",
      });
    }
  });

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
      name: "get_top_stories",
      description:
        "Return the articles and associated images currently published in a New York Times section, as JSON or JSONP (GET /{section}.{format}).",
      method: "GET",
      path: "/{section}.{format}",
      operationId: "getTopStories",
      inputSchema: topStoriesInputSchema,
      handler: (input) =>
        run(
          topStoriesInputSchema,
          input,
          async (parsed): Promise<TopStoriesResponse> =>
            client.getTopStories({
              section: parsed.section,
              format: parsed.format,
              callback: parsed.callback,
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

export type { Article, Multimedia, RelatedUrl };
