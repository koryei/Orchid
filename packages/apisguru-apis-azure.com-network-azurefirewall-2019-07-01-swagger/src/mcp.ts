/**
 * Semantic MCP server for Azure Network Management — Azure Firewall
 * (2019-07-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AzureFirewallClient,
  getEndpoint,
  type AzureFirewall,
  type EndpointSpec,
} from "./client";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .describe("The name of the resource group.");

const azureFirewallNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the Azure Firewall.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Client API version; defaults to 2019-07-01.");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string to string map.");

const firewallPropertiesSchema = z
  .record(z.unknown())
  .describe(
    "Azure Firewall properties: rule collections, IP configurations, threat intel mode, hub IP addresses and policy references."
  );

const firewallBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones of the firewall."),
    properties: firewallPropertiesSchema.optional(),
  })
  .describe("Azure Firewall resource to create or update.");

const tagsUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    location: z.string().optional().describe("Resource location."),
  })
  .describe("Tags to apply to the Azure Firewall resource.");

const subscriptionScopeSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
});

const resourceGroupScopeSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
});

const firewallScopeSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  azureFirewallName: azureFirewallNameSchema,
  apiVersion: apiVersionSchema,
});

const createOrUpdateSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  azureFirewallName: azureFirewallNameSchema,
  apiVersion: apiVersionSchema,
  firewall: firewallBodySchema,
});

const updateTagsSchema = z.object({
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  azureFirewallName: azureFirewallNameSchema,
  apiVersion: apiVersionSchema,
  tags: tagsSchema,
  location: z.string().optional().describe("Resource location."),
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AzureFirewallClient) => Promise<unknown>;
}

let sharedClient: AzureFirewallClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AzureFirewallClient {
  if (sharedClient === null) {
    sharedClient = new AzureFirewallClient();
  }
  return sharedClient;
}

function endpointFor(operationId: string): EndpointSpec {
  const endpoint = getEndpoint(operationId);
  if (endpoint === undefined) {
    throw new Error(`No OpenAPI operation registered for ${operationId}`);
  }
  return endpoint;
}

function defineTool(
  operationId: string,
  description: string,
  inputSchema: z.ZodTypeAny,
  invoke: (raw: unknown, client: AzureFirewallClient) => Promise<unknown>
): McpTool {
  const endpoint = endpointFor(operationId);
  return {
    name: operationId,
    description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: AzureFirewallClient): Promise<unknown> =>
      invoke(input, client ?? getSharedClient()),
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    "AzureFirewalls_ListAll",
    "Gets all the Azure Firewalls in a subscription.",
    subscriptionScopeSchema,
    async (raw, client) => {
      const input = subscriptionScopeSchema.parse(raw);
      return client.listAll(
        { subscriptionId: input.subscriptionId },
        { apiVersion: input.apiVersion }
      );
    }
  ),
  defineTool(
    "AzureFirewalls_List",
    "Lists all Azure Firewalls in a resource group.",
    resourceGroupScopeSchema,
    async (raw, client) => {
      const input = resourceGroupScopeSchema.parse(raw);
      return client.list(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
        },
        { apiVersion: input.apiVersion }
      );
    }
  ),
  defineTool(
    "AzureFirewalls_Delete",
    "Deletes the specified Azure Firewall.",
    firewallScopeSchema,
    async (raw, client) => {
      const input = firewallScopeSchema.parse(raw);
      return client.delete(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          azureFirewallName: input.azureFirewallName,
        },
        { apiVersion: input.apiVersion }
      );
    }
  ),
  defineTool(
    "AzureFirewalls_Get",
    "Gets the specified Azure Firewall.",
    firewallScopeSchema,
    async (raw, client) => {
      const input = firewallScopeSchema.parse(raw);
      return client.get(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          azureFirewallName: input.azureFirewallName,
        },
        { apiVersion: input.apiVersion }
      );
    }
  ),
  defineTool(
    "AzureFirewalls_UpdateTags",
    "Updates tags for an Azure Firewall resource.",
    updateTagsSchema,
    async (raw, client) => {
      const input = updateTagsSchema.parse(raw);
      const body: AzureFirewall = {
        tags: input.tags,
        ...(input.location === undefined ? {} : { location: input.location }),
      };
      return client.updateTags(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          azureFirewallName: input.azureFirewallName,
        },
        body,
        { apiVersion: input.apiVersion }
      );
    }
  ),
  defineTool(
    "AzureFirewalls_CreateOrUpdate",
    "Creates or updates the specified Azure Firewall.",
    createOrUpdateSchema,
    async (raw, client) => {
      const input = createOrUpdateSchema.parse(raw);
      return client.createOrUpdate(
        {
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          azureFirewallName: input.azureFirewallName,
        },
        input.firewall,
        { apiVersion: input.apiVersion }
      );
    }
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: AzureFirewallClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
