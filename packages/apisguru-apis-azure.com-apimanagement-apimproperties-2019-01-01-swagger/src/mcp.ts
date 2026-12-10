import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimproperties-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const propId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the property.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional operation.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const basePropertyParameters = z
  .object({
    secret: z
      .boolean()
      .optional()
      .describe("Determines whether the value is a secret and should be encrypted or not."),
    tags: z
      .array(z.string())
      .max(32)
      .optional()
      .describe("Optional tags that when provided can be used to filter the property list."),
  })
  .strict();

const propertyProperties = basePropertyParameters
  .extend({
    displayName: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[A-Za-z0-9-._]+$/)
      .describe("Unique name of Property."),
    value: z
      .string()
      .min(1)
      .max(4096)
      .describe("Value of the property. Can contain policy expressions."),
  })
  .describe("Property Contract properties.");

const resourceFields = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type for API Management resource."),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter: z
      .string()
      .optional()
      .describe("OData filter expression over tags and displayName."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
    apiVersion,
  })
  .strict();

const getSchema = z.object({ subscriptionId, resourceGroupName, serviceName, propId, apiVersion }).strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, propId, ifMatch, apiVersion })
  .strict();

const updateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    propId,
    ifMatch,
    body: z
      .object({ properties: propertyProperties.partial().optional() })
      .strict()
      .describe("Update parameters."),
    apiVersion,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    propId,
    ifMatch: ifMatch.optional(),
    body: resourceFields
      .extend({ properties: propertyProperties.optional() })
      .describe("Create parameters."),
    apiVersion,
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_list_properties",
      description:
        "Lists a collection of properties defined within an Azure API Management service instance.",
      ...endpoint("Property_ListByService"),
      operationId: "Property_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listProperties(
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
      name: "api_management_delete_property",
      description: "Deletes a specific property from the Azure API Management service instance.",
      ...endpoint("Property_Delete"),
      operationId: "Property_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.deleteProperty(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_property",
      description: "Gets the details of the property specified by its identifier.",
      ...endpoint("Property_Get"),
      operationId: "Property_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getProperty(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_get_property_entity_tag",
      description: "Gets the entity state (ETag) version of the property specified by its identifier.",
      ...endpoint("Property_GetEntityTag"),
      operationId: "Property_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getPropertyEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_update_property",
      description: "Updates the specific property.",
      ...endpoint("Property_Update"),
      operationId: "Property_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateProperty(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_create_or_update_property",
      description: "Creates or updates a property in the Azure API Management service instance.",
      ...endpoint("Property_CreateOrUpdate"),
      operationId: "Property_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateProperty(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              propId: parsed.propId,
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
