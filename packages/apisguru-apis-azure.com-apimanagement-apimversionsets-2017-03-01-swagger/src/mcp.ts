import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetCollection,
  type ApiVersionSetContract,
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

/** Semantic MCP server exposing every operation of the Api Version Set API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimversionsets-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const VERSION_SET_PATH = `${SERVICE_PREFIX}/api-version-sets`;
const VERSION_SET_ITEM_PATH = `${SERVICE_PREFIX}/api-version-sets/{versionSetId}`;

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
const versionSetId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/, "Invalid Api Version Set identifier")
  .describe("Api Version Set identifier, unique in the service instance");
const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');
const requiredIfMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression over the Api Version Set collection");
const top = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Number of records to return");
const skip = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Number of records to skip");
const versioningScheme = z
  .enum(["Segment", "Query", "Header"])
  .describe("Location of the API version identifier in a HTTP request");
const entityBase = {
  description: z.string().optional().describe("Description of the API Version Set"),
  versionHeaderName: z
    .string()
    .min(1)
    .max(100)
    .optional()
    .describe("HTTP header name holding the API version when the scheme is `Header`"),
  versionQueryName: z
    .string()
    .min(1)
    .max(100)
    .optional()
    .describe("Query parameter name holding the API version when the scheme is `Query`"),
};

const serviceFields = { subscriptionId, resourceGroupName, serviceName };
const versionSetFields = { ...serviceFields, versionSetId };

const listSchema = z.object({ ...serviceFields, filter, top, skip }).strict();

const getSchema = z.object({ ...versionSetFields }).strict();

const getEntityTagSchema = z.object({ ...versionSetFields }).strict();

const deleteSchema = z.object({ ...versionSetFields, ifMatch }).strict();

const updatePropertiesSchema = z
  .object({
    ...entityBase,
    displayName: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Name of the API Version Set"),
    versioningScheme: versioningScheme.optional(),
  })
  .strict();

const updateSchema = z
  .object({
    ...versionSetFields,
    ifMatch: requiredIfMatch,
    body: z
      .object({ properties: updatePropertiesSchema.optional() })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const contractPropertiesSchema = z
  .object({
    ...entityBase,
    displayName: z.string().min(1).max(100).describe("Name of the API Version Set"),
    versioningScheme,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...versionSetFields,
    ifMatch,
    body: z
      .object({
        id: z.string().optional().describe("Resource ID"),
        name: z.string().optional().describe("Resource name"),
        type: z.string().optional().describe("Resource type for API Management resource"),
        properties: contractPropertiesSchema.optional(),
      })
      .strict()
      .describe("Create or update parameters"),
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
      name: "api_version_set_list_by_service",
      description:
        "Lists a collection of API Version Sets in the specified Api Management service instance, with OData filtering, paging and projection support.",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApiVersionSetCollection> =>
          client.apiVersionSetList(parsed)
        ),
    },
    {
      name: "api_version_set_delete",
      description:
        "Deletes a specific Api Version Set. Requires an If-Match entity state version; `*` applies the operation unconditionally.",
      method: "DELETE",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.apiVersionSetDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "api_version_set_get",
      description: "Gets the details of the Api Version Set specified by its identifier.",
      method: "GET",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetGet(parsed)
        ),
    },
    {
      name: "api_version_set_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the Api Version Set specified by its identifier.",
      method: "HEAD",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<string> => {
          const etag = await client.apiVersionSetGetEntityTag(parsed);
          return etag ?? "";
        }),
    },
    {
      name: "api_version_set_update",
      description:
        "Updates the details of the Api Version Set specified by its identifier. Requires an If-Match entity state version.",
      method: "PATCH",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.apiVersionSetUpdate(parsed);
          return "updated";
        }),
    },
    {
      name: "api_version_set_create_or_update",
      description:
        "Creates or updates an Api Version Set. The identifier must be unique in the current Api Management service instance.",
      method: "PUT",
      path: VERSION_SET_ITEM_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetCreateOrUpdate(parsed)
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
