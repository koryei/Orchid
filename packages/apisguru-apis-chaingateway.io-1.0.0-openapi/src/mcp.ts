import { z } from "zod";
import {
  ChainGatewayClient,
  ENDPOINTS,
  type ClientOptions,
  type EndpointRow,
  type RequestOptions,
} from "./client.js";

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

export function toolName(method: string, path: string, operationId: string): string {
  const slug = path
    .replace(/[{}]/g, "")
    .split("/")
    .filter(Boolean)
    .map((part) => part.replace(/[^a-zA-Z0-9]+/g, "_"))
    .join("_");
  const id = operationId.replace(/[^a-zA-Z0-9]+/g, "_");
  return `${method.toLowerCase()}_${slug}_${id}`.slice(0, 120);
}

/** Zod input schema generated from a row's path parameters plus the shared request fields. */
export function schemaForRow(row: EndpointRow): z.ZodType<RequestOptions> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z
      .union([z.string(), z.number()])
      .describe(`Path parameter "${name}" for ${row[0]} ${row[1]}`);
  }
  return z
    .object({
      params: z
        .record(z.string(), z.union([z.string(), z.number()]))
        .optional()
        .describe(
          Object.keys(shape).length > 0
            ? `Path parameters (required: ${pathParamNames(row[1]).join(", ")}).`
            : "No path parameters are required for this endpoint."
        ),
      query: z
        .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
        .optional()
        .describe("Query string parameters sent with the request."),
      body: z.unknown().optional().describe("JSON request body."),
      text: z.string().optional().describe("Plain text request body."),
      headers: z.record(z.string(), z.string()).optional().describe("Extra request headers."),
    })
    .strict()
    .superRefine((value, ctx) => {
      for (const name of pathParamNames(row[1])) {
        if (value.params?.[name] === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["params", name],
            message: `Missing path parameter: ${name}`,
          });
        }
      }
    });
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<RequestOptions>;
  readonly handler: (input: RequestOptions) => Promise<unknown>;
}

export function createTool(row: EndpointRow, options: ClientOptions = {}): McpTool {
  const [method, path, operationId] = row;
  return {
    name: toolName(method, path, operationId),
    description: `${method} ${path} (${operationId}) on the Chaingateway.io V2 blockchain API.`,
    method,
    path,
    operationId,
    inputSchema: schemaForRow(row),
    handler: async (input: RequestOptions): Promise<unknown> => {
      const parsed = schemaForRow(row).parse(input);
      const client = new ChainGatewayClient(options);
      return client.request(method, path, parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((row) => createTool(row));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function findToolByEndpoint(method: string, path: string): McpTool | undefined {
  const upper = method.toUpperCase();
  return MCP_TOOLS.find((tool) => tool.method === upper && tool.path === path);
}
