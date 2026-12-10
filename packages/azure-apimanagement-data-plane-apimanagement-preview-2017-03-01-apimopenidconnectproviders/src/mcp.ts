import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OpenIdConnectProviderCollection,
  type OpenIdConnectProviderContract,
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

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders";
const SERVER_VERSION = "2017-03-01";

const opidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/, "Identifier must not contain * # & + : < > ?")
  .describe("Identifier of the OpenID Connect Provider (path parameter `opid`)");

const providerPropertiesShape = {
  name: z.string().max(50).optional().describe("User-friendly OpenID Connect Provider name"),
  description: z.string().optional().describe("User-friendly description of the OpenID Connect Provider"),
  metadataEndpoint: z.string().min(1).optional().describe("Metadata endpoint URI"),
  clientId: z.string().min(1).optional().describe("Client ID of the developer console client application"),
  clientSecret: z.string().min(1).optional().describe("Client secret of the developer console client application"),
};

const listSchema = z
  .object({
    filter: z
      .string()
      .optional()
      .describe("OData filter over the `id` and `name` fields, e.g. \"name eq 'contoso'\""),
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ opid: opidSchema }).strict();

const createOrUpdateSchema = z
  .object({
    opid: opidSchema,
    id: z.string().optional().describe("Identifier of the OpenID Connect Provider"),
    name: providerPropertiesShape.name,
    description: providerPropertiesShape.description,
    metadataEndpoint: providerPropertiesShape.metadataEndpoint,
    clientId: providerPropertiesShape.clientId,
    clientSecret: providerPropertiesShape.clientSecret,
  })
  .strict();

const updateSchema = z
  .object({
    opid: opidSchema,
    ifMatch: z.string().min(1).optional().describe("Entity state (ETag); `*` applies unconditionally"),
    name: providerPropertiesShape.name,
    description: providerPropertiesShape.description,
    metadataEndpoint: providerPropertiesShape.metadataEndpoint,
    clientId: providerPropertiesShape.clientId,
    clientSecret: providerPropertiesShape.clientSecret,
  })
  .strict();

const deleteSchema = z
  .object({
    opid: opidSchema,
    ifMatch: z.string().min(1).optional().describe("Entity state (ETag); `*` applies unconditionally"),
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
    const out = await execute(parsed);
    return textResult(out === undefined ? { status: "ok" } : out);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "openid_connect_provider_list",
      description: "Lists all OpenID Connect Providers of the API Management service (GET /openidConnectProviders).",
      method: "GET",
      path: "/openidConnectProviders",
      operationId: "OpenIdConnectProvider_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OpenIdConnectProviderCollection> =>
          client.listOpenIdConnectProviders({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "openid_connect_provider_get",
      description: "Gets a specific OpenID Connect Provider by identifier (GET /openidConnectProviders/{opid}).",
      method: "GET",
      path: "/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> =>
          client.getOpenIdConnectProvider(parsed.opid)
        ),
    },
    {
      name: "openid_connect_provider_create_or_update",
      description: "Creates or updates an OpenID Connect Provider (PUT /openidConnectProviders/{opid}).",
      method: "PUT",
      path: "/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<OpenIdConnectProviderContract> => {
          const body: OpenIdConnectProviderContract = {};
          if (parsed.id !== undefined) body.id = parsed.id;
          if (parsed.name !== undefined) body.name = parsed.name;
          if (parsed.description !== undefined) body.description = parsed.description;
          if (parsed.metadataEndpoint !== undefined) body.metadataEndpoint = parsed.metadataEndpoint;
          if (parsed.clientId !== undefined) body.clientId = parsed.clientId;
          if (parsed.clientSecret !== undefined) body.clientSecret = parsed.clientSecret;
          return client.createOrUpdateOpenIdConnectProvider(parsed.opid, body);
        }),
    },
    {
      name: "openid_connect_provider_update",
      description: "Updates a specific OpenID Connect Provider (PATCH /openidConnectProviders/{opid}).",
      method: "PATCH",
      path: "/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<void> =>
          client.updateOpenIdConnectProvider(
            parsed.opid,
            {
              name: parsed.name,
              description: parsed.description,
              metadataEndpoint: parsed.metadataEndpoint,
              clientId: parsed.clientId,
              clientSecret: parsed.clientSecret,
            },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "openid_connect_provider_delete",
      description: "Deletes a specific OpenID Connect Provider (DELETE /openidConnectProviders/{opid}).",
      method: "DELETE",
      path: "/openidConnectProviders/{opid}",
      operationId: "OpenIdConnectProvider_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.deleteOpenIdConnectProvider(parsed.opid, { ifMatch: parsed.ifMatch })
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
