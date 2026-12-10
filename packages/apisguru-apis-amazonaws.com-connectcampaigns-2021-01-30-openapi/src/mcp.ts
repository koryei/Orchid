/**
 * Semantic MCP server for the Amazon Connect Campaigns API (2021-01-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ConnectCampaignsClient,
  type Arn,
  type CampaignId,
  type CreateCampaignRequest,
  type GetCampaignStateBatchRequest,
  type JsonObject,
  type ListCampaignsRequest,
  type PutDialRequestBatchRequest,
  type StartInstanceOnboardingJobRequest,
  type TagKey,
  type TagResourceRequest,
  type UpdateCampaignDialerConfigRequest,
  type UpdateCampaignNameRequest,
  type UpdateCampaignOutboundCallConfigRequest,
} from "./client";

const campaignIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Identifier representing an Amazon Connect campaign.");

const connectInstanceIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Amazon Connect instance identifier the campaign resources belong to.");

const arnSchema = z
  .string()
  .min(20)
  .max(500)
  .regex(/^arn:.*/)
  .describe("Amazon Resource Name of the campaign resource, starting with arn:.");

const campaignNameSchema = z
  .string()
  .min(1)
  .max(127)
  .describe("The name of an Amazon Connect campaign.");

const tagMapSchema = z
  .record(z.string().min(0).max(256))
  .describe("Tag map with free-form keys and string values.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(0)
  .max(50)
  .describe("List of tag keys to remove, at most 50 entries.");

const bandwidthAllocationSchema = z
  .number()
  .min(0)
  .max(1)
  .describe("Bandwidth allocation of a queue resource between 0 and 1.");

const predictiveDialerConfigSchema = z
  .object({ bandwidthAllocation: bandwidthAllocationSchema })
  .describe("Predictive dialer configuration.");

const progressiveDialerConfigSchema = z
  .object({ bandwidthAllocation: bandwidthAllocationSchema })
  .describe("Progressive dialer configuration.");

const dialerConfigSchema = z
  .object({
    predictiveDialerConfig: predictiveDialerConfigSchema.optional(),
    progressiveDialerConfig: progressiveDialerConfigSchema.optional(),
  })
  .describe("The possible types of dialer config parameters.");

const answerMachineDetectionConfigSchema = z
  .object({
    enableAnswerMachineDetection: z
      .boolean()
      .describe("Enable or disable answering machine detection."),
  })
  .describe("Answering Machine Detection config.");

const outboundCallConfigSchema = z
  .object({
    answerMachineDetectionConfig: answerMachineDetectionConfigSchema.optional(),
    connectContactFlowId: z
      .string()
      .min(0)
      .max(500)
      .describe("The identifier of the contact flow for the outbound call."),
    connectQueueId: z
      .string()
      .min(0)
      .max(500)
      .describe("The queue for the call, used for caller ID and routing."),
    connectSourcePhoneNumber: z
      .string()
      .min(0)
      .max(100)
      .describe("Source phone number in E.164 format; required when no queue is given."),
  })
  .describe("The configuration used for outbound calls.");

const encryptionConfigSchema = z
  .object({
    enabled: z.boolean().describe("Whether custom encryption with a KMS key is enabled."),
    encryptionType: z.enum(["KMS"]).describe("Server-side encryption type.").optional(),
    keyArn: z
      .string()
      .min(0)
      .max(500)
      .describe("KMS key id or ARN used to encrypt the instance data.")
      .optional(),
  })
  .describe("Encryption config for a Connect instance.");

const instanceIdFilterSchema = z
  .object({
    operator: z.enum(["Eq"]).describe("Operator applied to the Connect instance identifier."),
    value: connectInstanceIdSchema,
  })
  .describe("Connect instance identifier filter.");

const campaignFiltersSchema = z
  .object({ instanceIdFilter: instanceIdFilterSchema.optional() })
  .describe("Filter model by type.");

const dialRequestSchema = z
  .object({
    attributes: z
      .record(z.string().min(0).max(32767))
      .describe("Custom key-value attributes passed to the contact flow."),
    clientToken: z
      .string()
      .min(0)
      .max(64)
      .describe("Client provided idempotency token, unique per request."),
    expirationTime: z.string().describe("Timestamp with no UTC offset or timezone."),
    phoneNumber: z
      .string()
      .min(0)
      .max(20)
      .describe("The phone number of the customer, in E.164 format."),
  })
  .describe("A dial request for a campaign.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ConnectCampaignsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<JsonObject>;
  readonly handler: (input: unknown, client?: ConnectCampaignsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodType<JsonObject>> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ConnectCampaignsClient) => Promise<unknown>;
}

let sharedClient: ConnectCampaignsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ConnectCampaignsClient {
  if (sharedClient === null) {
    sharedClient = new ConnectCampaignsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodType<JsonObject>>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ConnectCampaignsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const campaignPath = "/campaigns/{id}";
const instanceConfigPath = "/connect-instance/{connectInstanceId}/config";
const onboardingPath = "/connect-instance/{connectInstanceId}/onboarding";
const tagsPath = "/tags/{arn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCampaign",
    description: "Creates a campaign for the specified Amazon Connect account. Idempotent.",
    method: "PUT",
    path: "/campaigns",
    inputSchema: z.object({
      connectInstanceId: connectInstanceIdSchema,
      dialerConfig: dialerConfigSchema,
      name: campaignNameSchema,
      outboundCallConfig: outboundCallConfigSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createCampaign(input as CreateCampaignRequest),
  }),
  defineTool({
    name: "DeleteCampaign",
    description: "Deletes a campaign from the specified Amazon Connect account.",
    method: "DELETE",
    path: campaignPath,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.deleteCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "DescribeCampaign",
    description: "Describes the specific campaign.",
    method: "GET",
    path: campaignPath,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.describeCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "DeleteConnectInstanceConfig",
    description: "Deletes a connect instance config from the specified AWS account.",
    method: "DELETE",
    path: instanceConfigPath,
    inputSchema: z.object({ connectInstanceId: connectInstanceIdSchema }),
    handler: (input, client) => client.deleteConnectInstanceConfig(input.connectInstanceId),
  }),
  defineTool({
    name: "GetConnectInstanceConfig",
    description: "Get the specific Connect instance config.",
    method: "GET",
    path: instanceConfigPath,
    inputSchema: z.object({ connectInstanceId: connectInstanceIdSchema }),
    handler: (input, client) => client.getConnectInstanceConfig(input.connectInstanceId),
  }),
  defineTool({
    name: "DeleteInstanceOnboardingJob",
    description:
      "Delete the Connect Campaigns onboarding job for the specified Amazon Connect instance.",
    method: "DELETE",
    path: onboardingPath,
    inputSchema: z.object({ connectInstanceId: connectInstanceIdSchema }),
    handler: (input, client) => client.deleteInstanceOnboardingJob(input.connectInstanceId),
  }),
  defineTool({
    name: "GetInstanceOnboardingJobStatus",
    description: "Get the specific instance onboarding job status.",
    method: "GET",
    path: onboardingPath,
    inputSchema: z.object({ connectInstanceId: connectInstanceIdSchema }),
    handler: (input, client) => client.getInstanceOnboardingJobStatus(input.connectInstanceId),
  }),
  defineTool({
    name: "StartInstanceOnboardingJob",
    description: "Onboard the specific Amazon Connect instance to Connect Campaigns.",
    method: "PUT",
    path: onboardingPath,
    inputSchema: z.object({
      connectInstanceId: connectInstanceIdSchema,
      encryptionConfig: encryptionConfigSchema,
    }),
    handler: (input, client) => {
      const body: StartInstanceOnboardingJobRequest = { encryptionConfig: input.encryptionConfig };
      return client.startInstanceOnboardingJob(input.connectInstanceId, body);
    },
  }),
  defineTool({
    name: "GetCampaignState",
    description: "Get state of a campaign for the specified Amazon Connect account.",
    method: "GET",
    path: `${campaignPath}/state`,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.getCampaignState(input.id as CampaignId),
  }),
  defineTool({
    name: "GetCampaignStateBatch",
    description: "Get state of campaigns for the specified Amazon Connect account.",
    method: "POST",
    path: "/campaigns-state",
    inputSchema: z.object({
      campaignIds: z
        .array(campaignIdSchema)
        .min(1)
        .max(25)
        .describe("List of campaign identifiers, 1 to 25 entries."),
    }),
    handler: (input, client) =>
      client.getCampaignStateBatch(input as GetCampaignStateBatchRequest),
  }),
  defineTool({
    name: "ListCampaigns",
    description:
      "Provides summary information about the campaigns under the specified Amazon Connect account.",
    method: "POST",
    path: "/campaigns-summary",
    inputSchema: z.object({
      filters: campaignFiltersSchema.optional(),
      maxResults: z
        .number()
        .int()
        .min(1)
        .max(50)
        .describe("The maximum number of results to return per page.")
        .optional(),
      nextToken: z
        .string()
        .min(0)
        .max(1000)
        .describe("The token for the next set of results.")
        .optional(),
    }),
    handler: (input, client) => client.listCampaigns(input as ListCampaignsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List tags for a resource.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ arn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.arn as Arn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tag a resource.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({ arn: arnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.arn as Arn, body);
    },
  }),
  defineTool({
    name: "PauseCampaign",
    description: "Pauses a campaign for the specified Amazon Connect account.",
    method: "POST",
    path: `${campaignPath}/pause`,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.pauseCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "PutDialRequestBatch",
    description:
      "Creates dials requests for the specified campaign Amazon Connect account. Idempotent.",
    method: "PUT",
    path: `${campaignPath}/dial-requests`,
    inputSchema: z.object({
      id: campaignIdSchema,
      dialRequests: z
        .array(dialRequestSchema)
        .min(1)
        .max(25)
        .describe("A list of dial requests, 1 to 25 entries."),
    }),
    handler: (input, client) => {
      const body: PutDialRequestBatchRequest = { dialRequests: input.dialRequests };
      return client.putDialRequestBatch(input.id as CampaignId, body);
    },
  }),
  defineTool({
    name: "ResumeCampaign",
    description: "Resumes a campaign for the specified Amazon Connect account.",
    method: "POST",
    path: `${campaignPath}/resume`,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.resumeCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "StartCampaign",
    description: "Starts a campaign for the specified Amazon Connect account.",
    method: "POST",
    path: `${campaignPath}/start`,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.startCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "StopCampaign",
    description: "Stops a campaign for the specified Amazon Connect account.",
    method: "POST",
    path: `${campaignPath}/stop`,
    inputSchema: z.object({ id: campaignIdSchema }),
    handler: (input, client) => client.stopCampaign(input.id as CampaignId),
  }),
  defineTool({
    name: "UntagResource",
    description: "Untag a resource.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({ arn: arnSchema, tagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input.arn as Arn, input.tagKeys as TagKey[]),
  }),
  defineTool({
    name: "UpdateCampaignDialerConfig",
    description: "Updates the dialer config of a campaign. Idempotent.",
    method: "POST",
    path: `${campaignPath}/dialer-config`,
    inputSchema: z.object({ id: campaignIdSchema, dialerConfig: dialerConfigSchema }),
    handler: (input, client) => {
      const body: UpdateCampaignDialerConfigRequest = { dialerConfig: input.dialerConfig };
      return client.updateCampaignDialerConfig(input.id as CampaignId, body);
    },
  }),
  defineTool({
    name: "UpdateCampaignName",
    description: "Updates the name of a campaign. Idempotent.",
    method: "POST",
    path: `${campaignPath}/name`,
    inputSchema: z.object({ id: campaignIdSchema, name: campaignNameSchema }),
    handler: (input, client) => {
      const body: UpdateCampaignNameRequest = { name: input.name };
      return client.updateCampaignName(input.id as CampaignId, body);
    },
  }),
  defineTool({
    name: "UpdateCampaignOutboundCallConfig",
    description: "Updates the outbound call config of a campaign. Idempotent.",
    method: "POST",
    path: `${campaignPath}/outbound-call-config`,
    inputSchema: z.object({
      id: campaignIdSchema,
      answerMachineDetectionConfig: answerMachineDetectionConfigSchema.optional(),
      connectContactFlowId: z
        .string()
        .min(0)
        .max(500)
        .describe("The identifier of the contact flow for the outbound call.")
        .optional(),
      connectSourcePhoneNumber: z
        .string()
        .min(0)
        .max(100)
        .describe("The phone number associated with the Amazon Connect instance, E.164 format.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: UpdateCampaignOutboundCallConfigRequest = {};
      if (input.answerMachineDetectionConfig !== undefined) {
        body.answerMachineDetectionConfig = input.answerMachineDetectionConfig;
      }
      if (input.connectContactFlowId !== undefined) {
        body.connectContactFlowId = input.connectContactFlowId;
      }
      if (input.connectSourcePhoneNumber !== undefined) {
        body.connectSourcePhoneNumber = input.connectSourcePhoneNumber;
      }
      return client.updateCampaignOutboundCallConfig(input.id as CampaignId, body);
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
  client?: ConnectCampaignsClient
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
  inputSchema: z.ZodType<JsonObject>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
