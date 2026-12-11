import { z } from "zod";
import { ApiError, OrchidClient, ROUTES, type Route } from "./client";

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

/** Semantic MCP server exposing every operation of the App Engine Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-appengine-v1-openapi";
const SERVER_VERSION = "0.0.1";
const TEMPLATE = /\{(\w+)\}/g;

/** Query parameters shared by every App Engine operation. */
const globalShape: z.ZodRawShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations"),
  quotaUser: z.string().min(1).optional().describe("Quota user identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

/** Schemas for the path parameters of the resource hierarchy. */
const pathShape: Record<string, z.ZodTypeAny> = {
  appsId: z.string().min(1).describe("Part of `name`: the App Engine application id, e.g. myapp"),
  servicesId: z.string().min(1).describe("Part of `name`: the service id, e.g. default"),
  versionsId: z.string().min(1).describe("Part of `name`: the version id, e.g. v1"),
  instancesId: z.string().min(1).describe("Part of `name`: the instance id, e.g. instance-1"),
  authorizedCertificatesId: z.string().min(1).describe("Part of `name`: the certificate id, e.g. 12345"),
  domainMappingsId: z.string().min(1).describe("Part of `name`: the domain, e.g. example.com"),
  ingressRulesId: z.string().min(1).describe("Part of `name`: the firewall rule id, e.g. 100"),
  locationsId: z.string().min(1).describe("Part of `name`: the location id, e.g. us-central"),
  operationsId: z.string().min(1).describe("Part of `name`: the operation id"),
  projectsId: z.string().min(1).describe("Part of `parent`: the project id"),
  applicationsId: z.string().min(1).describe("Part of `parent`: the application id"),
};

/** Schemas for the operation-specific query parameters. */
const queryShape: Record<string, z.ZodTypeAny> = {
  pageSize: z.number().int().min(0).optional().describe("Maximum results per page"),
  pageToken: z.string().min(1).optional().describe("Continuation token for the next page"),
  updateMask: z.string().min(1).optional().describe("Standard field mask of fields to update"),
  migrateTraffic: z.boolean().optional().describe("Gradually shift traffic to the target versions"),
  filter: z.string().min(1).optional().describe("Standard list filter"),
  view: z.string().min(1).optional().describe("Level of detail returned for each resource"),
};

const bodySchema = z.record(z.unknown()).optional().describe("JSON request body");

type Callable = (...args: unknown[]) => Promise<unknown>;

function textResult(data: unknown): McpToolResult {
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

/** Strict Zod input shape for one route: globals, path ids, query params, body. */
function shapeFor(route: Route): z.ZodRawShape {
  const shape: z.ZodRawShape = { ...globalShape };
  for (const token of route.p.match(TEMPLATE) ?? []) {
    const key = token.slice(1, -1);
    shape[key] = pathShape[key] ?? z.string().min(1).describe(`Part of \`name\`: ${key}`);
  }
  for (const name of route.q ?? []) {
    shape[name] = queryShape[name] ?? z.string().min(1).optional().describe(name);
  }
  if (route.b) {
    shape.body = bodySchema;
  }
  return shape;
}

/** Invoke the SDK method backing a route with the validated tool input. */
function invoke(client: OrchidClient, route: Route, input: Record<string, unknown>): Promise<unknown> {
  const fn = (client as unknown as Record<string, Callable | undefined>)[route.c];
  if (!fn) {
    return Promise.reject(new Error(`No SDK method for route ${route.c}`));
  }
  const { body, ...params } = input;
  if (route.f) {
    return fn(body, params);
  }
  return route.b ? fn(params, body) : fn(params);
}

function toolFor(client: OrchidClient, route: Route): McpTool {
  const schema = z.object(shapeFor(route)).strict();
  const operationId = `appengine.${route.o}`;
  return {
    name: `appengine_${route.o.replace(/\./g, "_")}`,
    description: `${route.m} ${route.p} — App Engine Admin API operation ${operationId}.`,
    method: route.m,
    path: route.p,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await invoke(client, route, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((route) => toolFor(client, route));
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
