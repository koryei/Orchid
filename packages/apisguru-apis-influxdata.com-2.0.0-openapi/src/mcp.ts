import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type HttpMethod,
  type OperationOptions,
  type QueryValue,
} from "./client";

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

/** Semantic MCP server exposing every operation of the InfluxDB v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-influxdata.com-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Human-readable domain summary for each top-level resource path. */
const RESOURCE_SUMMARIES: Readonly<Record<string, string>> = {
  "": "List the top-level InfluxDB API routes.",
  authorizations: "Manage InfluxDB API tokens (authorizations) and their permissions.",
  buckets: "Manage buckets, their labels, members and owners.",
  checks: "Manage alerting checks, their labels and rendered Flux queries.",
  dashboards: "Manage dashboards, cells, views, labels, members and owners.",
  dbrps: "Manage database retention policy mappings for InfluxDB 1.x compatibility.",
  delete: "Delete time series data matching a predicate.",
  documents: "Manage template documents and their labels.",
  flags: "Read feature flags for the authenticated user.",
  health: "Read instance health.",
  labels: "Manage labels and their key/value properties.",
  me: "Read the authenticated user and update their password.",
  notificationEndpoints: "Manage notification endpoints and their labels.",
  notificationRules: "Manage notification rules, their labels and rendered queries.",
  orgs: "Manage organizations, members, owners and secrets.",
  query: "Execute, analyze and introspect Flux or InfluxQL queries.",
  ready: "Read instance readiness at startup.",
  scrapers: "Manage scraper targets, their labels, members and owners.",
  setup: "Inspect onboarding state and create the initial user, org and bucket.",
  signin: "Exchange basic auth credentials for a session cookie.",
  signout: "Expire the current session.",
  sources: "Manage InfluxDB 1.x data sources, their buckets and health.",
  stacks: "Manage InfluxDB template stacks.",
  tasks: "Manage tasks, runs, logs, labels, members and owners.",
  telegraf: "Inspect Telegraf plugin metadata.",
  telegrafs: "Manage Telegraf configurations, labels, members and owners.",
  templates: "Apply, dry-run and export InfluxDB templates.",
  users: "Manage users and their passwords.",
  variables: "Manage dashboard variables and their labels.",
  write: "Write line protocol points into a bucket.",
};

/** Query parameter value accepted by the MCP schemas. */
const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

const headersSchema = z
  .record(z.string())
  .optional()
  .describe("Extra HTTP headers, e.g. {\"Accept\": \"application/vnd.flux\"}");

function resourceSummary(path: string): string {
  const segment = path.split("/").filter((part) => part.length > 0)[0] ?? "";
  const key = Object.keys(RESOURCE_SUMMARIES).find(
    (candidate) => candidate.length > 0 && candidate.toLowerCase() === segment.toLowerCase()
  );
  return key ? (RESOURCE_SUMMARIES[key] as string) : "Call an InfluxDB v2 API operation.";
}

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function buildSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const names = pathParamNames(endpoint.path);
  const pathShape: Record<string, z.ZodString> = {};
  for (const name of names) {
    pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const pathParams =
    names.length > 0
      ? z.object(pathShape).strict().describe(`Required path parameters for ${endpoint.path}`)
      : z.object({}).strict().optional().describe("This operation has no path parameters");

  return z
    .object({
      pathParams,
      query: z.record(queryValueSchema).optional().describe("Query string parameters"),
      body: z.unknown().optional().describe("JSON request body"),
      rawBody: z.string().optional().describe("Raw request body (line protocol, Flux, CSV)"),
      headers: headersSchema,
    })
    .strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue (one tool per OpenAPI operation) for a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const schema = buildSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `${resourceSummary(endpoint.path)} ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const value = parsed.data as {
          pathParams?: Record<string, string>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          rawBody?: string;
          headers?: Record<string, string>;
        };
        const options: OperationOptions = {
          pathParams: value.pathParams,
          query: value.query,
          body: value.body,
          rawBody: value.rawBody,
          headers: value.headers,
        };
        try {
          const response = await client.request(endpoint.method as HttpMethod, endpoint.path, options);
          return textResult(response);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
