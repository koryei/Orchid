import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the API Management backend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-16";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_BASE}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;
const RECONNECT_PATH = `${BACKEND_PATH}/reconnect`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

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
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Identifier of the Backend entity");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-01-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity, required for update and delete operations");

const credentialsSchema = z
  .object({
    certificate: z.array(z.string()).optional().describe("Client certificate thumbprints"),
    header: z.record(z.array(z.string())).optional().describe("Header parameter name-value pairs"),
    query: z.record(z.array(z.string())).optional().describe("Query parameter name-value pairs"),
    authorization: z
      .object({
        scheme: z.enum(["Basic", "Bearer"]).optional().describe("Authentication scheme"),
        parameter: z.string().optional().describe("Authentication parameter value"),
      })
      .strict()
      .optional()
      .describe("Authorization header settings"),
  })
  .strict()
  .describe("Backend credentials to authenticate to the backend");

const proxySchema = z
  .object({
    url: z.string().min(1).describe("WebProxy Server AbsoluteUri property"),
    username: z.string().optional().describe("Username of the proxy"),
    password: z.string().optional().describe("Password of the proxy"),
  })
  .strict()
  .describe("Backend proxy details");

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional().describe("Flag enabling certificate chain validation"),
    validateCertificateName: z.boolean().optional().describe("Flag enabling certificate name validation"),
  })
  .strict()
  .describe("Backend TLS properties");

const backendPropertiesSchema = z
  .object({
    title: z.string().optional().describe("Backend title"),
    description: z.string().optional().describe("Backend description"),
    resourceId: z.string().optional().describe("Management Uri of the Resource in External System"),
    protocol: z.enum(["http", "soap"]).optional().describe("Backend communication protocol"),
    url: z.string().min(1).describe("Runtime Url of the Backend"),
    credentials: credentialsSchema.optional(),
    proxy: proxySchema.optional(),
    tls: tlsSchema.optional(),
    properties: z.record(z.unknown()).optional().describe("Backend Properties contract"),
  })
  .strict()
  .describe("Backend properties contract");

const backendContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: backendPropertiesSchema,
  })
  .strict()
  .describe("Backend details");

const backendUpdateSchema = z
  .object({
    properties: backendPropertiesSchema.partial().optional(),
  })
  .strict()
  .describe("Backend update parameters");

const reconnectSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        after: z.string().optional().describe("Duration in ISO 8601 format after which the reconnect starts"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Reconnect request parameters");

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    filter: z.string().optional().describe("OData filter on name, title or url"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    backendId: backendIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backendMutationSchema = backendSchema.extend({ ifMatch: ifMatchSchema }).strict();

const backendUpsertSchema = backendSchema
  .extend({ body: backendContractSchema, ifMatch: ifMatchSchema })
  .strict();

const backendUpdateParamsSchema = backendMutationSchema.extend({ body: backendUpdateSchema }).strict();

const backendReconnectSchema = backendSchema.extend({ body: reconnectSchema.optional() }).strict();

function textResult(data: unknown): McpToolResult {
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
      description: "Lists a collection of backends in the specified API Management service instance.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_ListByService",
      inputSchema: backendListSchema,
      handler: (input) =>
        run(backendListSchema, input, async (parsed): Promise<BackendCollection> =>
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
      description: "Gets the entity state (Etag) version of the backend specified by its identifier.",
      method: "HEAD",
      path: BACKEND_PATH,
      operationId: "Backend_GetEntityTag",
      inputSchema: backendSchema,
      handler: (input) =>
        run(backendSchema, input, async (parsed): Promise<EntityTagResult> =>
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
      description: "Gets the details of the backend specified by its identifier.",
      method: "GET",
      path: BACKEND_PATH,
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
      description: "Creates or updates a backend.",
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: backendUpsertSchema,
      handler: (input) =>
        run(backendUpsertSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "backend_update",
      description: "Updates an existing backend.",
      method: "PATCH",
      path: BACKEND_PATH,
      operationId: "Backend_Update",
      inputSchema: backendUpdateParamsSchema,
      handler: (input) =>
        run(backendUpdateParamsSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "backend_delete",
      description: "Deletes the specified backend.",
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: backendMutationSchema,
      handler: (input) =>
        run(backendMutationSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.backendDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
            },
            { apiVersion: parsed.apiVersion, ifMatch: parsed.ifMatch }
          );
          return { deleted: true };
        }),
    },
    {
      name: "backend_reconnect",
      description: "Notifies the API Management proxy to create a new connection to the backend.",
      method: "POST",
      path: RECONNECT_PATH,
      operationId: "Backend_Reconnect",
      inputSchema: backendReconnectSchema,
      handler: (input) =>
        run(backendReconnectSchema, input, async (parsed): Promise<{ reconnected: true }> => {
          await client.backendReconnect(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendId: parsed.backendId,
              body: parsed.body,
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
