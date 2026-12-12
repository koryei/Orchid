/**
 * Tool catalogue and server object of the Authorized Buyers Marketplace MCP
 * server: naming, dispatch plans, result envelopes and the handler loop that
 * binds one endpoint row to one SDK call.
 */
import type { z } from "zod";
import { OP_PREFIX, type AuthorizedBuyersMarketplaceClient, type EndpointRow } from "./client";
import { ApiError, redactSecrets } from "./http";
import { pathKeys } from "./url";
import type { QueryParams } from "./client";
import {
  assertInputBudget,
  SERVER_NAME,
  SERVER_VERSION,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp";
import { toolSchema } from "./schemas";

/** Successful tool result carrying the payload as redacted text. */
export function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

/** Status carried by an error that has one, else zero. */
function statusOf(error: unknown): number {
  return error instanceof ApiError ? error.status : 0;
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = statusOf(error);
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

/** `auctionPackages.subscribeClients` -> `buyers_auction_packages_subscribe_clients`. */
function toolName(suffix: string): string {
  return `buyers_${suffix.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/\./g, "_").toLowerCase()}`;
}

/** `proposals.deals.patch` -> `Proposals deals patch`. */
function describeSuffix(suffix: string): string {
  const words = suffix.replace(/\./g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Precomputed dispatch plan of one tool: which input keys are path
 * parameters (so the handler never re-scans the template) and whether the
 * row carries a body.
 */
interface ToolPlan {
  readonly pathKeySet: ReadonlySet<string>;
  readonly hasBody: boolean;
}

function planFor(path: string, method: string): ToolPlan {
  return {
    pathKeySet: new Set(pathKeys(path)),
    hasBody: method !== "GET" && method !== "DELETE",
  };
}

/** Split validated tool input into path parameters, query and body. */
function toolExecute(
  client: AuthorizedBuyersMarketplaceClient,
  row: EndpointRow,
  plan: ToolPlan,
  input: Record<string, unknown>
): Promise<unknown> {
  const pathParams: Record<string, string> = {};
  const query: Record<string, unknown> = {};
  for (const key of Object.keys(input)) {
    const value = input[key];
    if (value === undefined) {
      continue;
    }
    if (plan.pathKeySet.has(key)) {
      pathParams[key] = String(value);
    } else if (key !== "body") {
      query[key] = value;
    }
  }
  return plan.hasBody
    ? client.call(row, pathParams, input.body, query as QueryParams)
    : client.call(row, pathParams, query as QueryParams);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: AuthorizedBuyersMarketplaceClient,
  rows: readonly EndpointRow[]
): readonly McpTool[] {
  return rows.map((row) => {
    const [method, path, suffix] = row;
    const inputSchema = toolSchema(row);
    const plan = planFor(path, method);
    return {
      name: toolName(suffix),
      description: `${describeSuffix(suffix)} (${method} ${path}).`,
      method,
      path,
      operationId: OP_PREFIX + suffix,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertInputBudget(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue: z.ZodIssue) => issue.message).join("; ")));
        }
        try {
          return textResult(await toolExecute(client, row, plan, parsed.data as Record<string, unknown>));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: AuthorizedBuyersMarketplaceClient,
  rows: readonly EndpointRow[]
): McpServer {
  const tools = createMcpTools(client, rows);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
