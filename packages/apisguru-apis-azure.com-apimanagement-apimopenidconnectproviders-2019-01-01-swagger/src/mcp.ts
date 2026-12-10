import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type OpenIdConnectProviderDetails,
  type OpenIdConnectProviderList,
  type OpenIdConnectProviderUpdateParameters,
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

/** Semantic MCP server exposing every operation of the OpenID Connect Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const opidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the OpenID Connect Provider.");
const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    'ETag of the Entity. It should match the current entity state from the GET response header or be "*" for an unconditional operation.'
  );
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2019-01-01).");

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const providerShape = {
  ...serviceShape,
  opid: opidSchema,
};

const contractShape = {
  clientId: z
    .string()
    .min(1)
    .optional()
    .describe("Client ID of developer console which is the client application."),
  clientSecret: z
    .string()
    .min(1)
    .optional()
    .describe("Client Secret of developer console which is the client application."),
  description: z.string().optional().describe("User-friendly description of OpenID Connect Provider."),
  displayName: z
    .string()
    .max(50)
    .optional()
    .describe("User-friendly OpenID Connect Provider name."),
  metadataEndpoint: z.string().optional().describe("Metadata endpoint URI."),
};

const contractSchema = z.object(contractShape).strict();
const detailsSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type for API Management resource."),
    properties: contractSchema.optional(),
  })
  .strict();
const updateParametersSchema = z.object({ properties: contractSchema.optional() }).strict();

const listSchema = z
  .object({
    ...serviceShape,
    filter: z
      .string()
      .optional()
      .describe(
        "OData filter over the name and displayName fields, supporting ge, le, eq, ne, gt, lt with substringof, contains, startswith and endswith."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();
const getSchema = z.object(providerShape).strict();
const getEntityTagSchema = z.object(providerShape).strict();
const deleteSchema = z.object({ ...providerShape, ifMatch: ifMatchSchema }).strict();
const updateSchema = z
  .object({ ...providerShape, ifMatch: ifMatchSchema, parameters: updateParametersSchema })
  .strict();
const createOrUpdateSchema = z
  .object({
    ...providerShape,
    ifMatch: ifMatchSchema.optional(),
    parameters: detailsSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: JSON.stringify({ ok: true }) }] };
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";

function serviceParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_openid_connect_provider_list_by_service",
      description: `GET ${SERVICE_PATH} - Lists of all the OpenId Connect Providers.`,
      ...endpoint("OpenIdConnectProvider_ListByService"),
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<OpenIdConnectProviderList> =>
            client.listOpenIdConnectProviders(
              serviceParams(parsed),
              { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "api_management_openid_connect_provider_delete",
      description: `DELETE ${SERVICE_PATH}/{opid} - Deletes specific OpenID Connect Provider of the API Management service instance.`,
      ...endpoint("OpenIdConnectProvider_Delete"),
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteOpenIdConnectProvider(
            { ...serviceParams(parsed), opid: parsed.opid, ifMatch: parsed.ifMatch },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_openid_connect_provider_get",
      description: `GET ${SERVICE_PATH}/{opid} - Gets specific OpenID Connect Provider.`,
      ...endpoint("OpenIdConnectProvider_Get"),
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getOpenIdConnectProvider(
            { ...serviceParams(parsed), opid: parsed.opid },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_provider_get_entity_tag",
      description: `HEAD ${SERVICE_PATH}/{opid} - Gets the entity state (Etag) version of the openIdConnectProvider specified by its identifier.`,
      ...endpoint("OpenIdConnectProvider_GetEntityTag"),
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getOpenIdConnectProviderEntityTag(
            { ...serviceParams(parsed), opid: parsed.opid },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_provider_update",
      description: `PATCH ${SERVICE_PATH}/{opid} - Updates the specific OpenID Connect Provider.`,
      ...endpoint("OpenIdConnectProvider_Update"),
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          const parameters: OpenIdConnectProviderUpdateParameters = parsed.parameters;
          await client.updateOpenIdConnectProvider(
            { ...serviceParams(parsed), opid: parsed.opid, ifMatch: parsed.ifMatch, parameters },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_openid_connect_provider_create_or_update",
      description: `PUT ${SERVICE_PATH}/{opid} - Creates or updates the OpenID Connect Provider.`,
      ...endpoint("OpenIdConnectProvider_CreateOrUpdate"),
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<OpenIdConnectProviderDetails | undefined> => {
            return client.createOrUpdateOpenIdConnectProvider(
              {
                ...serviceParams(parsed),
                opid: parsed.opid,
                ifMatch: parsed.ifMatch,
                parameters: parsed.parameters,
              },
              { apiVersion: parsed.apiVersion }
            );
          }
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
