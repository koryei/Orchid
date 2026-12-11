/**
 * Semantic MCP server for the Azure API Management Authorization Providers API.
 * Every OpenAPI (METHOD, path) is exposed as one Zod-validated MCP tool.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type OrchidClientOptions,
  type PathParams,
  type ListQuery,
  type RequestOptions,
} from "./client.js";

const pathParamsSchema = z
  .object({
    subscriptionId: z.string().min(1).optional(),
    resourceGroupName: z.string().min(1),
    serviceName: z.string().min(1),
    authorizationProviderId: z.string().min(1),
    authorizationId: z.string().min(1),
    authorizationAccessPolicyId: z.string().min(1),
  })
  .strict();

const providerIdOnly = z
  .object({
    subscriptionId: z.string().min(1).optional(),
    resourceGroupName: z.string().min(1),
    serviceName: z.string().min(1),
    authorizationProviderId: z.string().min(1),
  })
  .strict();

const listQuerySchema = z
  .object({
    filter: z.string().optional(),
    top: z.number().int().nonnegative().optional(),
    skip: z.number().int().nonnegative().optional(),
  })
  .strict();

const callOptionsSchema = z
  .object({
    ifMatch: z.string().optional(),
    ifNoneMatch: z.string().optional(),
  })
  .strict();

const providerBodySchema = z
  .object({
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const authorizationBodySchema = z
  .object({
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const accessPolicyBodySchema = z
  .object({
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

const loginLinksBodySchema = z.object({ postLoginRedirectUrl: z.string().url().optional() }).strict();
const consentBodySchema = z.object({ consentCode: z.string().min(1) }).strict();

export interface McpToolDefinition<S extends z.ZodType> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (args: z.infer<S>) => Promise<unknown>;
}

export type McpServerOptions = OrchidClientOptions;

function pathOf(input: object): PathParams {
  const params: PathParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") params[key] = value;
  }
  return params;
}

function queryOf(input: { filter?: string; top?: number; skip?: number }): ListQuery {
  const query: ListQuery = {};
  if (input.filter !== undefined) query.filter = input.filter;
  if (input.top !== undefined) query.top = input.top;
  if (input.skip !== undefined) query.skip = input.skip;
  return query;
}

function optionsOf(input: { ifMatch?: string; ifNoneMatch?: string }): RequestOptions {
  const headers: Record<string, string> = {};
  if (input.ifMatch !== undefined) headers["If-Match"] = input.ifMatch;
  if (input.ifNoneMatch !== undefined) headers["If-None-Match"] = input.ifNoneMatch;
  return Object.keys(headers).length > 0 ? { headers } : {};
}

export function createMcpServer(options: McpServerOptions = {}) {
  const client = new ApiManagementClient(options);

  const tools: McpToolDefinition<z.ZodType>[] = [
    {
      name: "authorizationProvider_listByService",
      description: "Lists authorization providers defined within an API Management service instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders",
      inputSchema: z.object({ path: providerIdOnly, query: listQuerySchema.optional() }).strict(),
      handler: async (args) => {
        const a = args as { path: object; query?: ListQuery };
        return client.authorizationProviders.listByService(pathOf(a.path), queryOf(a.query ?? {}));
      },
    },
    {
      name: "authorizationProvider_get",
      description: "Gets the details of an authorization provider by its identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}",
      inputSchema: z.object({ path: providerIdOnly }).strict(),
      handler: async (args) => client.authorizationProviders.get(pathOf((args as { path: object }).path)),
    },
    {
      name: "authorizationProvider_createOrUpdate",
      description: "Creates or updates an authorization provider.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}",
      inputSchema: z
        .object({ path: providerIdOnly, body: providerBodySchema, options: callOptionsSchema.optional() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; body: Record<string, unknown>; options?: { ifMatch?: string } };
        return client.authorizationProviders.createOrUpdate(pathOf(a.path), a.body, optionsOf(a.options ?? {}));
      },
    },
    {
      name: "authorizationProvider_delete",
      description: "Deletes an authorization provider from the service instance.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}",
      inputSchema: z
        .object({ path: providerIdOnly, options: z.object({ ifMatch: z.string().min(1) }).strict() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; options: { ifMatch: string } };
        return client.authorizationProviders.delete(pathOf(a.path), optionsOf(a.options));
      },
    },
    {
      name: "authorization_listByAuthorizationProvider",
      description: "Lists authorizations defined within an authorization provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations",
      inputSchema: z.object({ path: providerIdOnly, query: listQuerySchema.optional() }).strict(),
      handler: async (args) => {
        const a = args as { path: object; query?: ListQuery };
        return client.authorizations.listByAuthorizationProvider(pathOf(a.path), queryOf(a.query ?? {}));
      },
    },
    {
      name: "authorization_get",
      description: "Gets the details of an authorization by its identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}",
      inputSchema: z.object({ path: pathParamsSchema }).strict(),
      handler: async (args) => client.authorizations.get(pathOf((args as { path: object }).path)),
    },
    {
      name: "authorization_createOrUpdate",
      description: "Creates or updates an authorization.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}",
      inputSchema: z
        .object({ path: pathParamsSchema, body: authorizationBodySchema, options: callOptionsSchema.optional() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; body: Record<string, unknown>; options?: { ifMatch?: string } };
        return client.authorizations.createOrUpdate(pathOf(a.path), a.body, optionsOf(a.options ?? {}));
      },
    },
    {
      name: "authorization_delete",
      description: "Deletes an authorization from the authorization provider.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}",
      inputSchema: z
        .object({ path: pathParamsSchema, options: z.object({ ifMatch: z.string().min(1) }).strict() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; options: { ifMatch: string } };
        return client.authorizations.delete(pathOf(a.path), optionsOf(a.options));
      },
    },
    {
      name: "authorizationLoginLinks_post",
      description: "Gets authorization login links for an authorization.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/getLoginLinks",
      inputSchema: z.object({ path: pathParamsSchema, body: loginLinksBodySchema.optional() }).strict(),
      handler: async (args) => {
        const a = args as { path: object; body?: { postLoginRedirectUrl?: string } };
        return client.authorizations.postLoginLinks(pathOf(a.path), a.body ?? {});
      },
    },
    {
      name: "authorization_confirmConsentCode",
      description: "Confirms a valid consent code to suppress the authorizations anti-phishing page.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/confirmConsentCode",
      inputSchema: z.object({ path: pathParamsSchema, body: consentBodySchema }).strict(),
      handler: async (args) => {
        const a = args as { path: object; body: { consentCode: string } };
        return client.authorizations.confirmConsentCode(pathOf(a.path), a.body);
      },
    },
    {
      name: "authorizationAccessPolicy_listByAuthorization",
      description: "Lists access policies defined within an authorization.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/accessPolicies",
      inputSchema: z.object({ path: pathParamsSchema, query: listQuerySchema.optional() }).strict(),
      handler: async (args) => {
        const a = args as { path: object; query?: ListQuery };
        return client.accessPolicies.listByAuthorization(pathOf(a.path), queryOf(a.query ?? {}));
      },
    },
    {
      name: "authorizationAccessPolicy_get",
      description: "Gets the details of an authorization access policy by its identifier.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/accessPolicies/{authorizationAccessPolicyId}",
      inputSchema: z.object({ path: pathParamsSchema }).strict(),
      handler: async (args) => client.accessPolicies.get(pathOf((args as { path: object }).path)),
    },
    {
      name: "authorizationAccessPolicy_createOrUpdate",
      description: "Creates or updates an authorization access policy.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/accessPolicies/{authorizationAccessPolicyId}",
      inputSchema: z
        .object({ path: pathParamsSchema, body: accessPolicyBodySchema, options: callOptionsSchema.optional() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; body: Record<string, unknown>; options?: { ifMatch?: string } };
        return client.accessPolicies.createOrUpdate(pathOf(a.path), a.body, optionsOf(a.options ?? {}));
      },
    },
    {
      name: "authorizationAccessPolicy_delete",
      description: "Deletes a specific access policy from the authorization.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders/{authorizationProviderId}/authorizations/{authorizationId}/accessPolicies/{authorizationAccessPolicyId}",
      inputSchema: z
        .object({ path: pathParamsSchema, options: z.object({ ifMatch: z.string().min(1) }).strict() })
        .strict(),
      handler: async (args) => {
        const a = args as { path: object; options: { ifMatch: string } };
        return client.accessPolicies.delete(pathOf(a.path), optionsOf(a.options));
      },
    },
  ];

  return {
    client,
    tools,
    toolNames: tools.map((tool) => tool.name),
    getTool(name: string): McpToolDefinition<z.ZodType> | undefined {
      return tools.find((tool) => tool.name === name);
    },
    async callTool(name: string, input: unknown): Promise<unknown> {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) throw new Error(`unknown tool: ${name}`);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) throw new Error(`invalid input for ${name}: ${parsed.error.message}`);
      return tool.handler(parsed.data);
    },
  };
}

export const MCP_TOOLS: McpToolDefinition<z.ZodType>[] = createMcpServer().tools;
