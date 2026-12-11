import { z } from "zod";
import type { McpTool, McpToolResult } from "./mcp";
import { errorResult, textResult } from "./mcp";
import type { EndpointSpec } from "./index";
import { humanize, pathParamNames, toolName } from "./endpoint-table";

/** True for plain JSON objects (not arrays, not null). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const queryEntrySchema = z.union([z.union([scalarSchema, z.null()]), z.array(scalarSchema)]);

/** Strict Zod schema for one endpoint: path params plus optional query/body/headers. */
export function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter {${name}}`);
  }
  shape["query"] = z
    .record(queryEntrySchema)
    .optional()
    .describe("Query string parameters (array values are repeated)");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  shape["headers"] = z
    .record(z.string())
    .optional()
    .describe("Additional request headers for this call");
  return z.object(shape).strict();
}

/** Extracts the string/number path parameters named by the template. */
export function toPathParams(
  value: unknown,
  names: readonly string[]
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const name of names) {
    const entry = value[name];
    if (typeof entry === "string" || typeof entry === "number") {
      out[name] = entry;
    }
  }
  return out;
}

/** Normalises an untrusted query object into scalars and scalar arrays. */
export function toQueryParams(
  value: unknown
): Record<string, string | number | boolean | null | readonly (string | number | boolean)[]> {
  const out: Record<
    string,
    string | number | boolean | null | readonly (string | number | boolean)[]
  > = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    } else if (entry === null) {
      out[key] = null;
    } else if (Array.isArray(entry)) {
      const items: (string | number | boolean)[] = [];
      for (const item of entry) {
        if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
          items.push(item);
        }
      }
      out[key] = items;
    }
  }
  return out;
}

/** Keeps only string-valued headers from an untrusted object. */
export function toHeaders(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      out[key] = entry;
    }
  }
  return out;
}

/** The callable subset of a generated SDK client used by MCP tool handlers. */
export interface OperationCaller {
  call<T = unknown>(
    operationId: string,
    options?: {
      path?: Record<string, string | number>;
      query?: Record<string, unknown>;
      body?: unknown;
      headers?: Record<string, string>;
    }
  ): Promise<T>;
}

/** Builds the MCP tool for a single OpenAPI operation, bound to a client. */
export function createEndpointTool(client: OperationCaller, endpoint: EndpointSpec): McpTool {
  const names = pathParamNames(endpoint.path);
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input === undefined ? {} : input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(endpoint.operationId, {
          path: toPathParams(input, names),
          query: toQueryParams(isRecord(input) ? input["query"] : undefined),
          headers: toHeaders(isRecord(input) ? input["headers"] : undefined),
          body: isRecord(input) ? input["body"] : undefined,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the MCP tool catalogue for every endpoint of a manifest. */
export function createEndpointTools(
  client: OperationCaller,
  endpoints: readonly EndpointSpec[]
): readonly McpTool[] {
  return endpoints.map((endpoint) => createEndpointTool(client, endpoint));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export function endpointToolCatalogue(
  endpoints: readonly EndpointSpec[]
): readonly McpTool[] {
  const tools = new Map<string, McpTool>();
  for (const endpoint of endpoints) {
    tools.set(endpoint.operationId, createEndpointTool(lazyClient(endpoint), endpoint));
  }
  return [...tools.values()];
}

function lazyClient(endpoint: EndpointSpec): OperationCaller {
  return {
    call: async <T = unknown>(operationId: string): Promise<T> => {
      throw new Error(`No client bound for ${operationId} (${endpoint.method} ${endpoint.path})`);
    },
  };
}
