/**
 * Semantic MCP server for the Amazon CloudFront API (2018-06-18).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are bounded (length, depth, node count) so hostile input cannot
 * exhaust the process, payloads are checked for prototype-pollution keys
 * before they are coerced, and handler errors are scrubbed of credentials.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  type JsonObject,
  type QueryParams,
  type RequestBody,
  type RequestOptions,
} from "./client";
import { CLOUDFRONT_ARN, assertSafeJson, redactSecrets } from "./guards";

const CONTROL_OR_BACKSLASH = /[\u0000-\u001F\u007F\\]/;
const CONTROL_ONLY = /[\u0000-\u001F\u007F]/;

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_OR_BACKSLASH.test(value), "control characters are not allowed")
  .describe("Resource identifier, for example a distribution ID like EDFDVBD632BHDS5.");

const distributionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_OR_BACKSLASH.test(value), "control characters are not allowed")
  .describe("The distribution's ID, for example EDFDVBD632BHDS5.");

const webACLIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("ID of the AWS WAF web ACL, or the literal string null for unassociated distributions.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1100)
  .regex(CLOUDFRONT_ARN)
  .describe(
    "ARN of a CloudFront resource, for example arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5."
  );

const ifMatchSchema = z
  .string()
  .min(1)
  .max(255)
  .refine((value) => !CONTROL_ONLY.test(value), "header injection is not allowed")
  .optional()
  .describe("Value of the ETag header returned by a previous GET or PUT request.");

const markerSchema = z
  .string()
  .max(1024)
  .optional()
  .describe("Pagination cursor: return items that occur after this marker.");

const maxItemsSchema = z
  .string()
  .max(16)
  .optional()
  .describe("Maximum number of items to return in the response body.");

/**
 * Validates the raw (pre-parse) body so `__proto__` keys are seen before Zod
 * copies them onto a fresh object, and so depth/size limits apply to input.
 */
const jsonBodySchema = z.unknown().transform((raw, ctx): Record<string, unknown> => {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
    return z.NEVER;
  }
  try {
    assertSafeJson(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unsafe payload";
    ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    return z.NEVER;
  }
  return raw as Record<string, unknown>;
});

const bodySchema = z
  .union([z.string().min(1).max(1_000_000), jsonBodySchema])
  .describe("Request document: an XML string or a JSON object serialized as the request body.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudFrontClient;
}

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

/** Zod issues rendered without echoing the offending input (which may be a secret). */
function validationMessage(error: z.ZodError): string {
  const details = error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  return redactSecrets(`Invalid MCP tool input: ${details}`, []);
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(validationMessage(parsed.error));
      }
      const active = client ?? getSharedClient();
      try {
        return await spec.handler(parsed.data, active);
      } catch (error) {
        const message = error instanceof Error ? error.message : "tool execution failed";
        throw new Error(redactSecrets(message, []));
      }
    },
  };
}

function pageParams(input: { Marker?: string; MaxItems?: string }): QueryParams {
  const out: QueryParams = {};
  if (input.Marker !== undefined) {
    out.Marker = input.Marker;
  }
  if (input.MaxItems !== undefined) {
    out.MaxItems = input.MaxItems;
  }
  return out;
}

function pageSchema(): { Marker: z.ZodOptional<z.ZodString>; MaxItems: z.ZodOptional<z.ZodString> } {
  return { Marker: markerSchema, MaxItems: maxItemsSchema };
}

function requestOptions(ifMatch: string | undefined): RequestOptions | undefined {
  return ifMatch === undefined ? undefined : { headers: { "If-Match": ifMatch } };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCloudFrontOriginAccessIdentity2018_06_18",
    description: "Creates a new CloudFront origin access identity for private S3 content.",
    method: "POST",
    path: "/2018-06-18/origin-access-identity/cloudfront",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) =>
      client.createCloudFrontOriginAccessIdentity(input.body as RequestBody),
  }),
  defineTool({
    name: "ListCloudFrontOriginAccessIdentities2018_06_18",
    description: "Lists the origin access identities owned by the account.",
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listCloudFrontOriginAccessIdentities(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistribution2018_06_18",
    description: "Creates a new web distribution.",
    method: "POST",
    path: "/2018-06-18/distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListDistributions2018_06_18",
    description: "Lists the web distributions owned by the account.",
    method: "GET",
    path: "/2018-06-18/distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistributionWithTags2018_06_18",
    description: "Creates a new web distribution together with a set of tags.",
    method: "POST",
    path: "/2018-06-18/distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z
        .literal(true)
        .optional()
        .describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) => client.createDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionConfig2018_06_18",
    description: "Creates a new field-level encryption configuration.",
    method: "POST",
    path: "/2018-06-18/field-level-encryption",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionConfig(input.body as RequestBody),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionConfigs2018_06_18",
    description: "Lists the field-level encryption configurations created in CloudFront.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listFieldLevelEncryptionConfigs(pageParams(input)),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionProfile2018_06_18",
    description: "Creates a new field-level encryption profile.",
    method: "POST",
    path: "/2018-06-18/field-level-encryption-profile",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionProfile(input.body as RequestBody),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionProfiles2018_06_18",
    description: "Lists the field-level encryption profiles created in CloudFront.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listFieldLevelEncryptionProfiles(pageParams(input)),
  }),
  defineTool({
    name: "CreateInvalidation2018_06_18",
    description: "Creates a new invalidation batch for a distribution.",
    method: "POST",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, body: bodySchema }),
    handler: (input, client) =>
      client.createInvalidation(input.DistributionId, input.body as RequestBody),
  }),
  defineTool({
    name: "ListInvalidations2018_06_18",
    description: "Lists the invalidation batches of a distribution.",
    method: "GET",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listInvalidations(input.DistributionId, pageParams(input)),
  }),
  defineTool({
    name: "CreatePublicKey2018_06_18",
    description: "Adds a public key to CloudFront for use with field-level encryption.",
    method: "POST",
    path: "/2018-06-18/public-key",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createPublicKey(input.body as RequestBody),
  }),
  defineTool({
    name: "ListPublicKeys2018_06_18",
    description: "Lists all public keys that were added to CloudFront for the account.",
    method: "GET",
    path: "/2018-06-18/public-key",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listPublicKeys(pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistribution2018_06_18",
    description: "Creates a new RTMP streaming distribution.",
    method: "POST",
    path: "/2018-06-18/streaming-distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createStreamingDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListStreamingDistributions2018_06_18",
    description: "Lists the RTMP streaming distributions owned by the account.",
    method: "GET",
    path: "/2018-06-18/streaming-distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listStreamingDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistributionWithTags2018_06_18",
    description: "Creates a new streaming distribution together with a set of tags.",
    method: "POST",
    path: "/2018-06-18/streaming-distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z
        .literal(true)
        .optional()
        .describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) => client.createStreamingDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "DeleteCloudFrontOriginAccessIdentity2018_06_18",
    description: "Deletes an origin access identity.",
    method: "DELETE",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteCloudFrontOriginAccessIdentity(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentity2018_06_18",
    description: "Gets information about an origin access identity.",
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentity(input.Id),
  }),
  defineTool({
    name: "DeleteDistribution2018_06_18",
    description: "Deletes a disabled web distribution.",
    method: "DELETE",
    path: "/2018-06-18/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteDistribution(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetDistribution2018_06_18",
    description: "Gets information about a web distribution.",
    method: "GET",
    path: "/2018-06-18/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistribution(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionConfig2018_06_18",
    description: "Removes a field-level encryption configuration.",
    method: "DELETE",
    path: "/2018-06-18/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionConfig(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryption2018_06_18",
    description: "Gets the field-level encryption configuration information.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryption(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionProfile2018_06_18",
    description: "Removes a field-level encryption profile.",
    method: "DELETE",
    path: "/2018-06-18/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionProfile(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfile2018_06_18",
    description: "Gets the field-level encryption profile information.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfile(input.Id),
  }),
  defineTool({
    name: "DeletePublicKey2018_06_18",
    description: "Removes a public key previously added to CloudFront.",
    method: "DELETE",
    path: "/2018-06-18/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deletePublicKey(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetPublicKey2018_06_18",
    description: "Gets the public key information.",
    method: "GET",
    path: "/2018-06-18/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKey(input.Id),
  }),
  defineTool({
    name: "DeleteStreamingDistribution2018_06_18",
    description: "Deletes a disabled RTMP streaming distribution.",
    method: "DELETE",
    path: "/2018-06-18/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteStreamingDistribution(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetStreamingDistribution2018_06_18",
    description: "Gets information about an RTMP streaming distribution.",
    method: "GET",
    path: "/2018-06-18/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistribution(input.Id),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentityConfig2018_06_18",
    description: "Gets the configuration of an origin access identity.",
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentityConfig(input.Id),
  }),
  defineTool({
    name: "UpdateCloudFrontOriginAccessIdentity2018_06_18",
    description: "Updates the configuration of an origin access identity.",
    method: "PUT",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateCloudFrontOriginAccessIdentity(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetDistributionConfig2018_06_18",
    description: "Gets the configuration of a web distribution.",
    method: "GET",
    path: "/2018-06-18/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateDistribution2018_06_18",
    description: "Updates the configuration of a web distribution.",
    method: "PUT",
    path: "/2018-06-18/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateDistribution(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionConfig2018_06_18",
    description: "Gets the field-level encryption configuration document.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionConfig2018_06_18",
    description: "Updates a field-level encryption configuration.",
    method: "PUT",
    path: "/2018-06-18/field-level-encryption/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionConfig(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfileConfig2018_06_18",
    description: "Gets the field-level encryption profile configuration.",
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfileConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionProfile2018_06_18",
    description: "Updates a field-level encryption profile.",
    method: "PUT",
    path: "/2018-06-18/field-level-encryption-profile/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionProfile(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetInvalidation2018_06_18",
    description: "Gets information about an invalidation batch.",
    method: "GET",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation/{Id}",
    inputSchema: z.object({ DistributionId: distributionIdSchema, Id: idSchema }),
    handler: (input, client) => client.getInvalidation(input.DistributionId, input.Id),
  }),
  defineTool({
    name: "GetPublicKeyConfig2018_06_18",
    description: "Gets the public key configuration.",
    method: "GET",
    path: "/2018-06-18/public-key/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKeyConfig(input.Id),
  }),
  defineTool({
    name: "UpdatePublicKey2018_06_18",
    description: "Updates public key information; only the comment can change.",
    method: "PUT",
    path: "/2018-06-18/public-key/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updatePublicKey(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetStreamingDistributionConfig2018_06_18",
    description: "Gets the configuration of an RTMP streaming distribution.",
    method: "GET",
    path: "/2018-06-18/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateStreamingDistribution2018_06_18",
    description: "Updates an RTMP streaming distribution.",
    method: "PUT",
    path: "/2018-06-18/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateStreamingDistribution(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "ListDistributionsByWebACLId2018_06_18",
    description: "Lists the distributions associated with a specified AWS WAF web ACL.",
    method: "GET",
    path: "/2018-06-18/distributionsByWebACLId/{WebACLId}",
    inputSchema: z.object({ WebACLId: webACLIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listDistributionsByWebACLId(input.WebACLId, pageParams(input)),
  }),
  defineTool({
    name: "ListTagsForResource2018_06_18",
    description: "Lists the tags of a CloudFront resource.",
    method: "GET",
    path: "/2018-06-18/tagging#Resource",
    inputSchema: z.object({ Resource: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.Resource),
  }),
  defineTool({
    name: "TagResource2018_06_18",
    description: "Adds tags to a CloudFront resource.",
    method: "POST",
    path: "/2018-06-18/tagging#Operation=Tag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      Operation: z.literal("Tag").describe("Required by the API; always sent as Tag."),
      body: bodySchema,
    }),
    handler: (input, client) => client.tagResource(input.Resource, input.body as RequestBody),
  }),
  defineTool({
    name: "UntagResource2018_06_18",
    description: "Removes tags from a CloudFront resource.",
    method: "POST",
    path: "/2018-06-18/tagging#Operation=Untag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      Operation: z.literal("Untag").describe("Required by the API; always sent as Untag."),
      body: bodySchema,
    }),
    handler: (input, client) => client.untagResource(input.Resource, input.body as RequestBody),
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
    throw new Error("Unknown MCP tool");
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
