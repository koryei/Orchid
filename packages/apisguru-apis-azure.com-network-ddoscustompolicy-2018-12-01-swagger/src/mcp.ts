/**
 * Semantic MCP server for Azure Network DDoS custom policies.
 *
 * Each OpenAPI operation of the 2018-12-01 document becomes one MCP tool with
 * a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DdosCustomPolicyClient,
  POLICY_PATH,
  type DdosCustomPolicy,
  type JsonObject,
  type PolicyPathParams,
  type TagsObject,
} from "./client";

const subscriptionIdSchema = z
  .string()
  .uuid()
  .describe("Subscription credentials which uniquely identify the Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group that holds the DDoS custom policy.");

const ddosCustomPolicyNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of the DDoS custom policy resource.");

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version; defaults to 2018-12-01.");

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Resource tags as a map of string keys to string values.");

const protocolSchema = z
  .enum(["Tcp", "Udp", "Syn"])
  .describe("Protocol whose DDoS protection policy is customized.");

const triggerSensitivitySchema = z
  .enum(["Relaxed", "Low", "Default", "High"])
  .describe("Trigger rate sensitivity degree for the customized protocol.");

const protocolCustomSettingsSchema = z
  .object({
    protocol: protocolSchema.optional(),
    sourceRateOverride: z
      .string()
      .describe("Customized DDoS protection source rate override.")
      .optional(),
    triggerRateOverride: z
      .string()
      .describe("Customized DDoS protection trigger rate override.")
      .optional(),
    triggerSensitivityOverride: triggerSensitivitySchema.optional(),
  })
  .describe("Protocol-specific DDoS policy customization parameters.");

const policyBodySchema = z
  .object({
    location: z.string().describe("Resource location, e.g. westus.").optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        protocolCustomSettings: z.array(protocolCustomSettingsSchema).optional(),
      })
      .describe("DDoS custom policy properties.")
      .optional(),
  })
  .describe("DDoS custom policy resource to create or update.");

const pathParamsSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  ddosCustomPolicyName: ddosCustomPolicyNameSchema,
  apiVersion: apiVersionSchema,
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DdosCustomPolicyClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DdosCustomPolicyClient) => Promise<unknown>;
}

let sharedClient: DdosCustomPolicyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DdosCustomPolicyClient {
  if (sharedClient === null) {
    sharedClient = new DdosCustomPolicyClient();
  }
  return sharedClient;
}

function toPathParams(input: {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
}): PolicyPathParams {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    ddosCustomPolicyName: input.ddosCustomPolicyName,
  };
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: DdosCustomPolicyClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DdosCustomPolicies_Delete",
    description: "Deletes the specified DDoS custom policy.",
    method: "DELETE",
    path: POLICY_PATH,
    inputSchema: z.object(pathParamsSchema),
    handler: async (input, client) => {
      await client.delete(toPathParams(input), { apiVersion: input.apiVersion });
      return { status: 200, deleted: true };
    },
  }),
  defineTool({
    name: "DdosCustomPolicies_Get",
    description: "Gets information about the specified DDoS custom policy.",
    method: "GET",
    path: POLICY_PATH,
    inputSchema: z.object(pathParamsSchema),
    handler: (input, client) =>
      client.get(toPathParams(input), { apiVersion: input.apiVersion }),
  }),
  defineTool({
    name: "DdosCustomPolicies_UpdateTags",
    description: "Updates the tags of the specified DDoS custom policy.",
    method: "PATCH",
    path: POLICY_PATH,
    inputSchema: z.object({
      ...pathParamsSchema,
      tags: tagsSchema,
    }),
    handler: (input, client) => {
      const parameters: TagsObject = { tags: input.tags };
      return client.updateTags(toPathParams(input), parameters, {
        apiVersion: input.apiVersion,
      });
    },
  }),
  defineTool({
    name: "DdosCustomPolicies_CreateOrUpdate",
    description: "Creates or updates a DDoS custom policy.",
    method: "PUT",
    path: POLICY_PATH,
    inputSchema: z.object({
      ...pathParamsSchema,
      policy: policyBodySchema,
    }),
    handler: (input, client) => {
      const parameters: DdosCustomPolicy = {
        location: input.policy.location,
        tags: input.policy.tags,
        properties:
          input.policy.properties === undefined
            ? undefined
            : { protocolCustomSettings: input.policy.properties.protocolCustomSettings },
      };
      return client.createOrUpdate(toPathParams(input), parameters, {
        apiVersion: input.apiVersion,
      });
    },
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
  client?: DdosCustomPolicyClient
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
