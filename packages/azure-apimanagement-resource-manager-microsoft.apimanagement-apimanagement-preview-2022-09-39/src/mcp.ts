/**
 * Semantic MCP server for the Azure API Management OpenID Connect Provider
 * API (2022-09-01-preview).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ApiManagementClient, type JsonObject, type OpenIdConnectProviderContract } from "./client";

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription identifier.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Resource group name that contains the API Management service.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("API Management service instance name.");
const opidSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("OpenID Connect provider identifier, unique within the service.");
const ifMatchSchema = z
  .string()
  .min(1)
  .describe("Entity tag of the current resource state, sent as If-Match.");

const providerPropertiesSchema = z
  .object({
    displayName: z.string().min(1).describe("Friendly name of the OpenID Connect provider."),
    description: z.string().optional().describe("Description of the provider."),
    metadataEndpoint: z
      .string()
      .url()
      .describe("Metadata endpoint of the OpenID Connect provider."),
    clientId: z.string().min(1).describe("Client identifier registered with the provider."),
    clientSecret: z
      .string()
      .min(1)
      .optional()
      .describe("Client secret registered with the provider."),
  })
  .strict();

const providerContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: providerPropertiesSchema.optional(),
  })
  .strict();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiManagementClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

let sharedClient: ApiManagementClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiManagementClient {
  if (sharedClient === null) {
    sharedClient = new ApiManagementClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ApiManagementClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const providerShape = { ...scopeShape, opid: opidSchema };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "openIdConnectProvider_listByService",
    description:
      "Lists all OpenID Connect providers registered on an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders",
    inputSchema: z
      .object({
        ...scopeShape,
        filter: z.string().optional().describe("OData filter on name or displayName."),
        top: z.number().int().min(1).optional().describe("Number of records to return."),
        skip: z.number().int().min(0).optional().describe("Number of records to skip."),
      })
      .strict(),
    handler: (input, client) =>
      client.listByService({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "openIdConnectProvider_getEntityTag",
    description:
      "Gets the entity state (ETag) version of an OpenID Connect provider specified by its identifier.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object(providerShape).strict(),
    handler: (input, client) =>
      client.getEntityTag({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
      }),
  }),
  defineTool({
    name: "openIdConnectProvider_get",
    description: "Gets a specific OpenID Connect provider without secrets.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z.object(providerShape).strict(),
    handler: (input, client) =>
      client.get({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
      }),
  }),
  defineTool({
    name: "openIdConnectProvider_createOrUpdate",
    description: "Creates or updates an OpenID Connect provider on the service instance.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z
      .object({
        ...providerShape,
        body: providerContractSchema.describe("Provider resource payload."),
        ifMatch: ifMatchSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdate({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
        body: input.body as OpenIdConnectProviderContract,
        ifMatch: input.ifMatch,
      }),
  }),
  defineTool({
    name: "openIdConnectProvider_update",
    description: "Updates an existing OpenID Connect provider. The If-Match header is required.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z
      .object({
        ...providerShape,
        body: providerContractSchema.describe("Provider update payload."),
        ifMatch: ifMatchSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.update({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
        body: input.body as OpenIdConnectProviderContract,
        ifMatch: input.ifMatch,
      }),
  }),
  defineTool({
    name: "openIdConnectProvider_delete",
    description:
      "Deletes a specific OpenID Connect provider of the API Management service instance.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}",
    inputSchema: z
      .object({
        ...providerShape,
        ifMatch: ifMatchSchema,
      })
      .strict(),
    handler: async (input, client) => {
      await client.remove({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
        ifMatch: input.ifMatch,
      });
      return { ok: true };
    },
  }),
  defineTool({
    name: "openIdConnectProvider_listSecrets",
    description: "Gets the client secret details of the OpenID Connect provider.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders/{opid}/listSecrets",
    inputSchema: z.object(providerShape).strict(),
    handler: (input, client) =>
      client.listSecrets({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        serviceName: input.serviceName,
        opid: input.opid,
      }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiManagementClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
