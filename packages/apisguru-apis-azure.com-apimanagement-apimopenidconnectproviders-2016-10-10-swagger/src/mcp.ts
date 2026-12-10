import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type OpenIdConnectProviderCollection,
  type OpenidConnectProviderCreateContract,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimopenidconnectproviders-2016-10-10-swagger";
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
  .regex(/^[^*#&+:<>?/\s]+$/)
  .describe("Identifier of the OpenID Connect Provider.");
const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    'The entity state (Etag) version of the OpenID Connect Provider. A value of "*" can be used for If-Match to unconditionally apply the operation.'
  );
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const serviceShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const itemShape = {
  ...serviceShape,
  opid: opidSchema,
};

const createContractSchema = z
  .object({
    name: z.string().min(1).max(50).describe("User-friendly OpenID Connect Provider name."),
    metadataEndpoint: z.string().min(1).describe("Metadata endpoint URI."),
    clientId: z.string().min(1).describe("Client ID of developer console which is the client application."),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client Secret of developer console which is the client application."),
    description: z.string().optional().describe("User-friendly description of OpenID Connect Provider."),
  })
  .strict();

const updateContractSchema = z
  .object({
    name: z.string().min(1).max(50).optional().describe("User-friendly OpenID Connect Provider name."),
    metadataEndpoint: z.string().min(1).optional().describe("Metadata endpoint URI."),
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
  })
  .strict();

const listSchema = z
  .object({
    ...serviceShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "OData filter. Supported fields: id and name with ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith."
      ),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();
const getSchema = z.object(itemShape).strict();
const deleteSchema = z.object({ ...itemShape, ifMatch: ifMatchSchema }).strict();
const updateSchema = z
  .object({ ...itemShape, ifMatch: ifMatchSchema, parameters: updateContractSchema })
  .strict();
const createOrUpdateSchema = z.object({ ...itemShape, parameters: createContractSchema }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_openid_connect_providers_list_by_service",
      description: "Lists all OpenID Connect Providers of the specified Azure API Management service.",
      ...endpoint("OpenIdConnectProviders_ListByService"),
      operationId: "OpenIdConnectProviders_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_openid_connect_providers_delete",
      description: "Deletes the specified OpenID Connect Provider of the API Management service instance.",
      ...endpoint("OpenIdConnectProviders_Delete"),
      operationId: "OpenIdConnectProviders_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_openid_connect_providers_get",
      description: "Gets the configuration details of the specified OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProviders_Get"),
      operationId: "OpenIdConnectProviders_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.get(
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
      name: "api_management_openid_connect_providers_update",
      description: "Updates the specified OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProviders_Update"),
      operationId: "OpenIdConnectProviders_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) => {
          await client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              ifMatch: parsed.ifMatch,
              parameters: parsed.parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "api_management_openid_connect_providers_create_or_update",
      description: "Creates or updates the OpenID Connect Provider.",
      ...endpoint("OpenIdConnectProviders_CreateOrUpdate"),
      operationId: "OpenIdConnectProviders_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) => {
          const parameters: OpenidConnectProviderCreateContract = parsed.parameters;
          await client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              opid: parsed.opid,
              parameters,
            },
            { apiVersion: parsed.apiVersion }
          );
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

export type {
  ClientOptions,
  OpenIdConnectProviderCollection,
  OpenidConnectProviderContract,
  OpenidConnectProviderCreateContract,
  OpenidConnectProviderUpdateContract,
} from "./client";
