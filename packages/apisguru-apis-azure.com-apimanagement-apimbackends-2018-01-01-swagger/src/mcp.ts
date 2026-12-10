import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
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

/** Semantic MCP server exposing every operation of the Backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimbackends-2018-01-01-swagger";
const SERVER_VERSION = "2018-01-01";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PREFIX}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendid}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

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
const backendid = z
  .string()
  .min(1)
  .max(80)
  .regex(/(^[\w]+$)|(^[\w][\w-]+[\w]$)/, "Invalid backend identifier")
  .describe("Identifier of the Backend entity, unique in the service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (defaults to 2018-01-01)");
const ifMatch = z
  .string()
  .min(1)
  .describe('ETag of the entity; "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const protocol = z.enum(["http", "soap"]).describe("Backend communication protocol");

const authorizationSchema = z
  .object({
    parameter: z.string().min(1).max(300).describe("Authentication Parameter value"),
    scheme: z.string().min(1).max(100).describe("Authentication Scheme name"),
  })
  .strict()
  .describe("Authorization header information");

const credentialsSchema = z
  .object({
    authorization: authorizationSchema.optional(),
    certificate: z
      .array(z.string())
      .max(32)
      .optional()
      .describe("List of Client Certificate Thumbprint"),
    header: z
      .record(z.array(z.string()))
      .optional()
      .describe("Header Parameter description"),
    query: z.record(z.array(z.string())).optional().describe("Query Parameter description"),
  })
  .strict()
  .describe("Details of the Credentials used to connect to Backend");

const x509NameSchema = z
  .object({
    issuerCertificateThumbprint: z.string().optional().describe("Thumbprint for the Issuer of the Certificate"),
    name: z.string().optional().describe("Common Name of the Certificate"),
  })
  .strict();

const serviceFabricSchema = z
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
    serverX509Names: z.array(x509NameSchema).optional().describe("Server X509 Certificate Names Collection"),
  })
  .strict();

const propertiesSchema = z
  .object({ serviceFabricCluster: serviceFabricSchema.optional() })
  .strict()
  .describe("Properties specific to the Backend Type");

const proxySchema = z
  .object({
    url: z.string().min(1).max(2000).describe("WebProxy Server AbsoluteUri property"),
    username: z.string().optional().describe("Username to connect to the WebProxy server"),
    password: z.string().optional().describe("Password to connect to the WebProxy Server"),
  })
  .strict()
  .describe("Details of the Backend WebProxy Server");

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional().describe("Flag indicating whether SSL certificate chain validation should be done"),
    validateCertificateName: z.boolean().optional().describe("Flag indicating whether SSL certificate name validation should be done"),
  })
  .strict()
  .describe("Properties controlling TLS Certificate Validation");

const baseParameters = {
  credentials: credentialsSchema.optional(),
  description: z.string().min(1).max(2000).optional().describe("Backend Description"),
  properties: propertiesSchema.optional(),
  proxy: proxySchema.optional(),
  resourceId: z
    .string()
    .min(1)
    .max(2000)
    .optional()
    .describe("Management Uri of the Resource in External System"),
  title: z.string().min(1).max(300).optional().describe("Backend Title"),
  tls: tlsSchema.optional(),
};

const backendContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: z
      .object({
        ...baseParameters,
        protocol,
        url: z.string().min(1).max(2000).describe("Runtime Url of the Backend"),
      })
      .strict()
      .optional()
      .describe("Backend contract properties"),
  })
  .strict()
  .describe("Backend details");

const backendUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        ...baseParameters,
        protocol: protocol.optional(),
        url: z.string().min(1).max(2000).optional().describe("Runtime Url of the Backend"),
      })
      .strict()
      .optional()
      .describe("Parameters supplied to the Update Backend operation"),
  })
  .strict()
  .describe("Backend update parameters");

const backendReconnectContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: z
      .object({
        after: z
          .string()
          .optional()
          .describe("Duration in ISO8601 format after which reconnect will be initiated"),
      })
      .strict()
      .optional()
      .describe("Properties to control reconnect requests"),
  })
  .strict()
  .describe("Reconnect request parameters");

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter; id and host support ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ ...serviceFields, backendid, apiVersion }).strict();

const headSchema = z.object({ ...serviceFields, backendid, apiVersion }).strict();

const deleteSchema = z.object({ ...serviceFields, backendid, ifMatch, apiVersion }).strict();

const updateSchema = z
  .object({
    ...serviceFields,
    backendid,
    ifMatch,
    body: backendUpdateParametersSchema,
    apiVersion,
  })
  .strict();

const createSchema = z
  .object({
    ...serviceFields,
    backendid,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; not required when creating, required when updating"),
    body: backendContractSchema,
    apiVersion,
  })
  .strict();

const reconnectSchema = z
  .object({
    ...serviceFields,
    backendid,
    body: backendReconnectContractSchema.optional(),
    apiVersion,
  })
  .strict();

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
        "Lists a collection of backends in the specified API Management service instance, with OData filtering and paging.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BackendCollection> =>
          client.backendsList(parsed)
        ),
    },
    {
      name: "backend_delete",
      description:
        "Deletes the specified backend. Requires an If-Match entity state version, or * for an unconditional delete.",
      method: "DELETE",
      path: BACKEND_PATH,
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
      path: BACKEND_PATH,
      operationId: "Backend_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<BackendContract> => client.backendGet(parsed)),
    },
    {
      name: "backend_get_entity_tag",
      description: "Gets the entity state (Etag) version of the backend specified by its identifier.",
      method: "HEAD",
      path: BACKEND_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed): Promise<EntityState> =>
          client.backendGetEntityTag(parsed)
        ),
    },
    {
      name: "backend_update",
      description:
        "Updates an existing backend. Requires an If-Match entity state version, or * for an unconditional update.",
      method: "PATCH",
      path: BACKEND_PATH,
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
      description:
        "Creates or updates a backend. If-Match is optional when creating and required when updating the entity.",
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendCreateOrUpdate(parsed)
        ),
    },
    {
      name: "backend_reconnect",
      description:
        "Notifies the APIM proxy to create a new connection to the backend after the specified timeout (2 minutes when omitted).",
      method: "POST",
      path: RECONNECT_PATH,
      operationId: "Backend_Reconnect",
      inputSchema: reconnectSchema,
      handler: (input) =>
        run(reconnectSchema, input, async (parsed): Promise<string> => {
          await client.backendReconnect(parsed);
          return "reconnect requested";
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
