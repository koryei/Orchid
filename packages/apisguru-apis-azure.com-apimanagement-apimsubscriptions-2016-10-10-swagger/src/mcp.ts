import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type SubscriptionCollection,
  type SubscriptionContract,
  type SubscriptionCreateParameters,
  type SubscriptionUpdateParameters,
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

/** Semantic MCP server exposing every operation of the subscription entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimsubscriptions-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SUBSCRIPTIONS_PATH = `${SERVICE_BASE}/subscriptions`;
const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;
const PRIMARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`;
const SECONDARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const sidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Subscription entity identifier: the association between a user and a product");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the Subscription entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const subscriptionFields = { ...serviceFields, sid: sidSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceSchema = z.object(serviceFields).strict();
const subscriptionSchema = z.object(subscriptionFields).strict();
const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();

const subscriptionStateSchema = z
  .enum(["Suspended", "Active", "Expired", "Submitted", "Rejected", "Cancelled"])
  .describe("Subscription state");

const createParametersSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Subscription name"),
    productId: z.string().min(1).describe("Product identifier path: /products/{productId}"),
    userId: z.string().min(1).describe("User identifier path: /users/{uid}"),
    primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key"),
    secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key"),
    state: subscriptionStateSchema.optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    name: z.string().optional().describe("Subscription name"),
    productId: z.string().optional().describe("Product identifier path: /products/{productId}"),
    userId: z.string().optional().describe("User identifier path: /users/{uid}"),
    primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key"),
    secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key"),
    state: subscriptionStateSchema.optional(),
    stateComment: z.string().optional().describe("Comments describing the state change"),
    expirationDate: z.string().optional().describe("New subscription expiration date (ISO 8601)"),
  })
  .strict();

const subscriptionDeleteSchema = z.object({ ...subscriptionFields, ifMatch: ifMatchSchema }).strict();
const subscriptionUpdateSchema = z
  .object({ ...subscriptionFields, ifMatch: ifMatchSchema, body: updateParametersSchema })
  .strict();
const subscriptionCreateSchema = z
  .object({ ...subscriptionFields, body: createParametersSchema })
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

interface ServiceArgs {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

interface SubscriptionArgs extends ServiceArgs {
  sid: string;
}

function serviceArgs(parsed: ServiceArgs): ServiceArgs {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function subscriptionArgs(parsed: SubscriptionArgs): SubscriptionArgs {
  return { ...serviceArgs(parsed), sid: parsed.sid };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscriptions_list",
      description:
        "Lists all subscriptions of the API Management service instance from GET .../service/{serviceName}/subscriptions, with optional OData filter, top and skip.",
      method: "GET",
      path: SUBSCRIPTIONS_PATH,
      operationId: "Subscriptions_List",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.subscriptionsList(serviceArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_delete",
      description: "Deletes the specified subscription: DELETE .../subscriptions/{sid}. Requires If-Match.",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscriptions_Delete",
      inputSchema: subscriptionDeleteSchema,
      handler: (input) =>
        run(subscriptionDeleteSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionsDelete(subscriptionArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: subscription deleted";
        }),
    },
    {
      name: "subscriptions_get",
      description: "Gets the specified Subscription entity: GET .../subscriptions/{sid}.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.subscriptionsGet(subscriptionArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_update",
      description:
        "Updates the details of a subscription specified by its identifier: PATCH .../subscriptions/{sid}. Requires If-Match.",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscriptions_Update",
      inputSchema: subscriptionUpdateSchema,
      handler: (input) =>
        run(subscriptionUpdateSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionsUpdate(
            subscriptionArgs(parsed),
            parsed.body as SubscriptionUpdateParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: subscription updated";
        }),
    },
    {
      name: "subscriptions_create_or_update",
      description: "Creates or updates the subscription of a user to a product: PUT .../subscriptions/{sid}.",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscriptions_CreateOrUpdate",
      inputSchema: subscriptionCreateSchema,
      handler: (input) =>
        run(subscriptionCreateSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionsCreateOrUpdate(
            subscriptionArgs(parsed),
            parsed.body as SubscriptionCreateParameters,
            { apiVersion: parsed.apiVersion }
          );
          return "Subscription created or updated";
        }),
    },
    {
      name: "subscriptions_regenerate_primary_key",
      description:
        "Regenerates the primary key of an existing subscription: POST .../subscriptions/{sid}/regeneratePrimaryKey.",
      method: "POST",
      path: PRIMARY_KEY_PATH,
      operationId: "Subscriptions_RegeneratePrimaryKey",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionsRegeneratePrimaryKey(subscriptionArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: primary key regenerated";
        }),
    },
    {
      name: "subscriptions_regenerate_secondary_key",
      description:
        "Regenerates the secondary key of an existing subscription: POST .../subscriptions/{sid}/regenerateSecondaryKey.",
      method: "POST",
      path: SECONDARY_KEY_PATH,
      operationId: "Subscriptions_RegenerateSecondaryKey",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionsRegenerateSecondaryKey(subscriptionArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: secondary key regenerated";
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
