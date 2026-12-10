/**
 * Semantic MCP server for Azure API Management (2021-12-01-preview).
 * Every OpenAPI operation is exposed as a strongly typed tool with a Zod schema.
 */
import { z } from "zod";
import { ApiManagementClient, type ClientConfig, type DeletedServiceContract, type DeletedServicesCollection } from "./client.js";

/** Subscription scoped input shared by every tool. */
const subscriptionSchema = z
  .string()
  .min(1)
  .describe("Azure subscription id that owns the API Management service.");

const requestOptionsShape = {
  baseUrl: z.string().url().optional().describe("Override the Azure Resource Manager endpoint."),
  token: z.string().min(1).optional().describe("Bearer token for the Authorization header."),
  timeoutMs: z.number().int().positive().optional().describe("Request timeout in milliseconds."),
};

const deletedServiceShape = {
  location: z.string().min(1).describe("Azure region of the soft-deleted API Management service."),
  serviceName: z.string().min(1).describe("Name of the soft-deleted API Management service."),
};

/** Input schema for DeletedServices_ListBySubscription. */
export const listDeletedServicesInput = z.object({
  subscriptionId: subscriptionSchema,
  ...requestOptionsShape,
});

/** Input schema for DeletedServices_GetByName. */
export const getDeletedServiceInput = z.object({
  subscriptionId: subscriptionSchema,
  ...deletedServiceShape,
  ...requestOptionsShape,
});

/** Input schema for DeletedServices_Purge. */
export const purgeDeletedServiceInput = z.object({
  subscriptionId: subscriptionSchema,
  ...deletedServiceShape,
  ...requestOptionsShape,
});

type CommonInput = {
  subscriptionId: string;
  baseUrl?: string;
  token?: string;
  timeoutMs?: number;
};

function clientFor(input: CommonInput): ApiManagementClient {
  const config: ClientConfig = { subscriptionId: input.subscriptionId };
  if (input.baseUrl !== undefined) config.baseUrl = input.baseUrl;
  if (input.token !== undefined) config.token = input.token;
  if (input.timeoutMs !== undefined) config.timeoutMs = input.timeoutMs;
  return new ApiManagementClient(config);
}

/** A semantic MCP tool backed by the SDK client. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny, Result = unknown> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: Schema;
  handler: (input: z.infer<Schema>) => Promise<Result>;
}

/** Manifest of MCP tools covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "apimanagement_deleted_services_list_by_subscription",
    description:
      "Lists all soft-deleted Azure API Management services available for undelete in the subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
    inputSchema: listDeletedServicesInput,
    handler: (input): Promise<DeletedServicesCollection> =>
      clientFor(listDeletedServicesInput.parse(input)).listDeletedServices(),
  },
  {
    name: "apimanagement_deleted_services_get_by_name",
    description: "Gets a soft-deleted Azure API Management service by region and name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    inputSchema: getDeletedServiceInput,
    handler: (input): Promise<DeletedServiceContract> => {
      const parsed = getDeletedServiceInput.parse(input);
      return clientFor(parsed).getDeletedService({
        location: parsed.location,
        serviceName: parsed.serviceName,
      });
    },
  },
  {
    name: "apimanagement_deleted_services_purge",
    description:
      "Purges a soft-deleted Azure API Management service, deleting it with no option to undelete.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
    inputSchema: purgeDeletedServiceInput,
    handler: (input): Promise<DeletedServiceContract | null> => {
      const parsed = purgeDeletedServiceInput.parse(input);
      return clientFor(parsed).purgeDeletedService({
        location: parsed.location,
        serviceName: parsed.serviceName,
      });
    },
  },
];

/** Look up an MCP tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invoke an MCP tool by name with unvalidated input. */
export async function callTool(name: string, input: unknown): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input as never);
}
