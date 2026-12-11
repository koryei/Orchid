/**
 * Semantic MCP server for the AWS IAM Access Analyzer API (2019-11-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 *
 * Schemas are bounded (string lengths, array sizes, record keys) and inputs
 * with prototype-mutating keys are rejected before schema parsing, so hostile
 * payloads cannot cause unbounded validation work. Validation failures never
 * echo the submitted value.
 */
import { z } from "zod";
import { structuralProblem } from "./guard";
import {
  AccessAnalyzerClient,
  type AnalyzerArn,
  type Configuration,
  type FilterCriteriaMap,
  type JsonObject,
  type ResourceType,
  type TagsMap,
} from "./client";

/** Maximum nesting depth accepted for an MCP tool input. */
const MAX_INPUT_DEPTH = 12;
/** Maximum number of values accepted for an MCP tool input. */
const MAX_INPUT_NODES = 5000;

const keySchema = (label: string): z.ZodString =>
  z.string().min(1).max(128).describe(`Map key (${label}).`);

const analyzerArnSchema = z
  .string()
  .max(2048)
  .regex(/^[^:]*:[^:]*:[^:]*:[^:]*:[^:]*:analyzer\/.{1,255}$/)
  .describe("ARN of the analyzer, e.g. arn:aws:access-analyzer:us-east-1:123456789012:analyzer/a1.");

const resourceArnSchema = z
  .string()
  .max(2048)
  .regex(/^arn:[^:]*:[^:]*:[^:]*:[^:]*:.*$/)
  .describe("ARN of the resource, e.g. arn:aws:s3:::my-bucket.");

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[A-Za-z][A-Za-z0-9_.-]*$/)
  .describe("Analyzer or archive rule name; must start with a letter.");

const tokenSchema = z
  .string()
  .max(4096)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to return in the response.");

const clientTokenSchema = z
  .string()
  .max(256)
  .describe("Idempotency token; retries with the same token return the original result.");

const accessPreviewIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("Unique ID of the access preview (UUID v4 form).");

const jobIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Job ID returned by StartPolicyGeneration.");

const findingIdSchema = z.string().min(1).max(256).describe("ID of the finding.");

const tagsSchema = z
  .record(keySchema("tag"), z.string().max(256))
  .describe("Map of tag key to tag value.");

const criterionSchema = z
  .object({
    eq: z
      .array(z.string().max(1024))
      .max(100)
      .optional()
      .describe("Values that must match exactly."),
    neq: z.array(z.string().max(1024)).max(100).optional().describe("Values that must not match."),
    contains: z
      .array(z.string().max(1024))
      .max(100)
      .optional()
      .describe("Substrings that must be present."),
    exists: z.boolean().optional().describe("Whether the filter key must exist."),
  })
  .describe("Comparison operators for one filter key.");

const filterSchema = z
  .record(keySchema("filter"), criterionSchema)
  .describe("Map of filter key (e.g. isPublic, resourceType) to comparison operators.");

const analyzerTypeSchema = z
  .enum(["ACCOUNT", "ORGANIZATION"])
  .describe("Zone of trust of the analyzer.");

const resourceTypeSchema = z
  .enum([
    "AWS::S3::Bucket",
    "AWS::IAM::Role",
    "AWS::SQS::Queue",
    "AWS::Lambda::Function",
    "AWS::Lambda::LayerVersion",
    "AWS::KMS::Key",
    "AWS::SecretsManager::Secret",
    "AWS::EFS::FileSystem",
    "AWS::EC2::Snapshot",
    "AWS::ECR::Repository",
    "AWS::RDS::DBSnapshot",
    "AWS::RDS::DBClusterSnapshot",
    "AWS::SNS::Topic",
  ])
  .describe("Type of resource IAM Access Analyzer can analyze.");

const policyTypeSchema = z
  .enum(["IDENTITY_POLICY", "RESOURCE_POLICY", "SERVICE_CONTROL_POLICY"])
  .describe("Type of policy submitted for validation.");

const configurationSchema: z.ZodType<Configuration> = z
  .object({
    ebsSnapshot: z
      .object({
        userIds: z.array(z.string().max(256)).max(100).optional(),
        groups: z.array(z.string().max(256)).max(100).optional(),
        kmsKeyId: z.string().max(2048).optional(),
      })
      .optional(),
    ecrRepository: z.object({ repositoryPolicy: z.string().max(1_000_000).optional() }).optional(),
    iamRole: z.object({ trustPolicy: z.string().max(1_000_000).optional() }).optional(),
    efsFileSystem: z.object({ fileSystemPolicy: z.string().max(1_000_000).optional() }).optional(),
    kmsKey: z
      .object({
        keyPolicies: z.record(keySchema("key policy"), z.string().max(1_000_000)).optional(),
        grants: z.array(z.record(keySchema("grant"), z.unknown())).max(100).optional(),
      })
      .optional(),
    rdsDbClusterSnapshot: z
      .object({
        attributes: z.record(keySchema("attribute"), z.unknown()).optional(),
        kmsKeyId: z.string().max(2048).optional(),
      })
      .optional(),
    rdsDbSnapshot: z
      .object({
        attributes: z.record(keySchema("attribute"), z.unknown()).optional(),
        kmsKeyId: z.string().max(2048).optional(),
      })
      .optional(),
    secretsManagerSecret: z
      .object({
        kmsKeyId: z.string().max(2048).optional(),
        secretPolicy: z.string().max(1_000_000).optional(),
      })
      .optional(),
    s3Bucket: z.record(keySchema("bucket"), z.unknown()).optional(),
    snsTopic: z.object({ topicPolicy: z.string().max(1_000_000).optional() }).optional(),
    sqsQueue: z.object({ queuePolicy: z.string().max(1_000_000).optional() }).optional(),
  })
  .describe("Access control configuration for exactly one resource type.");

const principalArnSchema = z
  .string()
  .max(2048)
  .regex(/^arn:[^:]*:iam::[^:]*:(role|user)\/.{1,576}$/);

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AccessAnalyzerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AccessAnalyzerClient) => Promise<unknown>;
}

let sharedClient: AccessAnalyzerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AccessAnalyzerClient {
  if (sharedClient === null) {
    sharedClient = new AccessAnalyzerClient();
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
    handler: (input: unknown, client?: AccessAnalyzerClient): Promise<unknown> => {
      const problem = structuralProblem(input, MAX_INPUT_DEPTH, MAX_INPUT_NODES);
      if (problem !== null) {
        return Promise.reject(new Error(problem));
      }
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(new Error(`Invalid input for MCP tool: ${spec.name}`));
      }
      return spec.handler(parsed.data, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ApplyArchiveRule",
    description: "Retroactively applies an archive rule to existing findings that meet its criteria.",
    method: "PUT",
    path: "/archive-rule",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      ruleName: nameSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.applyArchiveRule(input),
  }),
  defineTool({
    name: "CancelPolicyGeneration",
    description: "Cancels the requested policy generation job.",
    method: "PUT",
    path: "/policy/generation/{jobId}",
    inputSchema: z.object({ jobId: jobIdSchema }),
    handler: (input, client) => client.cancelPolicyGeneration(input),
  }),
  defineTool({
    name: "GetGeneratedPolicy",
    description: "Retrieves the policy that was produced by a completed policy generation job.",
    method: "GET",
    path: "/policy/generation/{jobId}",
    inputSchema: z.object({
      jobId: jobIdSchema,
      includeResourcePlaceholders: z
        .boolean()
        .optional()
        .describe("Emit placeholders for resource ARNs where resource-level granularity exists."),
      includeServiceLevelTemplate: z
        .boolean()
        .optional()
        .describe("Emit service-level policy templates."),
    }),
    handler: (input, client) => client.getGeneratedPolicy(input),
  }),
  defineTool({
    name: "CreateAccessPreview",
    description: "Creates an access preview that previews findings before deploying permissions.",
    method: "PUT",
    path: "/access-preview",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      configurations: z
        .record(keySchema("configuration"), configurationSchema)
        .describe("Map of resource ARN to proposed access control configuration."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createAccessPreview(input),
  }),
  defineTool({
    name: "CreateAnalyzer",
    description: "Creates an analyzer for your account.",
    method: "PUT",
    path: "/analyzer",
    inputSchema: z.object({
      analyzerName: nameSchema,
      type: analyzerTypeSchema,
      archiveRules: z
        .array(z.object({ ruleName: nameSchema, filter: filterSchema }))
        .max(100)
        .optional()
        .describe("Archive rules to add to the new analyzer."),
      tags: tagsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createAnalyzer(input),
  }),
  defineTool({
    name: "ListAnalyzers",
    description: "Retrieves a paginated list of analyzers.",
    method: "GET",
    path: "/analyzer",
    inputSchema: z.object({
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      type: analyzerTypeSchema.optional(),
    }),
    handler: (input, client) => client.listAnalyzers(input),
  }),
  defineTool({
    name: "CreateArchiveRule",
    description: "Creates an archive rule for the specified analyzer.",
    method: "PUT",
    path: "/analyzer/{analyzerName}/archive-rule",
    inputSchema: z.object({
      analyzerName: nameSchema,
      ruleName: nameSchema,
      filter: filterSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createArchiveRule(input),
  }),
  defineTool({
    name: "ListArchiveRules",
    description: "Retrieves a list of archive rules created for the specified analyzer.",
    method: "GET",
    path: "/analyzer/{analyzerName}/archive-rule",
    inputSchema: z.object({
      analyzerName: nameSchema,
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listArchiveRules(input),
  }),
  defineTool({
    name: "DeleteAnalyzer",
    description: "Deletes the specified analyzer and all findings it generated. This cannot be undone.",
    method: "DELETE",
    path: "/analyzer/{analyzerName}",
    inputSchema: z.object({
      analyzerName: nameSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteAnalyzer(input),
  }),
  defineTool({
    name: "GetAnalyzer",
    description: "Retrieves information about the specified analyzer.",
    method: "GET",
    path: "/analyzer/{analyzerName}",
    inputSchema: z.object({ analyzerName: nameSchema }),
    handler: (input, client) => client.getAnalyzer(input),
  }),
  defineTool({
    name: "DeleteArchiveRule",
    description: "Deletes the specified archive rule.",
    method: "DELETE",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    inputSchema: z.object({
      analyzerName: nameSchema,
      ruleName: nameSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteArchiveRule(input),
  }),
  defineTool({
    name: "GetArchiveRule",
    description: "Retrieves information about an archive rule.",
    method: "GET",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    inputSchema: z.object({ analyzerName: nameSchema, ruleName: nameSchema }),
    handler: (input, client) => client.getArchiveRule(input),
  }),
  defineTool({
    name: "UpdateArchiveRule",
    description: "Updates the criteria and values for the specified archive rule.",
    method: "PUT",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    inputSchema: z.object({
      analyzerName: nameSchema,
      ruleName: nameSchema,
      filter: filterSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateArchiveRule(input),
  }),
  defineTool({
    name: "GetAccessPreview",
    description: "Retrieves information about an access preview for the specified analyzer.",
    method: "GET",
    path: "/access-preview/{accessPreviewId}#analyzerArn",
    inputSchema: z.object({
      accessPreviewId: accessPreviewIdSchema,
      analyzerArn: analyzerArnSchema,
    }),
    handler: (input, client) => client.getAccessPreview(input),
  }),
  defineTool({
    name: "GetAnalyzedResource",
    description: "Retrieves information about a resource that was analyzed.",
    method: "GET",
    path: "/analyzed-resource#analyzerArn&resourceArn",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      resourceArn: resourceArnSchema,
    }),
    handler: (input, client) => client.getAnalyzedResource(input),
  }),
  defineTool({
    name: "GetFinding",
    description: "Retrieves information about the specified finding.",
    method: "GET",
    path: "/finding/{id}#analyzerArn",
    inputSchema: z.object({ id: findingIdSchema, analyzerArn: analyzerArnSchema }),
    handler: (input, client) => client.getFinding(input),
  }),
  defineTool({
    name: "ListAccessPreviewFindings",
    description: "Retrieves a list of access preview findings generated by the specified access preview.",
    method: "POST",
    path: "/access-preview/{accessPreviewId}",
    inputSchema: z.object({
      accessPreviewId: accessPreviewIdSchema,
      analyzerArn: analyzerArnSchema,
      filter: filterSchema.optional(),
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listAccessPreviewFindings(input),
  }),
  defineTool({
    name: "ListAccessPreviews",
    description: "Retrieves a list of access previews for the specified analyzer.",
    method: "GET",
    path: "/access-preview#analyzerArn",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listAccessPreviews(input),
  }),
  defineTool({
    name: "ListAnalyzedResources",
    description: "Retrieves a list of resources of the specified type that have been analyzed.",
    method: "POST",
    path: "/analyzed-resource",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      resourceType: resourceTypeSchema.optional(),
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listAnalyzedResources(input),
  }),
  defineTool({
    name: "ListFindings",
    description: "Retrieves a list of findings generated by the specified analyzer.",
    method: "POST",
    path: "/finding",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      filter: filterSchema.optional(),
      sort: z
        .object({
          attributeName: z.string().max(128).optional(),
          orderBy: z.enum(["ASC", "DESC"]).optional(),
        })
        .optional(),
      nextToken: tokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listFindings(input),
  }),
  defineTool({
    name: "UpdateFindings",
    description: "Updates the status of the specified findings to active or archived.",
    method: "PUT",
    path: "/finding",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      status: z.enum(["ACTIVE", "ARCHIVED"]).describe("Target status for the findings."),
      ids: z.array(findingIdSchema).max(100).optional(),
      resourceArn: resourceArnSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateFindings(input),
  }),
  defineTool({
    name: "ListPolicyGenerations",
    description: "Lists all of the policy generations requested in the last seven days.",
    method: "GET",
    path: "/policy/generation",
    inputSchema: z.object({
      principalArn: principalArnSchema.optional().describe("IAM entity ARN used to filter results."),
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.listPolicyGenerations(input),
  }),
  defineTool({
    name: "StartPolicyGeneration",
    description: "Starts the policy generation request for an IAM entity.",
    method: "PUT",
    path: "/policy/generation",
    inputSchema: z.object({
      policyGenerationDetails: z.object({
        principalArn: principalArnSchema.describe(
          "ARN of the IAM entity for which the policy is generated."
        ),
      }),
      cloudTrailDetails: z
        .record(keySchema("cloud trail detail"), z.unknown())
        .optional()
        .describe("CloudTrail access details: trails, accessRole, startTime and optional endTime."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.startPolicyGeneration(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves a list of tags applied to the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds a tag to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }),
    handler: (input: { resourceArn: string; tags: TagsMap }, client) => client.tagResource(input),
  }),
  defineTool({
    name: "StartResourceScan",
    description: "Immediately starts a scan of the policies applied to the specified resource.",
    method: "POST",
    path: "/resource/scan",
    inputSchema: z.object({
      analyzerArn: analyzerArnSchema,
      resourceArn: resourceArnSchema,
      resourceOwnerAccount: z
        .string()
        .regex(/^\d{12}$/)
        .optional()
        .describe("12 digit account ID that owns the resource."),
    }),
    handler: (input, client) => client.startResourceScan(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().max(128))
        .min(1)
        .max(50)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "ValidatePolicy",
    description: "Requests the validation of a policy and returns actionable findings.",
    method: "POST",
    path: "/policy/validation",
    inputSchema: z.object({
      policyDocument: z.string().min(1).max(1_000_000).describe("JSON policy document to validate."),
      policyType: policyTypeSchema,
      locale: z
        .enum(["DE", "EN", "ES", "FR", "IT", "JA", "KO", "PT_BR", "ZH_CN", "ZH_TW"])
        .optional()
        .describe("Locale used to localize the findings."),
      validatePolicyResourceType: z
        .enum([
          "AWS::S3::Bucket",
          "AWS::S3::AccessPoint",
          "AWS::S3::MultiRegionAccessPoint",
          "AWS::S3ObjectLambda::AccessPoint",
          "AWS::IAM::AssumeRolePolicyDocument",
        ])
        .optional()
        .describe("Resource type the policy will attach to; only valid for resource policies."),
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    }),
    handler: (input, client) => client.validatePolicy(input),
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
  client?: AccessAnalyzerClient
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

/** Union of the ARN types used across tool schemas. */
export type AccessAnalyzerArn = AnalyzerArn;
/** Map of filter key to comparison operators, re-exported for tool consumers. */
export type AccessAnalyzerFilter = FilterCriteriaMap;
/** Analyzed resource type, re-exported for tool consumers. */
export type AccessAnalyzerResourceType = ResourceType;
