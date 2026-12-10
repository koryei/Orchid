/**
 * Semantic MCP server for AWS Signer (2017-08-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SignerClient,
  type AddProfilePermissionInput,
  type CancelSigningProfileInput,
  type DescribeSigningJobInput,
  type GetRevocationStatusInput,
  type GetSigningPlatformInput,
  type GetSigningProfileInput,
  type JsonObject,
  type ListProfilePermissionsInput,
  type ListSigningJobsInput,
  type ListSigningPlatformsInput,
  type ListSigningProfilesInput,
  type ListTagsForResourceInput,
  type PutSigningProfileInput,
  type RemoveProfilePermissionInput,
  type RevokeSignatureInput,
  type RevokeSigningProfileInput,
  type SignPayloadInput,
  type StartSigningJobInput,
  type TagResourceInput,
  type UntagResourceInput,
} from "./client";

const profileNameSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-zA-Z0-9_]{2,}$/)
  .describe("Human-readable name of the signing profile, e.g. My_Profile.");

const profileVersionSchema = z
  .string()
  .length(10)
  .regex(/^[a-zA-Z0-9]{10}$/)
  .describe("10 character alphanumeric version of a signing profile.");

const accountIdSchema = z
  .string()
  .length(12)
  .regex(/^[0-9]{12}$/)
  .describe("AWS account ID, 12 digits.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name, e.g. arn:aws:signer:us-east-1:123456789012:/signing-profiles/My_Profile.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(25)
  .describe("Maximum number of items to return in one page (1-25).");

const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .refine((tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 200, {
    message: "tags must contain between 1 and 200 entries",
  })
  .describe("Map of tag keys to tag values.");

const signingParametersSchema = z
  .record(z.string(), z.string())
  .describe("Map of signing parameter names to values.");

const signingMaterialSchema = z
  .object({ certificateArn: z.string().describe("ARN of the ACM certificate.").optional() })
  .describe("The ACM certificate that signs the code.");

const signatureValidityPeriodSchema = z
  .object({
    value: z.number().int().optional().describe("Numerical value of the validity period."),
    type: z.enum(["DAYS", "MONTHS", "YEARS"]).optional().describe("Time unit of the validity period."),
  })
  .describe("Validity period for a generated signature.");

const overridesSchema = z
  .object({
    signingConfiguration: z
      .object({
        encryptionAlgorithm: z.enum(["RSA", "ECDSA"]).optional(),
        hashAlgorithm: z.enum(["SHA1", "SHA256"]).optional(),
      })
      .optional()
      .describe("Overrides of the default encryption and hash algorithms."),
    signingImageFormat: z
      .enum(["JSON", "JSONEmbedded", "JSONDetached"])
      .optional()
      .describe("Format of the produced signing image."),
  })
  .describe("Overrides applied to a signing platform configuration.");

const s3SourceSchema = z
  .object({
    bucketName: z.string().min(1).describe("Name of the S3 bucket."),
    key: z.string().min(1).describe("Key of the unsigned object."),
    version: z.string().min(1).describe("Version of the unsigned object."),
  })
  .describe("Information about the S3 bucket holding unsigned code.");

const s3DestinationSchema = z
  .object({
    bucketName: z.string().min(1).optional().describe("Name of the S3 bucket."),
    prefix: z.string().optional().describe("Prefix limiting the written objects."),
  })
  .describe("Name and prefix of the S3 bucket receiving signed objects.");

const sourceSchema = z
  .object({ s3: s3SourceSchema.optional() })
  .describe("Unsigned code input of a signing job.");

const destinationSchema = z
  .object({ s3: s3DestinationSchema.optional() })
  .describe("Signed code output of a signing job.");

const statusSchema = z
  .enum(["InProgress", "Failed", "Succeeded"])
  .describe("Status of a signing job.");

const profileStatusSchema = z
  .enum(["Active", "Canceled", "Revoked"])
  .describe("Status of a signing profile.");

const timestampSchema = z.string().describe("ISO-8601 timestamp.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SignerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SignerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SignerClient) => Promise<unknown>;
}

let sharedClient: SignerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SignerClient {
  if (sharedClient === null) {
    sharedClient = new SignerClient();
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
    handler: (input: unknown, client?: SignerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const emptyInputSchema = z.object({}).describe("This operation takes no request body.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddProfilePermission",
    description: "Adds cross-account permissions to a signing profile.",
    method: "POST",
    path: "/signing-profiles/{profileName}/permissions",
    inputSchema: z.object({
      profileName: profileNameSchema,
      action: z.string().min(1).describe("AWS Signer action permitted for the principal."),
      principal: z.string().min(1).describe("AWS principal receiving the permission."),
      statementId: z.string().min(1).describe("Unique identifier of the permission statement."),
      profileVersion: profileVersionSchema.optional(),
      revisionId: z.string().min(1).optional().describe("Current profile revision identifier."),
    }),
    handler: (input, client) => client.addProfilePermission(input as AddProfilePermissionInput),
  }),
  defineTool({
    name: "ListProfilePermissions",
    description: "Lists the cross-account permissions associated with a signing profile.",
    method: "GET",
    path: "/signing-profiles/{profileName}/permissions",
    inputSchema: z.object({ profileName: profileNameSchema, nextToken: nextTokenSchema.optional() }),
    handler: (input, client) =>
      client.listProfilePermissions(input as ListProfilePermissionsInput),
  }),
  defineTool({
    name: "CancelSigningProfile",
    description:
      "Changes the state of an ACTIVE signing profile to CANCELED so it can no longer perform signing jobs.",
    method: "DELETE",
    path: "/signing-profiles/{profileName}",
    inputSchema: z.object({ profileName: profileNameSchema }),
    handler: (input, client) => client.cancelSigningProfile(input as CancelSigningProfileInput),
  }),
  defineTool({
    name: "GetSigningProfile",
    description: "Returns information on a specific signing profile.",
    method: "GET",
    path: "/signing-profiles/{profileName}",
    inputSchema: z.object({ profileName: profileNameSchema, profileOwner: accountIdSchema.optional() }),
    handler: (input, client) => client.getSigningProfile(input as GetSigningProfileInput),
  }),
  defineTool({
    name: "PutSigningProfile",
    description: "Creates a signing profile, a code signing template for pre-defined signing jobs.",
    method: "PUT",
    path: "/signing-profiles/{profileName}",
    inputSchema: z.object({
      profileName: profileNameSchema,
      platformId: z.string().min(1).describe("ID of the signing platform."),
      signingMaterial: signingMaterialSchema.optional(),
      signatureValidityPeriod: signatureValidityPeriodSchema.optional(),
      overrides: overridesSchema.optional(),
      signingParameters: signingParametersSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.putSigningProfile(input as PutSigningProfileInput),
  }),
  defineTool({
    name: "DescribeSigningJob",
    description: "Returns information about a specific code signing job.",
    method: "GET",
    path: "/signing-jobs/{jobId}",
    inputSchema: z.object({ jobId: z.string().min(1).describe("ID of the signing job.") }),
    handler: (input, client) => client.describeSigningJob(input as DescribeSigningJobInput),
  }),
  defineTool({
    name: "GetRevocationStatus",
    description:
      "Retrieves the revocation status of a signing profile, signing job or signing certificate.",
    method: "GET",
    path: "/revocations#signatureTimestamp&platformId&profileVersionArn&jobArn&certificateHashes",
    inputSchema: z.object({
      signatureTimestamp: timestampSchema.describe("Timestamp of the signature to validate."),
      platformId: z.string().min(1).describe("ID of a signing platform."),
      profileVersionArn: arnSchema.describe("ARN of a signing profile version."),
      jobArn: arnSchema.describe("ARN of a signing job."),
      certificateHashes: z
        .array(z.string().min(1))
        .min(1)
        .describe("Composite signed hashes identifying certificates."),
    }),
    handler: (input, client) => client.getRevocationStatus(input as GetRevocationStatusInput),
  }),
  defineTool({
    name: "GetSigningPlatform",
    description: "Returns information on a specific signing platform.",
    method: "GET",
    path: "/signing-platforms/{platformId}",
    inputSchema: z.object({ platformId: z.string().min(1).describe("ID of the signing platform.") }),
    handler: (input, client) => client.getSigningPlatform(input as GetSigningPlatformInput),
  }),
  defineTool({
    name: "ListSigningJobs",
    description: "Lists signing jobs, optionally filtered by status, platform or requester.",
    method: "GET",
    path: "/signing-jobs",
    inputSchema: z.object({
      status: statusSchema.optional(),
      platformId: z.string().optional().describe("ID of the target signing platform."),
      requestedBy: z.string().optional().describe("IAM principal that requested the job."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      isRevoked: z.boolean().optional().describe("Return only jobs with revoked signatures."),
      signatureExpiresBefore: timestampSchema.optional(),
      signatureExpiresAfter: timestampSchema.optional(),
      jobInvoker: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.listSigningJobs(input as ListSigningJobsInput),
  }),
  defineTool({
    name: "StartSigningJob",
    description: "Initiates a signing job for code provided in S3.",
    method: "POST",
    path: "/signing-jobs",
    inputSchema: z.object({
      source: sourceSchema,
      destination: destinationSchema,
      profileName: profileNameSchema,
      clientRequestToken: z
        .string()
        .min(1)
        .describe("Token identifying the signing request for idempotency."),
      profileOwner: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.startSigningJob(input as StartSigningJobInput),
  }),
  defineTool({
    name: "ListSigningPlatforms",
    description: "Lists all signing platforms that match the request parameters.",
    method: "GET",
    path: "/signing-platforms",
    inputSchema: z.object({
      category: z.string().optional().describe("Category type of a signing platform."),
      partner: z.string().optional().describe("Partner entity connected to the platform."),
      target: z.string().optional().describe("Validation template used by the platform."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listSigningPlatforms(input as ListSigningPlatformsInput),
  }),
  defineTool({
    name: "ListSigningProfiles",
    description: "Lists the signing profiles available in the account.",
    method: "GET",
    path: "/signing-profiles",
    inputSchema: z.object({
      includeCanceled: z.boolean().optional().describe("Include profiles with CANCELED status."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      platformId: z.string().optional().describe("Filter by signing platform."),
      statuses: z.array(profileStatusSchema).min(1).optional(),
    }),
    handler: (input, client) => client.listSigningProfiles(input as ListSigningProfilesInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags associated with a signing profile resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("ARN of the signing profile.") }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to a signing profile.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the signing profile."),
      tags: tagMapSchema,
    }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "RemoveProfilePermission",
    description: "Removes cross-account permissions from a signing profile.",
    method: "DELETE",
    path: "/signing-profiles/{profileName}/permissions/{statementId}#revisionId",
    inputSchema: z.object({
      profileName: profileNameSchema,
      statementId: z.string().min(1).describe("Identifier of the permission statement."),
      revisionId: z.string().min(1).describe("Current revision of the profile permissions."),
    }),
    handler: (input, client) =>
      client.removeProfilePermission(input as RemoveProfilePermissionInput),
  }),
  defineTool({
    name: "RevokeSignature",
    description: "Changes the state of a signing job to REVOKED, invalidating its signature.",
    method: "PUT",
    path: "/signing-jobs/{jobId}/revoke",
    inputSchema: z.object({
      jobId: z.string().min(1).describe("ID of the signing job to revoke."),
      reason: z.string().min(1).max(500).describe("Reason for revoking the signing job."),
      jobOwner: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.revokeSignature(input as RevokeSignatureInput),
  }),
  defineTool({
    name: "RevokeSigningProfile",
    description:
      "Changes the state of a signing profile to REVOKED from an effective time onwards.",
    method: "PUT",
    path: "/signing-profiles/{profileName}/revoke",
    inputSchema: z.object({
      profileName: profileNameSchema,
      profileVersion: profileVersionSchema,
      reason: z.string().min(1).max(500).describe("Reason for revoking the signing profile."),
      effectiveTime: timestampSchema.describe("Time from which the revocation is effective."),
    }),
    handler: (input, client) => client.revokeSigningProfile(input as RevokeSigningProfileInput),
  }),
  defineTool({
    name: "SignPayload",
    description: "Signs a binary payload and returns a signature envelope.",
    method: "POST",
    path: "/signing-jobs/with-payload",
    inputSchema: z.object({
      profileName: profileNameSchema,
      payload: z.string().min(1).max(4096).describe("Object digest (hash) to sign."),
      payloadFormat: z.string().min(1).describe("Payload content type."),
      profileOwner: accountIdSchema.optional(),
    }),
    handler: (input, client) => client.signPayload(input as SignPayloadInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a signing profile.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the signing profile."),
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(200).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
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
  client?: SignerClient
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

export { emptyInputSchema };
