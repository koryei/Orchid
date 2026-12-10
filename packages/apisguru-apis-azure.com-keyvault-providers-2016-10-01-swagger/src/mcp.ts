import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  type LogSpecification,
  type Operation,
  type OperationDisplay,
  type OperationListResult,
  type OperationProperties,
  type ServiceSpecification,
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

/** Semantic MCP server exposing every operation of the Key Vault providers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-providers-2016-10-01-swagger";
const SERVER_VERSION = "0.0.1";
const OPERATIONS_PATH = "/providers/Microsoft.KeyVault/operations";

const displaySchema: z.ZodType<OperationDisplay> = z
  .object({
    description: z.string().optional().describe("Description of the operation."),
    operation: z.string().optional().describe("Type of operation: get, read, delete, etc."),
    provider: z.string().optional().describe("Service provider: Microsoft Key Vault."),
    resource: z.string().optional().describe("Resource on which the operation is performed."),
  })
  .strict();

const logSpecificationSchema: z.ZodType<LogSpecification> = z
  .object({
    blobDuration: z.string().optional().describe("Blob duration of the specification."),
    displayName: z.string().optional().describe("Display name of the log specification."),
    name: z.string().optional().describe("Name of the log specification."),
  })
  .strict();

const serviceSpecificationSchema: z.ZodType<ServiceSpecification> = z
  .object({
    logSpecifications: z
      .array(logSpecificationSchema)
      .optional()
      .describe("Log specifications of the operation."),
  })
  .strict();

const operationPropertiesSchema: z.ZodType<OperationProperties> = z
  .object({
    serviceSpecification: serviceSpecificationSchema
      .optional()
      .describe("Metric and log specifications of the operation."),
  })
  .strict();

const operationSchema: z.ZodType<Operation> = z
  .object({
    display: displaySchema.optional().describe("Display metadata associated with the operation."),
    name: z.string().optional().describe("Operation name: {provider}/{resource}/{operation}."),
    origin: z.string().optional().describe("The origin of the operation."),
    properties: operationPropertiesSchema
      .optional()
      .describe("Properties of the operation, including metric specifications."),
  })
  .strict();

/** Strict Zod schema for the `OperationListResult` response payload. */
export const operationListResultSchema: z.ZodType<OperationListResult> = z
  .object({
    nextLink: z.string().optional().describe("The URL to get the next set of operations."),
    value: z.array(operationSchema).optional().describe("List of Key Vault operations."),
  })
  .strict();

const emptyInputSchema = z.object({}).strict().describe("This operation takes no input parameters.");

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KeyVaultClient): readonly McpTool[] {
  return [
    {
      name: "keyvault_operations_list",
      description: "Lists all of the available Key Vault REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "keyvault_operations_list_all",
      description: "Lists every Key Vault REST API operation, following nextLink pagination to the last page.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<readonly Operation[]> => client.listAllOperations()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KeyVaultClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultClient());
