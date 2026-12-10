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

/** Semantic MCP server exposing every operation of the Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimbackends-2018-06-01-preview-swagger";
const SERVER_VERSION = "2018-06-01-preview";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PREFIX}/backends`;
const BACKEND_ITEM_PATH = `${BACKENDS_PATH}/{backendId}`;
const BACKEND_RECONNECT_PATH = `${BACKEND_ITEM_PATH}/reconnect`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const backendId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/, "Invalid backend identifier")
  .describe("Identifier of the Backend entity, unique in the service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const credentialsSchema = z
  .object({
    certificate: z.array(z.string()).optional().describe("List of Client Certificate Thumbprint"),
    header: z.record(z.array(z.string())).optional().describe("Header Parameter description"),
    query: z.record(z.array(z.string())).optional().describe("Query Parameter description"),
    authorization: z
      .object({
        scheme: z.string().min(1).max(100).describe("Authentication Scheme name"),
        parameter: z.string().min(1).max(300).describe("Authentication Parameter value"),
      })
      .strict()
      .optional()
      .describe("Authorization header information"),
  })
  .strict();

const serviceFabricClusterSchema = z
  .object({
    clientCertificatethumbprint: z
      .string()
      .describe("The client certificate thumbprint for the management endpoint"),
    managementEndpoints: z.array(z.string()).describe("The cluster management endpoint"),
    maxPartitionResolutionRetries: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of retries while attempting resolve the partition"),
    serverCertificateThumbprints: z
      .array(z.string())
      .optional()
      .describe("Thumbprints of certificates cluster management service uses for tls communication"),
    serverX509Names: z
      .array(
        z
          .object({
            name: z.string().optional().describe("Common Name of the Certificate"),
            issuerCertificateThumbprint: z
              .string()
              .optional()
              .describe("Thumbprint for the Issuer of the Certificate"),
          })
          .strict()
      )
      .optional()
      .describe("Server X509 Certificate Names Collection"),
  })
  .strict();

const backendPropertiesSchema = z
  .object({
    serviceFabricCluster: serviceFabricClusterSchema.optional(),
  })
  .strict();

const proxySchema = z
  .object({
    url: z.string().min(1).max(2000).describe("WebProxy Server AbsoluteUri property"),
    username: z.string().optional().describe("Username to connect to the WebProxy server"),
    password: z.string().optional().describe("Password to connect to the WebProxy Server"),
  })
  .strict();

const tlsSchema = z
  .object({
    validateCertificateChain: z
      .boolean()
      .optional()
      .describe("Flag indicating whether SSL certificate chain validation should be done"),
    validateCertificateName: z
      .boolean()
      .optional()
      .describe("Flag indicating whether SSL certificate name validation should be done"),
  })
  .strict();

const baseFields = {
  title: z.string().min(1).max(300).optional().describe("Backend Title"),
  description: z.string().min(1).max(2000).optional().describe("Backend Description"),
  resourceId: z
    .string()
    .min(1)
    .max(2000)
    .optional()
    .describe("Management Uri of the Resource in External System"),
  properties: backendPropertiesSchema.optional(),
  credentials: credentialsSchema.optional(),
  proxy: proxySchema.optional(),
  tls: tlsSchema.optional(),
};

const protocol = z.enum(["http", "soap"]).describe("Backend communication protocol");
const backendUrl = z.string().min(1).max(2000).describe("Runtime Url of the Backend");

const backendContractSchema = z
  .object({
    ...baseFields,
    properties: backendPropertiesSchema.extend({ url: backendUrl, protocol }).strict().optional(),
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
  })
  .strict();

const backendUpdateSchema = z
  .object({
    properties: z
      .object({ ...baseFields, url: backendUrl.optional(), protocol: protocol.optional() })
      .strict()
      .optional(),
  })
  .strict();

const reconnectSchema = z
  .object({
    ...serviceFields,
    backendId,
    after: z
      .string()
      .optional()
      .describe("ISO8601 duration after which reconnect will be initiated, minimum PT2M"),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z.string().optional().describe("OData filter expression"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const idSchema = z.object({ ...serviceFields, backendId }).strict();

const deleteSchema = z.object({ ...serviceFields, backendId, ifMatch }).strict();

const createOrUpdateSchema = z
  .object({ ...serviceFields, backendId, body: backendContractSchema, ifMatch: ifMatch.optional() })
  .strict();

const updateSchema = z.object({ ...serviceFields, backendId, body: backendUpdateSchema, ifMatch }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "backend_list_by_service",
      description:
        "Lists a collection of backends in the specified API Management service instance, with optional OData filter, top and skip paging.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackendCollection> => client.backendsList(parsed)),
    },
    {
      name: "backend_delete",
      description: "Deletes the specified backend. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: BACKEND_ITEM_PATH,
      operationId: "Backend_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.backendDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "backend_get",
      description: "Gets the details of the backend specified by its identifier.",
      method: "GET",
      path: BACKEND_ITEM_PATH,
      operationId: "Backend_Get",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<BackendContract> => {
          const result = await client.backendGet(parsed);
          return result.value;
        }),
    },
    {
      name: "backend_get_entity_tag",
      description: "Gets the entity state (Etag) version of the backend specified by its identifier.",
      method: "HEAD",
      path: BACKEND_ITEM_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<string> => {
          const etag = await client.backendGetEntityTag(parsed);
          return etag ?? "no-etag";
        }),
    },
    {
      name: "backend_update",
      description: "Updates an existing backend. Requires an If-Match entity state version header.",
      method: "PATCH",
      path: BACKEND_ITEM_PATH,
      operationId: "Backend_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.backendUpdate(parsed);
          return "updated";
        }),
    },
    {
      name: "backend_create_or_update",
      description: "Creates or updates a backend. If-Match is optional on create and required on update.",
      method: "PUT",
      path: BACKEND_ITEM_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendCreateOrUpdate(parsed)
        ),
    },
    {
      name: "backend_reconnect",
      description:
        "Notifies the APIM proxy to create a new connection to the backend after the specified timeout (default 2 minutes).",
      method: "POST",
      path: BACKEND_RECONNECT_PATH,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed): Promise<string> => {
          const { after, ...rest } = parsed;
          await client.backendReconnect({
            ...rest,
            body: after === undefined ? undefined : { properties: { after } },
          });
          return "reconnect-accepted";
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
