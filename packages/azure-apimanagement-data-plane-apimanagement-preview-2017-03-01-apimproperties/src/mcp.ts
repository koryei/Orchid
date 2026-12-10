import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type PropertyCollection,
  type PropertyContract,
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

/** Semantic MCP server exposing every operation of the Property API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproperties";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (defaults to 2017-03-01).");

const propIdField = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the property.");

const ifMatchField = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the property. A value of "*" can be used for If-Match to unconditionally apply the operation.'
  );

const basePropertiesShape = {
  tags: z
    .array(z.string())
    .max(32)
    .optional()
    .describe("Optional tags that when provided can be used to filter the property list."),
  secret: z
    .boolean()
    .optional()
    .describe("Determines whether the value is a secret and should be encrypted or not. Default is false."),
};

const nameField = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9-._]+$/)
  .describe(
    "Unique name of Property. It may contain only letters, digits, period, dash, and underscore characters."
  );

const valueField = z
  .string()
  .min(1)
  .max(4096)
  .describe(
    "Value of the property. Can contain policy expressions. It may not be empty or consist only of whitespace."
  );

const propertyContractSchema = z
  .object({
    ...basePropertiesShape,
    id: z.string().optional().describe("Identifier of the Property."),
    name: nameField.optional(),
    value: valueField.optional(),
  })
  .strict();

const propertyUpdateParametersSchema = z
  .object({
    ...basePropertiesShape,
    name: nameField.optional(),
    value: valueField.optional(),
  })
  .strict();

const listSchema = z
  .object({
    apiVersion: apiVersionField,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter supported on tags and name (ge, le, eq, ne, gt, lt with substringof, contains, startswith, endswith, any, all)."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const getSchema = z
  .object({
    apiVersion: apiVersionField,
    propId: propIdField,
    ifNoneMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Set to the entity state version to make the request conditional."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    apiVersion: apiVersionField,
    propId: propIdField,
    ifMatch: ifMatchField.optional(),
    body: propertyContractSchema.describe("Create parameters."),
  })
  .strict();

const updateSchema = z
  .object({
    apiVersion: apiVersionField,
    propId: propIdField,
    ifMatch: ifMatchField,
    body: propertyUpdateParametersSchema.describe("Update parameters."),
  })
  .strict();

const deleteSchema = z
  .object({
    apiVersion: apiVersionField,
    propId: propIdField,
    ifMatch: ifMatchField,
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
      name: "api_management_property_list",
      description: "Lists a collection of properties defined within an Azure API Management service instance.",
      ...endpoint("Property_List"),
      operationId: "Property_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PropertyCollection> =>
          client.listProperties(
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_property_get",
      description: "Gets the details of the property specified by its identifier.",
      ...endpoint("Property_Get"),
      operationId: "Property_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PropertyContract> =>
          client.getProperty(
            { propId: parsed.propId, ifNoneMatch: parsed.ifNoneMatch },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_property_create_or_update",
      description: "Creates or updates a property.",
      ...endpoint("Property_CreateOrUpdate"),
      operationId: "Property_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PropertyContract> =>
          client.createOrUpdateProperty(
            { propId: parsed.propId, body: parsed.body, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_property_update",
      description: "Updates the specific property.",
      ...endpoint("Property_Update"),
      operationId: "Property_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          const body: PropertyUpdateParameters = parsed.body;
          await client.updateProperty(
            { propId: parsed.propId, ifMatch: parsed.ifMatch, body },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "api_management_property_delete",
      description: "Deletes specific property from the API Management service instance.",
      ...endpoint("Property_Delete"),
      operationId: "Property_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteProperty(
            { propId: parsed.propId, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          );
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
