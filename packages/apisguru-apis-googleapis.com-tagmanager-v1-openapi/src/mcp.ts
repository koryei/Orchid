import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ROUTES } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Google Tag Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tagmanager-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every Google Tag Manager v1 operation. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string for quota purposes, at most 40 characters."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. media, multipart)."),
};

const PARAM_DOC: Record<string, string> = {
  accountId: "The GTM Account ID.",
  containerId: "The GTM Container ID.",
  environmentId: "The GTM Environment ID.",
  folderId: "The GTM Folder ID.",
  tagId: "The GTM Tag ID.",
  triggerId: "The GTM Trigger ID.",
  variableId: "The GTM Variable ID.",
  containerVersionId: "The GTM Container Version ID.",
  permissionId: "The GTM User ID."
};

const EXTRA_SHAPE: Record<string, z.ZodRawShape> = {
  "tagmanager.accounts.containers.move_folders.update": {
    tagId: z.array(z.string()).optional().describe("The tags to be moved to the folder."),
    triggerId: z.array(z.string()).optional().describe("The triggers to be moved to the folder."),
    variableId: z.array(z.string()).optional().describe("The variables to be moved to the folder.")
  },
  "tagmanager.accounts.containers.versions.list": {
    headers: z.boolean().optional().describe("Retrieve headers only when true."),
    includeDeleted: z.boolean().optional().describe("Also retrieve deleted (archived) versions when true.")
  }
};

function jsonBody(description: string): z.ZodType<Record<string, unknown>> {
  return z
    .custom<Record<string, unknown>>(
      (value) => typeof value === "object" && value !== null && !Array.isArray(value),
      { message: "Expected a JSON object body" }
    )
    .describe(description);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true
  };
}

/** Tool name derived from the operation id: `tagmanager.accounts.tags.list` -> `tags_list`. */
function toolName(operationId: string): string {
  const parts = operationId.split(".").slice(-2);
  return parts.join("_");
}

/** Human description derived from the operation id and HTTP verb. */
function toolDescription(method: string, path: string, operationId: string): string {
  const suffix = operationId.split(".").slice(2).join(".");
  return `${method} ${path} (${suffix}).`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const invoker = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  return ROUTES.map(([method, path, operationId, methodName, hasBody]) => {
    const pathNames = (path.match(/\{[^}]+\}/g) ?? []).map((token) => token.slice(1, -1));
    const shape: z.ZodRawShape = { ...commonQueryShape, ...EXTRA_SHAPE[operationId] };
    for (const name of pathNames) {
      shape[name] = z.string().min(1).describe(PARAM_DOC[name] ?? `The ${name} path parameter.`);
    }
    if (operationId === "tagmanager.accounts.permissions.update" || method === "PUT") {
      shape.fingerprint = z
        .string()
        .optional()
        .describe("When provided, this fingerprint must match the fingerprint of the stored resource.");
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
          return errorResult(parsed.error);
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
          return errorResult(error);
        }
      }
    };
  });
}

function suffixLabel(operationId: string): string {
  const parts = operationId.split(".");
  const last = parts[parts.length - 1] ?? "";
  return last.charAt(0).toUpperCase() + last.slice(1);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    }
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions } from "./types";
