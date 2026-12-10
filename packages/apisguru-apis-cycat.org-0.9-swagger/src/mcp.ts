import { z } from "zod";
import {
  ApiError,
  CycatClient,
  type ClientOptions,
  type CycatInfo,
  type Json,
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

/** Semantic MCP server exposing every CyCAT operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cycat.org-0.9-swagger";
const SERVER_VERSION = "0.9";

/** Recursive JSON value schema used for free-form CyCAT payloads. */
const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

/** Plain identifier segment safe for a URL path (no traversal, no CRLF). */
const segment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._: -]*$/,
      `${label} must be a plain identifier without slashes or dot segments`
    )
    .describe(`${label} (example: ${example})`);

const uuidSchema = segment("uuid", "0a1b2c3d-4e5f-6789-abcd-ef0123456789").describe(
  "CyCAT UUID identifier"
);

const paginationSchema = z
  .object({
    start: z.number().int().min(0).max(1_000_000).describe("First index of the window"),
    end: z.number().int().min(0).max(1_000_000).describe("Last index of the window"),
  })
  .strict();

const namespaceSchema = z.object({ namespace: segment("namespace", "cpe") }).strict();

const namespaceIdSchema = z
  .object({
    namespace: segment("namespace", "cpe"),
    namespaceid: segment("namespaceid", "cpe:2.3:a:vendor:product"),
  })
  .strict();

const uuidInputSchema = z.object({ uuid: uuidSchema }).strict();

const searchSchema = z
  .object({ searchquery: z.string().min(1).max(200).describe("Full-text search query") })
  .strict();

const proposeSchema = z
  .object({
    body: jsonSchema.describe("Resource proposal payload forwarded to POST /propose"),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CycatClient): readonly McpTool[] {
  return [
    {
      name: "get_child",
      description:
        "Get the child UUID(s) of a specified project or publisher UUID from GET /child/{uuid}.",
      method: "GET",
      path: "/child/{uuid}",
      operationId: "get_child",
      inputSchema: uuidInputSchema,
      handler: (input) => run(uuidInputSchema, input, async (parsed) => client.getChild(parsed.uuid)),
    },
    {
      name: "get_generate_uuid",
      description: "Generate an RFC4122-compliant version 4 UUID from GET /generate/uuid.",
      method: "GET",
      path: "/generate/uuid",
      operationId: "get_generate_uuid",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.generateUuid()),
    },
    {
      name: "get_info",
      description:
        "Get CyCAT backend information including status, overall statistics and version from GET /info.",
      method: "GET",
      path: "/info",
      operationId: "get_info",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<CycatInfo> => client.getInfo()),
    },
    {
      name: "get_list_project",
      description: "List projects registered in CyCAT by pagination window from GET /list/project/{start}/{end}.",
      method: "GET",
      path: "/list/project/{start}/{end}",
      operationId: "get_list_project",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed) => client.listProjects(parsed.start, parsed.end)),
    },
    {
      name: "get_list_publisher",
      description:
        "List publishers registered in CyCAT by pagination window from GET /list/publisher/{start}/{end}.",
      method: "GET",
      path: "/list/publisher/{start}/{end}",
      operationId: "get_list_publisher",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed) =>
          client.listPublishers(parsed.start, parsed.end)
        ),
    },
    {
      name: "get_lookup",
      description: "Look up a UUID registered in CyCAT from GET /lookup/{uuid}.",
      method: "GET",
      path: "/lookup/{uuid}",
      operationId: "get_lookup",
      inputSchema: uuidInputSchema,
      handler: (input) =>
        run(uuidInputSchema, input, async (parsed) => client.lookup(parsed.uuid)),
    },
    {
      name: "get_namespacefinduuid",
      description:
        "Get all known UUIDs for a given namespace id from GET /namespace/finduuid/{namespace}/{namespaceid}.",
      method: "GET",
      path: "/namespace/finduuid/{namespace}/{namespaceid}",
      operationId: "get_namespacefinduuid",
      inputSchema: namespaceIdSchema,
      handler: (input) =>
        run(namespaceIdSchema, input, async (parsed) =>
          client.namespaceFindUuid(parsed.namespace, parsed.namespaceid)
        ),
    },
    {
      name: "get_namespacegetall",
      description: "List all known namespaces from GET /namespace/getall.",
      method: "GET",
      path: "/namespace/getall",
      operationId: "get_namespacegetall",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.namespaceGetAll()),
    },
    {
      name: "get_namespacegetid",
      description: "Get all IDs from a given namespace from GET /namespace/getid/{namespace}.",
      method: "GET",
      path: "/namespace/getid/{namespace}",
      operationId: "get_namespacegetid",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed) => client.namespaceGetId(parsed.namespace)),
    },
    {
      name: "get_parent",
      description: "Get the parent UUID(s) of a specified project or item UUID from GET /parent/{uuid}.",
      method: "GET",
      path: "/parent/{uuid}",
      operationId: "get_parent",
      inputSchema: uuidInputSchema,
      handler: (input) => run(uuidInputSchema, input, async (parsed) => client.getParent(parsed.uuid)),
    },
    {
      name: "post_propose",
      description: "Propose a new resource to CyCAT from POST /propose.",
      method: "POST",
      path: "/propose",
      operationId: "post_propose",
      inputSchema: proposeSchema,
      handler: (input) =>
        run(proposeSchema, input, async (parsed) => client.propose(parsed.body)),
    },
    {
      name: "get_relationshipsexpanded",
      description:
        "Get the relationship(s) UUID of a specified UUID including relationship meta information from GET /relationships/expanded/{uuid}.",
      method: "GET",
      path: "/relationships/expanded/{uuid}",
      operationId: "get_relationshipsexpanded",
      inputSchema: uuidInputSchema,
      handler: (input) =>
        run(uuidInputSchema, input, async (parsed) => client.relationshipsExpanded(parsed.uuid)),
    },
    {
      name: "get_relationships",
      description: "Get the relationship(s) UUID of a specified UUID from GET /relationships/{uuid}.",
      method: "GET",
      path: "/relationships/{uuid}",
      operationId: "get_relationships",
      inputSchema: uuidInputSchema,
      handler: (input) =>
        run(uuidInputSchema, input, async (parsed) => client.relationships(parsed.uuid)),
    },
    {
      name: "get_search",
      description:
        "Full-text search in CyCAT returning matching UUIDs from GET /search/{searchquery}.",
      method: "GET",
      path: "/search/{searchquery}",
      operationId: "get_search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed) => client.search(parsed.searchquery)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CycatClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CycatClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CycatClient());

export type { ClientOptions };
