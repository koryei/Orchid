import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Subscription entity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-19";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/{sid}`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier (GUID)"),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const requestOptions = {
  apiVersion: z.string().min(1).optional().describe("Override the api-version query parameter"),
};

const sidField = z.string().min(1).describe("Subscription entity identifier");

const listSchema = z
  .object({
    ...serviceFields,
    filter: z.string().optional().describe("OData filter expression"),
    top: z.number().int().nonnegative().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    ...requestOptions,
  })
  .strict();

const subscriptionIdSchema = z.object({ ...serviceFields, sid: sidField, ...requestOptions }).strict();

const subscriptionWithIfMatchSchema = z
  .object({
    ...serviceFields,
    sid: sidField,
    ifMatch: z.string().min(1).describe("ETag of the current entity state"),
    ...requestOptions,
  })
  .strict();

const subscriptionStateSchema = z.enum([
  "suspended",
  "active",
  "expired",
  "submitted",
  "rejected",
  "cancelled",
]);

const createBodySchema = z
  .object({
    properties: z
      .object({
        allowTracing: z.boolean().optional(),
        displayName: z.string().min(1).describe("Subscription name"),
        ownerId: z.string().optional(),
        primaryKey: z.string().optional(),
        scope: z.string().min(1).describe("Scope like /products/{productId} or /apis/{apiId}"),
        secondaryKey: z.string().optional(),
        state: subscriptionStateSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    properties: z
      .object({
        allowTracing: z.boolean().optional(),
        displayName: z.string().optional(),
        expirationDate: z.string().optional(),
        ownerId: z.string().optional(),
        primaryKey: z.string().optional(),
        scope: z.string().optional(),
        secondaryKey: z.string().optional(),
        state: subscriptionStateSchema.optional(),
        stateComment: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createSchema = z
  .object({
    ...serviceFields,
    sid: sidField,
    body: createBodySchema.describe("Subscription create parameters"),
    ifMatch: z.string().optional().describe("ETag for conditional create"),
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    appType: z.string().optional().describe("Application type, e.g. developerPortal"),
    ...requestOptions,
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    sid: sidField,
    ifMatch: z.string().min(1).describe("ETag of the current entity state"),
    body: updateBodySchema.describe("Subscription update parameters"),
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    appType: z.string().optional().describe("Application type, e.g. developerPortal"),
    ...requestOptions,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
      name: "subscription_list",
      description:
        "List all subscriptions of the API Management service instance, with OData filtering, top and skip paging.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.subscriptionList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            {
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            }
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description:
        "Get the entity state (ETag) version of the specified subscription; the ETag is returned in the response headers.",
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) =>
          client.subscriptionGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_get",
      description: "Get the specified Subscription entity by its identifier.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) =>
          client.subscriptionGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_create_or_update",
      description:
        "Create or update the subscription of a user to a product; optionally notify the owner and set the application type.",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.subscriptionCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              body: parsed.body,
              ifMatch: parsed.ifMatch,
            },
            { notify: parsed.notify, appType: parsed.appType, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_update",
      description:
        "Update the details of a subscription specified by its identifier, including its state and keys.",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) =>
          client.subscriptionUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { notify: parsed.notify, appType: parsed.appType, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_delete",
      description: "Delete the specified subscription. Requires the current entity ETag via If-Match.",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: subscriptionWithIfMatchSchema,
      handler: (input) =>
        run(subscriptionWithIfMatchSchema, input, (parsed) =>
          client.subscriptionDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerate the primary key of an existing subscription of the service instance.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) =>
          client.subscriptionRegeneratePrimaryKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: "Regenerate the secondary key of an existing subscription of the service instance.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) =>
          client.subscriptionRegenerateSecondaryKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_list_secrets",
      description: "Get the primary and secondary keys of the specified subscription.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) =>
          client.subscriptionListSecrets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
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

export type { ClientOptions };
