import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type Empty,
  type ListOperationsResponse,
  type LongrunningOperation,
  type SearchHashesResponse,
  type SearchUrisResponse,
  type Submission,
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

/** Semantic MCP server exposing every operation of the Web Risk API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-webrisk-v1-openapi";
const SERVER_VERSION = "0.0.1";

const threatTypeSchema = z
  .enum([
    "THREAT_TYPE_UNSPECIFIED",
    "MALWARE",
    "SOCIAL_ENGINEERING",
    "UNWANTED_SOFTWARE",
    "SOCIAL_ENGINEERING_EXTENDED_COVERAGE",
  ])
  .describe("Threat list identifier");

const compressionTypeSchema = z
  .enum(["COMPRESSION_TYPE_UNSPECIFIED", "RAW", "RICE"])
  .describe("Compression algorithm the client can decode");

const commonShape = {
  apiKey: z.string().min(1).optional().describe("API key sent as the key query parameter"),
  accessToken: z.string().min(1).optional().describe("OAuth 2.0 access token"),
  oauthToken: z.string().min(1).optional().describe("Legacy OAuth 2.0 token"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the JSON response"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Response data format"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const searchHashesSchema = z
  .object({
    hashPrefix: z
      .string()
      .min(1)
      .optional()
      .describe("Base64 (web-safe for URI) encoded prefix of a SHA256 hash, 4-32 bytes"),
    threatTypes: z.array(threatTypeSchema).min(1).optional().describe("Threat lists to search in"),
    ...commonShape,
  })
  .strict();

const computeDiffSchema = z
  .object({
    maxDatabaseEntries: z.number().int().min(0).optional().describe("Maximum entries the client database may hold"),
    maxDiffEntries: z.number().int().min(0).optional().describe("Maximum entries returned in the diff"),
    supportedCompressions: z.array(compressionTypeSchema).min(1).optional().describe("Compression types the client supports"),
    threatType: threatTypeSchema.optional().describe("Threat list to update (only one per request)"),
    versionToken: z.string().optional().describe("Current client version token of the requested list"),
    ...commonShape,
  })
  .strict();

const searchUrisSchema = z
  .object({
    threatTypes: z.array(threatTypeSchema).min(1).optional().describe("Threat lists to search in"),
    uri: z.string().min(1).optional().describe("URI to check for matches"),
    ...commonShape,
  })
  .strict();

const nameSchema = z.object({ name: z.string().min(1).describe("Operation resource name"), ...commonShape }).strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("Parent resource name of the operations"),
    filter: z.string().min(1).optional().describe("Standard list filter"),
    pageSize: z.number().int().min(0).optional().describe("Standard list page size"),
    pageToken: z.string().min(1).optional().describe("Standard list page token"),
    ...commonShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: z.string().min(1).describe("Operation resource name to cancel"),
    ...commonShape,
  })
  .strict();

const submissionSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe('Project making the submission, in the format "projects/{project_number}"'),
    uri: z.string().min(1).describe("URI suspected of containing phishing content"),
    ...commonShape,
  })
  .strict();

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

function common(parsed: CommonParams): CommonParams {
  const out: CommonParams = {};
  if (parsed.apiKey !== undefined) out.apiKey = parsed.apiKey;
  if (parsed.accessToken !== undefined) out.accessToken = parsed.accessToken;
  if (parsed.oauthToken !== undefined) out.oauthToken = parsed.oauthToken;
  if (parsed.fields !== undefined) out.fields = parsed.fields;
  if (parsed.quotaUser !== undefined) out.quotaUser = parsed.quotaUser;
  if (parsed.prettyPrint !== undefined) out.prettyPrint = parsed.prettyPrint;
  if (parsed.alt !== undefined) out.alt = parsed.alt;
  if (parsed.callback !== undefined) out.callback = parsed.callback;
  if (parsed.uploadType !== undefined) out.uploadType = parsed.uploadType;
  if (parsed.uploadProtocol !== undefined) out.uploadProtocol = parsed.uploadProtocol;
  if (parsed.xgafv !== undefined) out.xgafv = parsed.xgafv;
  return out;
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
      name: "search_hashes",
      description:
        "Get the full hashes that match a requested hash prefix after a partial match was found in a threat list (GET /v1/hashes:search).",
      method: "GET",
      path: "/v1/hashes:search",
      operationId: "webrisk.hashes.search",
      inputSchema: searchHashesSchema,
      handler: (input) =>
        run(searchHashesSchema, input, async (parsed): Promise<SearchHashesResponse> =>
          client.searchHashes({
            ...common(parsed),
            hashPrefix: parsed.hashPrefix,
            threatTypes: parsed.threatTypes,
          })
        ),
    },
    {
      name: "compute_threat_list_diff",
      description:
        "Get the most recent threat list diffs to apply to a local hash database, one threat list per call (GET /v1/threatLists:computeDiff).",
      method: "GET",
      path: "/v1/threatLists:computeDiff",
      operationId: "webrisk.threatLists.computeDiff",
      inputSchema: computeDiffSchema,
      handler: (input) =>
        run(computeDiffSchema, input, async (parsed) =>
          client.computeThreatListDiff({
            ...common(parsed),
            maxDatabaseEntries: parsed.maxDatabaseEntries,
            maxDiffEntries: parsed.maxDiffEntries,
            supportedCompressions: parsed.supportedCompressions,
            threatType: parsed.threatType,
            versionToken: parsed.versionToken,
          })
        ),
    },
    {
      name: "search_uris",
      description:
        "Check whether a URI is on one or more threat lists and return every list the URI matched (GET /v1/uris:search).",
      method: "GET",
      path: "/v1/uris:search",
      operationId: "webrisk.uris.search",
      inputSchema: searchUrisSchema,
      handler: (input) =>
        run(searchUrisSchema, input, async (parsed): Promise<SearchUrisResponse> =>
          client.searchUris({ ...common(parsed), threatTypes: parsed.threatTypes, uri: parsed.uri })
        ),
    },
    {
      name: "delete_operation",
      description: "Delete a long-running operation, signalling the client is no longer interested in it (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "webrisk.projects.operations.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> => client.deleteOperation(parsed.name)),
    },
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation to poll its result (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "webrisk.projects.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<LongrunningOperation> =>
          client.getOperation(parsed.name, common(parsed))
        ),
    },
    {
      name: "list_operations",
      description: "List the long-running operations matching a filter under a parent resource (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "webrisk.projects.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, {
            ...common(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation and return an empty response (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "webrisk.projects.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> => client.cancelOperation(parsed.name, {})),
    },
    {
      name: "create_submission",
      description:
        "Submit a URI suspected of containing phishing content for review (POST /v1/{parent}/submissions).",
      method: "POST",
      path: "/v1/{parent}/submissions",
      operationId: "webrisk.projects.submissions.create",
      inputSchema: submissionSchema,
      handler: (input) =>
        run(submissionSchema, input, async (parsed): Promise<Submission> =>
          client.createSubmission(parsed.parent, { uri: parsed.uri }, common(parsed))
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
