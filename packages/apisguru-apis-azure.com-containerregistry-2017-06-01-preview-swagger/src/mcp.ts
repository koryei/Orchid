import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallbackConfig,
  type ClientOptions,
  type EventInfo,
  type EventListResult,
  type OperationListResult,
  type Registry,
  type RegistryListCredentialsResult,
  type RegistryListResult,
  type RegistryNameStatus,
  type RegistryUpdateParameters,
  type RegistryUsageListResult,
  type RegenerateCredentialParameters,
  type Replication,
  type ReplicationListResult,
  type ReplicationUpdateParameters,
  type Webhook,
  type WebhookCreateParameters,
  type WebhookListResult,
  type WebhookUpdateParameters,
} from "./client";
import { assertBoundedInput, isUnsafeKey } from "./security";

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

/** Semantic MCP server exposing every operation of the container registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2017-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries";
const REGISTRY = `${BASE}/{registryName}`;
const REPLICATION = `${REGISTRY}/replications/{replicationName}`;
const WEBHOOK = `${REGISTRY}/webhooks/{webhookName}`;

/** Control characters that enable CRLF/header injection or NUL truncation. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Bearer credentials that must never leak through an error message. */
const BEARER_TOKEN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

const apiVersion = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
  .optional()
  .describe("Client API version query parameter, defaults to 2017-06-01-preview");
const subscriptionId = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
  .describe("The Microsoft Azure subscription ID");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "Control characters are not allowed" })
  .describe("The resource group holding the container registry");
const registryName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the container registry (5-50 alphanumeric characters)");
const replicationName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the replication (5-50 alphanumeric characters)");
const webhookName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the webhook (5-50 alphanumeric characters)");
/** Record key that cannot rewrite a prototype chain. */
const safeRecordKey = z.string().refine((key) => !isUnsafeKey(key), {
  message: "Prototype-polluting key rejected",
});
const tags = z
  .record(safeRecordKey, z.string().max(256))
  .refine((record) => Object.keys(record).length <= 64, { message: "Too many tags" })
  .describe("Resource tags");
const headerValue = z
  .string()
  .max(1024)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "CRLF/header injection rejected" });
const customHeaders = z
  .record(safeRecordKey, headerValue)
  .refine((record) => Object.keys(record).length <= 64, { message: "Too many custom headers" })
  .describe("Custom headers delivered with the webhook notification");
const serviceUri = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => /^https?:\/\/[^\s]+$/i.test(value), { message: "Must be an absolute http(s) URI" })
  .describe("The service URI for the webhook to post notifications");
const provisioningState = z
  .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
  .describe("Provisioning state of the resource");
const status = z
  .object({
    displayStatus: z.string().max(1024).optional(),
    message: z.string().max(4096).optional(),
    timestamp: z.string().max(64).optional(),
  })
  .describe("Status of the Azure resource at the time of the call");
const sku = z
  .object({
    name: z.enum(["Basic", "Managed_Basic", "Managed_Standard", "Managed_Premium"]),
    tier: z.enum(["Basic", "Managed"]).optional(),
  })
  .describe("The SKU of the container registry");
const storageAccount = z.object({ id: z.string().max(2048) }).describe("Storage account used by a Basic registry");
const registryProperties = z
  .object({
    adminUserEnabled: z.boolean().optional(),
    creationDate: z.string().max(64).optional(),
    loginServer: z.string().max(256).optional(),
    provisioningState: provisioningState.optional(),
    status: status.optional(),
    storageAccount: storageAccount.optional(),
  })
  .describe("Properties of a container registry");
const registryBody = z
  .object({
    location: z.string().min(1).max(64),
    tags: tags.optional(),
    sku,
    properties: registryProperties.optional(),
  })
  .strict()
  .describe("An object that represents a container registry");
const registryUpdateBody = z
  .object({
    tags: tags.optional(),
    sku: sku.optional(),
    properties: z
      .object({ adminUserEnabled: z.boolean().optional(), storageAccount: storageAccount.optional() })
      .optional(),
  })
  .strict()
  .describe("The parameters for updating a container registry");
const replicationProperties = z
  .object({ provisioningState: provisioningState.optional(), status: status.optional() })
  .describe("Properties of a replication");
const replicationBody = z
  .object({
    location: z.string().min(1).max(64),
    tags: tags.optional(),
    properties: replicationProperties.optional(),
  })
  .strict()
  .describe("An object that represents a replication");
const replicationUpdateBody = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("The parameters for updating a replication");
const webhookProperties = z
  .object({
    actions: z.array(z.enum(["push", "delete"])).max(2),
    provisioningState: provisioningState.optional(),
    scope: z.string().max(1024).optional(),
    status: z.enum(["enabled", "disabled"]).optional(),
  })
  .describe("Properties of a webhook");
const webhookBody = z
  .object({
    location: z.string().min(1).max(64),
    tags: tags.optional(),
    properties: webhookProperties.optional(),
  })
  .strict()
  .describe("An object that represents a webhook");
const webhookCreateBody = z
  .object({
    location: z.string().min(1).max(64),
    tags: tags.optional(),
    properties: z
      .object({
        actions: z.array(z.enum(["push", "delete"])).max(2),
        customHeaders: customHeaders.optional(),
        scope: z.string().max(1024).optional(),
        serviceUri,
        status: z.enum(["enabled", "disabled"]).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("The parameters for creating a webhook");
const webhookUpdateBody = z
  .object({
    tags: tags.optional(),
    properties: z
      .object({
        actions: z.array(z.enum(["push", "delete"])).max(2).optional(),
        customHeaders: customHeaders.optional(),
        scope: z.string().max(1024).optional(),
        serviceUri: serviceUri.optional(),
        status: z.enum(["enabled", "disabled"]).optional(),
      })
      .optional(),
  })
  .strict()
  .describe("The parameters for updating a webhook");

const operationsListSchema = z.object({ apiVersion }).strict();
const subscriptionScopeSchema = z.object({ subscriptionId, apiVersion }).strict();
const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const registryScopeSchema = z.object({ subscriptionId, resourceGroupName, registryName, apiVersion }).strict();
const replicationScopeSchema = registryScopeSchema.extend({ replicationName }).strict();
const webhookScopeSchema = registryScopeSchema.extend({ webhookName }).strict();
const checkNameSchema = z
  .object({
    subscriptionId,
    apiVersion,
    body: z
      .object({
        name: registryName,
        type: z.literal("Microsoft.ContainerRegistry/registries"),
      })
      .strict(),
  })
  .strict();
const registryCreateSchema = registryScopeSchema.extend({ body: registryBody }).strict();
const registryUpdateSchema = registryScopeSchema.extend({ body: registryUpdateBody }).strict();
const regenerateCredentialSchema = registryScopeSchema
  .extend({ body: z.object({ name: z.enum(["password", "password2"]) }).strict() })
  .strict();
const replicationCreateSchema = replicationScopeSchema.extend({ body: replicationBody }).strict();
const replicationUpdateSchema = replicationScopeSchema.extend({ body: replicationUpdateBody }).strict();
const webhookCreateSchema = webhookScopeSchema.extend({ body: webhookCreateBody }).strict();
const webhookUpdateSchema = webhookScopeSchema.extend({ body: webhookUpdateBody }).strict();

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

/** Remove bearer credentials from any message leaving the server. */
function redact(message: string): string {
  return message.replace(BEARER_TOKEN, "Bearer [REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: redact(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const code = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: code > 0 ? `${code}: ${message}` : message }], isError: true };
}

/**
 * Validate `input` against `schema` and run `execute`.
 *
 * Inputs are size- and depth-bounded before Zod sees them so deeply nested or
 * oversized payloads cannot exhaust the process, and every error message is
 * redacted before it is returned to the caller.
 */
async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertBoundedInput(input);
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

type RegistryScopeArgs = z.infer<typeof registryScopeSchema>;
type ReplicationScopeArgs = z.infer<typeof replicationScopeSchema>;
type WebhookScopeArgs = z.infer<typeof webhookScopeSchema>;

function registryArgs(parsed: RegistryScopeArgs): {
  subscriptionId: string;
  resourceGroupName: string;
  registryName: string;
  apiVersion?: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    registryName: parsed.registryName,
    apiVersion: parsed.apiVersion,
  };
}

function replicationArgs(parsed: ReplicationScopeArgs): ReturnType<typeof registryArgs> & { replicationName: string } {
  return { ...registryArgs(parsed), replicationName: parsed.replicationName };
}

function webhookArgs(parsed: WebhookScopeArgs): ReturnType<typeof registryArgs> & { webhookName: string } {
  return { ...registryArgs(parsed), webhookName: parsed.webhookName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Azure Container Registry REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerRegistry/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_check_name_availability",
      description:
        "Checks whether the container registry name is available: alphanumeric, globally unique, 5 to 50 characters.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      operationId: "Registries_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(
          checkNameSchema,
          input,
          async (parsed): Promise<RegistryNameStatus> =>
            client.registriesCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "registries_list",
      description: "Lists all the container registries under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<RegistryListResult> =>
            client.registriesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_list_by_resource_group",
      description: "Lists all the container registries under the specified resource group.",
      method: "GET",
      path: BASE,
      operationId: "Registries_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<RegistryListResult> =>
            client.registriesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_delete",
      description: "Deletes a container registry.",
      method: "DELETE",
      path: REGISTRY,
      operationId: "Registries_Delete",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.registriesDelete(registryArgs(parsed))),
    },
    {
      name: "registries_get",
      description: "Gets the properties of the specified container registry.",
      method: "GET",
      path: REGISTRY,
      operationId: "Registries_Get",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(registryScopeSchema, input, async (parsed): Promise<Registry> => client.registriesGet(registryArgs(parsed))),
    },
    {
      name: "registries_update",
      description: "Updates a container registry with the specified parameters.",
      method: "PATCH",
      path: REGISTRY,
      operationId: "Registries_Update",
      inputSchema: registryUpdateSchema,
      handler: (input) =>
        run(
          registryUpdateSchema,
          input,
          async (parsed): Promise<Registry> =>
            client.registriesUpdate({ ...registryArgs(parsed), body: parsed.body as RegistryUpdateParameters })
        ),
    },
    {
      name: "registries_create",
      description: "Creates a container registry with the specified parameters.",
      method: "PUT",
      path: REGISTRY,
      operationId: "Registries_Create",
      inputSchema: registryCreateSchema,
      handler: (input) =>
        run(
          registryCreateSchema,
          input,
          async (parsed): Promise<Registry> =>
            client.registriesCreate({ ...registryArgs(parsed), body: parsed.body as Registry })
        ),
    },
    {
      name: "registries_list_credentials",
      description: "Lists the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY}/listCredentials`,
      operationId: "Registries_ListCredentials",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(
          registryScopeSchema,
          input,
          async (parsed): Promise<RegistryListCredentialsResult> => client.registriesListCredentials(registryArgs(parsed))
        ),
    },
    {
      name: "registries_list_usages",
      description: "Gets the quota usages for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/listUsages`,
      operationId: "Registries_ListUsages",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(
          registryScopeSchema,
          input,
          async (parsed): Promise<RegistryUsageListResult> => client.registriesListUsages(registryArgs(parsed))
        ),
    },
    {
      name: "registries_regenerate_credential",
      description: "Regenerates one of the login credentials (password or password2) for a container registry.",
      method: "POST",
      path: `${REGISTRY}/regenerateCredential`,
      operationId: "Registries_RegenerateCredential",
      inputSchema: regenerateCredentialSchema,
      handler: (input) =>
        run(
          regenerateCredentialSchema,
          input,
          async (parsed): Promise<RegistryListCredentialsResult> =>
            client.registriesRegenerateCredential({
              ...registryArgs(parsed),
              body: parsed.body as RegenerateCredentialParameters,
            })
        ),
    },
    {
      name: "replications_list",
      description: "Lists all the replications for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/replications`,
      operationId: "Replications_List",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(
          registryScopeSchema,
          input,
          async (parsed): Promise<ReplicationListResult> => client.replicationsList(registryArgs(parsed))
        ),
    },
    {
      name: "replications_delete",
      description: "Deletes a replication from a container registry.",
      method: "DELETE",
      path: REPLICATION,
      operationId: "Replications_Delete",
      inputSchema: replicationScopeSchema,
      handler: (input) =>
        run(replicationScopeSchema, input, async (parsed) => client.replicationsDelete(replicationArgs(parsed))),
    },
    {
      name: "replications_get",
      description: "Gets the properties of the specified replication.",
      method: "GET",
      path: REPLICATION,
      operationId: "Replications_Get",
      inputSchema: replicationScopeSchema,
      handler: (input) =>
        run(
          replicationScopeSchema,
          input,
          async (parsed): Promise<Replication> => client.replicationsGet(replicationArgs(parsed))
        ),
    },
    {
      name: "replications_update",
      description: "Updates a replication for a container registry with the specified parameters.",
      method: "PATCH",
      path: REPLICATION,
      operationId: "Replications_Update",
      inputSchema: replicationUpdateSchema,
      handler: (input) =>
        run(
          replicationUpdateSchema,
          input,
          async (parsed): Promise<Replication> =>
            client.replicationsUpdate({ ...replicationArgs(parsed), body: parsed.body as ReplicationUpdateParameters })
        ),
    },
    {
      name: "replications_create",
      description: "Creates a replication for a container registry with the specified parameters.",
      method: "PUT",
      path: REPLICATION,
      operationId: "Replications_Create",
      inputSchema: replicationCreateSchema,
      handler: (input) =>
        run(
          replicationCreateSchema,
          input,
          async (parsed): Promise<Replication> =>
            client.replicationsCreate({ ...replicationArgs(parsed), body: parsed.body as Replication })
        ),
    },
    {
      name: "webhooks_list",
      description: "Lists all the webhooks for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/webhooks`,
      operationId: "Webhooks_List",
      inputSchema: registryScopeSchema,
      handler: (input) =>
        run(
          registryScopeSchema,
          input,
          async (parsed): Promise<WebhookListResult> => client.webhooksList(registryArgs(parsed))
        ),
    },
    {
      name: "webhooks_delete",
      description: "Deletes a webhook from a container registry.",
      method: "DELETE",
      path: WEBHOOK,
      operationId: "Webhooks_Delete",
      inputSchema: webhookScopeSchema,
      handler: (input) => run(webhookScopeSchema, input, async (parsed) => client.webhooksDelete(webhookArgs(parsed))),
    },
    {
      name: "webhooks_get",
      description: "Gets the properties of the specified webhook.",
      method: "GET",
      path: WEBHOOK,
      operationId: "Webhooks_Get",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(webhookScopeSchema, input, async (parsed): Promise<Webhook> => client.webhooksGet(webhookArgs(parsed))),
    },
    {
      name: "webhooks_update",
      description: "Updates a webhook with the specified parameters.",
      method: "PATCH",
      path: WEBHOOK,
      operationId: "Webhooks_Update",
      inputSchema: webhookUpdateSchema,
      handler: (input) =>
        run(
          webhookUpdateSchema,
          input,
          async (parsed): Promise<Webhook> =>
            client.webhooksUpdate({ ...webhookArgs(parsed), body: parsed.body as WebhookUpdateParameters })
        ),
    },
    {
      name: "webhooks_create",
      description: "Creates a webhook for a container registry with the specified parameters.",
      method: "PUT",
      path: WEBHOOK,
      operationId: "Webhooks_Create",
      inputSchema: webhookCreateSchema,
      handler: (input) =>
        run(
          webhookCreateSchema,
          input,
          async (parsed): Promise<Webhook> =>
            client.webhooksCreate({ ...webhookArgs(parsed), body: parsed.body as WebhookCreateParameters })
        ),
    },
    {
      name: "webhooks_get_callback_config",
      description: "Gets the configuration of service URI and custom headers for the webhook.",
      method: "POST",
      path: `${WEBHOOK}/getCallbackConfig`,
      operationId: "Webhooks_GetCallbackConfig",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(
          webhookScopeSchema,
          input,
          async (parsed): Promise<CallbackConfig> => client.webhooksGetCallbackConfig(webhookArgs(parsed))
        ),
    },
    {
      name: "webhooks_list_events",
      description: "Lists recent events for the specified webhook.",
      method: "POST",
      path: `${WEBHOOK}/listEvents`,
      operationId: "Webhooks_ListEvents",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(
          webhookScopeSchema,
          input,
          async (parsed): Promise<EventListResult> => client.webhooksListEvents(webhookArgs(parsed))
        ),
    },
    {
      name: "webhooks_ping",
      description: "Triggers a ping event to be sent to the webhook.",
      method: "POST",
      path: `${WEBHOOK}/ping`,
      operationId: "Webhooks_Ping",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(
          webhookScopeSchema,
          input,
          async (parsed): Promise<EventInfo> => client.webhooksPing(webhookArgs(parsed))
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
