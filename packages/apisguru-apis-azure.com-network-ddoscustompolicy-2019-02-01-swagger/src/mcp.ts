import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DdosCustomPolicy,
  type DeleteResult,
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

/** Semantic MCP server exposing every operation of the DDoS custom policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const policyParams = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  ddosCustomPolicyName: z.string().min(1).describe("The name of the DDoS custom policy."),
  apiVersion: z.string().min(1).optional().describe("Client API version, defaults to 2019-02-01."),
};

const protocolSettingSchema = z
  .object({
    protocol: z.enum(["Tcp", "Udp", "Syn"]).optional(),
    sourceRateOverride: z.string().optional(),
    triggerRateOverride: z.string().optional(),
    triggerSensitivityOverride: z.enum(["Relaxed", "Low", "Default", "High"]).optional(),
  })
  .strict();

const policyPropertiesSchema = z
  .object({
    protocolCustomSettings: z.array(protocolSettingSchema).optional(),
    provisioningState: z.string().optional(),
    publicIPAddresses: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: policyPropertiesSchema.optional(),
  })
  .strict();

const deleteSchema = z.object(policyParams).strict();
const getSchema = z.object(policyParams).strict();
const updateTagsSchema = z
  .object({
    ...policyParams,
    tags: z.record(z.string()).optional().describe("Resource tags to merge onto the policy."),
  })
  .strict();
const createOrUpdateSchema = z
  .object({
    ...policyParams,
    policy: policyBodySchema.describe("Parameters supplied to the create or update operation."),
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
        run(deleteSchema, input, async (parsed): Promise<DeleteResult> =>
          client.deleteDdosCustomPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "ddos_custom_policies_get",
      description: "Gets information about the specified DDoS custom policy (GET on the policy resource).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.getDdosCustomPolicy({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "ddos_custom_policies_update_tags",
      description: "Updates the tags of an existing DDoS custom policy (PATCH on the policy resource).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosCustomPolicyName: parsed.ddosCustomPolicyName,
              apiVersion: parsed.apiVersion,
            },
            { tags: parsed.tags }
          )
        ),
    },
    {
      name: "ddos_custom_policies_create_or_update",
      description: "Creates or updates a DDoS custom policy (PUT on the policy resource).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosCustomPolicyName: parsed.ddosCustomPolicyName,
              apiVersion: parsed.apiVersion,
            },
            parsed.policy
          )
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
