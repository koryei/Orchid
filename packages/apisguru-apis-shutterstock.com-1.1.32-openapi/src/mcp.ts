import { z } from "zod";
import {
  createSdk,
  SDK_ENDPOINTS,
  type ClientConfig,
  type HttpMethod,
  type RequestParams,
  type ShutterstockSdk,
} from "./client";

const primitiveSchema = z.union([z.string(), z.number(), z.boolean()]);

export const queryValueSchema = z.union([primitiveSchema, z.array(primitiveSchema)]);

export const requestParamsSchema = z
  .object({
    path: z.record(z.string(), primitiveSchema).optional(),
    query: z.record(z.string(), queryValueSchema).optional(),
    body: z.unknown().optional(),
    headers: z.record(z.string(), z.string()).optional(),
  })
  .strict();

export type RequestParamsInput = z.infer<typeof requestParamsSchema>;

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<RequestParamsInput>;
  handler: (input: RequestParamsInput) => Promise<{ status: number; data: unknown }>;
}

function pathParamNames(template: string): string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => match[1] as string);
}

function inputSchemaFor(template: string): z.ZodType<RequestParamsInput> {
  const names = pathParamNames(template);
  const shape: Record<string, z.ZodTypeAny> = {};
  if (names.length > 0) {
    shape.path = z.object(
      Object.fromEntries(names.map((name) => [name, primitiveSchema])),
    );
  } else {
    shape.path = z.record(z.string(), primitiveSchema).optional();
  }
  shape.query = z.record(z.string(), queryValueSchema).optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string(), z.string()).optional();
  return requestParamsSchema.extend(shape) as z.ZodType<RequestParamsInput>;
}

export function buildMcpTools(sdk: ShutterstockSdk): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} operation from the Shutterstock API`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: inputSchemaFor(endpoint.path),
    handler: async (input: RequestParamsInput) => {
      const params: RequestParams = input as RequestParams;
      const response = await sdk.client.request(endpoint.method, endpoint.path, params);
      return { status: response.status, data: response.data };
    },
  }));
}

export const MCP_TOOLS: McpTool[] = buildMcpTools(createSdk());

export function findMcpTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function createMcpServer(config: ClientConfig = {}): { tools: McpTool[]; sdk: ShutterstockSdk } {
  const sdk = createSdk(config);
  return { tools: buildMcpTools(sdk), sdk };
}

export const TOOL_SCHEMAS: Record<string, z.ZodType<RequestParamsInput>> = Object.fromEntries(
  MCP_TOOLS.map((tool) => [tool.name, tool.inputSchema]),
);
