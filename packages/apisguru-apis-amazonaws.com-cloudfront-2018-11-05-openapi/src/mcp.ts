/**
 * Semantic MCP server for the Amazon CloudFront API (2018-11-05).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { CloudFrontClient, type JsonObject, type ListQuery } from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Resource identifier, for example E74FTE3AJFJ256A or EDFDVBD632BHDS5.");

const distributionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Distribution ID, for example EDFDVBD632BHDS5.");

const ifMatchSchema = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("ETag returned by a previous GET or PUT request, sent as the If-Match header.");

const markerSchema = z
  .string()
  .optional()
  .describe("Pagination marker: the value of NextMarker from the previous response.");

const maxItemsSchema = z
  .string()
  .optional()
  .describe("Maximum number of items to return in the response body.");

const pageSchema = { Marker: markerSchema, MaxItems: maxItemsSchema };

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:cloudfront::[0-9]+:.*/)
  .max(2048)
  .describe("ARN of a CloudFront resource, e.g. arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5.");

const tagsSchema = z
  .object({
    Items: z
      .array(z.object({ Key: z.string().min(1).max(128), Value: z.string().max(256) }))
      .optional()
      .describe("Tag elements to apply to the resource."),
  })
  .describe("A complex type that contains zero or more Tag elements.");

const tagKeysSchema = z
  .object({
    Items: z
      .array(z.string().min(1).max(128))
      .min(1)
      .describe("Tag keys to remove from the resource."),
  })
  .describe("A complex type that contains zero or more tag key elements.");

const xmlBodySchema = z
  .record(z.unknown())
  .describe(
    "Request document as a JSON object mirroring the CloudFront XML payload, e.g. { DistributionConfig: { ... } }."
  );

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

function pageOf(input: { Marker?: string; MaxItems?: string }): ListQuery {
  return { Marker: input.Marker, MaxItems: input.MaxItems };
}

function bodyOf(input: { body: JsonObject }): JsonObject {
  return input.body;
}

const OAIPATH = "/2018-11-05/origin-access-identity/cloudfront";
const DISTPATH = "/2018-11-05/distribution";
const FLEPATH = "/2018-11-05/field-level-encryption";
const FLEPPATH = "/2018-11-05/field-level-encryption-profile";
const PKPATH = "/2018-11-05/public-key";
const SDPATH = "/2018-11-05/streaming-distribution";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCloudFrontOriginAccessIdentity2018_11_05",
    description: "Creates a new CloudFront origin access identity.",
    method: "POST",
    path: OAIPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createCloudFrontOriginAccessIdentity(bodyOf(input)),
  }),
  defineTool({
    name: "ListCloudFrontOriginAccessIdentities2018_11_05",
    description: "Lists CloudFront origin access identities.",
    method: "GET",
    path: OAIPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listCloudFrontOriginAccessIdentities(pageOf(input)),
  }),
  defineTool({
    name: "CreateDistribution2018_11_05",
    description: "Creates a new web distribution.",
    method: "POST",
    path: DISTPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createDistribution(bodyOf(input)),
  }),
  defineTool({
    name: "ListDistributions2018_11_05",
    description: "Lists web distributions.",
    method: "GET",
    path: DISTPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listDistributions(pageOf(input)),
  }),
  defineTool({
    name: "CreateDistributionWithTags2018_11_05",
    description: "Creates a new web distribution with tags.",
    method: "POST",
    path: `${DISTPATH}#WithTags`,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createDistributionWithTags(bodyOf(input)),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionConfig2018_11_05",
    description: "Creates a new field-level encryption configuration.",
    method: "POST",
    path: FLEPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionConfig(bodyOf(input)),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionConfigs2018_11_05",
    description: "Lists all field-level encryption configurations in the account.",
    method: "GET",
    path: FLEPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listFieldLevelEncryptionConfigs(pageOf(input)),
  }),
  defineTool({
    name: "CreateFieldLevelEncryptionProfile2018_11_05",
    description: "Creates a new field-level encryption profile.",
    method: "POST",
    path: FLEPPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createFieldLevelEncryptionProfile(bodyOf(input)),
  }),
  defineTool({
    name: "ListFieldLevelEncryptionProfiles2018_11_05",
    description: "Lists the field-level encryption profiles in the account.",
    method: "GET",
    path: FLEPPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listFieldLevelEncryptionProfiles(pageOf(input)),
  }),
  defineTool({
    name: "CreateInvalidation2018_11_05",
    description: "Creates a new invalidation batch for a distribution.",
    method: "POST",
    path: `${DISTPATH}/{DistributionId}/invalidation`,
    inputSchema: z.object({ DistributionId: distributionIdSchema, body: xmlBodySchema }),
    handler: (input, client) => client.createInvalidation(input.DistributionId, input.body),
  }),
  defineTool({
    name: "ListInvalidations2018_11_05",
    description: "Lists invalidation batches of a distribution.",
    method: "GET",
    path: `${DISTPATH}/{DistributionId}/invalidation`,
    inputSchema: z.object({ DistributionId: distributionIdSchema, ...pageSchema }),
    handler: (input, client) => client.listInvalidations(input.DistributionId, pageOf(input)),
  }),
  defineTool({
    name: "CreatePublicKey2018_11_05",
    description: "Adds a new public key to CloudFront.",
    method: "POST",
    path: PKPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createPublicKey(bodyOf(input)),
  }),
  defineTool({
    name: "ListPublicKeys2018_11_05",
    description: "Lists public keys added to CloudFront for the account.",
    method: "GET",
    path: PKPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listPublicKeys(pageOf(input)),
  }),
  defineTool({
    name: "CreateStreamingDistribution2018_11_05",
    description: "Creates a new RTMP streaming distribution.",
    method: "POST",
    path: SDPATH,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createStreamingDistribution(bodyOf(input)),
  }),
  defineTool({
    name: "ListStreamingDistributions2018_11_05",
    description: "Lists RTMP streaming distributions.",
    method: "GET",
    path: SDPATH,
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listStreamingDistributions(pageOf(input)),
  }),
  defineTool({
    name: "CreateStreamingDistributionWithTags2018_11_05",
    description: "Creates a new RTMP streaming distribution with tags.",
    method: "POST",
    path: `${SDPATH}#WithTags`,
    inputSchema: z.object({ body: xmlBodySchema }),
    handler: (input, client) => client.createStreamingDistributionWithTags(bodyOf(input)),
  }),
  defineTool({
    name: "DeleteCloudFrontOriginAccessIdentity2018_11_05",
    description: "Deletes a CloudFront origin access identity.",
    method: "DELETE",
    path: `${OAIPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteCloudFrontOriginAccessIdentity(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentity2018_11_05",
    description: "Gets information about a CloudFront origin access identity.",
    method: "GET",
    path: `${OAIPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentity(input.Id),
  }),
  defineTool({
    name: "DeleteDistribution2018_11_05",
    description: "Deletes a distribution.",
    method: "DELETE",
    path: `${DISTPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.deleteDistribution(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetDistribution2018_11_05",
    description: "Gets information about a distribution.",
    method: "GET",
    path: `${DISTPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistribution(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionConfig2018_11_05",
    description: "Removes a field-level encryption configuration.",
    method: "DELETE",
    path: `${FLEPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.deleteFieldLevelEncryptionConfig(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetFieldLevelEncryption2018_11_05",
    description: "Gets the field-level encryption configuration information.",
    method: "GET",
    path: `${FLEPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryption(input.Id),
  }),
  defineTool({
    name: "DeleteFieldLevelEncryptionProfile2018_11_05",
    description: "Removes a field-level encryption profile.",
    method: "DELETE",
    path: `${FLEPPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.deleteFieldLevelEncryptionProfile(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfile2018_11_05",
    description: "Gets the field-level encryption profile information.",
    method: "GET",
    path: `${FLEPPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfile(input.Id),
  }),
  defineTool({
    name: "DeletePublicKey2018_11_05",
    description: "Removes a public key from CloudFront.",
    method: "DELETE",
    path: `${PKPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.deletePublicKey(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetPublicKey2018_11_05",
    description: "Gets the public key information.",
    method: "GET",
    path: `${PKPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKey(input.Id),
  }),
  defineTool({
    name: "DeleteStreamingDistribution2018_11_05",
    description: "Deletes an RTMP streaming distribution.",
    method: "DELETE",
    path: `${SDPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.deleteStreamingDistribution(input.Id, input["If-Match"]),
  }),
  defineTool({
    name: "GetStreamingDistribution2018_11_05",
    description: "Gets information about an RTMP streaming distribution.",
    method: "GET",
    path: `${SDPATH}/{Id}`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistribution(input.Id),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentityConfig2018_11_05",
    description: "Gets the configuration of a CloudFront origin access identity.",
    method: "GET",
    path: `${OAIPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentityConfig(input.Id),
  }),
  defineTool({
    name: "UpdateCloudFrontOriginAccessIdentity2018_11_05",
    description: "Updates a CloudFront origin access identity.",
    method: "PUT",
    path: `${OAIPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateCloudFrontOriginAccessIdentity(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "GetDistributionConfig2018_11_05",
    description: "Gets the configuration of a distribution.",
    method: "GET",
    path: `${DISTPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateDistribution2018_11_05",
    description: "Updates the configuration of a web distribution.",
    method: "PUT",
    path: `${DISTPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.updateDistribution(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionConfig2018_11_05",
    description: "Gets the configuration of a field-level encryption configuration.",
    method: "GET",
    path: `${FLEPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionConfig2018_11_05",
    description: "Updates a field-level encryption configuration.",
    method: "PUT",
    path: `${FLEPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionConfig(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "GetFieldLevelEncryptionProfileConfig2018_11_05",
    description: "Gets the configuration of a field-level encryption profile.",
    method: "GET",
    path: `${FLEPPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getFieldLevelEncryptionProfileConfig(input.Id),
  }),
  defineTool({
    name: "UpdateFieldLevelEncryptionProfile2018_11_05",
    description: "Updates a field-level encryption profile.",
    method: "PUT",
    path: `${FLEPPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateFieldLevelEncryptionProfile(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "GetInvalidation2018_11_05",
    description: "Gets the information about an invalidation.",
    method: "GET",
    path: `${DISTPATH}/{DistributionId}/invalidation/{Id}`,
    inputSchema: z.object({ DistributionId: distributionIdSchema, Id: idSchema }),
    handler: (input, client) => client.getInvalidation(input.DistributionId, input.Id),
  }),
  defineTool({
    name: "GetPublicKeyConfig2018_11_05",
    description: "Returns the configuration of a public key.",
    method: "GET",
    path: `${PKPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getPublicKeyConfig(input.Id),
  }),
  defineTool({
    name: "UpdatePublicKey2018_11_05",
    description: "Updates public key information.",
    method: "PUT",
    path: `${PKPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) => client.updatePublicKey(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "GetStreamingDistributionConfig2018_11_05",
    description: "Gets the configuration of a streaming distribution.",
    method: "GET",
    path: `${SDPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateStreamingDistribution2018_11_05",
    description: "Updates an RTMP streaming distribution.",
    method: "PUT",
    path: `${SDPATH}/{Id}/config`,
    inputSchema: z.object({ Id: idSchema, body: xmlBodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateStreamingDistribution(input.Id, input.body, input["If-Match"]),
  }),
  defineTool({
    name: "ListDistributionsByWebACLId2018_11_05",
    description: "Lists the distributions associated with a specified AWS WAF web ACL.",
    method: "GET",
    path: "/2018-11-05/distributionsByWebACLId/{WebACLId}",
    inputSchema: z.object({
      WebACLId: z
        .string()
        .min(1)
        .describe('ID of the AWS WAF web ACL, or "null" for distributions without a web ACL.'),
      ...pageSchema,
    }),
    handler: (input, client) => client.listDistributionsByWebACLId(input.WebACLId, pageOf(input)),
  }),
  defineTool({
    name: "ListTagsForResource2018_11_05",
    description: "Lists the tags for a CloudFront resource.",
    method: "GET",
    path: "/2018-11-05/tagging#Resource",
    inputSchema: z.object({ Resource: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.Resource),
  }),
  defineTool({
    name: "TagResource2018_11_05",
    description: "Adds tags to a CloudFront resource.",
    method: "POST",
    path: "/2018-11-05/tagging#Operation=Tag&Resource",
    inputSchema: z.object({ Resource: resourceArnSchema, Tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input.Resource, input.Tags),
  }),
  defineTool({
    name: "UntagResource2018_11_05",
    description: "Removes tags from a CloudFront resource.",
    method: "POST",
    path: "/2018-11-05/tagging#Operation=Untag&Resource",
    inputSchema: z.object({ Resource: resourceArnSchema, TagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.Resource, input.TagKeys.Items),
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
