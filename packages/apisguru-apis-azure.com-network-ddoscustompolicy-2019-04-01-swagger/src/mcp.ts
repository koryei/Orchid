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

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const pathFields = {
  subscriptionId: z.string().min(1).describe("The Azure subscription ID used in the URI of every call."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  ddosCustomPolicyName: z.string().min(1).describe("The name of the DDoS custom policy."),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-04-01."),
};

const protocolSettingsSchema = z
  .object({
    protocol: z.enum(["Tcp", "Udp", "Syn"]).optional().describe("Protocol being customized."),
    sourceRateOverride: z.string().optional().describe("Customized DDoS protection source rate."),
    triggerRateOverride: z.string().optional().describe("Customized DDoS protection trigger rate."),
    triggerSensitivityOverride: z
      .enum(["Relaxed", "Low", "Default", "High"])
      .optional()
      .describe("Trigger rate sensitivity degree."),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    protocolCustomSettings: z
      .array(protocolSettingsSchema)
      .optional()
      .describe("The protocol-specific DDoS policy customization parameters."),
    provisioningState: z.string().optional().describe("Provisioning state of the resource (read-only)."),
    publicIPAddresses: z
      .array(z.object({ id: z.string().optional().describe("Resource ID.") }).strict())
      .optional()
      .describe("The list of public IPs associated with the policy (read-only)."),
    resourceGuid: z.string().optional().describe("The resource GUID of the policy (read-only)."),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name (read-only)."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type (read-only)."),
    etag: z.string().optional().describe("Read-only etag of the resource."),
    properties: policyPropertiesSchema.optional().describe("DDoS custom policy properties."),
  })
  .strict();

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const getSchema = z.object(pathFields).strict();
const deleteSchema = z.object(pathFields).strict();
const createSchema = z.object({ ...pathFields, body: policyBodySchema }).strict();
const patchSchema = z.object({ ...pathFields, body: tagsBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204: no content" }] };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ddos_custom_policies_delete",
      description: "Deletes the specified DDoS custom policy (DELETE on the policy resource).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => client.deleteCustomPolicy(parsed)),
    },
    {
      name: "ddos_custom_policies_get",
      description: "Gets information about the specified DDoS custom policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DdosCustomPolicy> => client.getCustomPolicy(parsed)),
    },
    {
      name: "ddos_custom_policies_update_tags",
      description: "Updates the tags of a DDoS custom policy (PATCH with a tags object).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.updateCustomPolicyTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as TagsObject,
          })
        ),
    },
    {
      name: "ddos_custom_policies_create_or_update",
      description: "Creates or updates a DDoS custom policy (PUT with the policy resource).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.createOrUpdateCustomPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as DdosCustomPolicy,
          })
        ),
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

export type { ClientOptions };
