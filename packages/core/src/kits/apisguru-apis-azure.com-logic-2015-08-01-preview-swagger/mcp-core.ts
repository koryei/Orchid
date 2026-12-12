/**
 * Semantic MCP surface of the Azure Logic Apps API: one strict Zod tool per
 * endpoint-table row, each handler dispatched through the SDK client.
 */
import { z } from "zod";
import { toolName } from "./naming";
import { ApiError, type OrchidClient } from "./transport";
import { META, safeNameSchema, type QueryField } from "./meta";
import { ROWS, type Row } from "./endpoints";
import { redactSecrets } from "./hardening";
import type { QueryValue } from "./types";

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

/** Semantic MCP server exposing every operation of the Azure Logic Apps RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-logic-2015-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Path parameter description of one placeholder. */
function pathParam(name: string): z.ZodTypeAny {
  const labels: Readonly<Record<string, string>> = {
    subscriptionId: "The subscription id that uniquely identifies the Microsoft Azure subscription",
    resourceGroupName: "The resource group name that contains the integration account",
    integrationAccountName: "The integration account name",
  };
  const label = labels[name] ?? `The ${name} path parameter`;
  return safeNameSchema(name).describe(label);
}

function textResult(data: unknown): McpToolResult {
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

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(asRecord(parsed.data)));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool from an endpoint row plus its `META` extras. */
function buildTool(client: OrchidClient, row: Row): McpTool {
  const [method, path, operationId] = row;
  const names = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
  const meta = META[operationId] ?? {};
  const query: readonly QueryField[] = meta.query ?? [];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = pathParam(name);
  }
  for (const [field, , schema] of query) {
    shape[field] = schema;
  }
  if (meta.body) {
    shape.body = meta.body;
  }
  const schema = z.object(shape).strict();
  return {
    name: toolName(operationId),
    description: `${operationId.replace(/_/g, " ")} operation of the Azure Logic Apps API.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(schema, input, async (parsed) => {
        const pathParams: Record<string, string> = {};
        for (const name of names) {
          const value = parsed[name];
          if (typeof value === "string") {
            pathParams[name] = value;
          }
        }
        const queryParams: Record<string, QueryValue> = {};
        for (const [field, key] of query) {
          const value = parsed[field];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            queryParams[key] = value;
          }
        }
        return client.call(operationId, { path: pathParams, query: queryParams, body: parsed.body });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((row) => buildTool(client, row));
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
