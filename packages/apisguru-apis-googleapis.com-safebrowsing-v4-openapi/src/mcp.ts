import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type EmptyResponse,
  type FetchThreatListUpdatesResponse,
  type FindFullHashesResponse,
  type FindThreatMatchesResponse,
  type ListThreatListsResponse,
  type ThreatHit,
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

/** Semantic MCP server exposing every operation of the Safe Browsing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-safebrowsing-v4-openapi";
const SERVER_VERSION = "1.0.0";

const xgafvSchema = z.enum(["1", "2"]).optional().describe('V1 error format ("1" or "2")');
const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response");
const callbackSchema = z.string().min(1).optional().describe("JSONP callback name");
const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");
const keySchema = z.string().min(1).optional().describe("API key identifying the project");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");
const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentation and line breaks");
const quotaUserSchema = z
  .string()
  .max(40)
  .optional()
  .describe("Quota bucket identifier, at most 40 characters");
const uploadProtocolSchema = z
  .string()
  .min(1)
  .optional()
  .describe('Upload protocol for media (e.g. "raw", "multipart")');
const uploadTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe('Legacy upload protocol for media (e.g. "media", "multipart")');

const commonShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const encodedRequestSchema = z
  .string()
  .min(1)
  .describe("A serialized protobuf request message, base64url encoded");

const clientIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("A client ID that (hopefully) uniquely identifies the client implementation");

const clientVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the client implementation");

const jsonObjectSchema = z.record(z.unknown()).describe("JSON request body matching the OpenAPI request schema");

const encodedFullHashesSchema = z
  .object({
    encodedRequest: encodedRequestSchema,
    clientId: clientIdSchema,
    clientVersion: clientVersionSchema,
    ...commonShape,
  })
  .strict();

const encodedUpdatesSchema = z
  .object({
    encodedRequest: encodedRequestSchema,
    clientId: clientIdSchema,
    clientVersion: clientVersionSchema,
    ...commonShape,
  })
  .strict();

const fullHashesFindSchema = z
  .object({
    body: jsonObjectSchema.describe("A GoogleSecuritySafebrowsingV4FindFullHashesRequest document"),
    ...commonShape,
  })
  .strict();

const threatHitSchema = z
  .object({
    body: jsonObjectSchema.describe("A GoogleSecuritySafebrowsingV4ThreatHit document"),
    ...commonShape,
  })
  .strict();

const threatListUpdatesFetchSchema = z
  .object({
    body: jsonObjectSchema.describe("A GoogleSecuritySafebrowsingV4FetchThreatListUpdatesRequest document"),
    ...commonShape,
  })
  .strict();

const threatListsSchema = z.object({ ...commonShape }).strict();

const threatMatchesFindSchema = z
  .object({
    body: jsonObjectSchema.describe("A GoogleSecuritySafebrowsingV4FindThreatMatchesRequest document"),
    ...commonShape,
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
      name: "encoded_full_hashes_get",
      description:
        "Look up full hashes for a base64url-encoded FindFullHashesRequest protobuf (GET /v4/encodedFullHashes/{encodedRequest}).",
      method: "GET",
      path: "/v4/encodedFullHashes/{encodedRequest}",
      operationId: "safebrowsing.encodedFullHashes.get",
      inputSchema: encodedFullHashesSchema,
      handler: (input) =>
        run(encodedFullHashesSchema, input, (parsed): Promise<FindFullHashesResponse> =>
          client.encodedFullHashes(parsed)
        ),
    },
    {
      name: "encoded_updates_get",
      description:
        "Look up threat list updates for a base64url-encoded FetchThreatListUpdatesRequest protobuf (GET /v4/encodedUpdates/{encodedRequest}).",
      method: "GET",
      path: "/v4/encodedUpdates/{encodedRequest}",
      operationId: "safebrowsing.encodedUpdates.get",
      inputSchema: encodedUpdatesSchema,
      handler: (input) =>
        run(encodedUpdatesSchema, input, (parsed): Promise<FetchThreatListUpdatesResponse> =>
          client.encodedUpdates(parsed)
        ),
    },
    {
      name: "full_hashes_find",
      description:
        "Find the full hashes that match the requested hash prefixes (POST /v4/fullHashes:find).",
      method: "POST",
      path: "/v4/fullHashes:find",
      operationId: "safebrowsing.fullHashes.find",
      inputSchema: fullHashesFindSchema,
      handler: (input) =>
        run(fullHashesFindSchema, input, (parsed): Promise<FindFullHashesResponse> =>
          client.findFullHashes(parsed.body, parsed)
        ),
    },
    {
      name: "threat_hits_create",
      description:
        "Report a Safe Browsing threat list hit to Google; requires TRUSTED_REPORTER visibility (POST /v4/threatHits).",
      method: "POST",
      path: "/v4/threatHits",
      operationId: "safebrowsing.threatHits.create",
      inputSchema: threatHitSchema,
      handler: (input) =>
        run(threatHitSchema, input, (parsed): Promise<EmptyResponse> =>
          client.createThreatHit(parsed.body as ThreatHit, parsed)
        ),
    },
    {
      name: "threat_list_updates_fetch",
      description:
        "Fetch the most recent threat list updates for one or more lists (POST /v4/threatListUpdates:fetch).",
      method: "POST",
      path: "/v4/threatListUpdates:fetch",
      operationId: "safebrowsing.threatListUpdates.fetch",
      inputSchema: threatListUpdatesFetchSchema,
      handler: (input) =>
        run(threatListUpdatesFetchSchema, input, (parsed): Promise<FetchThreatListUpdatesResponse> =>
          client.fetchThreatListUpdates(parsed.body, parsed)
        ),
    },
    {
      name: "threat_lists_list",
      description: "List the Safe Browsing threat lists available for download (GET /v4/threatLists).",
      method: "GET",
      path: "/v4/threatLists",
      operationId: "safebrowsing.threatLists.list",
      inputSchema: threatListsSchema,
      handler: (input) =>
        run(threatListsSchema, input, (parsed): Promise<ListThreatListsResponse> =>
          client.listThreatLists(parsed)
        ),
    },
    {
      name: "threat_matches_find",
      description: "Find the threat entries that match the Safe Browsing lists (POST /v4/threatMatches:find).",
      method: "POST",
      path: "/v4/threatMatches:find",
      operationId: "safebrowsing.threatMatches.find",
      inputSchema: threatMatchesFindSchema,
      handler: (input) =>
        run(threatMatchesFindSchema, input, (parsed): Promise<FindThreatMatchesResponse> =>
          client.findThreatMatches(parsed.body, parsed)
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
