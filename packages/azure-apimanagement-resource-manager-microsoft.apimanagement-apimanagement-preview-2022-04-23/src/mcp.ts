import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type SubscriptionCollection,
  type SubscriptionContract,
  type SubscriptionCreateContract,
  type SubscriptionKeysContract,
  type SubscriptionState,
  type SubscriptionUpdateContract,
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

/** Semantic MCP server exposing every operation of the Subscription provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-23";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/{sid}`;
const LIST_SECRETS_PATH = `${SUBSCRIPTION_PATH}/listSecrets`;
const REGENERATE_PRIMARY_PATH = `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY_PATH = `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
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
  .describe("Subscription entity Identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2022-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the Entity, or * for unconditional update");

const notifySchema = z
  .boolean()
  .optional()
  .describe("Notify change in Subscription State by email notification");

const appTypeSchema = z
  .enum(["developerPortal", "portal"])
  .optional()
  .describe("Determines the type of application that performs the operation");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const subscriptionFields = {
  ...serviceFields,
  sid: sidSchema,
};

const subscriptionStateSchema = z
  .enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"])
  .describe("Subscription state");

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter expression applied to the Subscription collection"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z
  .object({
    ...subscriptionFields,
  })
  .strict();

const deleteSchema = z
  .object({
    ...subscriptionFields,
    ifMatch: ifMatchSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...subscriptionFields,
    ifMatch: ifMatchSchema,
    notify: notifySchema,
    appType: appTypeSchema,
    body: z
      .object({
        properties: z
          .object({
            allowTracing: z.boolean().optional().describe("Determines whether tracing can be enabled"),
            displayName: z.string().optional().describe("Subscription name"),
            expirationDate: z.string().optional().describe("Subscription expiration date (ISO 8601)"),
            ownerId: z.string().optional().describe("User identifier path: /users/{userId}"),
            primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key"),
            scope: z.string().optional().describe("Scope like /products/{productId} or /apis"),
            secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key"),
            state: subscriptionStateSchema.optional(),
            stateComment: z
              .string()
              .optional()
              .describe("Comments describing subscription state change by the administrator"),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...subscriptionFields,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the Entity. Not required when creating an entity"),
    notify: notifySchema,
    appType: appTypeSchema,
    body: z
      .object({
        properties: z
          .object({
            allowTracing: z.boolean().optional().describe("Determines whether tracing can be enabled"),
            displayName: z.string().min(1).max(100).describe("Subscription name"),
            ownerId: z
              .string()
              .optional()
              .describe("User (user id path) for whom subscription is created in form /users/{userId}"),
            primaryKey: z
              .string()
              .min(1)
              .max(256)
              .optional()
              .describe("Primary subscription key. Generated automatically when omitted"),
            scope: z.string().describe("Scope like /products/{productId} or /apis"),
            secondaryKey: z
              .string()
              .min(1)
              .max(256)
              .optional()
              .describe("Secondary subscription key. Generated automatically when omitted"),
            state: subscriptionStateSchema.optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  let message = "Unknown error";
  if (error instanceof ApiError) {
    message = `${error.status}: ${error.message}`;
  } else if (error instanceof Error) {
    message = error.message;
  }
  return { content: [{ type: "text", text: message }], isError: true };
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

function asSubscriptionState(value: string | undefined): SubscriptionState | undefined {
  if (value === undefined) {
    return undefined;
  }
  const states: readonly SubscriptionState[] = [
    "suspended",
    "active",
    "expired",
    "submitted",
    "rejected",
    "cancelled",
  ];
  for (const state of states) {
    if (state === value) {
      return state;
    }
  }
  return undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscription_list",
      description:
        "Lists all subscriptions of the API Management service instance, with OData filter, top and skip support.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.subscriptionList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip, apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the apimanagement subscription specified by its identifier.",
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<EntityTagResult> =>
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
      description: "Gets the specified Subscription entity.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<SubscriptionContract> =>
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
      description: "Creates or updates the subscription of specified user to the specified product.",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SubscriptionContract> => {
          const body: SubscriptionCreateContract = {
            properties: parsed.body.properties
              ? { ...parsed.body.properties, state: asSubscriptionState(parsed.body.properties.state) }
              : undefined,
          };
          return client.subscriptionCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
              body,
            },
            {
              apiVersion: parsed.apiVersion,
              notify: parsed.notify,
              appType: parsed.appType,
            }
          );
        }),
    },
    {
      name: "subscription_update",
      description: "Updates the details of a subscription specified by its identifier.",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          const body: SubscriptionUpdateContract = {
            properties: parsed.body.properties
              ? { ...parsed.body.properties, state: asSubscriptionState(parsed.body.properties.state) }
              : undefined,
          };
          await client.subscriptionUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
              body,
            },
            { apiVersion: parsed.apiVersion, notify: parsed.notify, appType: parsed.appType }
          );
          return "Subscription updated";
        }),
    },
    {
      name: "subscription_delete",
      description: "Deletes the specified subscription.",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return "Subscription deleted";
        }),
    },
    {
      name: "subscription_regenerate_primary_key",
      description:
        "Regenerates primary key of existing subscription of the API Management service instance.",
      method: "POST",
      path: REGENERATE_PRIMARY_PATH,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionRegeneratePrimaryKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          );
          return "Primary key regenerated";
        }),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description:
        "Regenerates secondary key of existing subscription of the API Management service instance.",
      method: "POST",
      path: REGENERATE_SECONDARY_PATH,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<string> => {
          await client.subscriptionRegenerateSecondaryKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { apiVersion: parsed.apiVersion }
          );
          return "Secondary key regenerated";
        }),
    },
    {
      name: "subscription_list_secrets",
      description: "Gets the specified Subscription keys.",
      method: "POST",
      path: LIST_SECRETS_PATH,
      operationId: "Subscription_ListSecrets",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<SubscriptionKeysContract> =>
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
