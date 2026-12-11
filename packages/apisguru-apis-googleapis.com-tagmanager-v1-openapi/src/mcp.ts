import { z } from "zod";
import { errorResult, textResult } from "@factory/core/mcp";
import type { McpServer, McpTool, McpToolResult } from "@factory/core/mcp";
import { ApiError, OrchidClient } from "./client";
import { ROUTES } from "./routes";
import type { JsonObject } from "./types";
import { isSafeBody, isSafeCallbackName, isSafePathParam, isSafeQueryValue, scrubText } from "./guards";

export type { McpServer, McpTool, McpToolResult };

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tagmanager-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest accepted free-text query value in an MCP tool input. */
const MAX_TEXT = 4096;
/** Longest accepted path parameter in an MCP tool input. */
const MAX_PATH = 512;
/** Longest accepted list of repeated query values. */
const MAX_LIST = 64;

/** A bounded, CRLF-free query string. */
function safeText(description: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_TEXT)
    .refine(isSafeQueryValue, { message: "Unsafe query parameter value" })
    .describe(description);
}

/** Documentation of every path parameter used by the route table. */
const PARAM_DOC: Record<string, string> = {
  accountId: "The GTM Account ID.",
  containerId: "The GTM Container ID.",
  environmentId: "The GTM Environment ID.",
  folderId: "The GTM Folder ID.",
  tagId: "The GTM Tag ID.",
  triggerId: "The GTM Trigger ID.",
  variableId: "The GTM Variable ID.",
  containerVersionId: "The GTM Container Version ID.",
  permissionId: "The GTM User ID.",
};

/** A single path segment: bounded, and free of separators or traversal. */
function pathParam(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH)
    .refine(isSafePathParam, { message: `Unsafe path parameter: ${name}` })
    .describe(PARAM_DOC[name] ?? `The ${name} path parameter.`);
}

/** Query parameters shared by every Google Tag Manager v1 operation. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: safeText("OAuth access token.").optional(),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z
    .string()
    .max(64)
    .refine(isSafeCallbackName, { message: "Unsafe JSONP callback name" })
    .optional()
    .describe("JSONP callback name."),
  fields: safeText("Selector specifying which fields to include in a partial response.").optional(),
  key: safeText("API key identifying your project.").optional(),
  oauth_token: safeText("OAuth 2.0 token for the current user.").optional(),
  prettyPrint: z.boolean().optional().describe("Returns response with indentation and line breaks."),
  quotaUser: safeText("Arbitrary string for quota purposes, at most 40 characters.").optional(),
  upload_protocol: safeText("Upload protocol for media (e.g. raw, multipart).").optional(),
  uploadType: safeText("Legacy upload protocol for media (e.g. media, multipart).").optional(),
};

/** Operation-specific query parameters the shared shape does not cover. */
const EXTRA_SHAPE: Record<string, z.ZodRawShape> = {
  "tagmanager.accounts.containers.move_folders.update": {
    tagId: z.array(safeText("A tag to move.")).max(MAX_LIST).optional().describe("The tags to move to the folder."),
    triggerId: z
      .array(safeText("A trigger to move."))
      .max(MAX_LIST)
      .optional()
      .describe("The triggers to move to the folder."),
    variableId: z
      .array(safeText("A variable to move."))
      .max(MAX_LIST)
      .optional()
      .describe("The variables to move to the folder."),
  },
  "tagmanager.accounts.containers.versions.list": {
    headers: z.boolean().optional().describe("Retrieve headers only when true."),
    includeDeleted: z.boolean().optional().describe("Also retrieve deleted (archived) versions when true."),
  },
};

/**
 * A JSON object body: bounded in depth, node count and string length, and free
 * of prototype-polluting keys before it can reach `JSON.stringify`.
 */
function jsonBody(description: string): z.ZodType<JsonObject> {
  return z
    .custom<JsonObject>((value) => typeof value === "object" && value !== null && !Array.isArray(value), {
      message: "Expected a JSON object body",
    })
    .refine(isSafeBody, { message: "Unsafe request body" })
    .describe(description);
}

/** Tool name derived from the operation id: `tagmanager.accounts.tags.list` -> `tags_list`. */
function toolName(operationId: string): string {
  return operationId.split(".").slice(-2).join("_");
}

/** Human description derived from the operation id and HTTP verb. */
function toolDescription(method: string, path: string, operationId: string): string {
  return `${method} ${path} (${operationId.split(".").slice(2).join(".")}).`;
}

/** Capitalised last segment of an operation id, used to label request bodies. */
function suffixLabel(operationId: string): string {
  const parts = operationId.split(".");
  const last = parts[parts.length - 1] ?? "";
  return last.charAt(0).toUpperCase() + last.slice(1);
}

/** Credentials of a client, scrubbed from every error the MCP layer returns. */
function clientSecrets(client: OrchidClient): readonly string[] {
  const holder = client as unknown as { secrets?: readonly string[] };
  return Array.isArray(holder.secrets) ? holder.secrets : [];
}

/** Rewrites a failure so neither its message nor its body can carry a credential. */
function scrubError(error: unknown, secrets: readonly string[]): Error {
  const message = scrubText(error instanceof Error ? error.message : "Request failed", secrets);
  if (error instanceof ApiError) {
    return new ApiError(message, error.status, "[REDACTED]");
  }
  return new Error(message);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const invoker = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const secrets = clientSecrets(client);
  return ROUTES.map(([method, path, operationId, methodName, hasBody]) => {
    const pathNames = (path.match(/\{[^}]+\}/g) ?? []).map((token) => token.slice(1, -1));
    const shape: z.ZodRawShape = { ...commonQueryShape, ...EXTRA_SHAPE[operationId] };
    for (const name of pathNames) {
      shape[name] = pathParam(name);
    }
    if (method === "PUT") {
      shape.fingerprint = safeText(
        "When provided, this fingerprint must match the fingerprint of the stored resource."
      ).optional();
    }
    if (hasBody === 1) {
      shape.body = jsonBody(`${suffixLabel(operationId)} resource`);
    }
    const schema = z.object(shape).strict();
    return {
      name: toolName(operationId),
      description: toolDescription(method, path, operationId),
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          const issues = parsed.error.issues.map((issue) => scrubText(issue.message, secrets)).join("; ");
          return errorResult(new Error(issues));
        }
        const values = parsed.data as Record<string, unknown>;
        const args: unknown[] = pathNames.map((name) => values[name]);
        if (hasBody === 1) {
          args.push(values.body);
        }
        args.push(values, {});
        try {
          return textResult(await invoker[methodName]?.(...args));
        } catch (error) {
          return errorResult(scrubError(error, secrets));
        }
      },
    };
  });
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
    callTool: async (name: string, input: unknown) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${scrubText(name, [])}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
