import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Subscription, type SubscriptionList } from "./client";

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

/** Semantic MCP server exposing every operation of the subscriptions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-subscriptions-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/subscriptions";
const ITEM_PATH = "/subscriptions/{subscriptionId}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2015-11-01");

const listSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Id of the subscription"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionStateSchema = z.enum([
  "NotDefined",
  "Enabled",
  "Warned",
  "PastDue",
  "Disabled",
  "Deleted",
]);

const subscriptionSchema = z
  .object({
    displayName: z.string().optional().describe("Subscription name"),
    id: z.string().optional().describe("Fully qualified identifier"),
    offerId: z.string().optional().describe("Identifier of the offer under the scope of a delegated provider"),
    state: subscriptionStateSchema.optional().describe("Subscription notification state"),
    subscriptionId: z.string().optional().describe("Subscription identifier"),
    tenantId: z.string().optional().describe("Directory tenant identifier"),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Id of the subscription"),
    body: subscriptionSchema.describe("Subscription parameter"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscriptions_list",
      description: "Get the list of subscriptions (GET /subscriptions).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Subscriptions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionList> => client.subscriptionsList(parsed)),
    },
    {
      name: "subscriptions_get",
      description: "Gets details about a particular subscription (GET /subscriptions/{subscriptionId}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Subscriptions_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<Subscription> => client.subscriptionsGet(parsed)),
    },
    {
      name: "subscriptions_delete",
      description: "Delete the specified subscription (DELETE /subscriptions/{subscriptionId}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Subscriptions_Delete",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, async (parsed): Promise<void> => client.subscriptionsDelete(parsed)),
    },
    {
      name: "subscriptions_create_or_update",
      description: "Create or update a subscription (PUT /subscriptions/{subscriptionId}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Subscriptions_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Subscription> => client.subscriptionsCreateOrUpdate(parsed)),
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
