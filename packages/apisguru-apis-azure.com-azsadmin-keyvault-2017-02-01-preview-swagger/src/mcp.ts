import { z } from "zod";
import {
  ApiError,
  KeyVaultAdminClient,
  type Display,
  type Operation,
  type OperationList,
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

/** Semantic MCP server exposing every operation of the Key Vault admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-keyvault-2017-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const OPERATIONS_PATH = "/providers/Microsoft.KeyVault.Admin/operations";

const displaySchema: z.ZodType<Display> = z
  .object({
    description: z.string().optional().describe("Localized friendly description of the operation."),
    operation: z.string().optional().describe("Localized friendly name of the operation."),
    provider: z.string().optional().describe("Localized friendly form of the resource provider name."),
    resource: z.string().optional().describe("Localized friendly form of the resource type."),
  })
  .strict();

const operationSchema: z.ZodType<Operation> = z
  .object({
    display: displaySchema.optional().describe("Localized display information for the operation."),
    name: z.string().optional().describe("Name of the operation being performed."),
  })
  .strict();

/** Strict Zod schema for the `OperationList` response payload. */
export const operationListSchema: z.ZodType<OperationList> = z
  .object({
    nextLink: z.string().optional().describe("URI to the next page of operations."),
    value: z.array(operationSchema).optional().describe("Array of operations."),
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
export function createMcpTools(client: KeyVaultAdminClient): readonly McpTool[] {
  return [
    {
      name: "keyvault_operations_list",
      description: "Get the list of supported rest operations for the Key Vault admin resource provider.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<OperationList> => client.listOperations()),
    },
    {
      name: "keyvault_operations_list_all",
      description: "Get every supported rest operation, following nextLink pagination to the last page.",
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
export function createMcpServer(client: KeyVaultAdminClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultAdminClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultAdminClient());
