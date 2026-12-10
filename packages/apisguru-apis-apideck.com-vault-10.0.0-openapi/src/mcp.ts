import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Connection,
  type Consumer,
  type JsonObject,
  type Session,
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

/** Semantic MCP server exposing every operation of the Apideck Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-vault-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.string(), z.unknown());

const pagingSchema = {
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
};

const connectionKeyShape = {
  unifiedApi: z.string().min(1).describe("Unified API, e.g. crm"),
  serviceId: z.string().min(1).describe("Service provider id, e.g. pipedrive"),
};

const resourceShape = {
  ...connectionKeyShape,
  resource: z.string().min(1).describe("Name of the resource (plural), e.g. leads"),
};

const connectionKeySchema = z.object(connectionKeyShape).strict();
const resourceSchema = z.object(resourceShape).strict();
const customMappingSchema = z
  .object({
    ...connectionKeyShape,
    targetFieldId: z.string().min(1).describe("Target field id, e.g. hris+employees+first_aid_training"),
  })
  .strict();

const authorizeSchema = z
  .object({
    serviceId: z.string().min(1).describe("Service provider id, e.g. pipedrive"),
    applicationId: z.string().min(1).describe("Apideck application id"),
    state: z.string().min(1).describe("Opaque CSRF-prevention value"),
    redirectUri: z.string().min(1).describe("URL to redirect back to after authorization"),
    scope: z.array(z.string().min(1)).optional().describe("OAuth scopes to request"),
  })
  .strict();

const callbackSchema = z
  .object({
    state: z.string().min(1).describe("Opaque CSRF-prevention value"),
    code: z.string().min(1).describe("Authorization code from the connector"),
  })
  .strict();

const revokeSchema = z
  .object({
    serviceId: z.string().min(1).describe("Service provider id, e.g. pipedrive"),
    applicationId: z.string().min(1).describe("Apideck application id"),
    state: z.string().min(1).describe("Opaque CSRF-prevention value"),
    redirectUri: z.string().min(1).describe("URL to redirect back to after revoking"),
  })
  .strict();

const connectionsAllSchema = z
  .object({
    api: z.string().min(1).optional().describe("Scope results to a Unified API, e.g. crm"),
    configured: z.boolean().optional().describe("Scope to configured or unconfigured connections"),
  })
  .strict();

const connectionBodySchema = connectionKeySchema.extend({ body: jsonObjectSchema });

const resourceBodySchema = resourceSchema.extend({ body: jsonObjectSchema });

const customMappingBodySchema = customMappingSchema.extend({ body: jsonObjectSchema });

const consumersAllSchema = z.object({ ...pagingSchema }).strict();

const consumersAddSchema = z.object({ body: jsonObjectSchema }).strict();

const consumerIdSchema = z
  .object({ consumerId: z.string().min(1).describe("ID of the consumer") })
  .strict();

const consumerUpdateSchema = z
  .object({
    consumerId: z.string().min(1).describe("ID of the consumer"),
    body: jsonObjectSchema,
  })
  .strict();

const requestCountsSchema = z
  .object({
    consumerId: z.string().min(1).describe("ID of the consumer"),
    startDatetime: z.string().min(1).describe("ISO datetime lower bound"),
    endDatetime: z.string().min(1).describe("ISO datetime upper bound"),
  })
  .strict();

const logsAllSchema = z
  .object({
    filter: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional()
      .describe("deepObject filter, e.g. { connector_id: 'crm+salesforce' }"),
    ...pagingSchema,
  })
  .strict();

const sessionsCreateSchema = z.object({ body: jsonObjectSchema.optional() }).strict();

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
      name: "connections_authorize",
      description:
        "Build the OAuth authorize redirect for a connector (GET /vault/authorize/{service_id}/{application_id}).",
      method: "GET",
      path: "/vault/authorize/{service_id}/{application_id}",
      operationId: "connectionsAuthorize",
      inputSchema: authorizeSchema,
      handler: (input) =>
        run(authorizeSchema, input, async (parsed) =>
          client.connectionsAuthorize({
            serviceId: parsed.serviceId,
            applicationId: parsed.applicationId,
            state: parsed.state,
            redirectUri: parsed.redirectUri,
            scope: parsed.scope,
          })
        ),
    },
    {
      name: "connections_callback",
      description:
        "Handle the OAuth callback after a user authorized a connector (GET /vault/callback).",
      method: "GET",
      path: "/vault/callback",
      operationId: "connectionsCallback",
      inputSchema: callbackSchema,
      handler: (input) =>
        run(callbackSchema, input, async (parsed) =>
          client.connectionsCallback({ state: parsed.state, code: parsed.code })
        ),
    },
    {
      name: "connections_all",
      description:
        "List every connection with its assets to render an integrations page (GET /vault/connections).",
      method: "GET",
      path: "/vault/connections",
      operationId: "connectionsAll",
      inputSchema: connectionsAllSchema,
      handler: (input) =>
        run(connectionsAllSchema, input, async (parsed) =>
          client.connectionsAll({ api: parsed.api, configured: parsed.configured })
        ),
    },
    {
      name: "connections_delete",
      description:
        "Delete a connection for a consumer (DELETE /vault/connections/{unified_api}/{service_id}).",
      method: "DELETE",
      path: "/vault/connections/{unified_api}/{service_id}",
      operationId: "connectionsDelete",
      inputSchema: connectionKeySchema,
      handler: (input) =>
        run(connectionKeySchema, input, async (parsed) =>
          client.connectionsDelete({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
          })
        ),
    },
    {
      name: "connections_one",
      description:
        "Get a single connection for a consumer (GET /vault/connections/{unified_api}/{service_id}).",
      method: "GET",
      path: "/vault/connections/{unified_api}/{service_id}",
      operationId: "connectionsOne",
      inputSchema: connectionKeySchema,
      handler: (input) =>
        run(connectionKeySchema, input, async (parsed) =>
          client.connectionsOne({ unifiedApi: parsed.unifiedApi, serviceId: parsed.serviceId })
        ),
    },
    {
      name: "connections_update",
      description:
        "Update a connection's settings or metadata (PATCH /vault/connections/{unified_api}/{service_id}).",
      method: "PATCH",
      path: "/vault/connections/{unified_api}/{service_id}",
      operationId: "connectionsUpdate",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed) =>
          client.connectionsUpdate({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            body: parsed.body as Connection,
          })
        ),
    },
    {
      name: "connections_add",
      description:
        "Create an authorized connection (POST /vault/connections/{unified_api}/{service_id}).",
      method: "POST",
      path: "/vault/connections/{unified_api}/{service_id}",
      operationId: "connectionsAdd",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed) =>
          client.connectionsAdd({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            body: parsed.body as Connection,
          })
        ),
    },
    {
      name: "connections_import",
      description:
        "Import existing credentials into a connection (POST /vault/connections/{unified_api}/{service_id}/import).",
      method: "POST",
      path: "/vault/connections/{unified_api}/{service_id}/import",
      operationId: "connectionsImport",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed) =>
          client.connectionsImport({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "connections_token",
      description:
        "Fetch and store an access token for a client_credentials connection (POST /vault/connections/{unified_api}/{service_id}/token).",
      method: "POST",
      path: "/vault/connections/{unified_api}/{service_id}/token",
      operationId: "connectionsToken",
      inputSchema: connectionKeySchema,
      handler: (input) =>
        run(connectionKeySchema, input, async (parsed) =>
          client.connectionsToken({ unifiedApi: parsed.unifiedApi, serviceId: parsed.serviceId })
        ),
    },
    {
      name: "connection_settings_all",
      description:
        "Get resource settings and their defaults for a connection (GET /vault/connections/{unified_api}/{service_id}/{resource}/config).",
      method: "GET",
      path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
      operationId: "connectionSettingsAll",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) =>
          client.connectionSettingsAll({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            resource: parsed.resource,
          })
        ),
    },
    {
      name: "connection_settings_update",
      description:
        "Update default values for a connection resource's settings (PATCH /vault/connections/{unified_api}/{service_id}/{resource}/config).",
      method: "PATCH",
      path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
      operationId: "connectionSettingsUpdate",
      inputSchema: resourceBodySchema,
      handler: (input) =>
        run(resourceBodySchema, input, async (parsed) =>
          client.connectionSettingsUpdate({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            resource: parsed.resource,
            body: parsed.body as Connection,
          })
        ),
    },
    {
      name: "custom_fields_all",
      description:
        "List custom fields for a connection resource (GET /vault/connections/{unified_api}/{service_id}/{resource}/custom-fields).",
      method: "GET",
      path: "/vault/connections/{unified_api}/{service_id}/{resource}/custom-fields",
      operationId: "customFieldsAll",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) =>
          client.customFieldsAll({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            resource: parsed.resource,
          })
        ),
    },
    {
      name: "connections_example",
      description:
        "Get a downstream example payload for a connection resource (GET /vault/connections/{unified_api}/{service_id}/{resource}/example).",
      method: "GET",
      path: "/vault/connections/{unified_api}/{service_id}/{resource}/example",
      operationId: "connectionsExample",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) =>
          client.connectionsExample({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            resource: parsed.resource,
          })
        ),
    },
    {
      name: "connections_schema",
      description:
        "Get an approximate JSON schema for a connection resource (GET /vault/connections/{unified_api}/{service_id}/{resource}/schema).",
      method: "GET",
      path: "/vault/connections/{unified_api}/{service_id}/{resource}/schema",
      operationId: "connectionsSchema",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed) =>
          client.connectionsSchema({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            resource: parsed.resource,
          })
        ),
    },
    {
      name: "consumers_all",
      description:
        "List application consumers with aggregated request counts (GET /vault/consumers).",
      method: "GET",
      path: "/vault/consumers",
      operationId: "consumersAll",
      inputSchema: consumersAllSchema,
      handler: (input) =>
        run(consumersAllSchema, input, async (parsed) =>
          client.consumersAll({ cursor: parsed.cursor, limit: parsed.limit })
        ),
    },
    {
      name: "consumers_add",
      description: "Create a consumer (POST /vault/consumers).",
      method: "POST",
      path: "/vault/consumers",
      operationId: "consumersAdd",
      inputSchema: consumersAddSchema,
      handler: (input) =>
        run(consumersAddSchema, input, async (parsed) =>
          client.consumersAdd({ body: parsed.body as Consumer })
        ),
    },
    {
      name: "consumers_delete",
      description:
        "Delete a consumer and all their connections and credentials (DELETE /vault/consumers/{consumer_id}).",
      method: "DELETE",
      path: "/vault/consumers/{consumer_id}",
      operationId: "consumersDelete",
      inputSchema: consumerIdSchema,
      handler: (input) =>
        run(consumerIdSchema, input, async (parsed) =>
          client.consumersDelete({ consumerId: parsed.consumerId })
        ),
    },
    {
      name: "consumers_one",
      description: "Get a consumer with aggregated counts (GET /vault/consumers/{consumer_id}).",
      method: "GET",
      path: "/vault/consumers/{consumer_id}",
      operationId: "consumersOne",
      inputSchema: consumerIdSchema,
      handler: (input) =>
        run(consumerIdSchema, input, async (parsed) =>
          client.consumersOne({ consumerId: parsed.consumerId })
        ),
    },
    {
      name: "consumers_update",
      description:
        "Update consumer metadata such as name and email (PATCH /vault/consumers/{consumer_id}).",
      method: "PATCH",
      path: "/vault/consumers/{consumer_id}",
      operationId: "consumersUpdate",
      inputSchema: consumerUpdateSchema,
      handler: (input) =>
        run(consumerUpdateSchema, input, async (parsed) =>
          client.consumersUpdate({ consumerId: parsed.consumerId, body: parsed.body })
        ),
    },
    {
      name: "consumer_request_counts_all",
      description:
        "Get consumer request counts within a datetime range (GET /vault/consumers/{consumer_id}/stats).",
      method: "GET",
      path: "/vault/consumers/{consumer_id}/stats",
      operationId: "consumerRequestCountsAll",
      inputSchema: requestCountsSchema,
      handler: (input) =>
        run(requestCountsSchema, input, async (parsed) =>
          client.consumerRequestCountsAll({
            consumerId: parsed.consumerId,
            startDatetime: parsed.startDatetime,
            endDatetime: parsed.endDatetime,
          })
        ),
    },
    {
      name: "custom_mappings_delete",
      description:
        "Delete a custom mapping (DELETE /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}).",
      method: "DELETE",
      path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      operationId: "customMappingsDelete",
      inputSchema: customMappingSchema,
      handler: (input) =>
        run(customMappingSchema, input, async (parsed) =>
          client.customMappingsDelete({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            targetFieldId: parsed.targetFieldId,
          })
        ),
    },
    {
      name: "custom_mappings_one",
      description:
        "Get a custom mapping (GET /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}).",
      method: "GET",
      path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      operationId: "customMappingsOne",
      inputSchema: customMappingSchema,
      handler: (input) =>
        run(customMappingSchema, input, async (parsed) =>
          client.customMappingsOne({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            targetFieldId: parsed.targetFieldId,
          })
        ),
    },
    {
      name: "custom_mappings_update",
      description:
        "Update a custom mapping (PATCH /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}).",
      method: "PATCH",
      path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      operationId: "customMappingsUpdate",
      inputSchema: customMappingBodySchema,
      handler: (input) =>
        run(customMappingBodySchema, input, async (parsed) =>
          client.customMappingsUpdate({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            targetFieldId: parsed.targetFieldId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "custom_mappings_add",
      description:
        "Create a custom mapping (POST /vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}).",
      method: "POST",
      path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
      operationId: "customMappingsAdd",
      inputSchema: customMappingBodySchema,
      handler: (input) =>
        run(customMappingBodySchema, input, async (parsed) =>
          client.customMappingsAdd({
            unifiedApi: parsed.unifiedApi,
            serviceId: parsed.serviceId,
            targetFieldId: parsed.targetFieldId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "logs_all",
      description: "List consumer request logs (GET /vault/logs).",
      method: "GET",
      path: "/vault/logs",
      operationId: "logsAll",
      inputSchema: logsAllSchema,
      handler: (input) =>
        run(logsAllSchema, input, async (parsed) =>
          client.logsAll({ filter: parsed.filter, cursor: parsed.cursor, limit: parsed.limit })
        ),
    },
    {
      name: "connections_revoke",
      description:
        "Build the OAuth revoke redirect for a connector (GET /vault/revoke/{service_id}/{application_id}).",
      method: "GET",
      path: "/vault/revoke/{service_id}/{application_id}",
      operationId: "connectionsRevoke",
      inputSchema: revokeSchema,
      handler: (input) =>
        run(revokeSchema, input, async (parsed) =>
          client.connectionsRevoke({
            serviceId: parsed.serviceId,
            applicationId: parsed.applicationId,
            state: parsed.state,
            redirectUri: parsed.redirectUri,
          })
        ),
    },
    {
      name: "sessions_create",
      description:
        "Create a short-lived Hosted Vault session for a consumer (POST /vault/sessions).",
      method: "POST",
      path: "/vault/sessions",
      operationId: "sessionsCreate",
      inputSchema: sessionsCreateSchema,
      handler: (input) =>
        run(sessionsCreateSchema, input, async (parsed) =>
          client.sessionsCreate({ body: parsed.body as Session | undefined })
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
