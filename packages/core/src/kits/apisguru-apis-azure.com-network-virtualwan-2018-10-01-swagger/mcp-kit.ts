/**
 * Shared MCP catalogue of the Azure VirtualWAN API: one semantic tool per
 * endpoint-table row, with a Zod input schema generated from the row's path
 * placeholders and a handler wired to the matching SDK method.
 */
import { z } from "zod";
import { pathParamNames } from "../../consumption-kit";
import { ROUTES } from "./routes";
import { bodySchema, toolInputSchema } from "./params";
import { methodName, type OperationMethod, type OperationMethods } from "./client-kit";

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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Name of the generated MCP server. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger";

/** Version of the generated MCP server. */
export const SERVER_VERSION = "0.0.1";

/** `P2sVpnGateways_List` becomes `p2s_vpn_gateways_list`, the tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Serializes one handler result into an MCP text block. */
export function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

/** Turns a thrown error into an MCP error result. */
export function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/**
 * Builds one MCP tool per route, bound to the matching method of `surface`.
 * The input schema is derived from the path template, so no schema is typed by
 * hand and no operation can be forgotten.
 */
export function buildTools(
  surface: OperationMethods,
  summaries: Readonly<Record<string, string>>
): readonly McpTool[] {
  const methods = surface as unknown as Record<string, OperationMethod>;
  return ROUTES.map((route) => {
    const [method = "", path = "", operationId = ""] = route.split("|");
    const inputSchema = toolInputSchema(pathParamNames(path), bodySchema(method, operationId));
    const call = methods[methodName(operationId)];
    return {
      name: toolName(operationId),
      description: summaries[operationId] ?? `${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const params: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(values)) {
          if (key !== "body") {
            params[key] = value;
          }
        }
        if (call === undefined) {
          return errorResult(new Error(`No SDK method for ${operationId}`));
        }
        try {
          const result = values.body === undefined ? await call(params) : await call(params, values.body);
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Builds the semantic MCP server over an SDK surface. */
export function buildServer(
  surface: OperationMethods,
  summaries: Readonly<Record<string, string>>
): McpServer {
  const tools = buildTools(surface, summaries);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}
