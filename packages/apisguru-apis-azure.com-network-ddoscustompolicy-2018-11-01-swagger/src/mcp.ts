import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DdosCustomPolicy,
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const refShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).max(90).describe("The name of the resource group."),
  ddosCustomPolicyName: z.string().min(1).describe("The name of the DDoS custom policy."),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2018-11-01."),
};

const refSchema = z.object({ ...refShape }).strict();

const protocolCustomSettingsSchema = z
  .object({
    protocol: z
      .enum(["Tcp", "Udp", "Syn"])
      .optional()
      .describe("The protocol for which the DDoS protection policy is being customized."),
    sourceRateOverride: z.string().optional().describe("The customized DDoS protection source rate."),
    triggerRateOverride: z.string().optional().describe("The customized DDoS protection trigger rate."),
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
      .array(z.object({ id: z.string().optional().describe("Resource ID.") }).strict())
      .optional()
      .describe("The list of public IPs associated with the DDoS custom policy resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the DDoS custom policy resource."),
  })
  .strict();

const policySchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: policyPropertiesSchema.optional().describe("DDoS custom policy properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const createSchema = z
  .object({
    ...refShape,
    body: policySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();

const updateTagsSchema = z
  .object({
    ...refShape,
    body: z
      .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
      .strict()
      .describe("Parameters supplied to the update DDoS custom policy resource tags."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function refParams(parsed: z.infer<typeof refSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
  apiVersion: string | undefined;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    ddosCustomPolicyName: parsed.ddosCustomPolicyName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ddos_custom_policies_get",
      description: `Gets information about the specified DDoS custom policy from GET ${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Get",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.getDdosCustomPolicy(refParams(parsed))
        ),
    },
    {
      name: "ddos_custom_policies_create_or_update",
      description: `Creates or updates a DDoS custom policy from PUT ${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.createOrUpdate({ ...refParams(parsed), body: parsed.body })
        ),
    },
    {
      name: "ddos_custom_policies_update_tags",
      description: `Updates a DDoS custom policy's tags from PATCH ${POLICY_PATH}.`,
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosCustomPolicy> => {
          const body: TagsObject = { tags: parsed.body.tags };
          return client.updateTags({ ...refParams(parsed), body });
        }),
    },
    {
      name: "ddos_custom_policies_delete",
      description: `Deletes the specified DDoS custom policy from DELETE ${POLICY_PATH}.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Delete",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.deleteDdosCustomPolicy(refParams(parsed));
          return "deleted";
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
