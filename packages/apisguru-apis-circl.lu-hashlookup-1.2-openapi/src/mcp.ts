import { z } from "zod";
import {
  ApiError,
  HashlookupClient,
  type BulkResponse,
  type ClientOptions,
  type HashlookupEntry,
  type HashlookupInfo,
  type RelatedHashes,
  type Session,
  type StatsTop,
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

/** Semantic MCP server exposing every operation of the hashlookup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-circl.lu-hashlookup-1.2-openapi";
const SERVER_VERSION = "1.2";

const md5Schema = z
  .string()
  .length(32)
  .regex(/^[0-9a-fA-F]+$/, "md5 must be a 32 character hex digest")
  .describe("MD5 digest in hex format");

const sha1Schema = z
  .string()
  .length(40)
  .regex(/^[0-9a-fA-F]+$/, "sha1 must be a 40 character hex digest")
  .describe("SHA-1 digest in hex format");

const sha256Schema = z
  .string()
  .length(64)
  .regex(/^[0-9a-fA-F]+$/, "sha256 must be a 64 character hex digest")
  .describe("SHA-256 digest in hex format");

const countSchema = z
  .number()
  .int()
  .min(0)
  .max(10_000)
  .describe("Number of elements to return");

const cursorSchema = z
  .union([z.string().regex(/^\d+$/, "cursor must be a numeric offset"), z.number().int().min(0)])
  .describe("Pagination cursor, the starting cursor is 0");

const sessionNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "name must be a plain session name")
  .describe("Name the session is attached to");

const emptySchema = z.object({}).strict();

const md5LookupSchema = z.object({ md5: md5Schema }).strict();

const sha1LookupSchema = z.object({ sha1: sha1Schema }).strict();

const sha256LookupSchema = z.object({ sha256: sha256Schema }).strict();

const relatedSchema = z
  .object({ sha1: sha1Schema, count: countSchema, cursor: cursorSchema })
  .strict();

const sessionSchema = z.object({ name: sessionNameSchema }).strict();

const md5BulkSchema = z
  .object({ hashes: z.array(md5Schema).min(1).max(10_000) })
  .strict()
  .describe("JSON array of MD5 digests in the key 'hashes'");

const sha1BulkSchema = z
  .object({ hashes: z.array(sha1Schema).min(1).max(10_000) })
  .strict()
  .describe("JSON array of SHA-1 digests in the key 'hashes'");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
export function createMcpTools(client: HashlookupClient): readonly McpTool[] {
  return [
    {
      name: "bulk_md5",
      description:
        "Bulk search many MD5 digests at once, returning the known file metadata for each hash (POST /bulk/md5).",
      method: "POST",
      path: "/bulk/md5",
      operationId: "post_bulkmd5",
      inputSchema: md5BulkSchema,
      handler: (input) =>
        run(md5BulkSchema, input, async (parsed): Promise<BulkResponse> =>
          client.bulkMd5({ hashes: parsed.hashes })
        ),
    },
    {
      name: "bulk_sha1",
      description:
        "Bulk search many SHA-1 digests at once, returning the known file metadata for each hash (POST /bulk/sha1).",
      method: "POST",
      path: "/bulk/sha1",
      operationId: "post_bulksha1",
      inputSchema: sha1BulkSchema,
      handler: (input) =>
        run(sha1BulkSchema, input, async (parsed): Promise<BulkResponse> =>
          client.bulkSha1({ hashes: parsed.hashes })
        ),
    },
    {
      name: "children",
      description:
        "Return the children of a given SHA-1 with pagination; count is the number of elements and cursor the offset (GET /children/{sha1}/{count}/{cursor}).",
      method: "GET",
      path: "/children/{sha1}/{count}/{cursor}",
      operationId: "get_children",
      inputSchema: relatedSchema,
      handler: (input) =>
        run(relatedSchema, input, async (parsed): Promise<RelatedHashes> =>
          client.children(parsed.sha1, parsed.count, parsed.cursor)
        ),
    },
    {
      name: "info",
      description: "Info about the hashlookup database: datasets, counts and build metadata (GET /info).",
      method: "GET",
      path: "/info",
      operationId: "get_info",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<HashlookupInfo> => client.info()),
    },
    {
      name: "lookup_md5",
      description: "Lookup a single MD5 digest and return the known file metadata (GET /lookup/md5/{md5}).",
      method: "GET",
      path: "/lookup/md5/{md5}",
      operationId: "get_lookup_md5",
      inputSchema: md5LookupSchema,
      handler: (input) =>
        run(md5LookupSchema, input, async (parsed): Promise<HashlookupEntry> =>
          client.lookupMd5(parsed.md5)
        ),
    },
    {
      name: "lookup_sha1",
      description: "Lookup a single SHA-1 digest and return the known file metadata (GET /lookup/sha1/{sha1}).",
      method: "GET",
      path: "/lookup/sha1/{sha1}",
      operationId: "get_lookup_sha1",
      inputSchema: sha1LookupSchema,
      handler: (input) =>
        run(sha1LookupSchema, input, async (parsed): Promise<HashlookupEntry> =>
          client.lookupSha1(parsed.sha1)
        ),
    },
    {
      name: "lookup_sha256",
      description: "Lookup a single SHA-256 digest and return the known file metadata (GET /lookup/sha256/{sha256}).",
      method: "GET",
      path: "/lookup/sha256/{sha256}",
      operationId: "get_lookup_sha256",
      inputSchema: sha256LookupSchema,
      handler: (input) =>
        run(sha256LookupSchema, input, async (parsed): Promise<HashlookupEntry> =>
          client.lookupSha256(parsed.sha256)
        ),
    },
    {
      name: "parents",
      description:
        "Return the parents of a given SHA-1 with pagination; count is the number of elements and cursor the offset (GET /parents/{sha1}/{count}/{cursor}).",
      method: "GET",
      path: "/parents/{sha1}/{count}/{cursor}",
      operationId: "get_parents",
      inputSchema: relatedSchema,
      handler: (input) =>
        run(relatedSchema, input, async (parsed): Promise<RelatedHashes> =>
          client.parents(parsed.sha1, parsed.count, parsed.cursor)
        ),
    },
    {
      name: "session_create",
      description:
        "Create a session key attached to a name; afterwards the hashlookup_session header keeps the search context (GET /session/create/{name}).",
      method: "GET",
      path: "/session/create/{name}",
      operationId: "get_session_create",
      inputSchema: sessionSchema,
      handler: (input) =>
        run(sessionSchema, input, async (parsed): Promise<Session> => client.sessionCreate(parsed.name)),
    },
    {
      name: "session_matches",
      description:
        "Return the set of matching and non-matching hashes recorded in a session (GET /session/get/{name}).",
      method: "GET",
      path: "/session/get/{name}",
      operationId: "get_session_matches",
      inputSchema: sessionSchema,
      handler: (input) =>
        run(sessionSchema, input, async (parsed): Promise<Session> => client.sessionMatches(parsed.name)),
    },
    {
      name: "stats_top",
      description: "Return the top 100 of the most queried values (GET /stats/top).",
      method: "GET",
      path: "/stats/top",
      operationId: "get_stattop",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<StatsTop> => client.statsTop()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HashlookupClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HashlookupClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HashlookupClient());

export type { ClientOptions };
