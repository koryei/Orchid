/**
 * Generic MCP tool catalogue for an ARM SDK: one strict, bounded Zod schema
 * and one executable handler per operation of the SDK endpoint manifest.
 */
import { z } from "zod";
import { ApiError, ArmClient } from "./arm-client";
import {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_SEGMENT_LENGTH,
  hasUnsafeKey,
  jsonDepth,
  jsonNodes,
  redactSecrets,
  sanitizeJsonValue,
} from "./guards";
import type { EndpointSpec, HttpMethod, JsonObject, QueryValue } from "./types";

/** Text content block returned by an MCP tool handler. */
export type McpTextContent = { readonly type: "text"; readonly text: string };

/** Result envelope returned by an MCP tool handler. */
export type McpToolResult = { readonly content: readonly McpTextContent[]; readonly isError?: boolean };

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
};

/** Semantic MCP server exposing every operation of an ARM API. */
export type McpServer = {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
};

/** Longest accepted free-form MCP string argument. */
export const MAX_INPUT_STRING = 512;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const noControlChars = (value: string): boolean => !CONTROL_CHARS.test(value);

/** Bounded, control-character-free string schema (ReDoS-safe by construction). */
export const safeString = z
  .string()
  .min(1)
  .max(MAX_INPUT_STRING)
  .refine(noControlChars, { message: "control characters are not allowed" });

/** Bounded path segment schema. */
const pathSegment = z
  .string()
  .min(1)
  .max(MAX_SEGMENT_LENGTH)
  .refine(noControlChars, { message: "control characters are not allowed" });

const top = z.number().int().min(1).max(1000);
const bodySchema = z.record(z.unknown());

function scanStrings(value: unknown, visit: (text: string) => boolean): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === "string") {
      if (!visit(node)) {
        return false;
      }
    } else if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push(entry);
      }
    } else if (node !== null && typeof node === "object") {
      for (const entry of Object.values(node as Record<string, unknown>)) {
        stack.push(entry);
      }
    }
  }
  return true;
}

/** Zod refinement rejecting prototype pollution, oversized and deeply nested inputs. */
function boundedJson(value: unknown, ctx: z.RefinementCtx): void {
  if (hasUnsafeKey(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "prototype-polluting key rejected" });
  }
  if (jsonDepth(value) > MAX_BODY_DEPTH) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `nesting deeper than ${MAX_BODY_DEPTH} rejected` });
  }
  if (jsonNodes(value, MAX_BODY_NODES) > MAX_BODY_NODES) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `more than ${MAX_BODY_NODES} nodes rejected` });
  }
  const stringsOk = scanStrings(value, (text) => text.length <= MAX_INPUT_STRING * 4 && noControlChars(text));
  if (!stringsOk) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "oversized or control-character string rejected" });
  }
}

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Build a strict, bounded Zod schema for one operation. */
function operationSchema(path: string, method: HttpMethod): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of placeholders(path)) {
    shape[name] =
      name === "subscriptionId"
        ? pathSegment.optional().describe("Azure subscription id (defaults to the client)")
        : pathSegment.describe(`Path parameter ${name}`);
  }
  if (method === "GET") {
    shape.filter = safeString.optional().describe("OData filter expression ($filter)");
    shape.top = top.optional().describe("Maximum number of results ($top)");
    shape.orderby = safeString.optional().describe("OData ordering expression ($orderby)");
    shape.select = safeString.optional().describe("OData selection expression ($select)");
    shape.expand = safeString.optional().describe("OData expansion expression ($expand)");
  } else if (method !== "DELETE") {
    shape.body = bodySchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict().superRefine(boundedJson);
}

const QUERY_KEYS = new Set(["filter", "top", "orderby", "select", "expand"]);

/** snake_case MCP tool name derived from an OpenAPI operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .replace(/ScaleSetVMs/g, "ScaleSetVms")
    .replace(/VmS/g, "Vms")
    .toLowerCase();
}

/** Human description derived from an operationId (`Resource_Operation`). */
function toolDescription(operationId: string): string {
  const [resource = operationId, action = "Call"] = operationId.split("_");
  const words = action.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${resource} ${words}`.trim();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** Build a fully executable MCP tool from one SDK endpoint. */
function buildTool(name: string, operationId: string, method: string, path: string, client: ArmClient): McpTool {
  const schema = operationSchema(path, method as HttpMethod);
  const required = new Set(placeholders(path));

  return {
    name,
    description: toolDescription(operationId),
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      const query: Record<string, QueryValue> = {};
      for (const [key, value] of Object.entries(values)) {
        if (value === undefined || key === "body") {
          continue;
        }
        if (required.has(key)) {
          pathParams[key] = value as string | number;
        } else if (QUERY_KEYS.has(key)) {
          query[`$${key}`] = value as string | number;
        }
      }
      const rawBody = method === "GET" || method === "DELETE" ? undefined : values.body;
      try {
        const body = rawBody === undefined ? undefined : (sanitizeJsonValue(rawBody) as JsonObject);
        const result = await client.send(method as HttpMethod, path, { pathParams, query, body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ArmClient, endpoints: readonly EndpointSpec[]): readonly McpTool[] {
  return endpoints.map((endpoint) =>
    buildTool(toolName(endpoint.operationId), endpoint.operationId, endpoint.method, endpoint.path, client)
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: ArmClient,
  endpoints: readonly EndpointSpec[],
  name: string,
  version: string
): McpServer {
  const tools = createMcpTools(client, endpoints);
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolNameValue, input) => {
      const tool = tools.find((entry) => entry.name === toolNameValue);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolNameValue}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
