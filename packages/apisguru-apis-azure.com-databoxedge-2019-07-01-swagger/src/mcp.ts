import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";
import { MAX_TEXT, assertSafePayload, redact, sanitize } from "./security";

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

/** Semantic MCP server exposing every operation of the Data Box Edge API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-databoxedge-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z0-9-]*$/)
  .optional()
  .describe("api-version query parameter; defaults to 2019-07-01");

const expand = z
  .string()
  .max(MAX_TEXT)
  .optional()
  .describe("$expand=details to populate extra fields, or $skipToken=<token> to page results");

const pathParam = (label: string): z.ZodString => z.string().min(1).max(MAX_TEXT).describe(label);

const labels: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription ID",
  resourceGroupName: "The resource group name",
  deviceName: "The device name",
  name: "The child resource name",
};

const body = z
  .record(z.string(), z.unknown())
  .describe("JSON request body of the operation")
  .optional();

function schemaFor(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of spec.path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = pathParam(labels[name] ?? `The ${name} path parameter`);
  }
  shape.apiVersion = apiVersion;
  if (spec.operationId.endsWith("_ListBySubscription") || spec.operationId.endsWith("_ListByResourceGroup")) {
    shape.expand = expand;
  }
  if (spec.operationId.endsWith("_ListByDataBoxEdgeDevice") && spec.path.endsWith("/triggers")) {
    shape.expand = expand;
  }
  if (spec.method === "PUT" || spec.method === "PATCH" || spec.method === "POST") {
    shape.body = body;
  }
  return z.object(shape).strict();
}

function snake(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/__+/g, "_")
    .toLowerCase();
}

function text(data: unknown): McpToolResult {
  const value = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: value }] };
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const where = issue.path.map((part) => String(part)).join(".") || "input";
      return `${where}: ${redact(issue.message)}`;
    })
    .join("; ");
}

function failure(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    return { content: [{ type: "text", text: `Invalid input: ${describeIssues(error)}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof Error && "status" in error ? Number(error.status) : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

function toolFor(client: OrchidClient, spec: EndpointSpec): McpTool {
  const inputSchema = schemaFor(spec);
  return {
    name: snake(spec.operationId),
    description: `${spec.method} ${spec.path} (${spec.operationId})`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return failure(parsed.error);
      }
      const safe = sanitize(parsed.data);
      try {
        assertSafePayload(safe);
        return text(await client.send(spec, safe as Record<string, unknown>));
      } catch (error) {
        return failure(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => toolFor(client, spec));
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
