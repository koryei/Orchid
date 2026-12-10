import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersionSetContract,
  type ApiVersionSetList,
  type ApiVersionSetUpdateContract,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the ApiVersionSet provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapiversionsets-2019-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
const VERSION_SET_PATH = `${SERVICE_PATH}/{versionSetId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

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
  .describe("Client API version override (defaults to 2019-12-01-preview)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the Entity, or * for unconditional update");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const versionSetFields = {
  ...serviceFields,
  versionSetId: versionSetIdSchema,
};

const versioningSchemeSchema = z
  .enum(["Segment", "Query", "Header"])
  .describe("Determines where the API Version identifier is located in an HTTP request");

const basePropertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of API Version Set"),
    versionHeaderName: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Name of HTTP header parameter that indicates the API Version if versioningScheme is `header`"),
    versionQueryName: z
      .string()
      .min(1)
      .max(100)
      .optional()
      .describe("Name of query parameter that indicates the API Version if versioningScheme is `query`"),
  })
  .strict();

const versionSetPropertiesSchema = basePropertiesSchema
  .extend({
    displayName: z.string().min(1).max(100).describe("Name of API Version Set"),
    versioningScheme: versioningSchemeSchema,
  })
  .strict();

const versionSetContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: versionSetPropertiesSchema.optional(),
  })
  .strict();

const versionSetUpdateContractSchema = z
  .object({
    properties: basePropertiesSchema
      .extend({
        displayName: z.string().min(1).max(100).optional(),
        versioningScheme: versioningSchemeSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter expression applied to the Api Version Set collection"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...versionSetFields,
    ifMatch: ifMatchSchema,
  })
  .strict();

const getSchema = z
  .object({
    ...versionSetFields,
  })
  .strict();

const updateSchema = z
  .object({
    ...versionSetFields,
    ifMatch: ifMatchSchema,
    body: versionSetUpdateContractSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...versionSetFields,
    ifMatch: z.string().min(1).optional().describe("ETag of the Entity. Not required when creating an entity"),
    body: versionSetContractSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  let message = "Unknown error";
  if (error instanceof ApiError) {
    message = `${error.status}: ${error.message}`;
  } else if (error instanceof Error) {
    message = error.message;
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Lists a collection of API Version Sets in the specified API Management service instance.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiVersionSet_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApiVersionSetList> =>
          client.apiVersionSetListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip, apiVersion: parsed.apiVersion }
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
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.apiVersionSetDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return "Api Version Set deleted";
        }),
    },
    {
      name: "api_version_set_get",
      description: "Gets the details of the Api Version Set specified by its identifier.",
      method: "GET",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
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
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<EntityTagResult> =>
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
      name: "api_version_set_update",
      description: "Updates the details of the Api Version Set specified by its identifier.",
      method: "PATCH",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<string> => {
          await client.apiVersionSetUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          );
          return "Api Version Set updated";
        }),
    },
    {
      name: "api_version_set_create_or_update",
      description: "Creates or updates an Api Version Set.",
      method: "PUT",
      path: VERSION_SET_PATH,
      operationId: "ApiVersionSet_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ApiVersionSetContract> =>
          client.apiVersionSetCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              versionSetId: parsed.versionSetId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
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
