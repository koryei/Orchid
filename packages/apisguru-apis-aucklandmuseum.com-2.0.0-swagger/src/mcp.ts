import { z } from "zod";
import { ApiError, OrchidClient, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Auckland Museum API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-aucklandmuseum.com-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

function str(p: Record<string, unknown>, key: string): string {
  const value = p[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

function optStr(p: Record<string, unknown>, key: string): string | undefined {
  const value = p[key];
  return typeof value === "string" ? value : undefined;
}

function optBool(p: Record<string, unknown>, key: string): boolean | undefined {
  const value = p[key];
  return typeof value === "boolean" ? value : undefined;
}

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const mediaPath = z
  .string()
  .min(1)
  .describe("The media identifier path, e.g. subject/1234/media/5678");
const rendering = z
  .string()
  .optional()
  .describe("Desired rendering: original.jpg, original.pdf, thumbnail.jpg, standard.jpg or preview.jpg");
const identifier = z
  .string()
  .min(1)
  .describe("The identifier path of the subject, e.g. subject/1234");
const accept = z
  .string()
  .optional()
  .describe("Desired response media type: text/html, application/ld+json or application/json");
const index = z
  .string()
  .min(1)
  .describe("Search index name: collectionsonline or cenotaph");
const operation = z
  .string()
  .min(1)
  .describe("Elasticsearch operation such as _search or _suggest");
const q = z.string().optional().describe("Elasticsearch query string parameter q");
const sparqlQuery = z.string().min(1).describe("The SPARQL query to execute");
const callback = z.string().optional().describe("JSON-P callback function name");
const infer = z.boolean().optional().describe("Whether to include inferred results");

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: OrchidClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "get_media",
    description:
      "Retrieve media (images and documents) associated with Collections and Cenotaph subjects.",
    method: "GET",
    path: "/id/media/{path}",
    operationId: "get media",
    schema: z.object({ path: mediaPath, rendering }).strict(),
    exec: async (c, p) => {
      const bytes = await c.getMedia({ path: str(p, "path"), rendering: optStr(p, "rendering") });
      return { byteLength: bytes.byteLength };
    },
  },
  {
    name: "get_subject",
    description:
      "Explore details about a subject node. The response format depends on the Accept header.",
    method: "GET",
    path: "/id/{identifier}",
    operationId: "get subject",
    schema: z.object({ identifier, accept }).strict(),
    exec: (c, p) =>
      c.getSubject({ identifier: str(p, "identifier"), accept: optStr(p, "accept") }),
  },
  {
    name: "get_search",
    description:
      "Perform simple search queries over Auckland Museum Collections and Cenotaph data.",
    method: "GET",
    path: "/search/{index}/{operation}",
    operationId: "get search",
    schema: z.object({ index, operation, q }).strict(),
    exec: (c, p) =>
      c.search(str(p, "index"), str(p, "operation"), { q: optStr(p, "q") }),
  },
  {
    name: "post_search",
    description:
      "Perform complex Elasticsearch queries over Auckland Museum Collections and Cenotaph data.",
    method: "POST",
    path: "/search/{index}/{operation}",
    operationId: "post search",
    schema: z
      .object({
        index,
        operation,
        body: z.record(z.unknown()).optional().describe("Elasticsearch query body"),
      })
      .strict(),
    exec: (c, p) =>
      c.searchPost(str(p, "index"), str(p, "operation"), {
        body: p.body === undefined ? undefined : (p.body as JsonValue),
      }),
  },
  {
    name: "get_sparql",
    description:
      "Execute a SPARQL query against the Auckland Museum endpoint via query string parameters.",
    method: "GET",
    path: "/sparql",
    operationId: "get sparql",
    schema: z.object({ query: sparqlQuery, callback, infer, accept }).strict(),
    exec: (c, p) =>
      c.sparql({
        query: str(p, "query"),
        callback: optStr(p, "callback"),
        infer: optBool(p, "infer"),
        accept: optStr(p, "accept"),
      }),
  },
  {
    name: "post_sparql",
    description:
      "Execute a SPARQL query against the Auckland Museum endpoint using a form encoded body.",
    method: "POST",
    path: "/sparql",
    operationId: "post sparql",
    schema: z.object({ query: sparqlQuery, infer, accept }).strict(),
    exec: (c, p) =>
      c.sparqlPost({
        query: str(p, "query"),
        infer: optBool(p, "infer"),
        accept: optStr(p, "accept"),
      }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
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
