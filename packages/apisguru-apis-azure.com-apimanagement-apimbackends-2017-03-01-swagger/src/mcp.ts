import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendContract,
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

/** Semantic MCP server exposing every operation of the Backends API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimbackends-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const BACKENDS_PATH = "/backends";
const BACKEND_PATH = "/backends/{backendid}";

const backendid = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^*#&+:<>?]+$/, "Backend id must not contain * # & + : < > ?")
  .describe("Identifier of the Backend entity, unique in the service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version; "*" applies the operation unconditionally');

const backendAuthorizationHeaderCredentials = z
  .object({
    scheme: z.string().min(1).max(100).describe("Authentication scheme name"),
    parameter: z.string().min(1).max(300).describe("Authentication parameter value"),
  })
  .strict();

const backendCredentialsContract = z
  .object({
    authorization: backendAuthorizationHeaderCredentials.optional(),
    certificate: z.array(z.string()).max(32).optional(),
    header: z.record(z.array(z.string())).optional(),
    query: z.record(z.array(z.string())).optional(),
  })
  .strict();

const x509CertificateName = z
  .object({
    issuerCertificateThumbprint: z.string().optional(),
    name: z.string().optional(),
  })
  .strict();

const backendServiceFabricClusterProperties = z
  .object({
    clientCertificateThumbprint: z.string(),
    managementEndpoints: z.array(z.string()),
    maxPartitionResolutionRetries: z.number().int().optional(),
    partitionResolutionRequestTimeout: z.string().optional(),
    serverCertificateThumbprints: z.array(z.string()).optional(),
    serverX509Names: z.array(x509CertificateName).optional(),
  })
  .strict();

const backendProperties = z
  .object({ serviceFabricCluster: backendServiceFabricClusterProperties.optional() })
  .strict();

const backendProxyContract = z
  .object({
    url: z.string().min(1).max(2000),
    username: z.string().optional(),
    password: z.string().optional(),
  })
  .strict();

const backendTlsProperties = z
  .object({
    validateCertificateChain: z.boolean().optional(),
    validateCertificateName: z.boolean().optional(),
  })
  .strict();

const backendProtocol = z.enum(["http", "soap"]).describe("Backend communication protocol");

const backendBaseParameters = {
  credentials: backendCredentialsContract.optional(),
  description: z.string().min(1).max(2000).optional(),
  properties: backendProperties.optional(),
  proxy: backendProxyContract.optional(),
  resourceId: z.string().min(1).max(2000).optional(),
  title: z.string().min(1).max(300).optional(),
  tls: backendTlsProperties.optional(),
};

const backendContractSchema = z
  .object({
    ...backendBaseParameters,
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    protocol: backendProtocol,
    url: z.string().min(1).max(2000),
  })
  .strict();

const backendUpdateParametersSchema = z
  .object({
    ...backendBaseParameters,
    protocol: backendProtocol.optional(),
    url: z.string().min(1).max(2000).optional(),
  })
  .strict();

const backendsListSchema = z
  .object({
    filter: z
      .string()
      .optional()
      .describe("OData filter on id/host, e.g. id eq 'my-backend'"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const backendGetSchema = z.object({ backendid }).strict();

const backendDeleteSchema = z.object({ backendid, ifMatch }).strict();

const backendUpdateSchema = z
  .object({ backendid, ifMatch, body: backendUpdateParametersSchema })
  .strict();

const backendCreateOrUpdateSchema = z
  .object({ backendid, body: backendContractSchema })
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
      name: "backend_list",
      description:
        "Lists a collection of backends in the specified API Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backend_List",
      inputSchema: backendsListSchema,
      handler: (input) =>
        run(backendsListSchema, input, async (parsed): Promise<BackendCollection> =>
          client.backendsList(parsed)
        ),
    },
    {
      name: "backend_delete",
      description:
        "Deletes the specified backend. Requires an If-Match entity state version; use \"*\" to apply unconditionally.",
      method: "DELETE",
      path: BACKEND_PATH,
      operationId: "Backend_Delete",
      inputSchema: backendDeleteSchema,
      handler: (input) =>
        run(backendDeleteSchema, input, async (parsed): Promise<string> => {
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
      inputSchema: backendGetSchema,
      handler: (input) =>
        run(backendGetSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendGet(parsed)
        ),
    },
    {
      name: "backend_update",
      description:
        "Updates an existing backend. Requires an If-Match entity state version; use \"*\" to apply unconditionally.",
      method: "PATCH",
      path: BACKEND_PATH,
      operationId: "Backend_Update",
      inputSchema: backendUpdateSchema,
      handler: (input) =>
        run(backendUpdateSchema, input, async (parsed): Promise<string> => {
          await client.backendUpdate(parsed);
          return "updated";
        }),
    },
    {
      name: "backend_create_or_update",
      description: "Creates or updates a backend.",
      method: "PUT",
      path: BACKEND_PATH,
      operationId: "Backend_CreateOrUpdate",
      inputSchema: backendCreateOrUpdateSchema,
      handler: (input) =>
        run(backendCreateOrUpdateSchema, input, async (parsed): Promise<BackendContract> =>
          client.backendCreateOrUpdate(parsed)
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
