/**
 * Semantic MCP server for the Amazon Managed Blockchain API (2018-09-24).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  ManagedBlockchainClient,
  type Arn,
  type CreateAccessorInput,
  type CreateMemberInput,
  type CreateNetworkInput,
  type CreateNodeInput,
  type CreateProposalInput,
  type JsonObject,
  type TagMap,
  type TagResourceInput,
  type UpdateMemberInput,
  type UpdateNodeInput,
  type VoteOnProposalInput,
} from "./client";

const resourceIdSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("Unique identifier of a Managed Blockchain resource (1-32 characters).");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:.+:.+:.+:.+:.+/)
  .describe("Amazon Resource Name of the resource.");

const tagMapSchema = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tag map of at most 50 key/value pairs.");

const paginationSchema = {
  maxResults: z.number().int().min(1).describe("Maximum number of results to return.").optional(),
  nextToken: z.string().max(128).describe("Pagination token from a previous response.").optional(),
  MaxResults: z.string().describe("Pagination limit as a string.").optional(),
  NextToken: z.string().describe("Pagination token as a string.").optional(),
};

const memberStatusSchema = z
  .enum([
    "CREATING",
    "AVAILABLE",
    "CREATE_FAILED",
    "UPDATING",
    "DELETING",
    "DELETED",
    "INACCESSIBLE_ENCRYPTION_KEY",
  ])
  .describe("Filter members by status.");

const nodeStatusSchema = z
  .enum([
    "CREATING",
    "AVAILABLE",
    "UNHEALTHY",
    "CREATE_FAILED",
    "UPDATING",
    "DELETING",
    "DELETED",
    "FAILED",
    "INACCESSIBLE_ENCRYPTION_KEY",
  ])
  .describe("Filter nodes by status.");

const networkStatusSchema = z
  .enum(["CREATING", "AVAILABLE", "CREATE_FAILED", "DELETING", "DELETED"])
  .describe("Filter networks by status.");

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("JSON object payload.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ManagedBlockchainClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ManagedBlockchainClient) => Promise<unknown>;
}

let sharedClient: ManagedBlockchainClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ManagedBlockchainClient {
  if (sharedClient === null) {
    sharedClient = new ManagedBlockchainClient();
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
    handler: (input: unknown, client?: ManagedBlockchainClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAccessor",
    description: "Creates a new accessor for token based access to Ethereum nodes.",
    method: "POST",
    path: "/accessors",
    inputSchema: z.object({
      ClientRequestToken: z.string().min(1).max(64).describe("Idempotency token."),
      AccessorType: z.enum(["BILLING_TOKEN"]).describe("Type of the accessor."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createAccessor(input as CreateAccessorInput),
  }),
  defineTool({
    name: "ListAccessors",
    description: "Returns a list of the accessors and their properties.",
    method: "GET",
    path: "/accessors",
    inputSchema: z.object(paginationSchema),
    handler: (input, client) => client.listAccessors(input),
  }),
  defineTool({
    name: "CreateMember",
    description: "Creates a member within a Managed Blockchain network (Hyperledger Fabric).",
    method: "POST",
    path: "/networks/{networkId}/members",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      ClientRequestToken: z.string().min(1).max(64).describe("Idempotency token."),
      InvitationId: resourceIdSchema.describe("Identifier of the invitation to join with."),
      MemberConfiguration: jsonObjectSchema.describe("Member configuration properties."),
    }),
    handler: (input, client) => {
      const { networkId, ...body } = input;
      return client.createMember(networkId, body as CreateMemberInput);
    },
  }),
  defineTool({
    name: "ListMembers",
    description: "Returns a list of the members in a network and their configurations.",
    method: "GET",
    path: "/networks/{networkId}/members",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      name: z.string().describe("Optional member name filter.").optional(),
      status: memberStatusSchema.optional(),
      isOwned: z.boolean().describe("Restrict to members owned by this account.").optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => {
      const { networkId, ...query } = input;
      return client.listMembers(networkId, query);
    },
  }),
  defineTool({
    name: "CreateNetwork",
    description: "Creates a new blockchain network using Amazon Managed Blockchain.",
    method: "POST",
    path: "/networks",
    inputSchema: z.object({
      ClientRequestToken: z.string().min(1).max(64).describe("Idempotency token."),
      Name: z.string().min(1).max(64).describe("Name of the network."),
      Description: z.string().max(128).describe("Optional network description.").optional(),
      Framework: z.enum(["HYPERLEDGER_FABRIC", "ETHEREUM"]).describe("Blockchain framework."),
      FrameworkVersion: z.string().min(1).max(8).describe("Framework version."),
      FrameworkConfiguration: jsonObjectSchema.describe("Framework configuration.").optional(),
      VotingPolicy: jsonObjectSchema.describe("Voting rules for the network."),
      MemberConfiguration: jsonObjectSchema.describe("First member configuration."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createNetwork(input as CreateNetworkInput),
  }),
  defineTool({
    name: "ListNetworks",
    description: "Returns information about the networks the current account participates in.",
    method: "GET",
    path: "/networks",
    inputSchema: z.object({
      name: z.string().describe("Optional network name filter.").optional(),
      framework: z
        .enum(["HYPERLEDGER_FABRIC", "ETHEREUM"])
        .describe("Optional framework filter.")
        .optional(),
      status: networkStatusSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.listNetworks(input),
  }),
  defineTool({
    name: "CreateNode",
    description: "Creates a node on the specified blockchain network.",
    method: "POST",
    path: "/networks/{networkId}/nodes",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      ClientRequestToken: z.string().min(1).max(64).describe("Idempotency token."),
      MemberId: resourceIdSchema.describe("Member owning the node.").optional(),
      NodeConfiguration: jsonObjectSchema.describe("Node configuration properties."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const { networkId, ...body } = input;
      return client.createNode(networkId, body as CreateNodeInput);
    },
  }),
  defineTool({
    name: "ListNodes",
    description: "Returns information about the nodes within a network.",
    method: "GET",
    path: "/networks/{networkId}/nodes",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      memberId: resourceIdSchema.describe("Member owning the nodes.").optional(),
      status: nodeStatusSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => {
      const { networkId, ...query } = input;
      return client.listNodes(networkId, query);
    },
  }),
  defineTool({
    name: "CreateProposal",
    description: "Creates a proposal for a change to the network that members vote on.",
    method: "POST",
    path: "/networks/{networkId}/proposals",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      ClientRequestToken: z.string().min(1).max(64).describe("Idempotency token."),
      MemberId: resourceIdSchema.describe("Member creating the proposal."),
      Actions: jsonObjectSchema.describe("Actions to carry out if approved."),
      Description: z.string().max(128).describe("Optional proposal description.").optional(),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const { networkId, ...body } = input;
      return client.createProposal(networkId, body as CreateProposalInput);
    },
  }),
  defineTool({
    name: "ListProposals",
    description: "Returns a list of proposals for the network.",
    method: "GET",
    path: "/networks/{networkId}/proposals",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      ...paginationSchema,
    }),
    handler: (input, client) => {
      const { networkId, ...query } = input;
      return client.listProposals(networkId, query);
    },
  }),
  defineTool({
    name: "DeleteAccessor",
    description: "Deletes an accessor owned by the current account.",
    method: "DELETE",
    path: "/accessors/{AccessorId}",
    inputSchema: z.object({
      AccessorId: resourceIdSchema.describe("Identifier of the accessor."),
    }),
    handler: (input, client) => client.deleteAccessor(input.AccessorId),
  }),
  defineTool({
    name: "GetAccessor",
    description: "Returns detailed information about an accessor.",
    method: "GET",
    path: "/accessors/{AccessorId}",
    inputSchema: z.object({
      AccessorId: resourceIdSchema.describe("Identifier of the accessor."),
    }),
    handler: (input, client) => client.getAccessor(input.AccessorId),
  }),
  defineTool({
    name: "DeleteMember",
    description: "Deletes a member and all associated resources from the network.",
    method: "DELETE",
    path: "/networks/{networkId}/members/{memberId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      memberId: resourceIdSchema.describe("Identifier of the member."),
    }),
    handler: (input, client) => client.deleteMember(input.networkId, input.memberId),
  }),
  defineTool({
    name: "GetMember",
    description: "Returns detailed information about a member.",
    method: "GET",
    path: "/networks/{networkId}/members/{memberId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      memberId: resourceIdSchema.describe("Identifier of the member."),
    }),
    handler: (input, client) => client.getMember(input.networkId, input.memberId),
  }),
  defineTool({
    name: "UpdateMember",
    description: "Updates a member configuration with new parameters.",
    method: "PATCH",
    path: "/networks/{networkId}/members/{memberId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      memberId: resourceIdSchema.describe("Identifier of the member."),
      LogPublishingConfiguration: jsonObjectSchema
        .describe("Log publishing configuration.")
        .optional(),
    }),
    handler: (input, client) => {
      const { networkId, memberId, ...body } = input;
      return client.updateMember(networkId, memberId, body as UpdateMemberInput);
    },
  }),
  defineTool({
    name: "DeleteNode",
    description: "Deletes a node owned by the current account.",
    method: "DELETE",
    path: "/networks/{networkId}/nodes/{nodeId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      nodeId: resourceIdSchema.describe("Identifier of the node."),
      memberId: resourceIdSchema.describe("Member owning the node.").optional(),
    }),
    handler: (input, client) =>
      client.deleteNode(input.networkId, input.nodeId, { memberId: input.memberId }),
  }),
  defineTool({
    name: "GetNode",
    description: "Returns detailed information about a node.",
    method: "GET",
    path: "/networks/{networkId}/nodes/{nodeId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      nodeId: resourceIdSchema.describe("Identifier of the node."),
      memberId: resourceIdSchema.describe("Member owning the node.").optional(),
    }),
    handler: (input, client) =>
      client.getNode(input.networkId, input.nodeId, { memberId: input.memberId }),
  }),
  defineTool({
    name: "UpdateNode",
    description: "Updates a node configuration with new parameters.",
    method: "PATCH",
    path: "/networks/{networkId}/nodes/{nodeId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      nodeId: resourceIdSchema.describe("Identifier of the node."),
      MemberId: resourceIdSchema.describe("Member owning the node.").optional(),
      LogPublishingConfiguration: jsonObjectSchema
        .describe("Log publishing configuration.")
        .optional(),
    }),
    handler: (input, client) => {
      const { networkId, nodeId, ...body } = input;
      return client.updateNode(networkId, nodeId, body as UpdateNodeInput);
    },
  }),
  defineTool({
    name: "GetNetwork",
    description: "Returns detailed information about a network.",
    method: "GET",
    path: "/networks/{networkId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
    }),
    handler: (input, client) => client.getNetwork(input.networkId),
  }),
  defineTool({
    name: "GetProposal",
    description: "Returns detailed information about a proposal.",
    method: "GET",
    path: "/networks/{networkId}/proposals/{proposalId}",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      proposalId: resourceIdSchema.describe("Identifier of the proposal."),
    }),
    handler: (input, client) => client.getProposal(input.networkId, input.proposalId),
  }),
  defineTool({
    name: "ListInvitations",
    description: "Returns a list of all invitations for the current account.",
    method: "GET",
    path: "/invitations",
    inputSchema: z.object(paginationSchema),
    handler: (input, client) => client.listInvitations(input),
  }),
  defineTool({
    name: "ListProposalVotes",
    description: "Returns the list of votes for a specified proposal.",
    method: "GET",
    path: "/networks/{networkId}/proposals/{proposalId}/votes",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      proposalId: resourceIdSchema.describe("Identifier of the proposal."),
      ...paginationSchema,
    }),
    handler: (input, client) => {
      const { networkId, proposalId, ...query } = input;
      return client.listProposalVotes(networkId, proposalId, query);
    },
  }),
  defineTool({
    name: "VoteOnProposal",
    description: "Casts a vote for a proposal on behalf of a member.",
    method: "POST",
    path: "/networks/{networkId}/proposals/{proposalId}/votes",
    inputSchema: z.object({
      networkId: resourceIdSchema.describe("Identifier of the network."),
      proposalId: resourceIdSchema.describe("Identifier of the proposal."),
      VoterMemberId: resourceIdSchema.describe("Member casting the vote."),
      Vote: z.enum(["YES", "NO"]).describe("Value of the vote."),
    }),
    handler: (input, client) => {
      const { networkId, proposalId, ...body } = input;
      return client.voteOnProposal(networkId, proposalId, body as VoteOnProposalInput);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns a list of tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema,
    }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn as Arn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or overwrites the specified tags for a resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema,
      Tags: tagMapSchema,
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn as Arn, { Tags: input.Tags as TagMap } as TagResourceInput),
  }),
  defineTool({
    name: "RejectInvitation",
    description: "Rejects an invitation to join a network.",
    method: "DELETE",
    path: "/invitations/{invitationId}",
    inputSchema: z.object({
      invitationId: resourceIdSchema.describe("Identifier of the invitation."),
    }),
    handler: (input, client) => client.rejectInvitation(input.invitationId),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from the resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).describe("Tag keys to remove."),
    }),
    handler: (input, client) =>
      client.untagResource(input.resourceArn as Arn, { tagKeys: input.tagKeys }),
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
  client?: ManagedBlockchainClient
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
