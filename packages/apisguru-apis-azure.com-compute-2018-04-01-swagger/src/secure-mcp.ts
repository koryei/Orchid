/**
 * Hardened semantic MCP server for the Azure Compute API.
 *
 * Same tool catalogue as `createMcpTools`, but every tool validates its input
 * with the bounded Zod schemas from `./schemas`, calls the hardened client from
 * `./secure`, and never echoes a credential in an error message.
 */
import { z } from "zod";
import { ApiError, SDK_ENDPOINTS, type Json, type OperationId, type OperationInput, type RequestOptions } from "./client";
import { MCP_TOOLS, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import { buildInputSchema, toolDescription, toolName } from "./schemas";
import { redactSecrets } from "./security";
import { SecureComputeClient } from "./secure";

const SERVER_NAME = "apisguru-apis-azure.com-compute-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";
const DEFAULT_API_VERSION = "2018-04-01";

interface ParsedToolInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  signal?: AbortSignal;
}

const SECRET_KEY = /authorization|api[-_]?key|token|secret|password/i;

function findSecrets(value: unknown, depth = 0): string[] {
  if (depth > 16 || value === null || typeof value !== "object") {
    return [];
  }
  const out: string[] = [];
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string" && SECRET_KEY.test(key)) {
      out.push(entry);
    } else if (typeof entry === "object") {
      out.push(...findSecrets(entry, depth + 1));
    }
  }
  return out;
}

/** Collect the credential-looking values that must never reach a log. */
function collectSecrets(client: SecureComputeClient, input: ParsedToolInput): string[] {
  const secrets: string[] = [...Object.values(client.safeHeaders)];
  if (input.body !== undefined) {
    secrets.push(...findSecrets(input.body));
  }
  if (input.query !== undefined) {
    secrets.push(...findSecrets(input.query));
  }
  return secrets;
}

function textResult(data: Json): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[]): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redactSecrets(message, secrets);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

/** Build the hardened MCP tool catalogue bound to a client. */
export function createSecureMcpTools(client: SecureComputeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema: z.ZodTypeAny = buildInputSchema(endpoint.path, endpoint.method);
    return {
      name: toolName(endpoint.operationId),
      description: toolDescription(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          const reason = parsed.error.issues.map((issue) => issue.message).join("; ");
          return errorResult(new Error(reason), []);
        }
        const value = parsed.data as ParsedToolInput;
        const secrets = collectSecrets(client, value);
        const operationInput: OperationInput = {};
        if (value.path) operationInput.path = value.path;
        if (value.query) operationInput.query = { "api-version": DEFAULT_API_VERSION, ...value.query };
        if (value.body !== undefined) operationInput.body = value.body;
        const options: RequestOptions = value.signal ? { signal: value.signal } : {};
        try {
          const data = await client.call(endpoint.operationId as OperationId, operationInput, options);
          return textResult(data);
        } catch (error) {
          return errorResult(error, secrets);
        }
      },
    };
  });
}

/** Build a hardened semantic MCP server over a client. */
export function createSecureMcpServer(client: SecureComputeClient): McpServer {
  const tools = createSecureMcpTools(client);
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

/** Tool catalogue of the hardened default server (100% of OpenAPI operations). */
export const SECURE_MCP_TOOLS: readonly McpTool[] = createSecureMcpTools(new SecureComputeClient());

/** Hardened default MCP server instance. */
export const SECURE_MCP_SERVER: McpServer = createSecureMcpServer(new SecureComputeClient());

/** Names of the hardened tools, aligned with the baseline catalogue. */
export const SECURE_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);
