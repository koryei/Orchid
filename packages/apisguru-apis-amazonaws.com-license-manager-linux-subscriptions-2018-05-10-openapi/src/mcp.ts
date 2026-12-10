/**
 * Semantic MCP server for the AWS License Manager Linux Subscriptions API
 * (2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LinuxSubscriptionsClient,
  type GetServiceSettingsRequest,
  type JsonObject,
  type ListLinuxSubscriptionInstancesRequest,
  type ListLinuxSubscriptionsRequest,
  type UpdateServiceSettingsRequest,
} from "./client";

const nextTokenSchema = z
  .string()
  .min(1)
  .max(16384)
  .describe("Token for the next set of results, 1 to 16384 characters.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in a single call.");

const operatorSchema = z
  .enum(["Equal", "NotEqual", "Contains"])
  .describe("Operator applied to the filter values.");

const stringListSchema = z
  .array(z.string().min(1).max(100))
  .min(1)
  .max(100)
  .describe("One or more string values, between 1 and 100 entries.");

const filterSchema = z
  .object({
    Name: z.string().describe("The type of name to filter by.").optional(),
    Operator: operatorSchema.optional(),
    Values: stringListSchema.optional(),
  })
  .describe("A filter used to return more specific results from a list operation.");

const filterListSchema = z
  .array(filterSchema)
  .describe("One or more filters applied to a list operation.");

const discoverySchema = z
  .enum(["Enabled", "Disabled"])
  .describe("Whether Linux subscription discovery is enabled.");

const organizationIntegrationSchema = z
  .enum(["Enabled", "Disabled"])
  .describe("Whether resource discovery is enabled across accounts in Organizations.");

const discoverySettingsSchema = z
  .object({
    OrganizationIntegration: organizationIntegrationSchema,
    SourceRegions: z
      .array(z.string().min(1).max(100))
      .min(1)
      .max(100)
      .describe("The Regions in which to discover data for Linux subscriptions."),
  })
  .describe("The settings defined for Linux subscriptions discovery.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LinuxSubscriptionsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LinuxSubscriptionsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: LinuxSubscriptionsClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: LinuxSubscriptionsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LinuxSubscriptionsClient {
  if (sharedClient === null) {
    sharedClient = new LinuxSubscriptionsClient();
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
    handler: (input: unknown, client?: LinuxSubscriptionsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetServiceSettings",
    description: "Lists the Linux subscriptions service settings.",
    method: "POST",
    path: "/subscription/GetServiceSettings",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.getServiceSettings(input as GetServiceSettingsRequest),
  }),
  defineTool({
    name: "ListLinuxSubscriptionInstances",
    description:
      "Lists the running Amazon EC2 instances that were discovered with commercial Linux subscriptions.",
    method: "POST",
    path: "/subscription/ListLinuxSubscriptionInstances",
    inputSchema: z.object({
      Filters: filterListSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listLinuxSubscriptionInstances(input as ListLinuxSubscriptionInstancesRequest),
  }),
  defineTool({
    name: "ListLinuxSubscriptions",
    description:
      "Lists the Linux subscriptions that have been discovered, aggregated across Organizations accounts when linked.",
    method: "POST",
    path: "/subscription/ListLinuxSubscriptions",
    inputSchema: z.object({
      Filters: filterListSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listLinuxSubscriptions(input as ListLinuxSubscriptionsRequest),
  }),
  defineTool({
    name: "UpdateServiceSettings",
    description: "Updates the service settings for Linux subscriptions.",
    method: "POST",
    path: "/subscription/UpdateServiceSettings",
    inputSchema: z.object({
      AllowUpdate: z
        .boolean()
        .describe("Whether updates are allowed to the Linux subscriptions service settings.")
        .optional(),
      LinuxSubscriptionsDiscovery: discoverySchema,
      LinuxSubscriptionsDiscoverySettings: discoverySettingsSchema,
    }),
    handler: (input, client) =>
      client.updateServiceSettings(input as UpdateServiceSettingsRequest),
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
  client?: LinuxSubscriptionsClient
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
