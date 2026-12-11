import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec, type QueryValue } from "./client";
import {
  FORBIDDEN_KEYS,
  MAX_JSON_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  redactSecrets,
  sanitizePathParam,
} from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-diagnostics-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^{}]+)\}/g;

/** One path parameter, bounded and validated with the SDK's own sanitiser. */
const pathParam = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .superRefine((value, ctx) => {
    try {
      sanitizePathParam("param", value);
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Unsafe path parameter" });
    }
  });

const startTime = z.string().min(1).max(64).optional();
const endTime = z.string().min(1).max(64).optional();
const timeGrain = z
  .string()
  .regex(/^PT[1-9][0-9]{0,4}[SMH]$/)
  .optional()
  .describe("Time grain, e.g. PT1H");

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Azure subscription id (GUID formatted string)",
  resourceGroupName: "Name of the resource group to which the resource belongs",
  siteName: "Site (web app) name",
  slot: "Deployment slot name, e.g. staging",
  name: "App Service Environment name",
  detectorName: "Detector resource name, e.g. runtimeavailability",
  diagnosticCategory: "Diagnostic category, e.g. availability",
  analysisName: "Analysis resource name, e.g. appanalysis",
};

/** Path parameter names of an endpoint template, in order. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

/** `Diagnostics_ListSiteAnalyses` -> `list_site_analyses`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/^Diagnostics_/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

/** Zod schema generated from an endpoint row's path parameters. */
function rowSchema(path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParam.describe(PARAM_DESCRIPTIONS[name] ?? name);
  }
  shape.startTime = startTime;
  shape.endTime = endTime;
  shape.timeGrain = timeGrain;
  return z.object(shape).strict();
}

/** Reject prototype-polluting keys and over-nested inputs before parsing. */
function guardInput(input: unknown): string | null {
  const walk = (value: unknown, depth: number): string | null => {
    if (depth > MAX_JSON_DEPTH) {
      return "Input nested too deeply";
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        const problem = walk(item, depth + 1);
        if (problem !== null) return problem;
      }
      return null;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `Forbidden key: ${key}`;
        }
        const problem = walk(item, depth + 1);
        if (problem !== null) return problem;
      }
    }
    return null;
  };
  return walk(input, 0);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const problem = guardInput(input);
  if (problem !== null) {
    return errorResult(new Error(problem));
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one semantic tool from an endpoint row. */
function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = rowSchema(endpoint.path);
  const names = pathParamNames(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const record = parsed as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of names) {
          pathParams[name] = String(record[name] ?? "");
        }
        const query: Record<string, QueryValue> = {
          startTime: typeof record.startTime === "string" ? record.startTime : undefined,
          endTime: typeof record.endTime === "string" ? record.endTime : undefined,
          timeGrain: typeof record.timeGrain === "string" ? record.timeGrain : undefined,
        };
        return client.call(endpoint.operationId, pathParams, query);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
