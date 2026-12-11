import { z } from "zod";
import { ApiError, OrchidClient, type CallParams } from "./client";
import { ENDPOINTS, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure Batch Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Parsed tool input: path parameters, list/conditional extras and an optional body. */
type ToolInput = Record<string, unknown>;

/** Zod schema per path parameter name used by the OpenAPI document. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z.string().min(1).describe("The Azure subscription ID (GUID-formatted string)"),
  resourceGroupName: z.string().min(1).describe("The resource group that contains the Batch account"),
  accountName: z.string().min(3).max(24).describe("The Batch account name, unique within its region"),
  locationName: z.string().min(1).describe("The Azure region, for example japaneast"),
  applicationId: z.string().min(1).describe("The ID of the application"),
  version: z.string().min(1).describe("The version of the application package"),
  certificateName: z.string().min(1).describe("Thumbprint algorithm and thumbprint separated by a dash"),
  poolName: z.string().min(1).max(64).describe("The pool name, unique within the account"),
};

/** Fields accepted by every tool, mapped onto query parameters, headers and body. */
const BASE_SHAPE: Readonly<Record<string, z.ZodTypeAny>> = {
  apiVersion: z.string().min(1).optional().describe("API version, defaults to 2017-09-01"),
  body: z.record(z.string(), z.unknown()).optional().describe("JSON request body"),
  maxresults: z.number().int().optional().describe("Maximum number of items to return"),
  select: z.string().optional().describe("Comma separated list of properties to return"),
  filter: z.string().optional().describe("OData filter expression applied to the collection"),
  ifMatch: z.string().optional().describe("Entity state (ETag); a star applies unconditionally"),
  ifNoneMatch: z.string().optional().describe("A star allows creation but prevents updates"),
};

/** Extra required fields of the operations whose body is not free-form. */
const EXTRA_SHAPES: Readonly<Record<string, Readonly<Record<string, z.ZodTypeAny>>>> = {
  Location_CheckNameAvailability: { name: z.string().min(1).describe("The name to check") },
  ApplicationPackage_Activate: { format: z.string().min(1).describe("The package binary format") },
  BatchAccount_Create: { location: z.string().min(1).describe("The region of the new account") },
  BatchAccount_RegenerateKey: {
    keyName: z.enum(["Primary", "Secondary"]).describe("The type of account key to regenerate"),
  },
};

/** Builds the strict input schema of one operation from its path template. */
function buildSchema(operationId: string, template: string): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodTypeAny> = { ...BASE_SHAPE };
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    const paramSchema = PARAM_SCHEMAS[name];
    if (paramSchema !== undefined) {
      shape[name] = paramSchema;
    }
  }
  for (const [key, value] of Object.entries(EXTRA_SHAPES[operationId] ?? {})) {
    shape[key] = value;
  }
  return z.object(shape).strict() as unknown as z.ZodType<ToolInput>;
}

/** `Pool_ListByBatchAccount` -> `pool_list_by_batch_account`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function stringField(input: ToolInput, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

function recordField(input: ToolInput, key: string): Record<string, unknown> {
  const value = input[key];
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Path parameters plus the optional query, header and version fields of one call. */
function toParams(input: ToolInput, template: string): CallParams {
  const params: Record<string, unknown> = { apiVersion: stringField(input, "apiVersion") };
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = stringField(input, name);
  }
  const maxresults = input.maxresults;
  params.maxresults = typeof maxresults === "number" ? maxresults : undefined;
  params.select = stringField(input, "select");
  params.filter = stringField(input, "filter");
  params.ifMatch = stringField(input, "ifMatch");
  params.ifNoneMatch = stringField(input, "ifNoneMatch");
  return params as CallParams;
}

/** The request body of an operation, including its required non-free-form fields. */
function buildBody(operationId: string, input: ToolInput): unknown {
  if (operationId === "Location_CheckNameAvailability") {
    return { name: stringField(input, "name"), type: "Microsoft.Batch/batchAccounts" };
  }
  if (operationId === "ApplicationPackage_Activate") {
    return { format: stringField(input, "format") };
  }
  if (operationId === "BatchAccount_RegenerateKey") {
    return { keyName: stringField(input, "keyName") };
  }
  if (operationId === "BatchAccount_Create") {
    return { location: stringField(input, "location"), ...recordField(input, "body") };
  }
  return input.body;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodType<ToolInput>,
  input: unknown,
  execute: (parsed: ToolInput) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** One MCP tool per endpoint row of the table. */
function makeTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const schema = buildSchema(operationId, path);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, (parsed) =>
        client.request(method, path, toParams(parsed, path), buildBody(operationId, parsed))
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((row) => makeTool(client, row));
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
