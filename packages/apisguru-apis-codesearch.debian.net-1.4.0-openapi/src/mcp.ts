import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type MatchMode,
  type PackageSearchResult,
  type SearchResult,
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

/** Semantic MCP server exposing every operation of the Debian Code Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codesearch.debian.net-1.4.0-openapi";
const SERVER_VERSION = "1.4.0";

const querySchema = z
  .string()
  .min(1)
  .describe(
    "The search query, for example `who knows` (literal) or `who knows\\\\.\\\\.\\\\.` (RE2 regular expression)"
  );

const matchModeSchema = z
  .enum(["literal", "regexp"])
  .optional()
  .describe(
    "Interpret the query as literal text (`literal`) or as an RE2 regular expression (`regexp`, default). Literal searches are faster and need no escaping."
  );

const searchInputSchema = z.object({ query: querySchema, matchMode: matchModeSchema }).strict();

const searchPerPackageInputSchema = z
  .object({ query: querySchema, matchMode: matchModeSchema })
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
      name: "search_code",
      description:
        "Search the full Debian Code Search corpus and block until all results are available; results are ordered by ranking (GET /search).",
      method: "GET",
      path: "/search",
      operationId: "search",
      inputSchema: searchInputSchema,
      handler: (input) =>
        run(searchInputSchema, input, async (parsed): Promise<SearchResult[]> =>
          client.search({
            query: parsed.query,
            matchMode: parsed.matchMode as MatchMode | undefined,
          })
        ),
    },
    {
      name: "search_code_per_package",
      description:
        "Like /search, but aggregates up to 2 search results per Debian source package (GET /searchperpackage).",
      method: "GET",
      path: "/searchperpackage",
      operationId: "searchperpackage",
      inputSchema: searchPerPackageInputSchema,
      handler: (input) =>
        run(
          searchPerPackageInputSchema,
          input,
          async (parsed): Promise<PackageSearchResult[]> =>
            client.searchPerPackage({
              query: parsed.query,
              matchMode: parsed.matchMode as MatchMode | undefined,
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

export type { MatchMode, PackageSearchResult, SearchResult };
