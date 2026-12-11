/**
 * Semantic MCP server for the Azure Resource Management API.
 *
 * Every OpenAPI operation becomes one MCP tool whose strict Zod input schema is
 * generated from the row's path-template parameters.
 */
import { z } from "zod";
import { ENDPOINT_TABLE, pathParams } from "./endpoints/index";
import type { Row } from "./endpoints/types";
import { OrchidClient, type CallArgs, type ClientOptions } from "./client";

/** One MCP tool: name, HTTP binding, Zod input schema and executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<CallArgs>;
  readonly handler: (input: CallArgs, client?: OrchidClient) => Promise<unknown>;
}

const SHAPE: Record<string, z.ZodTypeAny> = {
  subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  deploymentName: z.string().min(1).describe("The name of the deployment."),
  operationId: z.string().min(1).describe("The ID of the deployment operation."),
  resourceProviderNamespace: z.string().min(1).describe("The namespace of the resource provider."),
  sourceResourceGroupName: z.string().min(1).describe("The resource group containing the resources."),
  tagName: z.string().min(1).describe("The name of the tag."),
  tagValue: z.string().min(1).describe("The value of the tag."),
  resourceId: z.string().min(1).describe("The fully qualified ID of the resource."),
  parentResourcePath: z.string().describe("The parent resource identity."),
  resourceType: z.string().describe("The resource type."),
  resourceName: z.string().min(1).describe("The name of the resource."),
};

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
  .optional()
  .describe("Query-string parameters such as $filter, $top or api-version.");

const bodySchema = z.unknown().optional().describe("JSON request body for operations that accept one.");

function pathField(name: string): z.ZodTypeAny {
  return SHAPE[name] ?? z.string().min(1).describe(`Path parameter ${name}.`);
}

/** Build the strict Zod input schema for one endpoint row. */
export function schemaFor(path: string): z.ZodType<CallArgs> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = pathField(name);
  }
  shape["query"] = querySchema;
  shape["body"] = bodySchema;
  return z.object(shape).strict() as unknown as z.ZodType<CallArgs>;
}

function pathFrom(input: Record<string, unknown>, path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of pathParams(path)) {
    const value = input[name];
    if (value !== undefined && value !== null) {
      out[name] = String(value);
    }
  }
  return out;
}

function toTool([method, path, operationId]: Row): McpTool {
  const schema = schemaFor(path);
  return {
    name: operationId,
    description: `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: CallArgs, client?: OrchidClient): Promise<unknown> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`Invalid input for ${operationId}: ${parsed.error.issues.map((i) => i.message).join(", ")}`);
      }
      const args: CallArgs = {
        path: pathFrom(parsed.data as Record<string, unknown>, path),
        query: parsed.data.query,
        body: parsed.data.body,
      };
      const active = client ?? new OrchidClient();
      return active.callEndpoint(method, path, args);
    },
  };
}

/** 100% of the OpenAPI operations, as MCP tools. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_TABLE.map(toTool);

/** Look up a tool by operationId. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Minimal MCP-style server dispatching `tools/call` requests to handlers. */
export class OrchidMcpServer {
  private readonly client: OrchidClient;

  constructor(options: ClientOptions = {}) {
    this.client = new OrchidClient(options);
  }

  /** Advertised tool catalogue (`tools/list`). */
  listTools(): Array<{ name: string; description: string; inputSchema: z.ZodType<CallArgs> }> {
    return MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));
  }

  /** Dispatch one `tools/call` request. */
  async callTool(request: { name: string; arguments?: unknown }): Promise<unknown> {
    const tool = getTool(request.name);
    if (tool === undefined) {
      throw new Error(`Unknown tool: ${request.name}`);
    }
    const args = request.arguments === undefined ? {} : request.arguments;
    return tool.handler(args as CallArgs, this.client);
  }
}
