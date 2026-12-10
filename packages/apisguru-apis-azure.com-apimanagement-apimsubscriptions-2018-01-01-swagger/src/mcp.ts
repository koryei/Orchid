import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

/** Semantic MCP server exposing every operation of the Subscriptions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimsubscriptions-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const sid = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe(
    "Subscription entity Identifier. The entity represents the association between a user and a product in API Management."
  );
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2018-01-01).");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
  );
const notify = z
  .boolean()
  .optional()
  .describe("Notify a change in subscription state by email.");
const filter = z
  .string()
  .min(1)
  .optional()
  .describe(
    "OData filter expression over id, name, stateComment, userId, productId (ge, le, eq, ne, gt, lt, substringof, contains, startswith, endswith) and state (eq)."
  );
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const subscriptionState = z
  .enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"])
  .describe("Subscription state.");

const createPropertiesSchema = z
  .object({
    displayName: z.string().min(1).max(100).optional().describe("Subscription name."),
    primaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Primary subscription key. Generated automatically when omitted."),
    productId: z
      .string()
      .optional()
      .describe("Product (product id path) for which subscription is being created in form /products/{productId}."),
    secondaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Secondary subscription key. Generated automatically when omitted."),
    state: subscriptionState.optional(),
    userId: z
      .string()
      .optional()
      .describe("User (user id path) for whom subscription is being created in form /users/{uid}."),
  })
  .strict();

const createBodySchema = z
  .object({ properties: createPropertiesSchema.optional() })
  .strict()
  .describe("Subscription create details.");

const updatePropertiesSchema = z
  .object({
    displayName: z.string().optional().describe("Subscription name."),
    expirationDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .describe("Subscription expiration date (ISO 8601)."),
    primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key."),
    productId: z.string().optional().describe("Product identifier path: /products/{productId}."),
    secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key."),
    state: subscriptionState.optional(),
    stateComment: z
      .string()
      .optional()
      .describe("Comments describing subscription state change by the administrator."),
    userId: z.string().optional().describe("User identifier path: /users/{uid}."),
  })
  .strict();

const updateBodySchema = z
  .object({ properties: updatePropertiesSchema.optional() })
  .strict()
  .describe("Subscription update details.");

const serviceShape = { subscriptionId, resourceGroupName, serviceName };
const subscriptionShape = { ...serviceShape, sid };

const listSchema = z.object({ ...serviceShape, filter, top, skip, apiVersion }).strict();

const entitySchema = z.object({ ...subscriptionShape, apiVersion }).strict();

const deleteSchema = z.object({ ...subscriptionShape, ifMatch, apiVersion }).strict();

const updateSchema = z
  .object({ ...subscriptionShape, ifMatch, notify, body: updateBodySchema, apiVersion })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...subscriptionShape,
    ifMatch: ifMatch.optional(),
    notify,
    body: createBodySchema,
    apiVersion,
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscription_list",
      description:
        "Lists all subscriptions of the API Management service instance, with OData filtering and paging.",
      ...endpoint("Subscription_List"),
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (p): Promise<SubscriptionCollection> =>
          client.list(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_get",
      description: "Gets the specified Subscription entity.",
      ...endpoint("Subscription_Get"),
      operationId: "Subscription_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (p): Promise<SubscriptionContract> =>
          client.get(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the apimanagement subscription specified by its identifier.",
      ...endpoint("Subscription_GetEntityTag"),
      operationId: "Subscription_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (p) =>
          client.getEntityTag(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_delete",
      description: "Deletes the specified subscription.",
      ...endpoint("Subscription_Delete"),
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (p) =>
          client.delete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
              ifMatch: p.ifMatch,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_update",
      description: "Updates the details of a subscription specified by its identifier.",
      ...endpoint("Subscription_Update"),
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (p) =>
          client.update(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
              ifMatch: p.ifMatch,
              notify: p.notify,
              body: p.body as SubscriptionUpdateParameters,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_create_or_update",
      description: "Creates or updates the subscription of specified user to the specified product.",
      ...endpoint("Subscription_CreateOrUpdate"),
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p): Promise<SubscriptionContract> =>
          client.createOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
              ifMatch: p.ifMatch,
              notify: p.notify,
              body: p.body as SubscriptionCreateParameters,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerates primary key of existing subscription of the API Management service instance.",
      ...endpoint("Subscription_RegeneratePrimaryKey"),
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (p) =>
          client.regeneratePrimaryKey(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description:
        "Regenerates secondary key of existing subscription of the API Management service instance.",
      ...endpoint("Subscription_RegenerateSecondaryKey"),
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (p) =>
          client.regenerateSecondaryKey(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              sid: p.sid,
            },
            { apiVersion: p.apiVersion }
          )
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

export type { SubscriptionContract };
