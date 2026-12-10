import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type DdosCustomPolicy,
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

/** Semantic MCP server exposing every operation of the DDoS custom policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const policyKeySchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    ddosCustomPolicyName: z
      .string()
      .min(1)
      .describe("The name of the DDoS custom policy."),
    apiVersion: z.string().min(1).optional().describe("Client API version override."),
  })
  .strict();

const protocolCustomSettingsSchema = z
  .object({
    protocol: z
      .enum(["Tcp", "Udp", "Syn"])
      .optional()
      .describe("The protocol for which the DDoS protection policy is being customized."),
    sourceRateOverride: z.string().optional().describe("The customized DDoS protection source rate."),
    triggerRateOverride: z
      .string()
      .optional()
      .describe("The customized DDoS protection trigger rate."),
    triggerSensitivityOverride: z
      .enum(["Relaxed", "Low", "Default", "High"])
      .optional()
      .describe("The customized DDoS protection trigger rate sensitivity degree."),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    protocolCustomSettings: z
      .array(protocolCustomSettingsSchema)
      .optional()
      .describe("The protocol-specific DDoS policy customization parameters."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    publicIPAddresses: z
      .array(z.object({ id: z.string().optional() }).strict())
      .optional()
      .describe("The list of public IPs associated with the policy resource."),
    resourceGuid: z.string().optional().describe("The resource GUID of the policy resource."),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string for the resource."),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const createOrUpdateSchema = policyKeySchema
  .extend({
    body: policyBodySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const updateTagsSchema = policyKeySchema
  .extend({
    body: tagsBodySchema.describe("Parameters supplied to the update tags operation."),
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

function policyParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    ddosCustomPolicyName: parsed.ddosCustomPolicyName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ddos_custom_policy_get",
      description: "Get information about the specified DDoS custom policy.",
      ...endpoint("DdosCustomPolicies_Get"),
      operationId: "DdosCustomPolicies_Get",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed) =>
          client.getDdosCustomPolicy(policyParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "ddos_custom_policy_create_or_update",
      description: "Create or update a DDoS custom policy.",
      ...endpoint("DdosCustomPolicies_CreateOrUpdate"),
      operationId: "DdosCustomPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdateDdosCustomPolicy(
            { ...policyParams(parsed), body: parsed.body as DdosCustomPolicy },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_custom_policy_update_tags",
      description: "Update the tags of an existing DDoS custom policy.",
      ...endpoint("DdosCustomPolicies_UpdateTags"),
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed) =>
          client.updateDdosCustomPolicyTags(
            { ...policyParams(parsed), body: parsed.body },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_custom_policy_delete",
      description: "Delete the specified DDoS custom policy.",
      ...endpoint("DdosCustomPolicies_Delete"),
      operationId: "DdosCustomPolicies_Delete",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed) => {
          await client.deleteDdosCustomPolicy(policyParams(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return { deleted: parsed.ddosCustomPolicyName };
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

export type { ClientOptions, DdosCustomPolicy };
