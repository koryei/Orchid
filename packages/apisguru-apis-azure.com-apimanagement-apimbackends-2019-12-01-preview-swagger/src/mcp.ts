import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
  type BackendReconnectContract,
  type BackendUpdateParameters,
  type ClientOptions,
  type EntityState,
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

/** Semantic MCP server exposing every operation of the Backend provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimbackends-2019-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PATH}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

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

const backendIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Identifier of the Backend entity. Must be unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for unconditional update/delete");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const servicePathShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
} as const;

const backendPathShape = { ...servicePathShape, backendId: backendIdSchema } as const;

const protocolSchema = z
  .enum(["http", "soap"])
  .describe("Backend communication protocol");

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional().describe("Validate the SSL certificate chain"),
    validateCertificateName: z.boolean().optional().describe("Validate the SSL certificate name"),
  })
  .strict();

const proxySchema = z
  .object({
    url: z.string().min(1).max(2000).describe("WebProxy server absolute URI"),
    username: z.string().optional().describe("Username to connect to the WebProxy server"),
    password: z.string().optional().describe("Password to connect to the WebProxy server"),
  })
  .strict();

const credentialsSchema = z
  .object({
    authorization: z
      .object({ scheme: z.string().min(1).max(100), parameter: z.string().min(1).max(300) })
      .strict()
      .optional(),
    certificate: z.array(z.string()).max(32).optional(),
    header: z.record(z.array(z.string())).optional(),
    query: z.record(z.array(z.string())).optional(),
  })
  .strict();

const serviceFabricClusterSchema = z
  .object({
    clientCertificatethumbprint: z.string().describe("Client certificate thumbprint for the management endpoint"),
    managementEndpoints: z.array(z.string()).describe("The cluster management endpoint"),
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
  .strict();

const backendBaseShape = {
  credentials: credentialsSchema.optional(),
  description: z.string().min(1).max(2000).optional().describe("Backend description"),
  properties: z
    .object({ serviceFabricCluster: serviceFabricClusterSchema.optional() })
    .strict()
    .optional()
    .describe("Properties specific to the Backend type"),
  proxy: proxySchema.optional(),
  resourceId: z.string().min(1).max(2000).optional().describe("Management URI of the resource in an external system"),
  title: z.string().min(1).max(300).optional().describe("Backend title"),
  tls: tlsSchema.optional(),
} as const;

const backendContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        ...backendBaseShape,
        protocol: protocolSchema,
        url: z.string().min(1).max(2000).describe("Runtime URL of the Backend"),
      })
      .strict(),
  })
  .strict();

const backendUpdateSchema = z
  .object({
    properties: z
      .object({
        ...backendBaseShape,
        protocol: protocolSchema.optional(),
        url: z.string().min(1).max(2000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const reconnectSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        after: z
          .string()
          .regex(/^P(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+S)?)?$/)
          .optional()
          .describe("ISO8601 duration after which reconnect is initiated (minimum PT2M)"),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...servicePathShape,
    filter: z
      .string()
      .optional()
      .describe("OData filter over name, title and url (ge, le, eq, ne, gt, lt, substringof, contains, startswith, endswith)"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({ ...backendPathShape, ifMatch: ifMatchSchema, apiVersion: apiVersionSchema })
  .strict();

const getSchema = z.object({ ...backendPathShape, apiVersion: apiVersionSchema }).strict();

const entityTagSchema = z.object({ ...backendPathShape, apiVersion: apiVersionSchema }).strict();

const updateSchema = z
  .object({
    ...backendPathShape,
    ifMatch: ifMatchSchema,
    body: backendUpdateSchema.describe("Update parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...backendPathShape,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity; required when updating"),
    body: backendContractSchema.describe("Create parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const reconnectBodySchema = z
  .object({
    ...backendPathShape,
    body: reconnectSchema.optional().describe("Reconnect request parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${error.message}` }], isError: true };
  }
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
  return {
    content: [{ type: "text", text: error instanceof Error ? error.message : "Unknown error" }],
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

type ListInput = z.infer<typeof listSchema>;
type DeleteInput = z.infer<typeof deleteSchema>;
type GetInput = z.infer<typeof getSchema>;
type EntityTagInput = z.infer<typeof entityTagSchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type ReconnectInput = z.infer<typeof reconnectBodySchema>;

function pathOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  backendId?: string;
}): Record<string, string> {
  const base = {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
  return parsed.backendId === undefined ? base : { ...base, backendId: parsed.backendId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backend_list_by_service",
      description: `Lists a collection of backends in the specified service instance (GET ${BACKENDS_PATH}).`,
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input: unknown) =>
        run(listSchema, input, async (parsed: ListInput): Promise<BackendCollection> =>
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
      name: "backend_delete",
      description: `Deletes the specified backend (DELETE ${BACKEND_PATH}).`,
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: deleteSchema,
      handler: (input: unknown) =>
        run(deleteSchema, input, async (parsed: DeleteInput): Promise<Record<string, boolean>> => {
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
          return { deleted: true };
        }),
    },
    {
      name: "backend_get",
      description: `Gets the details of the backend specified by its identifier (GET ${BACKEND_PATH}).`,
      method: "GET",
      path: BACKEND_PATH,
      operationId: "Backend_Get",
      inputSchema: getSchema,
      handler: (input: unknown) =>
        run(getSchema, input, async (parsed: GetInput): Promise<BackendContract> =>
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
      name: "backend_get_entity_tag",
      description: `Gets the entity state (ETag) version of the backend (HEAD ${BACKEND_PATH}).`,
      method: "HEAD",
      path: BACKEND_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input: unknown) =>
        run(entityTagSchema, input, async (parsed: EntityTagInput): Promise<EntityState> =>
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
      name: "backend_update",
      description: `Updates an existing backend (PATCH ${BACKEND_PATH}).`,
      method: "PATCH",
      path: BACKEND_PATH,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input: unknown) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<Record<string, boolean>> => {
          await client.backendUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as BackendUpdateParameters,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "backend_create_or_update",
      description: `Creates or updates a backend (PUT ${BACKEND_PATH}).`,
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input: unknown) =>
        run(createOrUpdateSchema, input, async (parsed: CreateOrUpdateInput): Promise<BackendContract> =>
          client.backendCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              ifMatch: parsed.ifMatch,
              body: parsed.body as BackendContract,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "backend_reconnect",
      description: `Notifies the APIM proxy to create a new connection to the backend (POST ${RECONNECT_PATH}).`,
      method: "POST",
      path: RECONNECT_PATH,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectBodySchema,
      handler: (input: unknown) =>
        run(reconnectBodySchema, input, async (parsed: ReconnectInput): Promise<Record<string, boolean>> => {
          await client.backendReconnect(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              body: parsed.body as BackendReconnectContract | undefined,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { reconnected: true };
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

export type { ClientOptions };
