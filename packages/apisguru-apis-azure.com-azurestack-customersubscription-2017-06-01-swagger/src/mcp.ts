import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CustomerSubscription,
  type CustomerSubscriptionList,
  type SubscriptionScopeParams,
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

/** Semantic MCP server exposing every operation of the AzureStack customer subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azurestack-customersubscription-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}" +
  "/providers/Microsoft.AzureStack/registrations/{registrationName}/customerSubscriptions";
const ITEM_PATH = `${COLLECTION_PATH}/{customerSubscriptionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2017-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupSchema = z.string().min(1).describe("Name of the resource group");

const registrationNameSchema = z.string().min(1).describe("Name of the Azure Stack registration");

const customerSubscriptionNameSchema = z
  .string()
  .min(1)
  .describe("Name of the customer subscription");

const propertiesSchema = z
  .object({
    tenantId: z.string().optional().describe("Tenant Id."),
  })
  .strict()
  .describe("Customer subscription properties.");

const customerSubscriptionSchema = z
  .object({
    etag: z
      .string()
      .optional()
      .describe("The entity tag used for optimistic concurrency when modifying the resource."),
    id: z.string().optional().describe("ID of the resource."),
    name: z.string().optional().describe("Name of the resource."),
    type: z.string().optional().describe("Type of Resource."),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("Customer subscription payload.");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroup: resourceGroupSchema,
    registrationName: registrationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = listSchema.extend({
  customerSubscriptionName: customerSubscriptionNameSchema,
});

const createSchema = itemSchema.extend({
  body: customerSubscriptionSchema,
});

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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

function scopeOf(parsed: z.infer<typeof listSchema>): SubscriptionScopeParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroup: parsed.resourceGroup,
    registrationName: parsed.registrationName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "customer_subscriptions_list",
      description: `Returns a list of customer subscriptions of a registration from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "CustomerSubscriptions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CustomerSubscriptionList> =>
          client.customerSubscriptionsList(scopeOf(parsed))
        ),
    },
    {
      name: "customer_subscriptions_get",
      description: `Returns the specified customer subscription from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "CustomerSubscriptions_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<CustomerSubscription> =>
          client.customerSubscriptionsGet({
            ...scopeOf(parsed),
            customerSubscriptionName: parsed.customerSubscriptionName,
          })
        ),
    },
    {
      name: "customer_subscriptions_create",
      description: `Creates a new customer subscription under a registration from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "CustomerSubscriptions_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<CustomerSubscription> =>
          client.customerSubscriptionsCreate(
            { ...scopeOf(parsed), customerSubscriptionName: parsed.customerSubscriptionName },
            parsed.body
          )
        ),
    },
    {
      name: "customer_subscriptions_delete",
      description: `Deletes a customer subscription under a registration from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "CustomerSubscriptions_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<undefined> => {
          await client.customerSubscriptionsDelete({
            ...scopeOf(parsed),
            customerSubscriptionName: parsed.customerSubscriptionName,
          });
          return undefined;
        }),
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
