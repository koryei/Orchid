import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type PropertyCollection,
  type PropertyContract,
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

/** Semantic MCP server exposing every operation of the Property API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproperties-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";
const PROPERTY_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/properties";
const PROPERTY_PATH = `${PROPERTY_COLLECTION_PATH}/{propId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-01-01");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: apiVersionSchema,
};

const propIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/(^[\w]+$)|(^[\w][\w-]+[\w]$)/)
  .describe("Identifier of the property, e.g. testprop2");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional update");

const propertyEntityBaseShape = {
  secret: z
    .boolean()
    .optional()
    .describe("Determines whether the value is a secret and should be encrypted"),
  tags: z
    .array(z.string())
    .max(32)
    .optional()
    .describe("Optional tags used to filter the property list"),
};

const propertyContractSchema = z
  .object({
    id: z.string().optional().describe("Resource ID (read only)"),
    name: z.string().optional().describe("Resource name (read only)"),
    type: z.string().optional().describe("Resource type (read only)"),
    properties: z
      .object({
        ...propertyEntityBaseShape,
        displayName: z
          .string()
          .min(1)
          .max(256)
          .regex(/^[A-Za-z0-9-._]+$/)
          .describe("Unique name of the property"),
        value: z
          .string()
          .min(1)
          .max(4096)
          .describe("Value of the property; may contain policy expressions"),
      })
      .optional(),
  })
  .strict();

const propertyUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        ...propertyEntityBaseShape,
        displayName: z
          .string()
          .min(1)
          .max(256)
          .regex(/^[A-Za-z0-9-._]+$/)
          .optional()
          .describe("Unique name of the property"),
        value: z
          .string()
          .min(1)
          .max(4096)
          .optional()
          .describe("Value of the property; may contain policy expressions"),
      })
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .optional()
      .describe("OData filter over name and tags, e.g. \"tags eq 'foo'\""),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...scopeShape, propId: propIdSchema }).strict();

const entityTagSchema = getSchema;

const deleteSchema = z
  .object({ ...scopeShape, propId: propIdSchema, ifMatch: ifMatchSchema })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    propId: propIdSchema,
    ifMatch: ifMatchSchema,
    body: propertyUpdateParametersSchema.describe("Update parameters"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    propId: propIdSchema,
    ifMatch: ifMatchSchema
      .optional()
      .describe("ETag of the entity; not required when creating, required when updating"),
    body: propertyContractSchema.describe("Create parameters"),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "property_list_by_service",
      description:
        "Lists a collection of properties defined within a service instance (GET .../properties).",
      method: "GET",
      path: PROPERTY_COLLECTION_PATH,
      operationId: "Property_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PropertyCollection> =>
          client.propertyListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "property_get",
      description: "Gets the details of the property specified by its identifier (GET .../properties/{propId}).",
      method: "GET",
      path: PROPERTY_PATH,
      operationId: "Property_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PropertyContract> =>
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
        "Gets the entity state (ETag) version of the property specified by its identifier (HEAD .../properties/{propId}).",
      method: "HEAD",
      path: PROPERTY_PATH,
      operationId: "Property_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed): Promise<{ etag: string }> => ({
          etag: await client.propertyGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            apiVersion: parsed.apiVersion,
          }),
        })),
    },
    {
      name: "property_delete",
      description: "Deletes a specific property from the service instance (DELETE .../properties/{propId}).",
      method: "DELETE",
      path: PROPERTY_PATH,
      operationId: "Property_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.propertyDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "property_update",
      description: "Updates the specific property (PATCH .../properties/{propId}).",
      method: "PATCH",
      path: PROPERTY_PATH,
      operationId: "Property_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: boolean }> => {
          await client.propertyUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          });
          return { updated: true };
        }),
    },
    {
      name: "property_create_or_update",
      description: "Creates or updates a property (PUT .../properties/{propId}).",
      method: "PUT",
      path: PROPERTY_PATH,
      operationId: "Property_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PropertyContract> =>
          client.propertyCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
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
