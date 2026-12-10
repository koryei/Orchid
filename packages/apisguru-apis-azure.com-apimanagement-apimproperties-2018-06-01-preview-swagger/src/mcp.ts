import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type PropertyContract,
  type PropertyList,
  type PropertyResult,
  type PropertyUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Properties API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproperties-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties";
const PROPERTY_PATH = `${SERVICE_PATH}/{propId}`;

const serviceFields = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const propIdField = z
  .string()
  .min(1)
  .max(256)
  .describe("Identifier of the property, e.g. testprop2");

const propertyPropertiesSchema = z
  .object({
    displayName: z
      .string()
      .min(1)
      .max(256)
      .describe("Unique name of Property"),
    value: z
      .string()
      .min(1)
      .max(4096)
      .describe("Value of the property; may contain policy expressions"),
    secret: z
      .boolean()
      .optional()
      .describe("Determines whether the value is a secret and should be encrypted"),
    tags: z
      .array(z.string())
      .max(32)
      .optional()
      .describe("Optional tags usable to filter the property list"),
  })
  .strict()
  .describe("Property Contract properties");

const propertyContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type for API Management resource"),
    properties: propertyPropertiesSchema,
  })
  .strict()
  .describe("Property details");

const propertyUpdateSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(256).optional().describe("Unique name of Property"),
        value: z.string().min(1).max(4096).optional().describe("Value of the property"),
        secret: z.boolean().optional().describe("Whether the value is a secret"),
        tags: z.array(z.string()).max(32).optional().describe("Optional filter tags"),
      })
      .strict()
      .optional()
      .describe("Property Contract properties to update"),
  })
  .strict()
  .describe("Property update parameters");

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"tags ge 'foo'\" or \"displayName eq 'prop'\""),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z
  .object({
    ...serviceFields,
    propId: propIdField,
  })
  .strict();

const headSchema = getSchema;

const putSchema = z
  .object({
    ...serviceFields,
    propId: propIdField,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; required when updating an existing entity"),
    body: propertyContractSchema,
  })
  .strict();

const patchSchema = z
  .object({
    ...serviceFields,
    propId: propIdField,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for unconditional update"),
    body: propertyUpdateSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    ...serviceFields,
    propId: propIdField,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for unconditional delete"),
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
      name: "property_list_by_service",
      description:
        "Lists a collection of properties defined within a service instance (GET .../properties).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Property_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PropertyList> =>
          client.propertyListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "property_get",
      description:
        "Gets the details of the property specified by its identifier (GET .../properties/{propId}).",
      method: "GET",
      path: PROPERTY_PATH,
      operationId: "Property_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PropertyResult> =>
          client.propertyGet({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "property_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the property (HEAD .../properties/{propId}).",
      method: "HEAD",
      path: PROPERTY_PATH,
      operationId: "Property_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.propertyGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "property_create_or_update",
      description: "Creates or updates a property (PUT .../properties/{propId}).",
      method: "PUT",
      path: PROPERTY_PATH,
      operationId: "Property_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<PropertyResult> =>
          client.propertyCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as PropertyContract,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "property_update",
      description: "Updates the specific property (PATCH .../properties/{propId}).",
      method: "PATCH",
      path: PROPERTY_PATH,
      operationId: "Property_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<string> => {
          await client.propertyUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            body: parsed.body as PropertyUpdateParameters,
            apiVersion: parsed.apiVersion,
          });
          return "updated";
        }),
    },
    {
      name: "property_delete",
      description:
        "Deletes specific property from the API Management service instance (DELETE .../properties/{propId}).",
      method: "DELETE",
      path: PROPERTY_PATH,
      operationId: "Property_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.propertyDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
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
