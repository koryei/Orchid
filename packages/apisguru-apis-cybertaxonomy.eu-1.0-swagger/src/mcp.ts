import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ServiceProviderInfo,
  type TnrMsg,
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

/** Semantic MCP server exposing every operation of the EU BON UTIS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cybertaxonomy.eu-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const capabilitiesSchema = z.object({}).strict();

const searchSchema = z
  .object({
    query: z
      .string()
      .min(1)
      .describe(
        'The scientific name to search for, e.g. "Bellis perennis", "Prionus" or "Bolinus brandaris". Exact search, wildcards are not supported.'
      ),
    providers: z
      .string()
      .min(1)
      .optional()
      .describe(
        'Comma separated provider ids. Default "pesi,eunis,bgbm-cdm-server[col]". Nested providers use parent[sub1,sub2] syntax.'
      ),
    searchMode: z
      .enum([
        "scientificNameExact",
        "scientificNameLike",
        "vernacularNameExact",
        "vernacularNameLike",
        "findByIdentifier",
      ])
      .optional()
      .describe("Search mode, defaults to scientificNameExact."),
    addSynonymy: z
      .boolean()
      .optional()
      .describe("Include the synonymy of the accepted taxon (may increase response time)."),
    timeout: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum milliseconds to wait per provider, 0 waits forever."),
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
      name: "capabilities",
      description:
        "List every checklist service provider (id, label, supported search modes, nested sub-checklists) exposed by GET /capabilities.",
      method: "GET",
      path: "/capabilities",
      operationId: "capabilities",
      inputSchema: capabilitiesSchema,
      handler: (input) =>
        run(capabilitiesSchema, input, async (): Promise<ServiceProviderInfo[]> => client.capabilities()),
    },
    {
      name: "search",
      description:
        "Search taxa by scientific name, vernacular name or identifier across checklist providers via GET /search.",
      method: "GET",
      path: "/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(
          searchSchema,
          input,
          async (parsed): Promise<TnrMsg> =>
            client.search({
              query: parsed.query,
              providers: parsed.providers,
              searchMode: parsed.searchMode,
              addSynonymy: parsed.addSynonymy,
              timeout: parsed.timeout,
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

export type { ClientOptions };
