import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientSecretContract,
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

/** Semantic MCP server exposing every operation of the OpenID Connect Provider service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-35";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_PATH = `${SERVICE_BASE}/openidConnectProviders`;
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;
const PROVIDER_SECRETS_PATH = `${PROVIDER_PATH}/listSecrets`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const opidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Identifier of the OpenID Connect Provider");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const ifMatchOptionalSchema = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; required only when updating an existing entity");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const filterSchema = z
  .string()
  .optional()
  .describe("OData filter over name and displayName (ge, le, eq, ne, gt, lt / substringof, contains, startswith, endswith)");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const providerFields = { ...serviceFields, opid: opidSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const providerSchema = z.object(providerFields).strict();
const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();

const contractPropertiesSchema = z
  .object({
    clientId: z.string().min(1).describe("Client ID of developer console which is the client application"),
    clientSecret: z.string().optional().describe("Client Secret of developer console"),
    description: z.string().optional().describe("User-friendly description of OpenID Connect Provider"),
    displayName: z.string().min(1).max(50).describe("User-friendly OpenID Connect Provider name"),
    metadataEndpoint: z.string().min(1).describe("Metadata endpoint URI"),
  })
  .strict();

const contractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: contractPropertiesSchema,
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    clientSecret: z.string().optional(),
    description: z.string().optional(),
    displayName: z.string().min(1).max(50).optional(),
    metadataEndpoint: z.string().min(1).optional(),
  })
  .strict();

const updateContractSchema = z.object({ properties: updatePropertiesSchema }).strict();

const providerDeleteSchema = z.object({ ...providerFields, ifMatch: ifMatchSchema }).strict();
const providerUpdateSchema = z
  .object({ ...providerFields, ifMatch: ifMatchSchema, body: updateContractSchema })
  .strict();
const providerCreateSchema = z
  .object({ ...providerFields, ifMatch: ifMatchOptionalSchema, body: contractSchema })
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

function serviceArgs(parsed: {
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

function providerArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  opid: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; opid: string } {
  return { ...serviceArgs(parsed), opid: parsed.opid };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "open_id_connect_provider_list_by_service",
      description:
        "Lists all OpenID Connect Providers of the API Management service instance: GET .../service/{serviceName}/openidConnectProviders, with optional OData filter, top and skip.",
      method: "GET",
      path: PROVIDERS_PATH,
      operationId: "OpenIdConnectProvider_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.openIdConnectProviderListByService(serviceArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "open_id_connect_provider_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the OpenID Connect Provider: HEAD .../openidConnectProviders/{opid}.",
      method: "HEAD",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_GetEntityTag",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<string> => {
          await client.openIdConnectProviderGetEntityTag(providerArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "200 OK: entity exists and ETag is available";
        }),
    },
    {
      name: "open_id_connect_provider_get",
      description: "Gets a specific OpenID Connect Provider without secrets: GET .../openidConnectProviders/{opid}.",
      method: "GET",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<OpenidConnectProviderContract> =>
          client.openIdConnectProviderGet(providerArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "open_id_connect_provider_create_or_update",
      description:
        "Creates or updates the OpenID Connect Provider: PUT .../openidConnectProviders/{opid}. If-Match is required only when updating.",
      method: "PUT",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: providerCreateSchema,
      handler: (input) =>
        run(providerCreateSchema, input, async (parsed): Promise<OpenidConnectProviderContract> =>
          client.openIdConnectProviderCreateOrUpdate(providerArgs(parsed), parsed.body, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "open_id_connect_provider_update",
      description:
        "Updates a specific OpenID Connect Provider: PATCH .../openidConnectProviders/{opid}. Requires If-Match.",
      method: "PATCH",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: providerUpdateSchema,
      handler: (input) =>
        run(providerUpdateSchema, input, async (parsed): Promise<OpenidConnectProviderContract> => {
          const body: OpenidConnectProviderUpdateContract = parsed.body;
          return client.openIdConnectProviderUpdate(providerArgs(parsed), body, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "open_id_connect_provider_delete",
      description:
        "Deletes a specific OpenID Connect Provider of the API Management service instance: DELETE .../openidConnectProviders/{opid}. Requires If-Match.",
      method: "DELETE",
      path: PROVIDER_PATH,
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: providerDeleteSchema,
      handler: (input) =>
        run(providerDeleteSchema, input, async (parsed): Promise<string> => {
          await client.openIdConnectProviderDelete(providerArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "OpenID Connect Provider deleted";
        }),
    },
    {
      name: "open_id_connect_provider_list_secrets",
      description:
        "Gets the client secret details of the OpenID Connect Provider: POST .../openidConnectProviders/{opid}/listSecrets.",
      method: "POST",
      path: PROVIDER_SECRETS_PATH,
      operationId: "OpenIdConnectProvider_ListSecrets",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<ClientSecretContract> =>
          client.openIdConnectProviderListSecrets(providerArgs(parsed), { apiVersion: parsed.apiVersion })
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
