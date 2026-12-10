import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";
const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const policyTargetSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription identifier."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    ddosCustomPolicyName: z.string().min(1).describe("The name of the DDoS custom policy."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version, defaults to 2019-07-01."),
  })
  .strict();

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

const policyBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .object({
        protocolCustomSettings: z.array(protocolSettingsSchema).optional(),
      })
      .strict()
      .optional()
      .describe("DDoS custom policy properties."),
  })
  .strict();

const createOrUpdateSchema = policyTargetSchema.extend({ body: policyBodySchema }).strict();
const updateTagsSchema = policyTargetSchema
  .extend({ body: z.object({ tags: z.record(z.string()).optional() }).strict() })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
      inputSchema: policyTargetSchema,
      handler: (input) =>
        run(policyTargetSchema, input, async (parsed): Promise<void> => {
          await client.delete(parsed);
        }),
    },
    {
      name: "ddos_custom_policies_get",
      description: "Gets information about the specified DDoS custom policy (GET on the policy resource).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Get",
      inputSchema: policyTargetSchema,
      handler: (input) =>
        run(policyTargetSchema, input, async (parsed): Promise<DdosCustomPolicy> => client.get(parsed)),
    },
    {
      name: "ddos_custom_policies_update_tags",
      description: "Updates the tags of a DDoS custom policy (PATCH on the policy resource).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.updateTags(parsed, parsed.body)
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
          client.createOrUpdate(parsed, parsed.body)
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
