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
import { jsonObjectSchema, segmentSchema } from "./schema";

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

const pagingSchema = {
  cursor: z.string().max(512).min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
};

const connectionKeyShape = {
  unifiedApi: segmentSchema("Unified API, e.g. crm"),
  serviceId: segmentSchema("Service provider id, e.g. pipedrive"),
};

const resourceShape = {
  ...connectionKeyShape,
  resource: segmentSchema("Name of the resource (plural), e.g. leads"),
};

const redirectUriSchema = z
  .string()
  .min(1)
  .max(2_048)
  .refine((value) => /^https?:\/\//i.test(value), { message: "redirectUri must be http(s)" })
  .describe("URL to redirect back to after authorization");

const connectionKeySchema = z.object(connectionKeyShape).strict();
const resourceSchema = z.object(resourceShape).strict();
const customMappingSchema = z
  .object({
    ...connectionKeyShape,
    targetFieldId: segmentSchema("Target field id, e.g. hris+employees+first_aid_training"),
  })
  .strict();

const authorizeSchema = z
  .object({
    serviceId: segmentSchema("Service provider id, e.g. pipedrive"),
    applicationId: segmentSchema("Apideck application id"),
    state: z.string().min(1).max(256).describe("Opaque CSRF-prevention value"),
    redirectUri: redirectUriSchema,
    scope: z
      .array(z.string().min(1).max(128))
      .max(32)
      .optional()
      .describe("OAuth scopes to request"),
  })
  .strict();

const callbackSchema = z
  .object({
    state: z.string().min(1).max(256).describe("Opaque CSRF-prevention value"),
    code: z.string().min(1).max(2_048).describe("Authorization code from the connector"),
  })
  .strict();

const revokeSchema = z
  .object({
    serviceId: segmentSchema("Service provider id, e.g. pipedrive"),
    applicationId: segmentSchema("Apideck application id"),
    state: z.string().min(1).max(256).describe("Opaque CSRF-prevention value"),
    redirectUri: redirectUriSchema,
  })
  .strict();

const connectionsAllSchema = z
  .object({
    api: z.string().min(1).max(64).optional().describe("Scope results to a Unified API, e.g. crm"),
    configured: z.boolean().optional().describe("Scope to configured or unconfigured connections"),
  })
  .strict();

const connectionBodySchema = connectionKeySchema.extend({ body: jsonObjectSchema });

const resourceBodySchema = resourceSchema.extend({ body: jsonObjectSchema });

const customMappingBodySchema = customMappingSchema.extend({ body: jsonObjectSchema });

const consumersAllSchema = z.object({ ...pagingSchema }).strict();

const consumersAddSchema = z.object({ body: jsonObjectSchema }).strict();

const consumerIdSchema = z.object({ consumerId: segmentSchema("ID of the consumer") }).strict();

const consumerUpdateSchema = z
  .object({
    consumerId: segmentSchema("ID of the consumer"),
    body: jsonObjectSchema,
  })
  .strict();

const requestCountsSchema = z
  .object({
    consumerId: segmentSchema("ID of the consumer"),
    startDatetime: z.string().min(1).max(64).describe("ISO datetime lower bound"),
    endDatetime: z.string().min(1).max(64).describe("ISO datetime upper bound"),
  })
  .strict();

const logsAllSchema = z
  .object({
    filter: z
      .record(
        z
          .string()
          .min(1)
          .max(128)
          .refine((key) => key !== "__proto__" && key !== "constructor" && key !== "prototype", {
            message: "Unsafe object key",
          }),
        z.union([z.string().max(512), z.number().finite(), z.boolean()])
      )
      .refine((value) => Object.keys(value).length <= 32, { message: "Filter too large" })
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
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/(api[_-]?key|token|secret|password)=[^&\s]+/gi, "$1=[REDACTED]");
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
  const check = schema.safeParse(input);
  if (!check.success) {
    return errorResult(new Error("Invalid input for tool schema"));
  }
  try {
    return textResult(await execute(check.data));
  } catch (error) {
    return errorResult(error);
  }
}

type Schema = z.ZodTypeAny;

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, parsed: unknown) => Promise<unknown>;
}

const keyFields = (parsed: unknown): { unifiedApi: string; serviceId: string } => {
  const value = parsed as { unifiedApi: string; serviceId: string };
  return { unifiedApi: value.unifiedApi, serviceId: value.serviceId };
};

const TOOL_DEFS: readonly ToolDef[] = [
  {
    name: "connections_authorize",
    description: "Build the OAuth authorize redirect for a connector.",
    method: "GET",
    path: "/vault/authorize/{service_id}/{application_id}",
    operationId: "connectionsAuthorize",
    inputSchema: authorizeSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof authorizeSchema>;
      return client.connectionsAuthorize({
        serviceId: p.serviceId,
        applicationId: p.applicationId,
        state: p.state,
        redirectUri: p.redirectUri,
        scope: p.scope,
      });
    },
  },
  {
    name: "connections_callback",
    description: "Handle the OAuth callback after a user authorized a connector.",
    method: "GET",
    path: "/vault/callback",
    operationId: "connectionsCallback",
    inputSchema: callbackSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof callbackSchema>;
      return client.connectionsCallback({ state: p.state, code: p.code });
    },
  },
  {
    name: "connections_all",
    description: "List every connection with its assets to render an integrations page.",
    method: "GET",
    path: "/vault/connections",
    operationId: "connectionsAll",
    inputSchema: connectionsAllSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof connectionsAllSchema>;
      return client.connectionsAll({ api: p.api, configured: p.configured });
    },
  },
  {
    name: "connections_delete",
    description: "Delete a connection for a consumer.",
    method: "DELETE",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsDelete",
    inputSchema: connectionKeySchema,
    execute: (client, parsed) => client.connectionsDelete(keyFields(parsed)),
  },
  {
    name: "connections_one",
    description: "Get a single connection for a consumer.",
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsOne",
    inputSchema: connectionKeySchema,
    execute: (client, parsed) => client.connectionsOne(keyFields(parsed)),
  },
  {
    name: "connections_update",
    description: "Update a connection's settings or metadata.",
    method: "PATCH",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsUpdate",
    inputSchema: connectionBodySchema,
    execute: (client, parsed) =>
      client.connectionsUpdate({
        ...keyFields(parsed),
        body: (parsed as { body: Connection }).body,
      }),
  },
  {
    name: "connections_add",
    description: "Create an authorized connection.",
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}",
    operationId: "connectionsAdd",
    inputSchema: connectionBodySchema,
    execute: (client, parsed) =>
      client.connectionsAdd({ ...keyFields(parsed), body: (parsed as { body: Connection }).body }),
  },
  {
    name: "connections_import",
    description: "Import existing credentials into a connection.",
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}/import",
    operationId: "connectionsImport",
    inputSchema: connectionBodySchema,
    execute: (client, parsed) =>
      client.connectionsImport({ ...keyFields(parsed), body: (parsed as { body: JsonObject }).body }),
  },
  {
    name: "connections_token",
    description: "Fetch and store an access token for a client_credentials connection.",
    method: "POST",
    path: "/vault/connections/{unified_api}/{service_id}/token",
    operationId: "connectionsToken",
    inputSchema: connectionKeySchema,
    execute: (client, parsed) => client.connectionsToken(keyFields(parsed)),
  },
  {
    name: "connection_settings_all",
    description: "Get resource settings and their defaults for a connection.",
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
    operationId: "connectionSettingsAll",
    inputSchema: resourceSchema,
    execute: (client, parsed) =>
      client.connectionSettingsAll(parsed as z.infer<typeof resourceSchema>),
  },
  {
    name: "connection_settings_update",
    description: "Update default values for a connection resource's settings.",
    method: "PATCH",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/config",
    operationId: "connectionSettingsUpdate",
    inputSchema: resourceBodySchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof resourceBodySchema>;
      return client.connectionSettingsUpdate({
        unifiedApi: p.unifiedApi,
        serviceId: p.serviceId,
        resource: p.resource,
        body: p.body as Connection,
      });
    },
  },
  {
    name: "custom_fields_all",
    description: "List custom fields for a connection resource.",
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/custom-fields",
    operationId: "customFieldsAll",
    inputSchema: resourceSchema,
    execute: (client, parsed) =>
      client.customFieldsAll(parsed as z.infer<typeof resourceSchema>),
  },
  {
    name: "connections_example",
    description: "Get a downstream example payload for a connection resource.",
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/example",
    operationId: "connectionsExample",
    inputSchema: resourceSchema,
    execute: (client, parsed) =>
      client.connectionsExample(parsed as z.infer<typeof resourceSchema>),
  },
  {
    name: "connections_schema",
    description: "Get an approximate JSON schema for a connection resource.",
    method: "GET",
    path: "/vault/connections/{unified_api}/{service_id}/{resource}/schema",
    operationId: "connectionsSchema",
    inputSchema: resourceSchema,
    execute: (client, parsed) =>
      client.connectionsSchema(parsed as z.infer<typeof resourceSchema>),
  },
  {
    name: "consumers_all",
    description: "List application consumers with aggregated request counts.",
    method: "GET",
    path: "/vault/consumers",
    operationId: "consumersAll",
    inputSchema: consumersAllSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof consumersAllSchema>;
      return client.consumersAll({ cursor: p.cursor, limit: p.limit });
    },
  },
  {
    name: "consumers_add",
    description: "Create a consumer.",
    method: "POST",
    path: "/vault/consumers",
    operationId: "consumersAdd",
    inputSchema: consumersAddSchema,
    execute: (client, parsed) =>
      client.consumersAdd({ body: (parsed as { body: Consumer }).body }),
  },
  {
    name: "consumers_delete",
    description: "Delete a consumer and all their connections and credentials.",
    method: "DELETE",
    path: "/vault/consumers/{consumer_id}",
    operationId: "consumersDelete",
    inputSchema: consumerIdSchema,
    execute: (client, parsed) =>
      client.consumersDelete({ consumerId: (parsed as { consumerId: string }).consumerId }),
  },
  {
    name: "consumers_one",
    description: "Get a consumer with aggregated counts.",
    method: "GET",
    path: "/vault/consumers/{consumer_id}",
    operationId: "consumersOne",
    inputSchema: consumerIdSchema,
    execute: (client, parsed) =>
      client.consumersOne({ consumerId: (parsed as { consumerId: string }).consumerId }),
  },
  {
    name: "consumers_update",
    description: "Update consumer metadata such as name and email.",
    method: "PATCH",
    path: "/vault/consumers/{consumer_id}",
    operationId: "consumersUpdate",
    inputSchema: consumerUpdateSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof consumerUpdateSchema>;
      return client.consumersUpdate({ consumerId: p.consumerId, body: p.body });
    },
  },
  {
    name: "consumer_request_counts_all",
    description: "Get consumer request counts within a datetime range.",
    method: "GET",
    path: "/vault/consumers/{consumer_id}/stats",
    operationId: "consumerRequestCountsAll",
    inputSchema: requestCountsSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof requestCountsSchema>;
      return client.consumerRequestCountsAll({
        consumerId: p.consumerId,
        startDatetime: p.startDatetime,
        endDatetime: p.endDatetime,
      });
    },
  },
  {
    name: "custom_mappings_delete",
    description: "Delete a custom mapping.",
    method: "DELETE",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsDelete",
    inputSchema: customMappingSchema,
    execute: (client, parsed) => client.customMappingsDelete(mappingFields(parsed)),
  },
  {
    name: "custom_mappings_one",
    description: "Get a custom mapping.",
    method: "GET",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsOne",
    inputSchema: customMappingSchema,
    execute: (client, parsed) => client.customMappingsOne(mappingFields(parsed)),
  },
  {
    name: "custom_mappings_update",
    description: "Update a custom mapping.",
    method: "PATCH",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsUpdate",
    inputSchema: customMappingBodySchema,
    execute: (client, parsed) =>
      client.customMappingsUpdate({
        ...mappingFields(parsed),
        body: (parsed as { body: JsonObject }).body,
      }),
  },
  {
    name: "custom_mappings_add",
    description: "Create a custom mapping.",
    method: "POST",
    path: "/vault/custom-mappings/{unified_api}/{service_id}/{target_field_id}",
    operationId: "customMappingsAdd",
    inputSchema: customMappingBodySchema,
    execute: (client, parsed) =>
      client.customMappingsAdd({
        ...mappingFields(parsed),
        body: (parsed as { body: JsonObject }).body,
      }),
  },
  {
    name: "logs_all",
    description: "List consumer request logs.",
    method: "GET",
    path: "/vault/logs",
    operationId: "logsAll",
    inputSchema: logsAllSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof logsAllSchema>;
      return client.logsAll({ filter: p.filter, cursor: p.cursor, limit: p.limit });
    },
  },
  {
    name: "connections_revoke",
    description: "Build the OAuth revoke redirect for a connector.",
    method: "GET",
    path: "/vault/revoke/{service_id}/{application_id}",
    operationId: "connectionsRevoke",
    inputSchema: revokeSchema,
    execute: (client, parsed) => {
      const p = parsed as z.infer<typeof revokeSchema>;
      return client.connectionsRevoke({
        serviceId: p.serviceId,
        applicationId: p.applicationId,
        state: p.state,
        redirectUri: p.redirectUri,
      });
    },
  },
  {
    name: "sessions_create",
    description: "Create a short-lived Hosted Vault session for a consumer.",
    method: "POST",
    path: "/vault/sessions",
    operationId: "sessionsCreate",
    inputSchema: sessionsCreateSchema,
    execute: (client, parsed) =>
      client.sessionsCreate({ body: (parsed as { body?: Session }).body }),
  },
];

function mappingFields(parsed: unknown): {
  unifiedApi: string;
  serviceId: string;
  targetFieldId: string;
} {
  const value = parsed as { unifiedApi: string; serviceId: string; targetFieldId: string };
  return {
    unifiedApi: value.unifiedApi,
    serviceId: value.serviceId,
    targetFieldId: value.targetFieldId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: `${def.description} (${def.method} ${def.path}).`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, (parsed) => def.execute(client, parsed)),
  }));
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
