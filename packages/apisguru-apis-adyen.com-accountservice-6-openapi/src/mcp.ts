/**
 * Semantic MCP server for the Adyen Account API (v6).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AccountServiceClient,
  SDK_ENDPOINTS,
  type CreateAccountHolderRequest,
  type DocumentDetail,
  type JsonObject,
} from "./client";
import { assertNotPolluted, ownCopy, redactSecrets } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AccountServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AccountServiceClient) => Promise<unknown>;
}

let sharedClient: AccountServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AccountServiceClient {
  if (sharedClient === null) {
    sharedClient = new AccountServiceClient();
  }
  return sharedClient;
}

/**
 * JSON object payload schema; rejects empty payloads, prototype-polluting keys,
 * over-deep nesting and oversized payloads before any network call.
 */
export function payloadSchema(what: string): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Request body for ${what} must be a JSON object` });
        return;
      }
      if (Object.keys(value).length === 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Request body must not be empty" });
        return;
      }
      try {
        assertNotPolluted(value);
      } catch (error) {
        const message = error instanceof Error ? redactSecrets(error.message) : "Request payload rejected";
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    })
    .transform((value): JsonObject => ownCopy(value) as JsonObject)
    .describe(`JSON request body for ${what}.`);
}

/** Builds one MCP tool for an SDK endpoint row. */
function buildTool(method: string, path: string, name: string): McpTool {
  const schema = payloadSchema(`${method} ${path}`);
  return {
    name,
    description: `Calls the Adyen Account v6 ${name} operation (${method} ${path}).`,
    method,
    path,
    inputSchema: schema,
    handler: (input: unknown, client?: AccountServiceClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const payload: JsonObject =
        name === "createAccountHolder" || name === "uploadDocument"
          ? (parsed as CreateAccountHolderRequest)
          : parsed;
      return active.invoke(path, payload);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  buildTool(endpoint.method, endpoint.path, endpoint.operationId.replace(/^post-/, ""))
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AccountServiceClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error("Unknown MCP tool");
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Type-only re-export kept for MCP consumers describing uploaded documents. */
export type UploadedDocumentDetail = DocumentDetail;
