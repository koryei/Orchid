import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type OpenIdConnectProviderCollection,
  type OpenidConnectProviderContract,
  type OpenidConnectProviderUpdateContract,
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

/** Semantic MCP server exposing every operation of the OpenID Connect Providers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const serviceFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Subscription credentials which uniquely identify the Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request (defaults to 2017-03-01)."),
};

const opidField = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the OpenID Connect Provider.");

const ifMatchField = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the OpenID Connect Provider. A value of "*" can be used for If-Match to unconditionally apply the operation.'
  );

const resourceFields = {
  id: z.string().optional().describe("Resource ID."),
  name: z.string().optional().describe("Resource name."),
  type: z.string().optional().describe("Resource type for API Management resource."),
};

const providerPropertiesShape = {
  clientId: z.string().optional().describe("Client ID of developer console which is the client application."),
  clientSecret: z
    .string()
    .optional()
    .describe("Client Secret of developer console which is the client application."),
  description: z.string().optional().describe("User-friendly description of OpenID Connect Provider."),
  displayName: z.string().min(1).max(50).optional().describe("User-friendly OpenID Connect Provider name."),
  metadataEndpoint: z.string().optional().describe("Metadata endpoint URI."),
};

const providerContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        ...providerPropertiesShape,
        clientId: z
          .string()
          .describe("Client ID of developer console which is the client application."),
        displayName: z.string().min(1).max(50).describe("User-friendly OpenID Connect Provider name."),
        metadataEndpoint: z.string().describe("Metadata endpoint URI."),
      })
      .strict()
      .optional()
      .describe("OpenID Connect Provider contract properties."),
  })
  .strict();

const providerUpdateContractSchema = z
  .object({
    ...resourceFields,
    properties: z.object(providerPropertiesShape).strict().optional().describe(
      "Parameters supplied to the Update OpenID Connect Provider operation."
    ),
  })
  .strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter supported on id and name (ge, le, eq, ne, gt, lt with substringof, contains, startswith, endswith)."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

const getSchema = z.object({ ...serviceFields, opid: opidField }).strict();

const headSchema = z.object({ ...serviceFields, opid: opidField }).strict();

const createOrUpdateSchema = z
  .object({
    ...serviceFields,
    opid: opidField,
    body: providerContractSchema.describe("Create parameters."),
  })
  .strict();

const updateSchema = z
  .object({
    ...serviceFields,
    opid: opidField,
    ifMatch: ifMatchField,
    body: providerUpdateContractSchema.describe("Update parameters."),
  })
  .strict();

const deleteSchema = z
  .object({ ...serviceFields, opid: opidField, ifMatch: ifMatchField })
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
      name: "api_management_openid_connect_provider_list_by_service",
      description: "Lists all OpenID Connect Providers of an Azure API Management service instance.",
      ...endpoint("OpenIdConnectProvider_ListByService"),
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listOpenIdConnectProviders(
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
      name: "api_management_openid_connect_provider_get",
      description: "Gets a specific OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProvider_Get"),
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<OpenidConnectProviderContract> =>
          client.getOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_provider_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the OpenID Connect Provider specified by its identifier.",
      ...endpoint("OpenIdConnectProvider_GetEntityTag"),
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: headSchema,
      handler: (input) =>
        run(headSchema, input, async (parsed) =>
          client.getOpenIdConnectProviderEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_provider_create_or_update",
      description: "Creates or updates the OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProvider_CreateOrUpdate"),
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<OpenidConnectProviderContract> =>
          client.createOrUpdateOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_provider_update",
      description: "Updates the specific OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProvider_Update"),
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.updateOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
              body: parsed.body as OpenidConnectProviderUpdateContract,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true };
        }),
    },
    {
      name: "api_management_openid_connect_provider_delete",
      description: "Deletes a specific OpenID Connect Provider of the API Management service instance.",
      ...endpoint("OpenIdConnectProvider_Delete"),
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteOpenIdConnectProvider(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
            },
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
