import { z } from "zod";
import {
  ApiError,
  HybridRunbookWorkerGroupClient,
  type HybridRunbookWorkerGroup,
  type HybridRunbookWorkerGroupUpdateParameters,
  type HybridRunbookWorkerGroupsListResult,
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

/** Semantic MCP server exposing every operation of the hybrid runbook worker group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-hybridrunbookworkergroup-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups";
const ITEM_PATH = `${COLLECTION_PATH}/{hybridRunbookWorkerGroupName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of an Azure Resource group.");
const automationAccountNameSchema = z.string().min(1).describe("The name of the automation account.");
const hybridRunbookWorkerGroupNameSchema = z.string().min(1).describe("The hybrid runbook worker group name.");
const filterSchema = z.string().optional().describe("The filter to apply on the operation.");

const credentialSchema = z
  .object({
    name: z.string().optional().describe("Gets or sets the name of the credential."),
  })
  .strict();

const updateParametersSchema: z.ZodType<HybridRunbookWorkerGroupUpdateParameters> = z
  .object({
    credential: credentialSchema.optional().describe("Definition of RunAs credential to use for hybrid worker."),
  })
  .strict();

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    automationAccountName: automationAccountNameSchema,
  })
  .strict();

const listSchema = scopeSchema.extend({ filter: filterSchema }).strict();

const keySchema = scopeSchema
  .extend({ hybridRunbookWorkerGroupName: hybridRunbookWorkerGroupNameSchema })
  .strict();

const updateSchema = keySchema
  .extend({ body: updateParametersSchema.describe("The hybrid runbook worker group update parameters.") })
  .strict();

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
export function createMcpTools(client: HybridRunbookWorkerGroupClient): readonly McpTool[] {
  return [
    {
      name: "hybrid_runbook_worker_group_list_by_automation_account",
      description: "Retrieve a list of hybrid runbook worker groups.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "HybridRunbookWorkerGroup_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<HybridRunbookWorkerGroupsListResult> =>
            client.listByAutomationAccount(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                automationAccountName: parsed.automationAccountName,
              },
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "hybrid_runbook_worker_group_delete",
      description: "Delete a hybrid runbook worker group.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "HybridRunbookWorkerGroup_Delete",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed);
          return null;
        }),
    },
    {
      name: "hybrid_runbook_worker_group_get",
      description: "Retrieve a hybrid runbook worker group.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "HybridRunbookWorkerGroup_Get",
      inputSchema: keySchema,
      handler: (input) =>
        run(
          keySchema,
          input,
          async (parsed): Promise<HybridRunbookWorkerGroup> => client.get(parsed)
        ),
    },
    {
      name: "hybrid_runbook_worker_group_update",
      description: "Update a hybrid runbook worker group.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "HybridRunbookWorkerGroup_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<HybridRunbookWorkerGroup> =>
            client.update(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                automationAccountName: parsed.automationAccountName,
                hybridRunbookWorkerGroupName: parsed.hybridRunbookWorkerGroupName,
              },
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HybridRunbookWorkerGroupClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HybridRunbookWorkerGroupClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HybridRunbookWorkerGroupClient());
