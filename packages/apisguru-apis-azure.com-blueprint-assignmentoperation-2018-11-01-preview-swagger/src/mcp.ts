import { z } from "zod";
import {
  ApiError,
  BlueprintAssignmentOperationClient,
  type AssignmentOperation,
  type AssignmentOperationList,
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

/** Semantic MCP server exposing every operation of the Blueprint assignment operation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-blueprint-assignmentoperation-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the resource, for example '/subscriptions/{subscriptionId}' or '/providers/Microsoft.Management/managementGroups/{managementGroup}'."
  );
const assignmentNameSchema = z.string().min(1).describe("Name of the blueprint assignment.");
const assignmentOperationNameSchema = z
  .string()
  .min(1)
  .describe("Name of the blueprint assignment operation.");

const listAssignmentOperationsSchema = z
  .object({
    scope: scopeSchema,
    assignmentName: assignmentNameSchema,
  })
  .strict();

const getAssignmentOperationSchema = z
  .object({
    scope: scopeSchema,
    assignmentName: assignmentNameSchema,
    assignmentOperationName: assignmentOperationNameSchema,
  })
  .strict();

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
export function createMcpTools(client: BlueprintAssignmentOperationClient): readonly McpTool[] {
  return [
    {
      name: "assignment_operations_list",
      description: "Lists the operations for a given blueprint assignment within a subscription.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations",
      operationId: "AssignmentOperations_List",
      inputSchema: listAssignmentOperationsSchema,
      handler: (input) =>
        run(
          listAssignmentOperationsSchema,
          input,
          async (parsed): Promise<AssignmentOperationList> =>
            client.listAssignmentOperations(parsed.scope, parsed.assignmentName)
        ),
    },
    {
      name: "assignment_operations_get",
      description: "Gets a single blueprint assignment operation.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/assignmentOperations/{assignmentOperationName}",
      operationId: "AssignmentOperations_Get",
      inputSchema: getAssignmentOperationSchema,
      handler: (input) =>
        run(
          getAssignmentOperationSchema,
          input,
          async (parsed): Promise<AssignmentOperation> =>
            client.getAssignmentOperation(
              parsed.scope,
              parsed.assignmentName,
              parsed.assignmentOperationName
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BlueprintAssignmentOperationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BlueprintAssignmentOperationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BlueprintAssignmentOperationClient());
