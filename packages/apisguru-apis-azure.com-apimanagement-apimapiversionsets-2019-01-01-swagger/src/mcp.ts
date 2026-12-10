import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetContract,
  type ApiVersionSetListResult,
  type ClientOptions,
  type NoContentResult,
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

/** Semantic MCP server exposing every API Version Set operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapiversionsets-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
const VERSION_SET_PATH = `${SERVICE_PATH}/{versionSetId}`;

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

const versionSetIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Api Version Set identifier. Must be unique in the current API Management service instance");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-01-01)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional operation");

const versioningSchemeSchema = z
  .enum(["Segment", "Query", "Header"])
  .describe("Where the API version identifier is located in an HTTP request");

const serviceSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const listSchema = z
  .object({
    ...serviceSchema,
    filter: z.string().optional().describe("OData filter expression applied to the collection"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    ...serviceSchema,
    versionSetId: versionSetIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const entityTagSchema = z
  .object({
    ...serviceSchema,
    versionSetId: versionSetIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const contractPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of API Version Set"),
    versionHeaderName: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Name of the HTTP header parameter indicating the API Version when versioningScheme is header"),
    versionQueryName: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Name of the query parameter indicating the API Version when versioningScheme is query"),
    displayName: z.string().min(1).max(100).describe("Name of API Version Set"),
    versioningScheme: versioningSchemeSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serviceSchema,
    versionSetId: versionSetIdSchema,
    ifMatch: z.string().min(1).optional().describe("ETag required only when updating an existing entity"),
    properties: contractPropertiesSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceSchema,
    versionSetId: versionSetIdSchema,
    ifMatch: ifMatchSchema,
    properties: z
      .object({
        description: z.string().optional().describe("Description of API Version Set"),
        versionHeaderName: z.string().min(1).max(100).optional(),
        versionQueryName: z.string().min(1).max(100).optional(),
        displayName: z.string().min(1).max(100).optional(),
        versioningScheme: versioningSchemeSchema.optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceSchema,
    versionSetId: versionSetIdSchema,
    ifMatch: ifMatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      name: "api_version_set_list_by_service",
      description: "Lists a collection of API Version Sets in the specified API Management service instance.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApiVersionSetListResult> =>
          client.apiVersionSetListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_get",
      description: "Gets the details of the Api Version Set specified by its identifier.",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.apiVersionSetGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_get_entity_tag",
      description: "Gets the entity state (ETag) version of the Api Version Set specified by its identifier.",
      method: "HEAD",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<string | undefined> =>
          client.apiVersionSetGetEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_create_or_update",
      description: "Creates or updates an Api Version Set.",
      method: "PUT",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) => {
          const body: ApiVersionSetContract = { properties: parsed.properties };
          return client.apiVersionSetCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
            },
            body,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_version_set_update",
      description: "Updates the details of the Api Version Set specified by its identifier.",
      method: "PATCH",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<NoContentResult> =>
          client.apiVersionSetUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
            },
            { properties: parsed.properties },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_version_set_delete",
      description: "Deletes a specific Api Version Set.",
      method: "DELETE",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<NoContentResult> =>
          client.apiVersionSetDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
            },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          )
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
