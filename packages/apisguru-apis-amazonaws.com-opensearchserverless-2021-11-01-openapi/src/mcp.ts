/**
 * Semantic MCP server for the Amazon OpenSearch Service Serverless API
 * (aoss, 2021-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { OpenSearchServerlessClient, type JsonObject } from "./client";

const target = (op: string): string => `/#X-Amz-Target=OpenSearchServerless.${op}`;

const collectionIdSchema = z
  .string()
  .regex(/^[a-z0-9]{3,40}$/)
  .describe("The collection identifier, 3-40 lowercase alphanumeric characters.");
const collectionNameSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]+$/)
  .min(3)
  .max(32)
  .describe("The collection name, 3-32 characters starting with a lowercase letter.");
const policyNameSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]+$/)
  .min(3)
  .max(32)
  .describe("The policy name, 3-32 characters starting with a lowercase letter.");
const policyVersionSchema = z
  .string()
  .min(20)
  .max(36)
  .describe("The base64 policy or configuration version returned by a previous read.");
const policyDocumentSchema = z
  .string()
  .min(1)
  .max(20480)
  .describe("The JSON policy document serialized as a string.");
const descriptionSchema = z
  .string()
  .max(1000)
  .describe("A human readable description, at most 1000 characters.");
const clientTokenSchema = z
  .string()
  .min(1)
  .max(512)
  .describe("Unique, case-sensitive idempotency token making retries safe.");
const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The Amazon Resource Name of an OpenSearch Serverless resource.");
const securityConfigIdSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("The security configuration identifier, e.g. saml/123456789123/OKTADev.");
const vpcEndpointIdSchema = z
  .string()
  .regex(/^vpce-[0-9a-z]*$/)
  .describe("The interface VPC endpoint identifier, e.g. vpce-0123456789abcdef0.");
const vpcIdSchema = z
  .string()
  .regex(/^vpc-[0-9a-z]*$/)
  .describe("The VPC identifier, e.g. vpc-0123456789abcdef0.");
const securityGroupIdsSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(5)
  .describe("One to five security group identifiers.");
const subnetIdsSchema = z
  .array(z.string().min(1).max(32))
  .min(1)
  .max(6)
  .describe("One to six subnet identifiers.");
const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("The tag key."),
    value: z.string().max(256).describe("The tag value."),
  })
  .describe("A key/value tag pair.");
const tagsSchema = z.array(tagSchema).max(50).describe("Up to 50 key/value tags.");
const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .max(50)
  .describe("The tag keys to remove from the resource.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return, 1-100.")
  .optional();
const nextTokenSchema = z
  .string()
  .describe("Pagination token returned by a previous truncated list response.")
  .optional();
const accessPolicyTypeSchema = z.literal("data").describe("The access policy type.");
const securityPolicyTypeSchema = z
  .enum(["encryption", "network"])
  .describe("The security policy type.");
const securityConfigTypeSchema = z.literal("saml").describe("The security configuration type.");
const collectionStatusSchema = z
  .enum(["CREATING", "DELETING", "ACTIVE", "FAILED"])
  .describe("The collection status.");
const collectionTypeSchema = z
  .enum(["SEARCH", "TIMESERIES", "VECTORSEARCH"])
  .describe("The collection type.");
const vpcEndpointStatusSchema = z
  .enum(["PENDING", "DELETING", "ACTIVE", "FAILED"])
  .describe("The VPC endpoint status.");
const samlOptionsSchema = z
  .object({
    metadata: z.string().min(1).max(51200).describe("The XML IdP metadata document."),
    groupAttribute: z.string().min(1).max(2048).describe("The SAML group attribute.").optional(),
    userAttribute: z.string().min(1).max(2048).describe("The SAML user attribute.").optional(),
    sessionTimeout: z
      .number()
      .int()
      .min(5)
      .max(720)
      .describe("The session timeout in minutes, 5-720.")
      .optional(),
  })
  .describe("SAML options for a security configuration.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: OpenSearchServerlessClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OpenSearchServerlessClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: OpenSearchServerlessClient) => Promise<unknown>;
}

let sharedClient: OpenSearchServerlessClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OpenSearchServerlessClient {
  if (sharedClient === null) {
    sharedClient = new OpenSearchServerlessClient();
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
    handler: (input: unknown, client?: OpenSearchServerlessClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

function asBody(input: Record<string, unknown>): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      body[key] = value;
    }
  }
  return body;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchGetCollection",
    description: "Returns attributes for one or more collections, including their endpoints.",
    method: "POST",
    path: target("BatchGetCollection"),
    inputSchema: z.object({
      ids: z.array(collectionIdSchema).min(1).max(100).describe("Collection IDs to fetch.").optional(),
      names: z.array(collectionNameSchema).min(1).max(100).describe("Collection names to fetch.").optional(),
    }),
    handler: (input, client) => client.batchGetCollection(asBody(input)),
  }),
  defineTool({
    name: "BatchGetVpcEndpoint",
    description: "Returns attributes for one or more VPC endpoints in the current account.",
    method: "POST",
    path: target("BatchGetVpcEndpoint"),
    inputSchema: z.object({
      ids: z.array(vpcEndpointIdSchema).min(1).describe("VPC endpoint identifiers to fetch."),
    }),
    handler: (input, client) => client.batchGetVpcEndpoint({ ids: input.ids }),
  }),
  defineTool({
    name: "CreateAccessPolicy",
    description: "Creates a data access policy for OpenSearch Serverless collections.",
    method: "POST",
    path: target("CreateAccessPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      policy: policyDocumentSchema,
      type: accessPolicyTypeSchema,
      description: descriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createAccessPolicy({
        name: input.name,
        policy: input.policy,
        type: input.type,
        ...asBody({ description: input.description, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "CreateCollection",
    description: "Creates a new OpenSearch Serverless collection.",
    method: "POST",
    path: target("CreateCollection"),
    inputSchema: z.object({
      name: collectionNameSchema,
      type: collectionTypeSchema.optional(),
      description: z.string().max(1000).describe("A description of the collection.").optional(),
      tags: tagsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createCollection({
        name: input.name,
        ...asBody({ type: input.type, description: input.description, tags: input.tags, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "CreateSecurityConfig",
    description: "Specifies a security configuration, such as SAML authentication, for OpenSearch Serverless.",
    method: "POST",
    path: target("CreateSecurityConfig"),
    inputSchema: z.object({
      name: policyNameSchema,
      type: securityConfigTypeSchema,
      description: descriptionSchema.optional(),
      samlOptions: samlOptionsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createSecurityConfig({
        name: input.name,
        type: input.type,
        ...asBody({ description: input.description, samlOptions: input.samlOptions, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "CreateSecurityPolicy",
    description: "Creates an encryption or network security policy for OpenSearch Serverless collections.",
    method: "POST",
    path: target("CreateSecurityPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      policy: policyDocumentSchema,
      type: securityPolicyTypeSchema,
      description: descriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createSecurityPolicy({
        name: input.name,
        policy: input.policy,
        type: input.type,
        ...asBody({ description: input.description, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "CreateVpcEndpoint",
    description: "Creates an OpenSearch Serverless-managed interface VPC endpoint.",
    method: "POST",
    path: target("CreateVpcEndpoint"),
    inputSchema: z.object({
      name: collectionNameSchema,
      subnetIds: subnetIdsSchema,
      vpcId: vpcIdSchema,
      securityGroupIds: securityGroupIdsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.createVpcEndpoint({
        name: input.name,
        subnetIds: input.subnetIds,
        vpcId: input.vpcId,
        ...asBody({ securityGroupIds: input.securityGroupIds, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "DeleteAccessPolicy",
    description: "Deletes an OpenSearch Serverless access policy.",
    method: "POST",
    path: target("DeleteAccessPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      type: accessPolicyTypeSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteAccessPolicy({
        name: input.name,
        type: input.type,
        ...asBody({ clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "DeleteCollection",
    description: "Deletes an OpenSearch Serverless collection.",
    method: "POST",
    path: target("DeleteCollection"),
    inputSchema: z.object({ id: collectionIdSchema, clientToken: clientTokenSchema.optional() }),
    handler: (input, client) =>
      client.deleteCollection({ id: input.id, ...asBody({ clientToken: input.clientToken }) }),
  }),
  defineTool({
    name: "DeleteSecurityConfig",
    description: "Deletes a security configuration for OpenSearch Serverless.",
    method: "POST",
    path: target("DeleteSecurityConfig"),
    inputSchema: z.object({
      id: securityConfigIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteSecurityConfig({ id: input.id, ...asBody({ clientToken: input.clientToken }) }),
  }),
  defineTool({
    name: "DeleteSecurityPolicy",
    description: "Deletes an OpenSearch Serverless security policy.",
    method: "POST",
    path: target("DeleteSecurityPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      type: securityPolicyTypeSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteSecurityPolicy({
        name: input.name,
        type: input.type,
        ...asBody({ clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "DeleteVpcEndpoint",
    description: "Deletes an OpenSearch Serverless-managed interface endpoint.",
    method: "POST",
    path: target("DeleteVpcEndpoint"),
    inputSchema: z.object({ id: vpcEndpointIdSchema, clientToken: clientTokenSchema.optional() }),
    handler: (input, client) =>
      client.deleteVpcEndpoint({ id: input.id, ...asBody({ clientToken: input.clientToken }) }),
  }),
  defineTool({
    name: "GetAccessPolicy",
    description: "Returns an OpenSearch Serverless access policy.",
    method: "POST",
    path: target("GetAccessPolicy"),
    inputSchema: z.object({ name: policyNameSchema, type: accessPolicyTypeSchema }),
    handler: (input, client) => client.getAccessPolicy({ name: input.name, type: input.type }),
  }),
  defineTool({
    name: "GetAccountSettings",
    description: "Returns account-level settings related to OpenSearch Serverless.",
    method: "POST",
    path: target("GetAccountSettings"),
    inputSchema: z.object({}),
    handler: (_input, client) => client.getAccountSettings(),
  }),
  defineTool({
    name: "GetPoliciesStats",
    description: "Returns statistics about access policies, security configurations and security policies.",
    method: "POST",
    path: target("GetPoliciesStats"),
    inputSchema: z.object({}),
    handler: (_input, client) => client.getPoliciesStats(),
  }),
  defineTool({
    name: "GetSecurityConfig",
    description: "Returns information about an OpenSearch Serverless security configuration.",
    method: "POST",
    path: target("GetSecurityConfig"),
    inputSchema: z.object({ id: securityConfigIdSchema }),
    handler: (input, client) => client.getSecurityConfig({ id: input.id }),
  }),
  defineTool({
    name: "GetSecurityPolicy",
    description: "Returns information about a configured OpenSearch Serverless security policy.",
    method: "POST",
    path: target("GetSecurityPolicy"),
    inputSchema: z.object({ name: policyNameSchema, type: securityPolicyTypeSchema }),
    handler: (input, client) => client.getSecurityPolicy({ name: input.name, type: input.type }),
  }),
  defineTool({
    name: "ListAccessPolicies",
    description: "Returns information about a list of OpenSearch Serverless access policies.",
    method: "POST",
    path: target("ListAccessPolicies"),
    inputSchema: z.object({
      type: accessPolicyTypeSchema,
      resource: z
        .array(z.string())
        .min(1)
        .max(1000)
        .describe("Resource filters (collections or indexes) the policies apply to.")
        .optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) =>
      client.listAccessPolicies(
        { type: input.type, ...asBody({ resource: input.resource }) },
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "ListCollections",
    description: "Lists all OpenSearch Serverless collections in the account.",
    method: "POST",
    path: target("ListCollections"),
    inputSchema: z.object({
      collectionFilters: z
        .object({ name: collectionNameSchema.optional(), status: collectionStatusSchema.optional() })
        .describe("Filter collections by name and/or status.")
        .optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) =>
      client.listCollections(
        asBody({ collectionFilters: input.collectionFilters }),
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "ListSecurityConfigs",
    description: "Returns information about configured OpenSearch Serverless security configurations.",
    method: "POST",
    path: target("ListSecurityConfigs"),
    inputSchema: z.object({
      type: securityConfigTypeSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) =>
      client.listSecurityConfigs({ type: input.type }, { maxResults: input.maxResults, nextToken: input.nextToken }),
  }),
  defineTool({
    name: "ListSecurityPolicies",
    description: "Returns information about configured OpenSearch Serverless security policies.",
    method: "POST",
    path: target("ListSecurityPolicies"),
    inputSchema: z.object({
      type: securityPolicyTypeSchema,
      resource: z
        .array(z.string())
        .min(1)
        .max(1000)
        .describe("Resource filters (collections or indexes) the policies apply to.")
        .optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) =>
      client.listSecurityPolicies(
        { type: input.type, ...asBody({ resource: input.resource }) },
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags for an OpenSearch Serverless resource.",
    method: "POST",
    path: target("ListTagsForResource"),
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource({ resourceArn: input.resourceArn }),
  }),
  defineTool({
    name: "ListVpcEndpoints",
    description: "Returns the OpenSearch Serverless-managed interface VPC endpoints in the account.",
    method: "POST",
    path: target("ListVpcEndpoints"),
    inputSchema: z.object({
      vpcEndpointFilters: z
        .object({ status: vpcEndpointStatusSchema.optional() })
        .describe("Filter VPC endpoints by status.")
        .optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) =>
      client.listVpcEndpoints(
        asBody({ vpcEndpointFilters: input.vpcEndpointFilters }),
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates tags with an OpenSearch Serverless resource.",
    method: "POST",
    path: target("TagResource"),
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: tagsSchema,
    }),
    handler: (input, client) =>
      client.tagResource({ resourceArn: input.resourceArn, tags: input.tags }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a tag or set of tags from an OpenSearch Serverless resource.",
    method: "POST",
    path: target("UntagResource"),
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: tagKeysSchema,
    }),
    handler: (input, client) =>
      client.untagResource({ resourceArn: input.resourceArn, tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "UpdateAccessPolicy",
    description: "Updates an OpenSearch Serverless access policy.",
    method: "POST",
    path: target("UpdateAccessPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      policyVersion: policyVersionSchema,
      type: accessPolicyTypeSchema,
      policy: policyDocumentSchema.optional(),
      description: descriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateAccessPolicy({
        name: input.name,
        policyVersion: input.policyVersion,
        type: input.type,
        ...asBody({ policy: input.policy, description: input.description, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "UpdateAccountSettings",
    description: "Updates the OpenSearch Serverless capacity limits for the current account.",
    method: "POST",
    path: target("UpdateAccountSettings"),
    inputSchema: z.object({
      capacityLimits: z
        .object({
          maxIndexingCapacityInOCU: z.number().int().min(2).describe("Maximum indexing capacity in OCUs.").optional(),
          maxSearchCapacityInOCU: z.number().int().min(2).describe("Maximum search capacity in OCUs.").optional(),
        })
        .describe("The maximum capacity limits for all collections in the account.")
        .optional(),
    }),
    handler: (input, client) => client.updateAccountSettings(asBody({ capacityLimits: input.capacityLimits })),
  }),
  defineTool({
    name: "UpdateCollection",
    description: "Updates an OpenSearch Serverless collection.",
    method: "POST",
    path: target("UpdateCollection"),
    inputSchema: z.object({
      id: collectionIdSchema,
      description: z.string().max(1000).describe("A description of the collection.").optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateCollection({
        id: input.id,
        ...asBody({ description: input.description, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "UpdateSecurityConfig",
    description: "Updates a security configuration for OpenSearch Serverless.",
    method: "POST",
    path: target("UpdateSecurityConfig"),
    inputSchema: z.object({
      id: securityConfigIdSchema,
      configVersion: policyVersionSchema,
      description: descriptionSchema.optional(),
      samlOptions: samlOptionsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateSecurityConfig({
        id: input.id,
        configVersion: input.configVersion,
        ...asBody({ description: input.description, samlOptions: input.samlOptions, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "UpdateSecurityPolicy",
    description: "Updates an OpenSearch Serverless security policy.",
    method: "POST",
    path: target("UpdateSecurityPolicy"),
    inputSchema: z.object({
      name: policyNameSchema,
      policyVersion: policyVersionSchema,
      type: securityPolicyTypeSchema,
      policy: policyDocumentSchema.optional(),
      description: descriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateSecurityPolicy({
        name: input.name,
        policyVersion: input.policyVersion,
        type: input.type,
        ...asBody({ policy: input.policy, description: input.description, clientToken: input.clientToken }),
      }),
  }),
  defineTool({
    name: "UpdateVpcEndpoint",
    description: "Updates an OpenSearch Serverless-managed interface endpoint.",
    method: "POST",
    path: target("UpdateVpcEndpoint"),
    inputSchema: z.object({
      id: vpcEndpointIdSchema,
      addSecurityGroupIds: securityGroupIdsSchema.optional(),
      addSubnetIds: subnetIdsSchema.optional(),
      removeSecurityGroupIds: securityGroupIdsSchema.optional(),
      removeSubnetIds: subnetIdsSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateVpcEndpoint({
        id: input.id,
        ...asBody({
          addSecurityGroupIds: input.addSecurityGroupIds,
          addSubnetIds: input.addSubnetIds,
          removeSecurityGroupIds: input.removeSecurityGroupIds,
          removeSubnetIds: input.removeSubnetIds,
          clientToken: input.clientToken,
        }),
      }),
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
  client?: OpenSearchServerlessClient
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
