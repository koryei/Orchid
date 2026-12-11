/**
 * Semantic MCP server for the Amazon CloudFront API (2019-03-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Hardening: identifiers are charset-restricted (no traversal, no CRLF), query
 * values are printable-ASCII and length bounded, JSON bodies are depth-limited
 * and reject prototype-pollution keys, and handler failures are redacted before
 * they can surface credentials.
 */
import { z } from "zod";
import { CloudFrontClient, checkSafeJson, redactSecrets, type JsonObject } from "./client";

const MAX_ID_LENGTH = 128;
const MAX_MARKER_LENGTH = 512;
const MAX_ETAG_LENGTH = 128;
const MAX_ARN_LENGTH = 2048;
const MAX_BODY_DEPTH = 6;
const MAX_BODY_KEYS = 512;
const MAX_BODY_ARRAY = 256;
const MAX_BODY_STRING = 65536;

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

const idSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .regex(SAFE_SEGMENT)
  .refine((value) => value !== "." && value !== "..", "identifier may not be a relative segment")
  .describe("CloudFront resource identifier, e.g. E74FTE3AJFJ256A.");

const markerSchema = z
  .string()
  .max(MAX_MARKER_LENGTH)
  .regex(PRINTABLE_ASCII)
  .optional()
  .describe("Pagination marker from a previous response's NextMarker.");

const maxItemsSchema = z
  .string()
  .regex(/^[0-9]{1,4}$/)
  .optional()
  .describe("Maximum number of items to return in the response body.");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(MAX_ETAG_LENGTH)
  .regex(PRINTABLE_ASCII)
  .optional()
  .describe("ETag value from a previous GET or PUT request, e.g. E2QWRUHAPOMQZL.");

const resourceArnSchema = z
  .string()
  .max(MAX_ARN_LENGTH)
  .regex(/^arn:aws(-cn)?:cloudfront::[0-9]+:[A-Za-z0-9/_.:-]+$/)
  .describe("ARN of a CloudFront resource, e.g. arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5.");

const webAclIdSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .regex(SAFE_SEGMENT)
  .refine((value) => value !== "." && value !== "..", "web ACL id may not be a relative segment")
  .describe("ID of the AWS WAF web ACL, or 'null' for distributions without one.");

/**
 * Builds a bounded JSON value schema.
 *
 * Depth is fixed at schema construction time so validation always terminates
 * in bounded time regardless of how deeply a hostile payload nests.
 */
function jsonValueAtDepth(depth: number): z.ZodType<unknown> {
  const scalar = z.union([
    z.string().max(MAX_BODY_STRING),
    z.number().finite(),
    z.boolean(),
    z.null(),
  ]);
  if (depth <= 0) return scalar;
  return z.union([
    scalar,
    z.array(jsonValueAtDepth(depth - 1)).max(MAX_BODY_ARRAY),
    z.record(z.string().max(MAX_ID_LENGTH), jsonValueAtDepth(depth - 1)),
  ]);
}

const jsonValueSchema = jsonValueAtDepth(MAX_BODY_DEPTH);

/**
 * Guard that inspects the raw input.
 *
 * Object rebuilding inside Zod would turn a `__proto__` key into a prototype
 * assignment before refinement could see it, so the guard runs on the
 * untouched input through an intersection with `z.unknown()`.
 */
const rawJsonGuard = z.unknown().superRefine((value, ctx) => {
  const problem = checkSafeJson(value);
  if (problem !== null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  }
});

const bodyShape = z
  .record(z.string().max(MAX_ID_LENGTH), jsonValueSchema)
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_BODY_KEYS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "payload has too many top-level keys" });
    }
  });

const xmlBodySchema = bodyShape
  .and(rawJsonGuard)
  .describe("XML-shaped request payload serialized as a JSON object.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudFrontClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CloudFrontClient) => Promise<unknown>;
}

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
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
    handler: async (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      try {
        return await spec.handler(parsed, client ?? getSharedClient());
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${spec.name} failed: ${detail}`));
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCloudFrontOriginAccessIdentity2019_03_26",
    description: "Creates a new origin access identity for private S3 content delivery.",
    method: "POST",
    path: "/2019-03-26/origin-access-identity/cloudfront",
    inputSchema: z.object({ body: xmlBodySchema.describe("CloudFrontOriginAccessIdentityConfig payload.") }),
    handler: (input, client) => client.createCloudFrontOriginAccessIdentity(input.body as JsonObject),
  }),
  defineTool({
    name: "ListCloudFrontOriginAccessIdentities2019_03_26",
    description: "Lists origin access identities, optionally paginated.",
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listCloudFrontOriginAccessIdentities({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateDistribution2019_03_26",
    description: "Creates a new CloudFront web distribution.",
    method: "POST",
    path: "/2019-03-26/distribution",
    inputSchema: z.object({ body: xmlBodySchema.describe("DistributionConfig payload.") }),
    handler: (input, client) => client.createDistribution(input.body as JsonObject),
  }),
  defineTool({
    name: "ListDistributions2019_03_26",
    description: "Lists CloudFront distributions, optionally paginated.",
    method: "GET",
    path: "/2019-03-26/distribution",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listDistributions({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateDistributionWithTags2019_03_26",
    description: "Creates a new CloudFront distribution together with its tags.",
    method: "POST",
    path: "/2019-03-26/distribution#WithTags",
    inputSchema: z.object({ body: xmlBodySchema.describe("DistributionConfigWithTags payload.") }),
    handler: (input, client) => client.createDistributionWithTags(input.body as JsonObject),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionConfig2019_03_26",
    description: "Creates a new field-level encryption configuration.",
    method: "POST",
    path: "/2019-03-26/field-level-encryption",
    inputSchema: z.object({ body: xmlBodySchema.describe("FieldLevelEncryptionConfig payload.") }),
    handler: (input, client) => client.createFieldLevelEncryptionConfig(input.body as JsonObject),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionConfigs2019_03_26",
    description: "Lists field-level encryption configurations for this account.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listFieldLevelEncryptionConfigs({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionProfile2019_03_26",
    description: "Creates a field-level encryption profile.",
    method: "POST",
    path: "/2019-03-26/field-level-encryption-profile",
    inputSchema: z.object({ body: xmlBodySchema.describe("FieldLevelEncryptionProfileConfig payload.") }),
    handler: (input, client) => client.createFieldLevelEncryptionProfile(input.body as JsonObject),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionProfiles2019_03_26",
    description: "Lists field-level encryption profiles for this account.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listFieldLevelEncryptionProfiles({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateInvalidation2019_03_26",
    description: "Creates a new invalidation batch for a distribution.",
    method: "POST",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({
      DistributionId: idSchema.describe("The distribution's identifier."),
      body: xmlBodySchema.describe("InvalidationBatch payload."),
    }),
    handler: (input, client) =>
      client.createInvalidation({ DistributionId: input.DistributionId }, input.body as JsonObject),
  }),
  defineTool({
    name: "ListInvalidations2019_03_26",
    description: "Lists invalidation batches for a distribution.",
    method: "GET",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({
      DistributionId: idSchema.describe("The distribution's identifier."),
      Marker: markerSchema,
      MaxItems: maxItemsSchema,
    }),
    handler: (input, client) =>
      client.listInvalidations({
        DistributionId: input.DistributionId,
        Marker: input.Marker,
        MaxItems: input.MaxItems,
      }),
  }),
  defineTool({
    name: "CreatePublicKey2019_03_26",
    description: "Adds a new public key to CloudFront for field-level encryption.",
    method: "POST",
    path: "/2019-03-26/public-key",
    inputSchema: z.object({ body: xmlBodySchema.describe("PublicKeyConfig payload.") }),
    handler: (input, client) => client.createPublicKey(input.body as JsonObject),
  }),
  defineTool({
    name: "ListPublicKeys2019_03_26",
    description: "Lists public keys added to CloudFront for this account.",
    method: "GET",
    path: "/2019-03-26/public-key",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listPublicKeys({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateStreamingDistribution2019_03_26",
    description: "Creates a new RTMP streaming distribution.",
    method: "POST",
    path: "/2019-03-26/streaming-distribution",
    inputSchema: z.object({ body: xmlBodySchema.describe("StreamingDistributionConfig payload.") }),
    handler: (input, client) => client.createStreamingDistribution(input.body as JsonObject),
  }),
  defineTool({
    name: "ListStreamingDistributions2019_03_26",
    description: "Lists RTMP streaming distributions.",
    method: "GET",
    path: "/2019-03-26/streaming-distribution",
    inputSchema: z.object({ Marker: markerSchema, MaxItems: maxItemsSchema }),
    handler: (input, client) =>
      client.listStreamingDistributions({ Marker: input.Marker, MaxItems: input.MaxItems }),
  }),
  defineTool({
    name: "CreateStreamingDistributionWithTags2019_03_26",
    description: "Creates a new RTMP streaming distribution together with its tags.",
    method: "POST",
    path: "/2019-03-26/streaming-distribution#WithTags",
    inputSchema: z.object({
      body: xmlBodySchema.describe("StreamingDistributionConfigWithTags payload."),
    }),
    handler: (input, client) => client.createStreamingDistributionWithTags(input.body as JsonObject),
  }),
  defineTool({
    name: "DeleteCloudFrontOriginAccessIdentity2019_03_26",
    description: "Deletes an origin access identity.",
    method: "DELETE",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteCloudFrontOriginAccessIdentity({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentity2019_03_26",
    description: "Gets information about an origin access identity.",
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentity({ Id: input.Id }),
  }),
  defineTool({
    name: "DeleteDistribution2019_03_26",
    description: "Deletes a CloudFront distribution that has been disabled.",
    method: "DELETE",
    path: "/2019-03-26/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteDistribution({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetDistribution2019_03_26",
    description: "Gets information about a distribution.",
    method: "GET",
    path: "/2019-03-26/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistribution({ Id: input.Id }),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionConfig2019_03_26",
    description: "Removes a field-level encryption configuration.",
    method: "DELETE",
    path: "/2019-03-26/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionConfig({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetFieldLevelEncryption2019_03_26",
    description: "Gets a field-level encryption configuration.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryption({ Id: input.Id }),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionProfile2019_03_26",
    description: "Removes a field-level encryption profile.",
    method: "DELETE",
    path: "/2019-03-26/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionProfile({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfile2019_03_26",
    description: "Gets a field-level encryption profile.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfile({ Id: input.Id }),
  }),
  defineTool({
    name: "DeletePublicKey2019_03_26",
    description: "Removes a public key previously added to CloudFront.",
    method: "DELETE",
    path: "/2019-03-26/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deletePublicKey({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetPublicKey2019_03_26",
    description: "Gets public key information.",
    method: "GET",
    path: "/2019-03-26/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKey({ Id: input.Id }),
  }),
  defineTool({
    name: "DeleteStreamingDistribution2019_03_26",
    description: "Deletes an RTMP streaming distribution that has been disabled.",
    method: "DELETE",
    path: "/2019-03-26/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteStreamingDistribution({ Id: input.Id, "If-Match": input["If-Match"] }),
  }),
  defineTool({
    name: "GetStreamingDistribution2019_03_26",
    description: "Gets information about an RTMP streaming distribution.",
    method: "GET",
    path: "/2019-03-26/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistribution({ Id: input.Id }),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentityConfig2019_03_26",
    description: "Gets the configuration of an origin access identity.",
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentityConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdateCloudFrontOriginAccessIdentity2019_03_26",
    description: "Updates an origin access identity.",
    method: "PUT",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("CloudFrontOriginAccessIdentityConfig payload."),
    }),
    handler: (input, client) =>
      client.updateCloudFrontOriginAccessIdentity(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "GetDistributionConfig2019_03_26",
    description: "Gets the configuration of a distribution.",
    method: "GET",
    path: "/2019-03-26/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistributionConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdateDistribution2019_03_26",
    description: "Updates the configuration of a web distribution.",
    method: "PUT",
    path: "/2019-03-26/distribution/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("DistributionConfig payload."),
    }),
    handler: (input, client) =>
      client.updateDistribution(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionConfig2019_03_26",
    description: "Gets a field-level encryption configuration.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionConfig2019_03_26",
    description: "Updates a field-level encryption configuration.",
    method: "PUT",
    path: "/2019-03-26/field-level-encryption/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("FieldLevelEncryptionConfig payload."),
    }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionConfig(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfileConfig2019_03_26",
    description: "Gets a field-level encryption profile configuration.",
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfileConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionProfile2019_03_26",
    description: "Updates a field-level encryption profile.",
    method: "PUT",
    path: "/2019-03-26/field-level-encryption-profile/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("FieldLevelEncryptionProfileConfig payload."),
    }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionProfile(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "GetInvalidation2019_03_26",
    description: "Gets information about an invalidation batch.",
    method: "GET",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation/{Id}",
    inputSchema: z.object({
      DistributionId: idSchema.describe("The distribution's identifier."),
      Id: idSchema.describe("The invalidation request identifier."),
    }),
    handler: (input, client) =>
      client.getInvalidation({ DistributionId: input.DistributionId, Id: input.Id }),
  }),
  defineTool({
    name: "GetPublicKeyConfig2019_03_26",
    description: "Gets public key configuration information.",
    method: "GET",
    path: "/2019-03-26/public-key/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKeyConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdatePublicKey2019_03_26",
    description: "Updates public key information; only the comment can change.",
    method: "PUT",
    path: "/2019-03-26/public-key/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("PublicKeyConfig payload."),
    }),
    handler: (input, client) =>
      client.updatePublicKey(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "GetStreamingDistributionConfig2019_03_26",
    description: "Gets the configuration of a streaming distribution.",
    method: "GET",
    path: "/2019-03-26/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistributionConfig({ Id: input.Id }),
  }),
  defineTool({
    name: "UpdateStreamingDistribution2019_03_26",
    description: "Updates an RTMP streaming distribution.",
    method: "PUT",
    path: "/2019-03-26/streaming-distribution/{Id}/config",
    inputSchema: z.object({
      Id: idSchema,
      "If-Match": ifMatchSchema,
      body: xmlBodySchema.describe("StreamingDistributionConfig payload."),
    }),
    handler: (input, client) =>
      client.updateStreamingDistribution(
        { Id: input.Id, "If-Match": input["If-Match"] },
        input.body as JsonObject
      ),
  }),
  defineTool({
    name: "ListDistributionsByWebACLId2019_03_26",
    description: "Lists distributions associated with a WAF web ACL.",
    method: "GET",
    path: "/2019-03-26/distributionsByWebACLId/{WebACLId}",
    inputSchema: z.object({
      WebACLId: webAclIdSchema,
      Marker: markerSchema,
      MaxItems: maxItemsSchema,
    }),
    handler: (input, client) =>
      client.listDistributionsByWebACLId({
        WebACLId: input.WebACLId,
        Marker: input.Marker,
        MaxItems: input.MaxItems,
      }),
  }),
  defineTool({
    name: "ListTagsForResource2019_03_26",
    description: "Lists the tags for a CloudFront resource.",
    method: "GET",
    path: "/2019-03-26/tagging#Resource",
    inputSchema: z.object({ Resource: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource({ Resource: input.Resource }),
  }),
  defineTool({
    name: "TagResource2019_03_26",
    description: "Adds tags to a CloudFront resource.",
    method: "POST",
    path: "/2019-03-26/tagging#Operation=Tag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      body: xmlBodySchema.describe("Tags payload."),
    }),
    handler: (input, client) =>
      client.tagResource({ Resource: input.Resource }, input.body as JsonObject),
  }),
  defineTool({
    name: "UntagResource2019_03_26",
    description: "Removes tags from a CloudFront resource.",
    method: "POST",
    path: "/2019-03-26/tagging#Operation=Untag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      body: xmlBodySchema.describe("TagKeys payload."),
    }),
    handler: (input, client) =>
      client.untagResource({ Resource: input.Resource }, input.body as JsonObject),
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
  client?: CloudFrontClient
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
