import { z } from "zod";
import {
  ENDPOINTS,
  OrchidClient,
  createClient,
  pathParamsOf,
  type ApiResponse,
  type ClientConfig,
  type Endpoint,
  type HttpMethod,
  type RequestOptions,
} from "./client";

export type ZodShape = Record<string, z.ZodTypeAny>;

export interface McpToolResult {
  readonly content: ReadonlyArray<{ readonly type: "text"; readonly text: string }>;
  readonly isError?: boolean;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodObject<ZodShape>;
  readonly handler: (input: z.infer<z.ZodObject<ZodShape>>) => Promise<McpToolResult>;
}

function schemaForPath(path: string): z.ZodObject<ZodShape> {
  const shape: ZodShape = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z.record(z.union([z.string(), z.number(), z.boolean()])).optional().describe("Query string parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  shape.headers = z.record(z.string()).optional().describe("Extra request headers");
  return z.object(shape);
}

export function createMcpTools(client: OrchidClient = createClient()): McpTool[] {
  return ENDPOINTS.map((endpoint: Endpoint) => {
    const inputSchema = schemaForPath(endpoint.path);
    return {
      name: endpoint.operationId,
      description: `${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: z.infer<z.ZodObject<ZodShape>>): Promise<McpToolResult> => {
        const parsed = inputSchema.parse(input);
        const pathParams: Record<string, string> = {};
        for (const name of pathParamsOf(endpoint.path)) {
          const value = parsed[name];
          if (typeof value === "string") pathParams[name] = value;
        }
        const options: RequestOptions = {
          pathParams,
          query: parsed.query as RequestOptions["query"],
          body: parsed.body,
          headers: parsed.headers as Record<string, string> | undefined,
        };
        try {
          const response: ApiResponse<unknown> = await client.request(endpoint.method, endpoint.path, options);
          return {
            content: [{ type: "text", text: JSON.stringify({ status: response.status, data: response.data ?? null }) }],
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return { content: [{ type: "text", text: JSON.stringify({ error: message }) }], isError: true };
        }
      },
    };
  });
}

export const MCP_TOOLS: ReadonlyArray<McpTool> = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function createMcpServer(config: ClientConfig = {}): { tools: McpTool[]; call: (name: string, input: unknown) => Promise<McpToolResult> } {
  const client = createClient(config);
  const tools = createMcpTools(client);
  return {
    tools,
    call: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) throw new Error(`unknown tool: ${name}`);
      return tool.handler(input as z.infer<z.ZodObject<ZodShape>>);
    },
  };
}
