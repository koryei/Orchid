/**
 * Semantic MCP server for the Rat Genome Database (RGD) REST API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link RgdClient}.
 */
import { z } from "zod";
import {
  ALL_OPERATIONS,
  RgdClient,
  pathParamNames,
  type ClientConfig,
  type OperationSpec,
} from "./client.js";

const paramValue = z.union([z.string(), z.number(), z.boolean()]);

const paramsSchema: z.ZodType<{ [key: string]: string | number | boolean }> = z.record(paramValue);

const jsonBody = z
  .unknown()
  .describe("JSON request body forwarded verbatim to the RGD endpoint.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RgdClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** Human readable summary for an operation, derived from its id and path. */
function describeOperation(spec: OperationSpec): string {
  const verb = spec.method === "GET" ? "Read" : spec.method === "POST" ? "Submit" : spec.method;
  const names = pathParamNames(spec.path);
  const params = names.length > 0 ? ` (path parameters: ${names.join(", ")})` : "";
  return `${verb} ${spec.path} via RGD operation ${spec.operationId}${params}.`;
}

/** Builds the strict Zod schema for one operation. */
function schemaFor(spec: OperationSpec): z.ZodTypeAny {
  const pathInts = spec.ints?.split(",") ?? [];
  const shape: { [key: string]: z.ZodTypeAny } = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = pathInts.includes(name)
      ? z.number().int().describe(`Integer path parameter ${name}.`)
      : z.string().min(1).describe(`Path parameter ${name}.`);
  }
  shape.query = paramsSchema.optional().describe("Optional query string parameters.");
  shape.headers = z.record(z.string()).optional().describe("Optional extra request headers.");
  if (spec.body) {
    shape.body = jsonBody.optional();
  }
  return z.object(shape).strict();
}

/** Creates the MCP tool for one operation. */
export function defineTool(spec: OperationSpec): McpTool {
  const inputSchema = schemaFor(spec);
  const pathNames = pathParamNames(spec.path);
  return {
    name: `rgd_${spec.operationId}`,
    description: describeOperation(spec),
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input, context) => {
      const parsed = inputSchema.parse(input) as {
        query?: { [key: string]: string | number | boolean };
        headers?: { [key: string]: string };
        body?: unknown;
        [key: string]: unknown;
      };
      const params: { [key: string]: string | number | boolean } = {};
      for (const name of pathNames) {
        const value = parsed[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          params[name] = value;
        }
      }
      return context.client.request(spec.method, spec.path, {
        params,
        query: parsed.query,
        headers: parsed.headers,
        body: parsed.body,
      });
    },
  };
}

/** One MCP tool per OpenAPI operation, covering 100% of the RGD surface. */
export const MCP_TOOLS: readonly McpTool[] = ALL_OPERATIONS.map(defineTool);

/** Creates the tool execution context. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new RgdClient(config) };
}

/** Invokes a tool by name after validating its input schema. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
