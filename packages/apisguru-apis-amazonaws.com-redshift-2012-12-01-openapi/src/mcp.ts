/**
 * Semantic MCP server for the Amazon Redshift API (2012-12-01).
 *
 * Every MCP tool mirrors one OpenAPI operation. Tools are keyed by
 * `(method, path)` so the server covers 100% of the `/#Action=<Name>` GET and
 * POST endpoints exposed by the SDK client.
 */
import { z } from "zod";
import {
  RedshiftClient,
  REDSHIFT_ACTIONS,
  actionPath,
  type RedshiftActionResult,
  type RedshiftClientConfig,
} from "./client.ts";

/** Scalar value accepted by the Redshift query protocol. */
export const ScalarSchema = z.union([z.string(), z.number(), z.boolean()]);

/** A parameter value: scalar or list of scalars. */
export const ParamValueSchema = z.union([ScalarSchema, z.array(ScalarSchema)]);

/** Free-form action parameters keyed by their Redshift API name. */
export const ParamsSchema = z
  .record(z.string(), ParamValueSchema)
  .describe("Redshift API action parameters, keyed by their documented name.");

/** Input schema shared by every Redshift MCP tool. */
export const RedshiftToolInputSchema = z.object({
  params: ParamsSchema.optional().describe("Action parameters sent in the query string or form body."),
  query: ParamsSchema.optional().describe("Additional query string parameters, such as pagination markers."),
  headers: z.record(z.string(), z.string()).optional().describe("Extra HTTP headers for this call."),
});

export type RedshiftToolInput = z.infer<typeof RedshiftToolInputSchema>;

export interface McpToolResult {
  readonly method: string;
  readonly path: string;
  readonly action: string;
  readonly status: number;
  readonly contentType: string;
  readonly body: string;
  readonly json: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: typeof RedshiftToolInputSchema;
  readonly handler: (input: RedshiftToolInput) => Promise<McpToolResult>;
}

/** Human readable summary of an action name, e.g. `CreateCluster` -> `Create Cluster`. */
export function humanizeAction(action: string): string {
  return action.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
}

function toResult(
  action: string,
  method: string,
  result: RedshiftActionResult
): McpToolResult {
  return {
    method,
    path: actionPath(action),
    action,
    status: result.status,
    contentType: result.contentType,
    body: result.text,
    json: result.json,
  };
}

/** Builds the MCP tool list for a given client. */
export function createMcpTools(client: RedshiftClient): McpTool[] {
  const tools: McpTool[] = [];
  for (const action of REDSHIFT_ACTIONS) {
    for (const method of ["GET", "POST"] as const) {
      const lower = method === "GET" ? "get" : "post";
      tools.push({
        name: `redshift_${lower}_${action}`,
        title: `${method} ${action}`,
        description: `${humanizeAction(action)} (${method} ${actionPath(action)}).`,
        method,
        path: actionPath(action),
        operationId: `${method}_${action}`,
        inputSchema: RedshiftToolInputSchema,
        handler: async (input: RedshiftToolInput): Promise<McpToolResult> => {
          const parsed = RedshiftToolInputSchema.parse(input);
          const result = await client.call(method, action, {
            params: parsed.params,
            query: parsed.query,
            headers: parsed.headers,
          });
          return toResult(action, method, result);
        },
      });
    }
  }
  return tools;
}

export interface McpServer {
  readonly tools: McpTool[];
  readonly client: RedshiftClient;
  readonly listTools: () => McpTool[];
  readonly callTool: (name: string, input: RedshiftToolInput) => Promise<McpToolResult>;
}

/** Creates a semantic MCP server bound to a Redshift client. */
export function createMcpServer(config: RedshiftClientConfig): McpServer {
  const client = new RedshiftClient(config);
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    client,
    tools,
    listTools: () => tools,
    callTool: async (name: string, input: RedshiftToolInput): Promise<McpToolResult> => {
      const tool = byName.get(name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(input);
    },
  };
}

const defaultServer = createMcpServer({ baseUrl: "https://redshift.us-east-1.amazonaws.com" });

/** Every MCP tool exposed by the default Redshift server (100% endpoint parity). */
export const MCP_TOOLS: McpTool[] = defaultServer.tools;

export const MCP_SERVER: McpServer = defaultServer;

/** MCP tool manifest as serializable metadata. */
export function listMcpToolManifest(): Array<{ name: string; method: string; path: string; operationId: string; description: string }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    description: tool.description,
  }));
}
