import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Properties API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimproperties-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROPERTIES_PATH = `${SERVICE_PATH}/properties`;
const PROPERTY_PATH = `${PROPERTIES_PATH}/{propId}`;

const resourceGroupName = z.string().min(1).describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service, e.g. apimService1");
const propId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the property, e.g. prop1");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2016-10-10");
const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version, "*" applies the operation unconditionally');

const listSchema = z
  .object({
    resourceGroupName,
    serviceName,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"name eq 'prop1'\" or \"tags any 'prod'\""),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ resourceGroupName, serviceName, propId, apiVersion }).strict();

const propertyFields = {
  name: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Z0-9-._]+$/)
    .describe("Unique name of Property (letters, digits, period, dash, underscore)"),
  value: z
    .string()
    .min(1)
    .max(4096)
    .describe("Value of the property, may contain policy expressions"),
  secret: z.boolean().optional().describe("Whether the value is a secret and should be encrypted"),
  tags: z
    .array(z.string())
    .max(32)
    .optional()
    .describe("Optional tags used to filter the property list"),
};

const createOrUpdateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    propId,
    apiVersion,
    body: z.object(propertyFields).strict().describe("Create parameters"),
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    propId,
    ifMatch,
    apiVersion,
    body: z
      .object({
        name: propertyFields.name.optional(),
        value: propertyFields.value.optional(),
        secret: propertyFields.secret,
        tags: propertyFields.tags,
      })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const deleteSchema = z.object({ resourceGroupName, serviceName, propId, ifMatch, apiVersion }).strict();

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
      name: "properties_list_by_service",
      description:
        "Lists a collection of properties defined within a service instance (GET .../properties). Supports OData $filter, $top and $skip.",
      method: "GET",
      path: PROPERTIES_PATH,
      operationId: "Properties_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PropertyCollection> =>
            client.propertiesListByService({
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
      description: "Gets the details of the property specified by its identifier (GET .../properties/{propId}).",
      method: "GET",
      path: PROPERTY_PATH,
      operationId: "Property_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PropertyContract> =>
            client.propertyGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "property_create_or_update",
      description:
        "Creates or updates a property (PUT .../properties/{propId}). Reports whether the property was created.",
      method: "PUT",
      path: PROPERTY_PATH,
      operationId: "Property_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) => {
          const created = await client.propertyCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          });
          return { created };
        }),
    },
    {
      name: "property_update",
      description:
        "Updates the specific property (PATCH .../properties/{propId}) using the If-Match etag precondition.",
      method: "PATCH",
      path: PROPERTY_PATH,
      operationId: "Property_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          await client.propertyUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            propId: parsed.propId,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          });
          return { updated: true };
        }),
    },
    {
      name: "property_delete",
      description:
        "Deletes the specific property (DELETE .../properties/{propId}) using the If-Match etag precondition.",
      method: "DELETE",
      path: PROPERTY_PATH,
      operationId: "Property_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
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
