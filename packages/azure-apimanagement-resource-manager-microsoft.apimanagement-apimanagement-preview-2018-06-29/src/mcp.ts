/**
 * Semantic MCP server for Azure API Management ApiVersionSets
 * (api-version 2018-06-01-preview). Every tool carries a strict Zod
 * input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  ApiVersionSetError,
  ApiVersionSetsClient,
  type ApiVersionSetContract,
  type ApiVersionSetUpdateParameters,
  type RequestOptions,
} from "./client";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets";

const ITEM_PATH = `${SERVICE_PATH}/{versionSetId}`;

const serviceScopeSchema = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
};

const versionSetScopeSchema = {
  ...serviceScopeSchema,
  versionSetId: z.string().min(1).describe("API version set identifier."),
};

const listInputSchema = z.object({
  ...serviceScopeSchema,
  filter: z.string().optional().describe("OData $filter expression."),
  top: z.number().int().positive().optional().describe("Maximum number of records ($top)."),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)."),
});

const getEntityTagInputSchema = z.object({ ...versionSetScopeSchema });

const getInputSchema = z.object({ ...versionSetScopeSchema });

const versionSetContractSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      displayName: z.string().optional(),
      versioningScheme: z.string().optional(),
      description: z.string().optional(),
      versionHeaderName: z.string().optional(),
      versionQueryName: z.string().optional(),
      versionParameterName: z.string().optional(),
    })
    .optional(),
});

const createOrUpdateInputSchema = z.object({
  ...versionSetScopeSchema,
  ifMatch: z.string().optional().describe("ETag for optimistic concurrency (If-Match)."),
  parameters: versionSetContractSchema.describe("Create or update parameters."),
});

const updateInputSchema = z.object({
  ...versionSetScopeSchema,
  ifMatch: z.string().min(1).describe("ETag of the entity to update (If-Match, required)."),
  parameters: z
    .object({
      properties: z
        .object({
          description: z.string().optional(),
          displayName: z.string().optional(),
          versioningScheme: z.string().optional(),
          versionHeaderName: z.string().optional(),
          versionQueryName: z.string().optional(),
          versionParameterName: z.string().optional(),
        })
        .optional(),
    })
    .describe("Update parameters."),
});

const deleteInputSchema = z.object({
  ...versionSetScopeSchema,
  ifMatch: z.string().min(1).describe("ETag of the entity to delete (If-Match, required)."),
});

export interface McpToolContext {
  client?: ApiVersionSetsClient;
  baseUrl?: string;
  apiVersion?: string;
  getToken?: () => string | Promise<string>;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, context?: McpToolContext) => Promise<unknown>;
}

interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function resolveClient(scope: ServiceScope, context?: McpToolContext): ApiVersionSetsClient {
  if (context?.client) return context.client;
  return new ApiVersionSetsClient({
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
    baseUrl: context?.baseUrl,
    apiVersion: context?.apiVersion,
    getToken: context?.getToken,
    fetchImpl: context?.fetchImpl,
  });
}

function requestOptions(context?: McpToolContext): RequestOptions | undefined {
  return context?.signal ? { signal: context.signal } : undefined;
}

async function guard<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof ApiVersionSetError) {
      const wrapped = new Error(error.message);
      wrapped.name = error.name;
      throw wrapped;
    }
    throw error;
  }
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: "api_version_set_list_by_service",
    description: "Lists a collection of API Version Sets in the specified service instance.",
    method: "GET",
    path: SERVICE_PATH,
    operationId: "ApiVersionSet_ListByService",
    inputSchema: listInputSchema,
    handler: async (input, context) => {
      const args = listInputSchema.parse(input);
      const client = resolveClient(args, context);
      return guard(() =>
        client.listByService(
          { filter: args.filter, top: args.top, skip: args.skip },
          requestOptions(context)
        )
      );
    },
  },
  {
    name: "api_version_set_get_entity_tag",
    description:
      "Gets the entity state (ETag) version of the API Version Set specified by its identifier.",
    method: "HEAD",
    path: ITEM_PATH,
    operationId: "ApiVersionSet_GetEntityTag",
    inputSchema: getEntityTagInputSchema,
    handler: async (input, context) => {
      const args = getEntityTagInputSchema.parse(input);
      const client = resolveClient(args, context);
      return guard(() => client.getEntityTag(args.versionSetId, requestOptions(context)));
    },
  },
  {
    name: "api_version_set_get",
    description: "Gets the details of the API Version Set specified by its identifier.",
    method: "GET",
    path: ITEM_PATH,
    operationId: "ApiVersionSet_Get",
    inputSchema: getInputSchema,
    handler: async (input, context) => {
      const args = getInputSchema.parse(input);
      const client = resolveClient(args, context);
      return guard(() => client.get(args.versionSetId, requestOptions(context)));
    },
  },
  {
    name: "api_version_set_create_or_update",
    description: "Creates or updates an API Version Set.",
    method: "PUT",
    path: ITEM_PATH,
    operationId: "ApiVersionSet_CreateOrUpdate",
    inputSchema: createOrUpdateInputSchema,
    handler: async (input, context) => {
      const args = createOrUpdateInputSchema.parse(input);
      const client = resolveClient(args, context);
      const parameters = args.parameters as ApiVersionSetContract;
      return guard(() =>
        client.createOrUpdate(args.versionSetId, parameters, args.ifMatch, requestOptions(context))
      );
    },
  },
  {
    name: "api_version_set_update",
    description: "Updates the details of the API Version Set specified by its identifier.",
    method: "PATCH",
    path: ITEM_PATH,
    operationId: "ApiVersionSet_Update",
    inputSchema: updateInputSchema,
    handler: async (input, context) => {
      const args = updateInputSchema.parse(input);
      const client = resolveClient(args, context);
      const parameters = args.parameters as ApiVersionSetUpdateParameters;
      return guard(() =>
        client.update(args.versionSetId, parameters, args.ifMatch, requestOptions(context))
      );
    },
  },
  {
    name: "api_version_set_delete",
    description: "Deletes a specific API Version Set.",
    method: "DELETE",
    path: ITEM_PATH,
    operationId: "ApiVersionSet_Delete",
    inputSchema: deleteInputSchema,
    handler: async (input, context) => {
      const args = deleteInputSchema.parse(input);
      const client = resolveClient(args, context);
      return guard(() => client.delete(args.versionSetId, args.ifMatch, requestOptions(context)));
    },
  },
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  input: unknown,
  context?: McpToolContext
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed: unknown = tool.inputSchema.parse(input);
  return tool.handler(parsed, context);
}
