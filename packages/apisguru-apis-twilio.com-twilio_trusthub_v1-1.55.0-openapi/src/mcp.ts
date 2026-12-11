/**
 * Semantic MCP server for the Twilio Trusthub v1 REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TrusthubClient}. The
 * registry is generated from {@link ENDPOINT_ROWS}, so path parameter schemas
 * come straight from each row's path template.
 */
import { z } from "zod";
import {
  ENDPOINT_ROWS,
  TrusthubClient,
  pathParamNames,
  type ClientConfig,
  type FormValue,
  type JsonValue,
  type RequestOptions,
} from "./client.js";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const pageShape = {
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  pageToken: z.string().optional().describe("The page token, provided by the API."),
};

const listFilterShape = {
  status: z.string().optional().describe("Only return resources with the given verification status."),
  friendlyName: z.string().optional().describe("The string that you assigned to describe the resource."),
  policySid: z.string().optional().describe("The unique string of a policy associated with the resource."),
  channelEndpointSid: z.string().optional().describe("The SID of a channel endpoint."),
  channelEndpointSids: z.string().optional().describe("Comma separated list of channel endpoint SIDs."),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrusthubClient;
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

/** Camel case SDK parameter name to the wire name used by the API. */
function wireName(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** Lower camel case tool input name of a path parameter. */
function paramKey(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function schemaFor(path: string, kind: "list" | "body" | undefined): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[paramKey(name)] = z.string().min(1).describe(`The ${name} path parameter.`);
  }
  if (kind === "list") return z.object({ ...shape, ...listFilterShape, ...pageShape }).strict();
  if (kind === "body") return z.object(shape).catchall(jsonValueSchema);
  return z.object(shape).strict();
}

/** Build the request options of one row from the parsed tool input. */
function optionsFor(
  kind: "list" | "body" | undefined,
  rest: ReadonlyArray<readonly [string, unknown]>
): RequestOptions {
  if (kind === "list") {
    const query: Record<string, string> = {};
    for (const [key, value] of rest) query[wireName(key)] = String(value);
    return { query };
  }
  if (kind === "body") {
    const form: Record<string, FormValue> = {};
    for (const [key, value] of rest) form[wireName(key)] = value as FormValue;
    return { form };
  }
  return {};
}

/** Every OpenAPI operation as one MCP tool with a real handler. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_ROWS.map(([method, path, operationId, kind]) => {
  const names = pathParamNames(path).map(paramKey);
  const inputSchema = schemaFor(path, kind);
  return {
    name: `trusthub_${operationId}`,
    description: `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown, context: McpToolContext): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of names) pathParams[wireName(name)] = String(parsed[name]);
      const rest = Object.entries(parsed).filter(([key]) => !names.includes(key));
      return context.client.request(method, path, pathParams, optionsFor(kind, rest));
    },
  };
});

/** Create a tool context backed by a fresh {@link TrusthubClient}. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TrusthubClient(config) };
}

/** Invoke a registered MCP tool by name. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** List the registered tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
