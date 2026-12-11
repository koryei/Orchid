import { z } from "zod";
import { ENDPOINTS } from "./endpoints/index.js";
import type { EndpointRow, ParamSpec } from "./endpoints/index.js";
import {
  type CallInput,
  type ClientOptions,
  type ParamRecord,
  type ParamValue,
  ImageBuilderClient,
} from "./client.js";

export interface McpToolInput {
  readonly params?: Record<string, unknown>;
  readonly body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function fieldSchema(spec: ParamSpec): z.ZodTypeAny {
  const base = z
    .union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))])
    .describe(spec.description);
  return spec.required ? base : base.optional();
}

/** Build a strict Zod schema straight from an endpoint's OpenAPI parameters. */
export function toolSchema(endpoint: EndpointRow): z.ZodType<McpToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const spec of endpoint.params) shape[spec.name] = fieldSchema(spec);
  const params = z.object(shape).strict();
  const input: Record<string, z.ZodTypeAny> = {
    params: endpoint.params.length > 0 ? params : params.optional(),
  };
  if (endpoint.body) input["body"] = z.unknown().optional();
  return z.object(input).strict() as unknown as z.ZodType<McpToolInput>;
}

function toCallInput(endpoint: EndpointRow, parsed: McpToolInput): CallInput {
  const rawParams = parsed.params ?? {};
  const params: Record<string, ParamValue> = {};
  for (const spec of endpoint.params) {
    const value = rawParams[spec.name];
    if (value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[spec.name] = value;
    } else if (Array.isArray(value)) {
      params[spec.name] = value.map((item) => (typeof item === "number" ? item : String(item)));
    } else {
      throw new Error(`unsupported value for parameter "${spec.name}"`);
    }
  }
  const call: { params: ParamRecord; body?: unknown } = { params };
  if (parsed.body !== undefined) call.body = parsed.body;
  return call;
}

export function buildTool(endpoint: EndpointRow, client: ImageBuilderClient): McpTool {
  const inputSchema = toolSchema(endpoint);
  return {
    name: endpoint.operationId,
    title: endpoint.operationId,
    description: `${endpoint.summary} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (input: unknown) => {
      const parsed = inputSchema.parse(input ?? {});
      return client.request(endpoint.operationId, toCallInput(endpoint, parsed));
    },
  };
}

/** Every OpenAPI operation exposed as a semantic MCP tool. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = new ImageBuilderClient(options);
  return ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export function findTool(name: string, tools: readonly McpTool[] = MCP_TOOLS): McpTool | undefined {
  return tools.find((tool) => tool.name === name);
}
