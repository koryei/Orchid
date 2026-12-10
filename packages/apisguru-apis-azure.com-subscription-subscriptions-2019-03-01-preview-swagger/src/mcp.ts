import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CanceledSubscriptionId,
  type ClientOptions,
  type EnabledSubscriptionId,
  type RenamedSubscriptionId,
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

/** Semantic MCP server exposing every operation of the Subscription client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-subscription-subscriptions-2019-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CANCEL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel";
const ENABLE_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable";
const RENAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription Id that uniquely identifies the Microsoft Azure subscription");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const renameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    subscriptionName: z.string().describe("New subscription name"),
    apiVersion: apiVersionSchema,
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscriptions_cancel",
      description: `The operation to cancel a subscription from POST ${CANCEL_PATH}.`,
      method: "POST",
      path: CANCEL_PATH,
      operationId: "Subscriptions_Cancel",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<CanceledSubscriptionId> =>
          client.subscriptionsCancel({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscriptions_enable",
      description: `The operation to enable a subscription from POST ${ENABLE_PATH}.`,
      method: "POST",
      path: ENABLE_PATH,
      operationId: "Subscriptions_Enable",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<EnabledSubscriptionId> =>
          client.subscriptionsEnable({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscriptions_rename",
      description:
        `The operation to rename a subscription from POST ${RENAME_PATH}. ` +
        "The request body carries the new subscription name.",
      method: "POST",
      path: RENAME_PATH,
      operationId: "Subscriptions_Rename",
      inputSchema: renameSchema,
      handler: (input) =>
        run(renameSchema, input, async (parsed): Promise<RenamedSubscriptionId> =>
          client.subscriptionsRename({
            subscriptionId: parsed.subscriptionId,
            subscriptionName: parsed.subscriptionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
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

export type { ClientOptions };
