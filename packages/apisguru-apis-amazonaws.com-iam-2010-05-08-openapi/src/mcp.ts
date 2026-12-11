/**
 * Semantic MCP server for AWS Identity and Access Management (2010-05-08).
 *
 * Every OpenAPI operation becomes exactly one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are produced by looping over {@link SDK_ENDPOINTS}, so the tool list can
 * never drift from the SDK surface; the schema of each tool is generated from
 * the route path (IAM actions carry no path parameters) plus a bounded map of
 * query parameters, so no schema is typed out by hand.
 */
import { z } from "zod";
import {
  API_VERSION,
  IamClient,
  SDK_ENDPOINTS,
  actionOf,
  type EndpointSpec,
  type IamResponse,
  type ParamValue,
} from "./client";

/** Maximum number of query parameters accepted by one tool call. */
const MAX_PARAMS = 64;
/** Maximum length of one parameter value. */
const MAX_VALUE_LENGTH = 131_072;

const paramValueSchema = z
  .union([z.string().max(MAX_VALUE_LENGTH), z.number(), z.boolean()])
  .describe("Scalar parameter value.");

const paramsSchema = z
  .record(
    z.string().min(1).max(256),
    z.union([paramValueSchema, z.array(paramValueSchema).max(1000)])
  )
  .describe(
    "Action parameters of the IAM operation, e.g. {\"UserName\":\"alice\"}. List members may be given as arrays."
  );

/** Input schema shared by every tool: the bounded parameter map. */
export const TOOL_INPUT_SCHEMA = z.object({ params: paramsSchema.optional() });

/** Parsed input of one tool call. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: typeof TOOL_INPUT_SCHEMA;
  readonly handler: (input: unknown, client?: IamClient) => Promise<IamResponse>;
}

/** Short description of one IAM action. */
function describeAction(action: string): string {
  return `AWS IAM ${action} (API ${API_VERSION}): ${action.replace(/([a-z])([A-Z])/g, "$1 $2")} operation.`;
}

/** Converts parsed input into the query map handed to the SDK. */
function toQuery(input: ToolInput): Record<string, ParamValue | readonly ParamValue[]> {
  const out: Record<string, ParamValue | readonly ParamValue[]> = {};
  for (const [key, value] of Object.entries(input.params ?? {})) {
    if (value === undefined) {
      continue;
    }
    out[key] = Array.isArray(value) ? value : value;
  }
  return out;
}

/** Builds the MCP tool for one endpoint. */
function buildTool(endpoint: EndpointSpec): McpTool {
  const action = actionOf(endpoint.path);
  return {
    name: endpoint.operationId,
    description: describeAction(action),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: (input: unknown, client?: IamClient): Promise<IamResponse> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(new Error(`Invalid input for MCP tool: ${endpoint.operationId}`));
      }
      const params = toQuery(parsed.data);
      if (Object.keys(params).length > MAX_PARAMS) {
        return Promise.reject(new Error("Too many parameters for MCP tool"));
      }
      const target = client ?? getSharedClient();
      return target.request(endpoint.method, endpoint.path, { query: params });
    },
  };
}

let sharedClient: IamClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): IamClient {
  if (sharedClient === null) {
    sharedClient = new IamClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(
  name: string,
  input: unknown,
  client?: IamClient
): Promise<IamResponse> {
  const tool = findTool(name);
  if (tool === undefined) {
    return Promise.reject(new Error(`Unknown MCP tool: ${name}`));
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: typeof TOOL_INPUT_SCHEMA }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
