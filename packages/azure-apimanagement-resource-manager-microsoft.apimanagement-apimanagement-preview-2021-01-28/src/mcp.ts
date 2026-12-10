/**
 * Semantic MCP server for the Azure API Management Global Policy REST API.
 *
 * Every OpenAPI operation is exposed as an executable tool with a strict Zod
 * input schema and a handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";

import {
  ApiManagementClient,
  type ClientConfig,
  type PolicyCollection,
  type PolicyContract,
} from "./client.js";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;

export const scopeSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription identifier."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service."),
  serviceName: z.string().min(1).describe("API Management service name."),
});

export const targetSchema = scopeSchema.extend({
  policyId: z.enum(["policy"]).describe("Global policy identifier; the only global policy is policy."),
});

export const requestOptionsSchema = z.object({
  ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)."),
  ifNoneMatch: z.string().min(1).optional().describe("ETag for conditional reads (If-None-Match)."),
  exportFormat: z
    .enum(["xml", "rawxml"])
    .optional()
    .describe("Policy export format; rawxml returns the policy without attribute escaping."),
});

export const policyContractSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      value: z.string().optional().describe("Policy document (XML or JSON depending on format)."),
      format: z.enum(["xml", "xml-link", "rawxml", "rawxml-link"]).optional(),
    })
    .optional(),
});

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, client: ApiManagementClient) => Promise<unknown>;
}

const listInputSchema = scopeSchema.merge(requestOptionsSchema);
const targetInputSchema = targetSchema.merge(requestOptionsSchema);
const putInputSchema = targetInputSchema.extend({ policy: policyContractSchema });
const deleteInputSchema = targetInputSchema.extend({
  ifMatch: z.string().min(1).describe("ETag of the entity to delete (If-Match, required)."),
});

export const MCP_TOOLS: McpTool[] = [
  {
    name: "policy_list_by_service",
    description: "Lists every global policy definition of an API Management service.",
    method: "GET",
    path: POLICIES_PATH,
    inputSchema: listInputSchema,
    handler: async (input, client): Promise<PolicyCollection> => {
      const parsed = listInputSchema.parse(input);
      return client.listPolicies(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { ifNoneMatch: parsed.ifNoneMatch }
      );
    },
  },
  {
    name: "policy_get_entity_tag",
    description: "Gets the entity state (ETag) version of the global policy definition.",
    method: "HEAD",
    path: POLICY_PATH,
    inputSchema: targetInputSchema,
    handler: async (input, client) => {
      const { subscriptionId, resourceGroupName, serviceName, policyId, ...options } =
        targetInputSchema.parse(input);
      const etag = await client.getPolicyEntityTag(
        { subscriptionId, resourceGroupName, serviceName, policyId },
        { ifMatch: options.ifMatch, ifNoneMatch: options.ifNoneMatch, exportFormat: options.exportFormat }
      );
      return { etag };
    },
  },
  {
    name: "policy_get",
    description: "Gets the global policy definition of an API Management service.",
    method: "GET",
    path: POLICY_PATH,
    inputSchema: targetInputSchema,
    handler: async (input, client): Promise<PolicyContract> => {
      const { subscriptionId, resourceGroupName, serviceName, policyId, ...options } =
        targetInputSchema.parse(input);
      return client.getPolicy(
        { subscriptionId, resourceGroupName, serviceName, policyId },
        { ifMatch: options.ifMatch, ifNoneMatch: options.ifNoneMatch, exportFormat: options.exportFormat }
      );
    },
  },
  {
    name: "policy_create_or_update",
    description: "Creates or updates the global policy configuration of an API Management service.",
    method: "PUT",
    path: POLICY_PATH,
    inputSchema: putInputSchema,
    handler: async (input, client): Promise<PolicyContract> => {
      const { subscriptionId, resourceGroupName, serviceName, policyId, policy, ...options } =
        putInputSchema.parse(input);
      return client.createOrUpdatePolicy(
        { subscriptionId, resourceGroupName, serviceName, policyId },
        policy,
        { ifMatch: options.ifMatch, ifNoneMatch: options.ifNoneMatch, exportFormat: options.exportFormat }
      );
    },
  },
  {
    name: "policy_delete",
    description: "Deletes the global policy configuration of an API Management service.",
    method: "DELETE",
    path: POLICY_PATH,
    inputSchema: deleteInputSchema,
    handler: async (input, client) => {
      const { subscriptionId, resourceGroupName, serviceName, policyId, ifMatch } =
        deleteInputSchema.parse(input);
      await client.deletePolicy(
        { subscriptionId, resourceGroupName, serviceName, policyId },
        { ifMatch }
      );
      return { deleted: true };
    },
  },
];

export type McpToolName = (typeof MCP_TOOLS)[number]["name"];

export function createMcpServer(config: ClientConfig = {}) {
  const client = new ApiManagementClient(config);
  const byName = new Map(MCP_TOOLS.map((entry) => [entry.name, entry]));
  return {
    tools: MCP_TOOLS,
    listTools() {
      return MCP_TOOLS.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      }));
    },
    async callTool(name: string, args: unknown): Promise<unknown> {
      const entry = byName.get(name);
      if (!entry) throw new Error(`Unknown MCP tool: ${name}`);
      return entry.handler(entry.inputSchema.parse(args), client);
    },
  };
}

export type McpServer = ReturnType<typeof createMcpServer>;
