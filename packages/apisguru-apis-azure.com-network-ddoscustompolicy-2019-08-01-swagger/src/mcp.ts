import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DdosCustomPolicy,
  type DdosCustomPolicyProtocol,
  type DdosCustomPolicyTriggerSensitivityOverride,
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

/** Semantic MCP server exposing every operation of the DDoS Custom Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddoscustompolicy-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const ddosCustomPolicyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the DDoS custom policy");

const protocolCustomSettingsSchema = z
  .object({
    protocol: z.enum(["Tcp", "Udp", "Syn"]).optional(),
    sourceRateOverride: z.string().optional(),
    triggerRateOverride: z.string().optional(),
    triggerSensitivityOverride: z.enum(["Relaxed", "Low", "Default", "High"]).optional(),
  })
  .strict();

const ddosCustomPolicySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        protocolCustomSettings: z.array(protocolCustomSettingsSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update operation");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional(),
  })
  .strict()
  .describe("Parameters supplied to the update DDoS custom policy resource tags");

const policyParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  ddosCustomPolicyName: ddosCustomPolicyNameSchema,
  apiVersion: apiVersionSchema,
};

const getSchema = z.object(policyParamsShape).strict();
const deleteSchema = z.object(policyParamsShape).strict();
const createOrUpdateSchema = z
  .object({ ...policyParamsShape, body: ddosCustomPolicySchema })
  .strict();
const updateTagsSchema = z.object({ ...policyParamsShape, body: tagsObjectSchema }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "ddos_custom_policies_get",
      description:
        "Gets information about the specified DDoS custom policy from GET " + `${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.ddosCustomPoliciesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "ddos_custom_policies_create_or_update",
      description: "Creates or updates a DDoS custom policy from PUT " + `${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.ddosCustomPoliciesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
            body: {
              id: parsed.body.id,
              location: parsed.body.location,
              tags: parsed.body.tags,
              etag: parsed.body.etag,
              properties: parsed.body.properties
                ? {
                    protocolCustomSettings: parsed.body.properties.protocolCustomSettings?.map(
                      (entry) => ({
                        protocol: entry.protocol as DdosCustomPolicyProtocol | undefined,
                        sourceRateOverride: entry.sourceRateOverride,
                        triggerRateOverride: entry.triggerRateOverride,
                        triggerSensitivityOverride:
                          entry.triggerSensitivityOverride as
                            | DdosCustomPolicyTriggerSensitivityOverride
                            | undefined,
                      })
                    ),
                  }
                : undefined,
            },
          })
        ),
    },
    {
      name: "ddos_custom_policies_update_tags",
      description: "Updates a DDoS custom policy tags from PATCH " + `${POLICY_PATH}.`,
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosCustomPolicy> =>
          client.ddosCustomPoliciesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as TagsObject,
          })
        ),
    },
    {
      name: "ddos_custom_policies_delete",
      description: "Deletes the specified DDoS custom policy from DELETE " + `${POLICY_PATH}.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "DdosCustomPolicies_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<DdosCustomPolicy | undefined> =>
          client.ddosCustomPoliciesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosCustomPolicyName: parsed.ddosCustomPolicyName,
            apiVersion: parsed.apiVersion,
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
