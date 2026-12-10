import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DeleteReaderResponse,
  type ReaderEntitlements,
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

/** Semantic MCP server exposing every operation of the Subscription Linking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-readerrevenuesubscriptionlinking-v1-openapi";
const SERVER_VERSION = "1.0.0";

const nameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe(
    "Resource name, e.g. publications/{publication_id}/readers/{ppid} for delete, or publications/{publication_id}/readers/{reader_id}/entitlements for get/patch"
  );

const keySchema = z.string().min(1).optional().describe("API key identifying the calling project");

const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");

const oauthTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OAuth 2.0 token for the current user");

const quotaUserSchema = z
  .string()
  .max(40)
  .optional()
  .describe("Quota bucket for the caller (max 40 characters)");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");

const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JavaScript callback function name for a JSON-P response wrapper");

const prettyPrintSchema = z
  .boolean()
  .optional()
  .describe("Return the response with indentations and line breaks");

const altSchema = z
  .enum(["json", "media", "proto"])
  .optional()
  .describe("Data format for the response");

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");

const uploadProtocolSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Upload protocol for media requests (raw, multipart)");

const uploadTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Legacy upload protocol for media requests (media, multipart)");

const commonShape = {
  key: keySchema,
  accessToken: accessTokenSchema,
  oauthToken: oauthTokenSchema,
  quotaUser: quotaUserSchema,
  fields: fieldsSchema,
  callback: callbackSchema,
  prettyPrint: prettyPrintSchema,
  alt: altSchema,
  xgafv: xgafvSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const entitlementSchema = z
  .object({
    detail: z
      .string()
      .max(80)
      .optional()
      .describe("Opaque description of the SKU the reader was granted (max 80 characters)"),
    expireTime: z
      .string()
      .min(1)
      .optional()
      .describe("Expiration time of the entitlement, RFC 3339 timestamp (max 398 days from now)"),
    productId: z
      .string()
      .min(1)
      .optional()
      .describe("Publication product ID, e.g. dailybugle.com:basic"),
    subscriptionToken: z
      .string()
      .min(1)
      .optional()
      .describe("Publisher-provided, source-specific opaque subscription token"),
  })
  .strict();

const readerEntitlementsSchema = z
  .object({
    name: z.string().min(1).optional().describe("Output only. Resource name of the singleton"),
    entitlements: z
      .array(entitlementSchema)
      .optional()
      .describe("All of the entitlements for a publication reader"),
  })
  .strict();

const deleteInputSchema = z
  .object({
    name: nameSchema,
    force: z
      .boolean()
      .optional()
      .describe("If true, any entitlements under the reader are also purged"),
    ...commonShape,
  })
  .strict();

const getInputSchema = z
  .object({
    name: nameSchema,
    ...commonShape,
  })
  .strict();

const patchInputSchema = z
  .object({
    name: nameSchema,
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Optional. The list of fields to update. Defaults to all fields"),
    readerEntitlements: readerEntitlementsSchema
      .optional()
      .describe("The new reader entitlements; the singleton is fully overwritten"),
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
      name: "delete_publication_reader",
      description:
        "Remove a publication reader, severing its association with a Google user; with force=true any entitlements are purged too (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "readerrevenuesubscriptionlinking.publications.readers.delete",
      inputSchema: deleteInputSchema,
      handler: (input) =>
        run(deleteInputSchema, input, async (parsed): Promise<DeleteReaderResponse> =>
          client.deleteReader(parsed.name, { force: parsed.force, ...parsed })
        ),
    },
    {
      name: "get_reader_entitlements",
      description:
        "Get the reader entitlements singleton for a publication reader (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "readerrevenuesubscriptionlinking.publications.readers.getEntitlements",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<ReaderEntitlements> =>
          client.getReaderEntitlements(parsed.name, parsed)
        ),
    },
    {
      name: "update_reader_entitlements",
      description:
        "Overwrite the reader entitlements singleton for a publication reader, like a PUT (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "readerrevenuesubscriptionlinking.publications.readers.updateEntitlements",
      inputSchema: patchInputSchema,
      handler: (input) =>
        run(patchInputSchema, input, async (parsed): Promise<ReaderEntitlements> =>
          client.updateReaderEntitlements(parsed.name, {
            updateMask: parsed.updateMask,
            readerEntitlements: parsed.readerEntitlements,
            ...parsed,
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

export type { ReaderEntitlements };
