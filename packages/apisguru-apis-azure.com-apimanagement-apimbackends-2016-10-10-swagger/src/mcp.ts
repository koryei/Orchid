import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackendCollection,
  type BackendResponse,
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

/** Semantic MCP server exposing every operation of the Backends API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimbackends-2016-10-10-swagger";
const SERVER_VERSION = "2016-10-10";

const BACKENDS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends";
const BACKEND_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backends/{backendid}";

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
  .max(255)
  .regex(/^[^*#&+:<>?]+$/, "Invalid backend identifier")
  .describe("Identifier of the Backend entity, unique in the service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const protocolSchema = z.enum(["http", "soap"]).describe("Backend communication protocol");

const propertiesSchema = z
  .object({
    skipCertificateChainValidation: z.boolean().optional(),
    skipCertificateNameValidation: z.boolean().optional(),
  })
  .strict()
  .describe("Properties specific to a Backend");

const stringListSchema = z.record(z.array(z.string())).describe("Multi-value parameter map");

const backendBaseFields = {
  certificate: z.array(z.string()).max(32).optional(),
  header: stringListSchema.optional(),
  query: stringListSchema.optional(),
  description: z.string().min(1).max(2000).optional(),
  properties: propertiesSchema.optional(),
  resourceId: z.string().min(1).max(2000).optional(),
  title: z.string().min(1).max(300).optional(),
  password: z.string().optional(),
  username: z.string().optional(),
  proxyUrl: z.string().min(1).max(2000).optional(),
};

const backendContractSchema = z
  .object({
    ...backendBaseFields,
    protocol: protocolSchema,
    url: z.string().min(1).max(2000).describe("Runtime Url of the Backend"),
  })
  .strict();

const backendUpdateSchema = z
  .object({
    ...backendBaseFields,
    protocol: protocolSchema.optional(),
    url: z.string().min(1).max(2000).optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter; `id` and `host` support ge, le, eq, ne, gt, lt"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...serviceFields, backendid }).strict();

const deleteSchema = z.object({ ...serviceFields, backendid, ifMatch }).strict();

const updateSchema = z
  .object({
    ...serviceFields,
    backendid,
    ifMatch,
    body: backendUpdateSchema.describe("Update parameters"),
  })
  .strict();

const upsertSchema = z
  .object({
    ...serviceFields,
    backendid,
    body: backendContractSchema.describe("Create parameters"),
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
      name: "backends_list_by_service",
      description:
        "Lists a collection of backends in the specified Api Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: BACKENDS_PATH,
      operationId: "Backends_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          (parsed): Promise<BackendCollection> =>
            client.backendsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "backends_delete",
      description:
        "Deletes the specified backend. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: BACKEND_ITEM_PATH,
      operationId: "Backends_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.backendDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendid: parsed.backendid,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
        }),
    },
    {
      name: "backends_get",
      description: "Gets the details of the backend specified by its identifier.",
      method: "GET",
      path: BACKEND_ITEM_PATH,
      operationId: "Backends_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          (parsed): Promise<BackendResponse> =>
            client.backendGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendid: parsed.backendid,
            })
        ),
    },
    {
      name: "backends_update",
      description:
        "Updates an existing backend. Requires an If-Match entity state version header.",
      method: "PATCH",
      path: BACKEND_ITEM_PATH,
      operationId: "Backends_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.backendUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            backendid: parsed.backendid,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "backends_create_or_update",
      description: "Creates or updates a backend in the Api Management service.",
      method: "PUT",
      path: BACKEND_ITEM_PATH,
      operationId: "Backends_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(
          upsertSchema,
          input,
          (parsed): Promise<BackendResponse> =>
            client.backendCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              backendid: parsed.backendid,
              body: parsed.body,
            })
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
