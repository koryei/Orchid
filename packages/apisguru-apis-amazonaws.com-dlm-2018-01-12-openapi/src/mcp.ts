/**
 * Semantic MCP server for the Amazon Data Lifecycle Manager API (2018-01-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DlmClient,
  type CreateLifecyclePolicyRequest,
  type DeleteLifecyclePolicyRequest,
  type GetLifecyclePoliciesRequest,
  type GetLifecyclePolicyRequest,
  type JsonObject,
  type ListTagsForResourceRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateLifecyclePolicyRequest,
} from "./client";

const policyIdSchema = z
  .string()
  .regex(/^policy-[A-Za-z0-9]+$/)
  .max(64)
  .describe("Identifier of the lifecycle policy, e.g. policy-0123456789abcdef0.");

const policyResourceArnSchema = z
  .string()
  .regex(/^arn:aws(-[a-z]{1,3}){0,2}:dlm:[A-Za-z0-9_/.-]{0,63}:\d+:policy\/[0-9A-Za-z_-]{1,128}$/)
  .max(2048)
  .describe("ARN of the lifecycle policy resource, e.g. arn:aws:dlm:us-east-1:123456789012:policy/policy-0123456789abcdef0.");

const executionRoleArnSchema = z
  .string()
  .regex(/^arn:aws(-[a-z]{1,3}){0,2}:iam::\d+:role\/.*$/)
  .max(2048)
  .describe("ARN of the IAM role used to run the operations specified by the policy.");

const policyDescriptionSchema = z
  .string()
  .regex(/^[0-9A-Za-z _-]+$/)
  .max(500)
  .describe("Description of the lifecycle policy: letters, digits, spaces, underscores and hyphens.");

const settableStateSchema = z
  .enum(["ENABLED", "DISABLED"])
  .describe("Desired activation state of the lifecycle policy.");

const gettableStateSchema = z
  .enum(["ENABLED", "DISABLED", "ERROR"])
  .describe("Activation state filter: ENABLED, DISABLED or ERROR.");

const policyTypeSchema = z
  .enum(["EBS_SNAPSHOT_MANAGEMENT", "IMAGE_MANAGEMENT", "EVENT_BASED_POLICY"])
  .describe("Type of policy: snapshot, AMI image or event-based.");

const resourceTypeSchema = z
  .enum(["VOLUME", "INSTANCE"])
  .describe("Target resource type: VOLUME for individual volumes or INSTANCE for multi-volume sets.");

const resourceLocationSchema = z
  .enum(["CLOUD", "OUTPOST"])
  .describe("Where the backed-up resources live: an AWS Region (CLOUD) or an Outpost (OUTPOST).");

const tagSchema = z
  .object({
    Key: z.string().max(500).describe("Tag key."),
    Value: z.string().max(500).describe("Tag value."),
  })
  .describe("A key/value tag.");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 200, {
    message: "Tags must contain between 1 and 200 entries",
  })
  .describe("Map of tag keys to tag values, 1 to 200 entries.");

const tagFilterSchema = z
  .string()
  .max(256)
  .describe("Tag filter in key=value form.");

const tagKeySchema = z
  .string()
  .regex(/^(?!aws:)[a-zA-Z+-=._:/]+$/)
  .min(1)
  .max(128)
  .describe("Tag key to remove; keys with the reserved aws: prefix are rejected.");

const policyDetailsSchema = z
  .record(z.unknown())
  .describe(
    "Configuration of the policy: PolicyType, ResourceTypes, ResourceLocations, TargetTags, Schedules, Parameters, EventSource and Actions."
  );

const scheduleSchema = z
  .record(z.unknown())
  .describe(
    "One policy schedule: Name, CopyTags, TagsToAdd, VariableTags, CreateRule, RetainRule, FastRestoreRule, CrossRegionCopyRules, ShareRules, DeprecateRule, ArchiveRule."
  );

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DlmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DlmClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: DlmClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: DlmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DlmClient {
  if (sharedClient === null) {
    sharedClient = new DlmClient();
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
    handler: (input: unknown, client?: DlmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const TAG_KEYS_PATH = "/tags/{resourceArn}#tagKeys";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateLifecyclePolicy",
    description:
      "Creates a policy that manages the lifecycle of EBS snapshots, AMIs or event-driven resources.",
    method: "POST",
    path: "/policies",
    inputSchema: z.object({
      ExecutionRoleArn: executionRoleArnSchema,
      Description: policyDescriptionSchema,
      State: settableStateSchema,
      PolicyDetails: policyDetailsSchema,
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createLifecyclePolicy(input as CreateLifecyclePolicyRequest),
  }),
  defineTool({
    name: "GetLifecyclePolicies",
    description:
      "Gets summary information about all lifecycle policies, optionally filtered by id, state, resource type or tags.",
    method: "GET",
    path: "/policies",
    inputSchema: z.object({
      policyIds: z.array(policyIdSchema).optional().describe("Identifiers of the policies to return."),
      state: gettableStateSchema.optional(),
      resourceTypes: z
        .array(resourceTypeSchema)
        .min(1)
        .max(1)
        .optional()
        .describe("Resource type filter; exactly one value is allowed."),
      targetTags: z
        .array(tagFilterSchema)
        .min(1)
        .max(50)
        .optional()
        .describe("Target tag filters, 1 to 50 entries."),
      tagsToAdd: z
        .array(tagFilterSchema)
        .max(50)
        .optional()
        .describe("Tags added to objects created by the policy, up to 50 entries."),
    }),
    handler: (input, client) => client.getLifecyclePolicies(input as GetLifecyclePoliciesRequest),
  }),
  defineTool({
    name: "DeleteLifecyclePolicy",
    description: "Deletes the specified lifecycle policy and halts its automated operations.",
    method: "DELETE",
    path: "/policies/{policyId}/",
    inputSchema: z.object({ policyId: policyIdSchema }),
    handler: (input, client) => client.deleteLifecyclePolicy(input as DeleteLifecyclePolicyRequest),
  }),
  defineTool({
    name: "GetLifecyclePolicy",
    description: "Gets detailed information about the specified lifecycle policy.",
    method: "GET",
    path: "/policies/{policyId}/",
    inputSchema: z.object({ policyId: policyIdSchema }),
    handler: (input, client) => client.getLifecyclePolicy(input as GetLifecyclePolicyRequest),
  }),
  defineTool({
    name: "UpdateLifecyclePolicy",
    description:
      "Updates the specified lifecycle policy's role, state, description or policy details.",
    method: "PATCH",
    path: "/policies/{policyId}",
    inputSchema: z.object({
      policyId: policyIdSchema,
      ExecutionRoleArn: executionRoleArnSchema.optional(),
      State: settableStateSchema.optional(),
      Description: policyDescriptionSchema.optional(),
      PolicyDetails: policyDetailsSchema.optional(),
    }),
    handler: (input, client) => client.updateLifecyclePolicy(input as UpdateLifecyclePolicyRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: policyResourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: policyResourceArnSchema,
      Tags: tagMapSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from the specified resource.",
    method: "DELETE",
    path: TAG_KEYS_PATH,
    inputSchema: z.object({
      resourceArn: policyResourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .min(1)
        .max(200)
        .describe("Tag keys to remove, 1 to 200 entries."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
];

/** Re-exported schedule schema for consumers composing policy details. */
export const scheduleInputSchema = scheduleSchema;

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DlmClient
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
