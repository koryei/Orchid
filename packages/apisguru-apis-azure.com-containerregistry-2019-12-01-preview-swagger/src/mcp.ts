import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallbackConfig,
  type ClientOptions,
  type Event,
  type EventInfo,
  type ImportImageParameters,
  type Registry,
  type RegistryListCredentialsResult,
  type RegistryNameCheckRequest,
  type RegistryNameStatus,
  type RegistryUpdateParameters,
  type RegenerateCredentialParameters,
  type Replication,
  type ReplicationUpdateParameters,
  type Webhook,
  type WebhookCreateParameters,
  type WebhookUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2019-12-01-preview-swagger";
const SERVER_VERSION = "2019-12-01-preview";

const PROVIDER = "/providers/Microsoft.ContainerRegistry";
const REGISTRY = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER}/registries/{registryName}`;

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The resource group of the container registry.");
const registryName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the container registry (5-50 alphanumeric characters).");
const replicationName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the replication.");
const webhookName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the webhook.");
const body = z.record(z.unknown()).describe("JSON request body documented by the OpenAPI operation.");

const registryScopeShape = { subscriptionId, resourceGroupName, registryName };
const replicationScopeShape = { ...registryScopeShape, replicationName };
const webhookScopeShape = { ...registryScopeShape, webhookName };

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const registryScopeSchema = z.object(registryScopeShape).strict();
const replicationScopeSchema = z.object(replicationScopeShape).strict();
const webhookScopeSchema = z.object(webhookScopeShape).strict();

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

function toBody<T>(value: unknown): T {
  return value as T;
}

async function run<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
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
      name: "operations_list",
      description: "Lists all of the available Azure Container Registry REST API operations.",
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.operationsList()),
    },
    {
      name: "registries_check_name_availability",
      description:
        "Checks whether the container registry name is available. Names must be alphanumeric, globally unique, and 5-50 characters.",
      method: "POST",
      path: `/subscriptions/{subscriptionId}${PROVIDER}/checkNameAvailability`,
      operationId: "Registries_CheckNameAvailability",
      inputSchema: z.object({ subscriptionId, body }).strict(),
      handler: (input) =>
        run(z.object({ subscriptionId, body }).strict(), input, async (parsed) =>
          client.registriesCheckNameAvailability(
            parsed.subscriptionId,
            toBody<RegistryNameCheckRequest>(parsed.body)
          )
        ),
    },
    {
      name: "registries_list",
      description: "Lists all the container registries under the specified subscription.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}${PROVIDER}/registries`,
      operationId: "Registries_List",
      inputSchema: subscriptionSchema,
      handler: (input) => run(subscriptionSchema, input, async (parsed) => client.registriesList(parsed.subscriptionId)),
    },
    {
      name: "registries_list_by_resource_group",
      description: "Lists all the container registries under the specified resource group.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER}/registries`,
      operationId: "Registries_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) =>
        run(z.object({ subscriptionId, resourceGroupName }).strict(), input, async (parsed) =>
          client.registriesListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "registries_delete",
      description: "Deletes a container registry.",
      method: "DELETE",
      path: REGISTRY,
      operationId: "Registries_Delete",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.registriesDelete(parsed)),
    },
    {
      name: "registries_get",
      description: "Gets the properties of the specified container registry.",
      method: "GET",
      path: REGISTRY,
      operationId: "Registries_Get",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.registriesGet(parsed)),
    },
    {
      name: "registries_update",
      description: "Updates a container registry with the specified parameters.",
      method: "PATCH",
      path: REGISTRY,
      operationId: "Registries_Update",
      inputSchema: z.object({ ...registryScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...registryScopeShape, body }).strict(), input, async (parsed) =>
          client.registriesUpdate(parsed, toBody<RegistryUpdateParameters>(parsed.body))
        ),
    },
    {
      name: "registries_create",
      description: "Creates a container registry with the specified parameters.",
      method: "PUT",
      path: REGISTRY,
      operationId: "Registries_Create",
      inputSchema: z.object({ ...registryScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...registryScopeShape, body }).strict(), input, async (parsed) =>
          client.registriesCreate(parsed, toBody<Registry>(parsed.body))
        ),
    },
    {
      name: "registries_import_image",
      description: "Copies an image to this container registry from the specified container registry.",
      method: "POST",
      path: `${REGISTRY}/importImage`,
      operationId: "Registries_ImportImage",
      inputSchema: z.object({ ...registryScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...registryScopeShape, body }).strict(), input, async (parsed) =>
          client.registriesImportImage(parsed, toBody<ImportImageParameters>(parsed.body))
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
        run(registryScopeSchema, input, async (parsed): Promise<RegistryListCredentialsResult> =>
          client.registriesListCredentials(parsed)
        ),
    },
    {
      name: "registries_list_usages",
      description: "Gets the quota usages for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/listUsages`,
      operationId: "Registries_ListUsages",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.registriesListUsages(parsed)),
    },
    {
      name: "registries_regenerate_credential",
      description: "Regenerates one of the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY}/regenerateCredential`,
      operationId: "Registries_RegenerateCredential",
      inputSchema: z.object({ ...registryScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...registryScopeShape, body }).strict(), input, async (parsed) =>
          client.registriesRegenerateCredential(parsed, toBody<RegenerateCredentialParameters>(parsed.body))
        ),
    },
    {
      name: "replications_list",
      description: "Lists all the replications for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/replications`,
      operationId: "Replications_List",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.replicationsList(parsed)),
    },
    {
      name: "replications_delete",
      description: "Deletes a replication from a container registry.",
      method: "DELETE",
      path: `${REGISTRY}/replications/{replicationName}`,
      operationId: "Replications_Delete",
      inputSchema: replicationScopeSchema,
      handler: (input) => run(replicationScopeSchema, input, async (parsed) => client.replicationsDelete(parsed)),
    },
    {
      name: "replications_get",
      description: "Gets the properties of the specified replication.",
      method: "GET",
      path: `${REGISTRY}/replications/{replicationName}`,
      operationId: "Replications_Get",
      inputSchema: replicationScopeSchema,
      handler: (input) => run(replicationScopeSchema, input, async (parsed) => client.replicationsGet(parsed)),
    },
    {
      name: "replications_update",
      description: "Updates a replication for a container registry with the specified parameters.",
      method: "PATCH",
      path: `${REGISTRY}/replications/{replicationName}`,
      operationId: "Replications_Update",
      inputSchema: z.object({ ...replicationScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...replicationScopeShape, body }).strict(), input, async (parsed): Promise<Replication> =>
          client.replicationsUpdate(parsed, toBody<ReplicationUpdateParameters>(parsed.body))
        ),
    },
    {
      name: "replications_create",
      description: "Creates a replication for a container registry with the specified parameters.",
      method: "PUT",
      path: `${REGISTRY}/replications/{replicationName}`,
      operationId: "Replications_Create",
      inputSchema: z.object({ ...replicationScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...replicationScopeShape, body }).strict(), input, async (parsed): Promise<Replication> =>
          client.replicationsCreate(parsed, toBody<Replication>(parsed.body))
        ),
    },
    {
      name: "webhooks_list",
      description: "Lists all the webhooks for the specified container registry.",
      method: "GET",
      path: `${REGISTRY}/webhooks`,
      operationId: "Webhooks_List",
      inputSchema: registryScopeSchema,
      handler: (input) => run(registryScopeSchema, input, async (parsed) => client.webhooksList(parsed)),
    },
    {
      name: "webhooks_delete",
      description: "Deletes a webhook from a container registry.",
      method: "DELETE",
      path: `${REGISTRY}/webhooks/{webhookName}`,
      operationId: "Webhooks_Delete",
      inputSchema: webhookScopeSchema,
      handler: (input) => run(webhookScopeSchema, input, async (parsed) => client.webhooksDelete(parsed)),
    },
    {
      name: "webhooks_get",
      description: "Gets the properties of the specified webhook.",
      method: "GET",
      path: `${REGISTRY}/webhooks/{webhookName}`,
      operationId: "Webhooks_Get",
      inputSchema: webhookScopeSchema,
      handler: (input) => run(webhookScopeSchema, input, async (parsed) => client.webhooksGet(parsed)),
    },
    {
      name: "webhooks_update",
      description: "Updates a webhook with the specified parameters.",
      method: "PATCH",
      path: `${REGISTRY}/webhooks/{webhookName}`,
      operationId: "Webhooks_Update",
      inputSchema: z.object({ ...webhookScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...webhookScopeShape, body }).strict(), input, async (parsed): Promise<Webhook> =>
          client.webhooksUpdate(parsed, toBody<WebhookUpdateParameters>(parsed.body))
        ),
    },
    {
      name: "webhooks_create",
      description: "Creates a webhook for a container registry with the specified parameters.",
      method: "PUT",
      path: `${REGISTRY}/webhooks/{webhookName}`,
      operationId: "Webhooks_Create",
      inputSchema: z.object({ ...webhookScopeShape, body }).strict(),
      handler: (input) =>
        run(z.object({ ...webhookScopeShape, body }).strict(), input, async (parsed): Promise<Webhook> =>
          client.webhooksCreate(parsed, toBody<WebhookCreateParameters>(parsed.body))
        ),
    },
    {
      name: "webhooks_get_callback_config",
      description: "Gets the configuration of service URI and custom headers for the webhook.",
      method: "POST",
      path: `${REGISTRY}/webhooks/{webhookName}/getCallbackConfig`,
      operationId: "Webhooks_GetCallbackConfig",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(webhookScopeSchema, input, async (parsed): Promise<CallbackConfig> =>
          client.webhooksGetCallbackConfig(parsed)
        ),
    },
    {
      name: "webhooks_list_events",
      description: "Lists recent events for the specified webhook.",
      method: "POST",
      path: `${REGISTRY}/webhooks/{webhookName}/listEvents`,
      operationId: "Webhooks_ListEvents",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(webhookScopeSchema, input, async (parsed): Promise<{ readonly value?: readonly Event[] }> =>
          client.webhooksListEvents(parsed)
        ),
    },
    {
      name: "webhooks_ping",
      description: "Triggers a ping event to be sent to the webhook.",
      method: "POST",
      path: `${REGISTRY}/webhooks/{webhookName}/ping`,
      operationId: "Webhooks_Ping",
      inputSchema: webhookScopeSchema,
      handler: (input) =>
        run(webhookScopeSchema, input, async (parsed): Promise<EventInfo> => client.webhooksPing(parsed)),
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

export type { ClientOptions };
