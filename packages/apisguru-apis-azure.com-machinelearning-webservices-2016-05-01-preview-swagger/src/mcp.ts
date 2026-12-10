import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure ML Web Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearning-webservices-2016-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
  readonly hasBody: boolean;
}

const OPERATIONS: readonly OperationDefinition[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices",
    operationId: "WebServices_List",
    description: "Gets the web services in the specified subscription.",
    hasBody: false,
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices",
    operationId: "WebServices_ListByResourceGroup",
    description: "Gets the web services in the specified resource group.",
    hasBody: false,
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Remove",
    description: "Deletes the specified web service.",
    hasBody: false,
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Get",
    description:
      "Gets the Web Service Definition as specified by a subscription, resource group, and name. Storage credentials and web service keys are not returned by this call.",
    hasBody: false,
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_Patch",
    description: "Modifies an existing web service resource. The PATCH API call is an asynchronous operation.",
    hasBody: true,
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}",
    operationId: "WebServices_CreateOrUpdate",
    description: "Create or update a web service. This call overwrites an existing web service without warning.",
    hasBody: true,
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices/{webServiceName}/listKeys",
    operationId: "WebServices_ListKeys",
    description: "Gets the access keys for the specified web service.",
    hasBody: false,
  },
];

function pathPlaceholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/**
 * Strict input schema for one operation: every path placeholder except
 * `subscriptionId` (which may come from the client) is required.
 */
function buildInputSchema(operation: OperationDefinition): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const placeholder of pathPlaceholders(operation.path)) {
    shape[placeholder] =
      placeholder === "subscriptionId"
        ? z.string().min(1).optional().describe("The Azure subscription ID (defaults to the client subscription)")
        : z.string().min(1).describe(`Path parameter: ${placeholder}`);
  }
  shape.query = querySchema.describe("Query-string parameters such as $skiptoken");
  shape.headers = headersSchema.describe("Extra HTTP headers for this call");
  if (operation.hasBody) {
    shape.body = z
      .union([z.record(z.unknown()), z.array(z.unknown())])
      .describe("JSON request body describing the web service payload");
  }
  return z.object(shape).strict();
}

/** Strict, generic input schema accepted by every operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: z.record(z.string().min(1)).optional().describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $skiptoken"),
    body: bodySchema.describe("JSON request body for PUT and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input of the generic tool schema. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function splitInput(parsed: Record<string, unknown>, placeholders: readonly string[]): {
  pathParams: Record<string, ParamValue>;
  query: Record<string, ParamValue>;
  body: unknown;
  headers: Record<string, string>;
} {
  const pathParams: Record<string, ParamValue> = {};
  for (const placeholder of placeholders) {
    const value = parsed[placeholder];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      pathParams[placeholder] = value;
    }
  }
  const query: Record<string, ParamValue> = {};
  const rawQuery = parsed.query;
  if (rawQuery && typeof rawQuery === "object" && !Array.isArray(rawQuery)) {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const headers: Record<string, string> = {};
  const rawHeaders = parsed.headers;
  if (rawHeaders && typeof rawHeaders === "object" && !Array.isArray(rawHeaders)) {
    for (const [key, value] of Object.entries(rawHeaders as Record<string, unknown>)) {
      if (typeof value === "string") {
        headers[key] = value;
      }
    }
  }
  return { pathParams, query, body: parsed.body, headers };
}

function isJsonBody(value: unknown): value is Record<string, unknown> | readonly unknown[] {
  return Array.isArray(value) || (typeof value === "object" && value !== null);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const inputSchema = buildInputSchema(operation);
    const placeholders = pathPlaceholders(operation.path);
    return {
      name: sanitizeName(operation.operationId),
      description: `${operation.description} (${operation.method} ${operation.path})`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const split = splitInput(parsed.data as Record<string, unknown>, placeholders);
        try {
          const data = await client.call(operation.method, operation.path, split.pathParams, {
            query: split.query,
            body: isJsonBody(split.body) ? split.body : undefined,
            headers: split.headers,
          });
          return textResult(data);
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
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
