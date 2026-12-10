import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure API Management Backend service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-21";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const BACKENDS = `${SERVICE_BASE}/backends`;

const BACKEND_BY_ID = `${BACKENDS}/{backendId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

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

const backendIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identifier of the Backend entity, unique in the API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, used for optimistic concurrency");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const backendFields = {
  ...serviceFields,
  backendId: backendIdSchema,
};

const backendSchema = z.object(backendFields).strict();

const backendIfMatchSchema = z
  .object({
    ...backendFields,
    ifMatch: ifMatchSchema,
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter, e.g. \"name eq 'my-backend'\" (supports ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith)"
      ),
    top: z.number().int().positive().max(500).optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const credentialsSchema = z
  .object({
    authorization: z
      .object({ parameter: z.string().optional(), scheme: z.string().optional() })
      .strict()
      .optional(),
    certificate: z.array(z.string()).optional(),
    header: z.record(z.string(), z.array(z.string())).optional(),
    query: z.record(z.string(), z.array(z.string())).optional(),
  })
  .strict();

const proxySchema = z
  .object({
    url: z.string().min(1).describe("WebProxy Server AbsoluteUri property"),
    username: z.string().optional(),
    password: z.string().optional(),
  })
  .strict();

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional(),
    validateCertificateName: z.boolean().optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    serviceFabricCluster: z
      .object({
        clientCertificateId: z.string().optional(),
        clientCertificatethumbprint: z.string().optional(),
        managementEndpoints: z.array(z.string()),
        maxPartitionResolutionRetries: z.number().int().optional(),
        serverCertificateThumbprints: z.array(z.string()).optional(),
        serverX509Names: z
          .array(
            z
              .object({
                issuerCertificateThumbprint: z.string().optional(),
                name: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const protocolSchema = z.enum(["http", "soap"]);

const reconnectBodySchema = z
  .object({
    after: z
      .string()
      .optional()
      .describe("Duration in ISO 8601 format after which the reconnect is retried"),
  })
  .strict();

const createSchema = z
  .object({
    ...backendFields,
    ifMatch: ifMatchSchema.optional(),
    body: z
      .object({
        url: z.string().min(1).describe("Runtime Url of the Backend"),
        title: z.string().optional(),
        description: z.string().optional(),
        resourceId: z.string().optional(),
        protocol: protocolSchema.optional(),
        credentials: credentialsSchema.optional(),
        proxy: proxySchema.optional(),
        tls: tlsSchema.optional(),
        properties: propertiesSchema.optional(),
      })
      .strict(),
  })
  .strict();

const updateSchema = z
  .object({
    ...backendFields,
    ifMatch: ifMatchSchema,
    body: z
      .object({
        url: z.string().min(1).optional(),
        title: z.string().optional(),
        description: z.string().optional(),
        protocol: protocolSchema.optional(),
        credentials: credentialsSchema.optional(),
        proxy: proxySchema.optional(),
        tls: tlsSchema.optional(),
        properties: propertiesSchema.optional(),
      })
      .strict(),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...backendFields,
    body: reconnectBodySchema.optional(),
  })
  .strict();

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
      name: "backend_list_by_service",
      description:
        "Lists a collection of backends in the specified API Management service instance from GET .../service/{serviceName}/backends, with optional OData $filter, $top and $skip.",
      method: "GET",
      path: BACKENDS,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackendCollection> =>
          client.backendListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the backend specified by its identifier via HEAD .../backends/{backendId}.",
      method: "HEAD",
      path: BACKEND_BY_ID,
      operationId: "Backend_GetEntityTag",
      inputSchema: backendSchema,
      handler: (input) =>
        run(backendSchema, input, async (parsed) =>
          client.backendGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_get",
      description:
        "Gets the details of the backend specified by its identifier from GET .../backends/{backendId}.",
      method: "GET",
      path: BACKEND_BY_ID,
      operationId: "Backend_Get",
      inputSchema: backendSchema,
      handler: (input) =>
        run(backendSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_create_or_update",
      description:
        "Creates or updates a backend via PUT .../backends/{backendId}; an optional If-Match ETag turns the call into a conditional update.",
      method: "PUT",
      path: BACKEND_BY_ID,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_update",
      description:
        "Updates an existing backend via PATCH .../backends/{backendId}; the If-Match ETag is mandatory.",
      method: "PATCH",
      path: BACKEND_BY_ID,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_delete",
      description:
        "Deletes the specified backend via DELETE .../backends/{backendId}; the If-Match ETag is mandatory.",
      method: "DELETE",
      path: BACKEND_BY_ID,
      operationId: "Backend_Delete",
      inputSchema: backendIfMatchSchema,
      handler: (input) =>
        run(backendIfMatchSchema, input, async (parsed) => {
          await client.backendDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, backendId: parsed.backendId };
        }),
    },
    {
      name: "backend_reconnect",
      description:
        "Notifies the APIM proxy to create a new connection to the backend after the specified timeout via POST .../backends/{backendId}/reconnect (default timeout 2 minutes).",
      method: "POST",
      path: `${BACKEND_BY_ID}/reconnect`,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed) => {
          await client.backendReconnect(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          );
          return { reconnected: true, backendId: parsed.backendId };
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

export type { ClientOptions };
