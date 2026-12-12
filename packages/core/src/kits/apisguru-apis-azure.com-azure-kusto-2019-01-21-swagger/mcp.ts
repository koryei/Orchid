/**
 * Semantic MCP server over the Kusto SDK: one strict Zod tool per OpenAPI
 * operation, generated from the shared endpoint table.
 */

import { z } from "zod";
import { ApiError, KustoClient } from "./transport";
import { ENDPOINTS, pathParams, toolName, type EndpointSpec } from "./table";
import { assertBoundedInput, isBoundedRecord } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Kusto API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_IDENTIFIER_LENGTH = 512;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "The ID of the target subscription.",
  resourceGroupName: "The name of the resource group containing the cluster.",
  clusterName: "The name of the Kusto cluster.",
  databaseName: "The name of the database in the Kusto cluster.",
  dataConnectionName: "The name of the data connection.",
  location: "Azure location, for example westus.",
};

type TextSchema = z.ZodType<string, z.ZodTypeDef, string>;

/**
 * An Azure resource identifier: bounded length, no path separators, no
 * traversal spellings, no control characters and no prototype keys.
 */
function identifier(name: string): TextSchema {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "control characters are not allowed" })
    .refine((value) => !value.includes("/") && !value.includes("\\"), { message: "path separators are not allowed" })
    .refine((value) => !value.includes(".."), { message: "path traversal is not allowed" })
    .refine((value) => IDENTIFIER_PATTERN.test(value), { message: "invalid identifier characters" })
    .describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} value.`);
}

const bodySchema = z
  .record(z.unknown())
  .refine((value) => isBoundedRecord(value, 64), { message: "too many body properties" })
  .describe("The JSON request body of the operation.");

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

/** Validate one tool input, then dispatch it through the SDK client. */
async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertBoundedInput(input);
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

/** Zod input schema for one operation, generated from its path template. */
function schemaFor(spec: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(spec.path)) {
    shape[name] = identifier(name);
  }
  if (spec.method !== "GET" && spec.method !== "DELETE") {
    shape.body = bodySchema.optional();
  }
  return z.object(shape).strict();
}

/** One MCP tool per OpenAPI operation, derived from the shared table. */
export function createMcpTools(client: KustoClient): readonly McpTool[] {
  return ENDPOINTS.map((spec) => {
    const schema = schemaFor(spec);
    const action = spec.operationId.split("_").slice(1).join(" ") || spec.operationId;
    return {
      name: toolName(spec.operationId),
      description: `${action} via ${spec.method} ${spec.path}.`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed): Promise<unknown> => {
          const params: Record<string, unknown> = { ...parsed };
          return client.call(spec.operationId, params);
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KustoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KustoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KustoClient());
