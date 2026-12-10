import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
  type OpenidConnectProviderContract,
  type OpenidConnectProviderListResponse,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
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

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2018-06-01-preview-swagge";
const SERVER_VERSION = "0.0.1";
const PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-06-01-preview");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service, e.g. apimService1");

const opidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the OpenID Connect Provider, e.g. templateOpenIdConnect2");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const providerShape = { ...scopeShape, opid: opidSchema };

const clientIdSchema = z
  .string()
  .min(1)
  .describe("Client ID of developer console which is the client application");
const clientSecretSchema = z
  .string()
  .describe("Client Secret of developer console which is the client application")
  .optional();
const descriptionSchema = z
  .string()
  .describe("User-friendly description of OpenID Connect Provider")
  .optional();
const displayNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("User-friendly OpenID Connect Provider name");
const metadataEndpointSchema = z.string().min(1).describe("Metadata endpoint URI");

const updatePropertiesSchema = z
  .object({
    clientId: clientIdSchema.optional(),
    clientSecret: clientSecretSchema,
    description: descriptionSchema,
    displayName: displayNameSchema.optional(),
    metadataEndpoint: metadataEndpointSchema.optional(),
  })
  .strict();

const createPropertiesSchema = z
  .object({
    clientId: clientIdSchema,
    clientSecret: clientSecretSchema,
    description: descriptionSchema,
    displayName: displayNameSchema,
    metadataEndpoint: metadataEndpointSchema,
  })
  .strict();

const resourceShape = {
  id: z.string().describe("Resource ID").optional(),
  name: z.string().describe("Resource name").optional(),
  type: z.string().describe("Resource type for API Management resource").optional(),
};

const updateBodySchema = z
  .object({ ...resourceShape, properties: updatePropertiesSchema.optional() })
  .strict();

const createBodySchema = z
  .object({ ...resourceShape, properties: createPropertiesSchema })
  .strict();

const listByServiceSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. name eq 'templateOpenIdConnect2'"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...providerShape }).strict();

const getEntityTagSchema = z.object({ ...providerShape }).strict();

const deleteSchema = z
  .object({
    ...providerShape,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity or * for an unconditional delete"),
  })
  .strict();

const updateSchema = z
  .object({
    ...providerShape,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity or * for an unconditional update"),
    body: updateBodySchema.describe("Update parameters"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...providerShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, required only when updating an existing provider"),
    body: createBodySchema.describe("Create parameters"),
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

async function runTool<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<unknown>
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
      name: "openid_connect_provider_list_by_service",
      description:
        "Lists all OpenID Connect Providers of the API Management service (GET .../openidConnectProviders), optionally filtered with OData $filter, $top and $skip.",
      method: "GET",
      path: PROVIDERS_PATH,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        runTool(
          listByServiceSchema,
          input,
          async (parsed): Promise<OpenidConnectProviderListResponse> =>
            client.openIdConnectProviderListByService({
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
      name: "openid_connect_provider_create_or_update",
      description:
        "Creates or updates an OpenID Connect Provider (PUT .../openidConnectProviders/{opid}). Send If-Match only when updating an existing provider.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        runTool(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<OpenidConnectProviderContract> =>
            client.openIdConnectProviderCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              apiVersion: parsed.apiVersion,
              ifMatch: parsed.ifMatch,
              body: parsed.body,
            })
        ),
    },
    {
      name: "openid_connect_provider_get",
      description:
        "Gets a specific OpenID Connect Provider including its client id, metadata endpoint and display name (GET .../openidConnectProviders/{opid}).",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        runTool(
          getSchema,
          input,
          async (parsed): Promise<OpenidConnectProviderContract> =>
            client.openIdConnectProviderGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "openid_connect_provider_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the OpenID Connect Provider, to be used with If-Match (HEAD .../openidConnectProviders/{opid}).",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        runTool(
          getEntityTagSchema,
          input,
          async (parsed): Promise<EntityTagResult> =>
            client.openIdConnectProviderGetEntityTag({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "openid_connect_provider_update",
      description:
        "Updates a specific OpenID Connect Provider; If-Match is mandatory (PATCH .../openidConnectProviders/{opid}).",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        runTool(updateSchema, input, async (parsed): Promise<string> => {
          await client.openIdConnectProviderUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "openid_connect_provider_delete",
      description:
        "Deletes a specific OpenID Connect Provider; If-Match is mandatory (DELETE .../openidConnectProviders/{opid}).",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        runTool(deleteSchema, input, async (parsed): Promise<string> => {
          await client.openIdConnectProviderDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            opid: parsed.opid,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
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
