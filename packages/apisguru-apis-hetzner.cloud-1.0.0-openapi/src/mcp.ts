import { z } from "zod";
import {
  HetznerCloudClient,
  ENDPOINTS,
  type ClientOptions,
  type EndpointDetail,
  type EndpointParam,
  type QueryValue,
} from "./client.js";

export interface McpToolInput {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

function paramSchema(param: EndpointParam): z.ZodType<unknown> {
  let schema: z.ZodType<unknown>;
  if (param.location === "path") {
    schema = z.union([z.string(), z.number()]);
  } else if (param.type === "number") {
    schema = z.number();
  } else if (param.type === "boolean") {
    schema = z.boolean();
  } else {
    schema = z.string();
  }
  if (!param.required) {
    schema = schema.optional();
  }
  return schema.describe(`${param.location} parameter \`${param.name}\``);
}

function buildSchema(endpoint: EndpointDetail): z.ZodType<McpToolInput> {
  const pathShape: Record<string, z.ZodType<unknown>> = {};
  const queryShape: Record<string, z.ZodType<unknown>> = {};
  for (const param of endpoint.params) {
    if (param.location === "path") pathShape[param.name] = paramSchema(param);
    else queryShape[param.name] = paramSchema(param);
  }
  const shape: Record<string, z.ZodType<unknown>> = {};
  if (Object.keys(pathShape).length > 0) {
    const requiredNames = endpoint.params
      .filter((p) => p.location === "path" && p.required)
      .map((p) => p.name);
    let pathSchema: z.ZodType<Record<string, unknown>> = z.object(pathShape);
    if (requiredNames.length > 0) {
      pathSchema = pathSchema.refine(
        (value) => requiredNames.every((name) => value[name] !== undefined),
        { message: `required path parameters: ${requiredNames.join(", ")}` }
      );
    }
    shape.pathParams = pathSchema.optional().default({});
  }
  if (Object.keys(queryShape).length > 0) {
    shape.query = z.object(queryShape).optional().default({});
  }
  if (endpoint.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape) as unknown as z.ZodType<McpToolInput>;
}

function toolName(endpoint: EndpointDetail): string {
  return endpoint.operationId.replace(/_+/g, "_").toLowerCase();
}

function describe(endpoint: EndpointDetail): string {
  const params = endpoint.params.map((p) => `${p.name} (${p.location}${p.required ? ", required" : ""})`);
  const suffix = params.length > 0 ? ` Parameters: ${params.join(", ")}.` : "";
  return `Hetzner Cloud API ${endpoint.method} ${endpoint.path}.${suffix}${
    endpoint.hasBody ? " Accepts a JSON request body." : ""
  }`;
}

export function createTool(endpoint: EndpointDetail, options: ClientOptions = {}): McpTool {
  const inputSchema = buildSchema(endpoint);
  return {
    name: toolName(endpoint),
    description: describe(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: McpToolInput): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      const client = new HetznerCloudClient(options);
      return client.request(endpoint.method, endpoint.path, {
        pathParams: parsed.pathParams,
        query: parsed.query,
        body: parsed.body,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((endpoint) => createTool(endpoint));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
