/**
 * Semantic MCP server for the Amazon CloudFront API (2017-10-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are bounded (length, depth, key safety) so hostile payloads are
 * rejected before any network call.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  type JsonObject,
  type QueryParams,
  type RequestBody,
  type RequestOptions,
} from "./client";
import { MAX_BODY_LENGTH, MAX_MARKER_LENGTH, isBoundedDocument } from "./guard";

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Resource identifier, for example a distribution ID like EDFDVBD632BHDS5.");

const distributionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The distribution's ID, for example EDFDVBD632BHDS5.");

const webACLIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("ID of the AWS WAF web ACL, or the literal string null for unassociated distributions.");

const resourceArnSchema = z
  .string()
  .max(2048)
  .regex(/^arn:aws:cloudfront::[0-9]+:[^\s]*$/)
  .describe("ARN of a CloudFront resource, for example arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5.");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("Value of the ETag header returned by a previous GET or PUT request.");

const markerSchema = z
  .string()
  .max(MAX_MARKER_LENGTH)
  .optional()
  .describe("Pagination cursor: return items that occur after this marker.");

const maxItemsSchema = z
  .string()
  .max(64)
  .optional()
  .describe("Maximum number of items to return in the response body.");

const jsonObjectSchema = z.record(z.unknown()).refine(isBoundedDocument, {
  message: "Document is too large, too deep, or contains unsafe keys.",
});

const bodySchema = z
  .union([z.string().min(1).max(MAX_BODY_LENGTH), jsonObjectSchema])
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

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function pageParams(input: { Marker?: string; MaxItems?: string }): QueryParams {
  return { Marker: input.Marker, MaxItems: input.MaxItems };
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
    name: "CreateCloudFrontOriginAccessIdentity2017_10_30",
    description: "Creates a new CloudFront origin access identity for private S3 content.",
    method: "POST",
    path: "/2017-10-30/origin-access-identity/cloudfront",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createCloudFrontOriginAccessIdentity(input.body as RequestBody),
  }),
  defineTool({
    name: "ListCloudFrontOriginAccessIdentities2017_10_30",
    description: "Lists the origin access identities owned by the account.",
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listCloudFrontOriginAccessIdentities(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistribution2017_10_30",
    description: "Creates a new web distribution.",
    method: "POST",
    path: "/2017-10-30/distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListDistributions2017_10_30",
    description: "Lists the web distributions owned by the account.",
    method: "GET",
    path: "/2017-10-30/distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistributionWithTags2017_10_30",
    description: "Creates a new web distribution together with a set of tags.",
    method: "POST",
    path: "/2017-10-30/distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z.literal(true).optional().describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) => client.createDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionConfig2017_10_30",
    description: "Creates a new field-level encryption configuration.",
    method: "POST",
    path: "/2017-10-30/field-level-encryption",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionConfig(input.body as RequestBody),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionConfigs2017_10_30",
    description: "Lists the field-level encryption configurations created for the account.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listFieldLevelEncryptionConfigs(pageParams(input)),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionProfile2017_10_30",
    description: "Creates a new field-level encryption profile.",
    method: "POST",
    path: "/2017-10-30/field-level-encryption-profile",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionProfile(input.body as RequestBody),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionProfiles2017_10_30",
    description: "Lists the field-level encryption profiles created for the account.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listFieldLevelEncryptionProfiles(pageParams(input)),
  }),
  defineTool({
    name: "CreateInvalidation2017_10_30",
    description: "Creates a new invalidation batch for a distribution.",
    method: "POST",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, body: bodySchema }),
    handler: (input, client) => client.createInvalidation(input.DistributionId, input.body as RequestBody),
  }),
  defineTool({
    name: "ListInvalidations2017_10_30",
    description: "Lists the invalidation batches of a distribution.",
    method: "GET",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listInvalidations(input.DistributionId, pageParams(input)),
  }),
  defineTool({
    name: "CreatePublicKey2017_10_30",
    description: "Adds a new public key to CloudFront for use with field-level encryption.",
    method: "POST",
    path: "/2017-10-30/public-key",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createPublicKey(input.body as RequestBody),
  }),
  defineTool({
    name: "ListPublicKeys2017_10_30",
    description: "Lists the public keys added to CloudFront for the account.",
    method: "GET",
    path: "/2017-10-30/public-key",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listPublicKeys(pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistribution2017_10_30",
    description: "Creates a new RTMP streaming distribution.",
    method: "POST",
    path: "/2017-10-30/streaming-distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createStreamingDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListStreamingDistributions2017_10_30",
    description: "Lists the RTMP streaming distributions owned by the account.",
    method: "GET",
    path: "/2017-10-30/streaming-distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listStreamingDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistributionWithTags2017_10_30",
    description: "Creates a new streaming distribution together with a set of tags.",
    method: "POST",
    path: "/2017-10-30/streaming-distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z.literal(true).optional().describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) => client.createStreamingDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "DeleteCloudFrontOriginAccessIdentity2017_10_30",
    description: "Deletes an origin access identity.",
    method: "DELETE",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteCloudFrontOriginAccessIdentity(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentity2017_10_30",
    description: "Gets information about an origin access identity.",
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentity(input.Id),
  }),
  defineTool({
    name: "DeleteDistribution2017_10_30",
    description: "Deletes a disabled web distribution.",
    method: "DELETE",
    path: "/2017-10-30/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteDistribution(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetDistribution2017_10_30",
    description: "Gets information about a web distribution.",
    method: "GET",
    path: "/2017-10-30/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistribution(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionConfig2017_10_30",
    description: "Removes a field-level encryption configuration.",
    method: "DELETE",
    path: "/2017-10-30/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionConfig(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetFieldLevelEncryption2017_10_30",
    description: "Gets a field-level encryption configuration.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryption(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionProfile2017_10_30",
    description: "Removes a field-level encryption profile.",
    method: "DELETE",
    path: "/2017-10-30/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteFieldLevelEncryptionProfile(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfile2017_10_30",
    description: "Gets a field-level encryption profile.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfile(input.Id),
  }),
  defineTool({
    name: "DeletePublicKey2017_10_30",
    description: "Removes a public key previously added to CloudFront.",
    method: "DELETE",
    path: "/2017-10-30/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deletePublicKey(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetPublicKey2017_10_30",
    description: "Gets the public key information.",
    method: "GET",
    path: "/2017-10-30/public-key/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKey(input.Id),
  }),
  defineTool({
    name: "DeleteStreamingDistribution2017_10_30",
    description: "Deletes a disabled RTMP streaming distribution.",
    method: "DELETE",
    path: "/2017-10-30/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteStreamingDistribution(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetStreamingDistribution2017_10_30",
    description: "Gets information about an RTMP streaming distribution.",
    method: "GET",
    path: "/2017-10-30/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistribution(input.Id),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentityConfig2017_10_30",
    description: "Gets the configuration of an origin access identity.",
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentityConfig(input.Id),
  }),
  defineTool({
    name: "UpdateCloudFrontOriginAccessIdentity2017_10_30",
    description: "Updates the configuration of an origin access identity.",
    method: "PUT",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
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
    name: "GetDistributionConfig2017_10_30",
    description: "Gets the configuration of a web distribution.",
    method: "GET",
    path: "/2017-10-30/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateDistribution2017_10_30",
    description: "Updates the configuration of a web distribution.",
    method: "PUT",
    path: "/2017-10-30/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateDistribution(input.Id, input.body as RequestBody, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionConfig2017_10_30",
    description: "Gets a field-level encryption configuration.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionConfig2017_10_30",
    description: "Updates a field-level encryption configuration.",
    method: "PUT",
    path: "/2017-10-30/field-level-encryption/{Id}/config",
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
    name: "GetFieldLevelEncryptionProfileConfig2017_10_30",
    description: "Gets a field-level encryption profile configuration.",
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfileConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionProfile2017_10_30",
    description: "Updates a field-level encryption profile.",
    method: "PUT",
    path: "/2017-10-30/field-level-encryption-profile/{Id}/config",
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
    name: "GetInvalidation2017_10_30",
    description: "Gets information about an invalidation batch.",
    method: "GET",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation/{Id}",
    inputSchema: z.object({ DistributionId: distributionIdSchema, Id: idSchema }),
    handler: (input, client) => client.getInvalidation(input.DistributionId, input.Id),
  }),
  defineTool({
    name: "GetPublicKeyConfig2017_10_30",
    description: "Gets the configuration of a public key.",
    method: "GET",
    path: "/2017-10-30/public-key/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKeyConfig(input.Id),
  }),
  defineTool({
    name: "UpdatePublicKey2017_10_30",
    description: "Updates a public key (only the comment is mutable).",
    method: "PUT",
    path: "/2017-10-30/public-key/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updatePublicKey(input.Id, input.body as RequestBody, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetStreamingDistributionConfig2017_10_30",
    description: "Gets the configuration of an RTMP streaming distribution.",
    method: "GET",
    path: "/2017-10-30/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateStreamingDistribution2017_10_30",
    description: "Updates an RTMP streaming distribution.",
    method: "PUT",
    path: "/2017-10-30/streaming-distribution/{Id}/config",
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
    name: "ListDistributionsByWebACLId2017_10_30",
    description: "Lists the distributions associated with a specified AWS WAF web ACL.",
    method: "GET",
    path: "/2017-10-30/distributionsByWebACLId/{WebACLId}",
    inputSchema: z.object({ WebACLId: webACLIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listDistributionsByWebACLId(input.WebACLId, pageParams(input)),
  }),
  defineTool({
    name: "ListTagsForResource2017_10_30",
    description: "Lists the tags of a CloudFront resource.",
    method: "GET",
    path: "/2017-10-30/tagging#Resource",
    inputSchema: z.object({ Resource: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.Resource),
  }),
  defineTool({
    name: "TagResource2017_10_30",
    description: "Adds tags to a CloudFront resource.",
    method: "POST",
    path: "/2017-10-30/tagging#Operation=Tag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      Operation: z.literal("Tag").describe("Required by the API; always sent as Tag."),
      body: bodySchema,
    }),
    handler: (input, client) => client.tagResource(input.Resource, input.body as RequestBody),
  }),
  defineTool({
    name: "UntagResource2017_10_30",
    description: "Removes tags from a CloudFront resource.",
    method: "POST",
    path: "/2017-10-30/tagging#Operation=Untag&Resource",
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
export async function callTool(name: string, input: JsonObject, client?: CloudFrontClient): Promise<unknown> {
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
