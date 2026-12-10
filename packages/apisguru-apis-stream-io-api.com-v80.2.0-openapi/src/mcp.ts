import { z } from "zod";
import {
  SDK_ENDPOINTS,
  StreamChatClient,
  type CallResult,
  type ClientOptions,
  type PathParams,
  type SdkEndpoint,
} from "./client.js";

const ScalarValue = z.union([z.string(), z.number(), z.boolean()]);

const QueryRecord = z
  .record(z.string(), ScalarValue)
  .optional()
  .describe("Query string parameters sent with the request.");

const BodyField = z
  .unknown()
  .optional()
  .describe("JSON request body payload, when the endpoint accepts one.");

export const ToolInput = z
  .object({
    pathParams: z
      .record(z.string(), ScalarValue)
      .optional()
      .describe("Values substituted into `{placeholders}` of the endpoint path."),
    query: QueryRecord,
    body: BodyField,
  })
  .strict();

export type ToolInput = z.infer<typeof ToolInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: ToolInput) => Promise<CallResult>;
}

function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

function buildInputSchema(pathTemplate: string): z.ZodType<ToolInput> {
  const names = pathParamNames(pathTemplate);
  if (names.length === 0) {
    return ToolInput;
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\`.`);
  }
  return z
    .object({
      pathParams: z.object(shape).strict().describe("Required path parameters for this endpoint."),
      query: QueryRecord,
      body: BodyField,
    })
    .strict();
}

function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function uniqueName(base: string, taken: Set<string>): string {
  const root = base.length > 0 ? base : "tool";
  let candidate = root;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${root}_${suffix}`;
    suffix++;
  }
  taken.add(candidate);
  return candidate;
}

export function createTool(endpoint: SdkEndpoint, options: ClientOptions = {}): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toToolName(endpoint.operationId),
    description: `Calls ${endpoint.operationId}: ${endpoint.method} ${endpoint.path} on the Stream Chat API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: ToolInput): Promise<CallResult> => {
      const parsed = inputSchema.parse(input);
      const pathParams: PathParams = {};
      for (const [key, value] of Object.entries(parsed.pathParams ?? {})) {
        pathParams[key] = String(value);
      }
      const client = new StreamChatClient(options);
      return client.call<CallResult>(endpoint.method, endpoint.path, {
        pathParams,
        query: parsed.query,
        body: parsed.body,
      });
    },
  };
}

function buildTools(options: ClientOptions): McpTool[] {
  const taken = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const tool = createTool(endpoint, options);
    const name = uniqueName(tool.name, taken);
    return name === tool.name ? tool : { ...tool, name };
  });
}

export const MCP_TOOLS: readonly McpTool[] = buildTools({});

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function findToolByEndpoint(method: string, path: string): McpTool | undefined {
  const normalized = method.toUpperCase();
  return MCP_TOOLS.find((tool) => tool.method === normalized && tool.path === path);
}
