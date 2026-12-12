import { z } from "zod";
import { ENDPOINTS, pathParams, type EndpointRow } from "./endpoints";
import { ApiError, OrchidClient } from "./client";
import { assertSafePathParam, assertSafePayload, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_BOUND_PARAM = 256;
const MAX_RESULT_CHARS = 262_144;
const INVALID_PARAM = "Invalid path parameter: traversal, control characters and absolute URLs are rejected";

const PARAM_DOCS: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription credentials which uniquely identify the Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  applicationGatewayName: "The name of the application gateway.",
  predefinedPolicyName: "Name of Ssl predefined policy.",
};

/** Bounded, traversal-safe path parameter schema. */
function pathParam(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_BOUND_PARAM)
    .describe(PARAM_DOCS[name] ?? `Path parameter ${name}.`)
    .refine(
      (value: string): boolean => {
        try {
          assertSafePathParam(name, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: INVALID_PARAM }
    );
}

const gatewayBody = z
  .record(z.unknown())
  .describe("ApplicationGateway resource payload (properties, sku, sslCertificates, ...)");

const tagsBody = z
  .object({ tags: z.record(z.string().max(MAX_BOUND_PARAM)).optional().describe("Resource tags.") })
  .describe("Tags object for patch operations.");

const expandQuery = z
  .string()
  .max(MAX_BOUND_PARAM)
  .refine((value: string): boolean => !/[\u0000-\u001f\u007f]/.test(value), {
    message: "Control characters are rejected",
  })
  .describe("Expands BackendAddressPool and BackendHttpSettings referenced in backend health.");

function toolSchema(row: EndpointRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = pathParam(name);
  }
  if (row.kind === "b") {
    shape.body = row.method === "PATCH" ? tagsBody : gatewayBody;
  } else if (row.kind === "q") {
    shape.expand = expandQuery.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  if (typeof text !== "string") {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const bounded = text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}[truncated]` : text;
  return { content: [{ type: "text", text: bounded }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/**
 * Validate untrusted tool input.
 *
 * The raw value is inspected before Zod runs, because `__proto__` keys are
 * invisible to `Object.keys`-based object schemas and would otherwise be
 * silently dropped instead of reported.
 */
async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafePayload(input, "arguments");
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Derive the tool name from an operation id (`ApplicationGateways_ListAll`). */
function toolName(row: EndpointRow): string {
  return row.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

type Operation = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const schema = toolSchema(row);
  const names = pathParams(row.path);
  return {
    name: toolName(row),
    description: `${row.operationId}: ${row.method} ${row.path}`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed: Record<string, unknown>): Promise<unknown> => {
        const args: unknown[] = names.map((name) => parsed[name]);
        if (row.kind === "b") {
          args.push(parsed.body);
        } else if (row.kind === "q") {
          args.push(parsed.expand);
        }
        const operation = (client as unknown as Record<string, Operation | undefined>)[row.alias];
        if (!operation) {
          throw new Error(`Unknown operation: ${row.operationId}`);
        }
        return operation.apply(client, args);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
