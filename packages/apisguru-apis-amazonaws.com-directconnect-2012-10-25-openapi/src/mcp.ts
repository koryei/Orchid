/**
 * Semantic MCP server for AWS Direct Connect (2012-10-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DirectConnectClient,
  SERVICE_TARGET_PREFIX,
  type AcceptDirectConnectGatewayAssociationProposalRequest,
  type AllocateConnectionOnInterconnectRequest,
  type AllocateHostedConnectionRequest,
  type AllocatePrivateVirtualInterfaceRequest,
  type AllocatePublicVirtualInterfaceRequest,
  type AllocateTransitVirtualInterfaceRequest,
  type AssociateConnectionWithLagRequest,
  type AssociateHostedConnectionRequest,
  type AssociateMacSecKeyRequest,
  type AssociateVirtualInterfaceRequest,
  type ConfirmConnectionRequest,
  type ConfirmCustomerAgreementRequest,
  type ConfirmPrivateVirtualInterfaceRequest,
  type ConfirmPublicVirtualInterfaceRequest,
  type ConfirmTransitVirtualInterfaceRequest,
  type CreateBGPPeerRequest,
  type CreateConnectionRequest,
  type CreateDirectConnectGatewayAssociationProposalRequest,
  type CreateDirectConnectGatewayAssociationRequest,
  type CreateDirectConnectGatewayRequest,
  type CreateInterconnectRequest,
  type CreateLagRequest,
  type CreatePrivateVirtualInterfaceRequest,
  type CreatePublicVirtualInterfaceRequest,
  type CreateTransitVirtualInterfaceRequest,
  type DeleteBGPPeerRequest,
  type DeleteConnectionRequest,
  type DeleteDirectConnectGatewayAssociationProposalRequest,
  type DeleteDirectConnectGatewayAssociationRequest,
  type DeleteDirectConnectGatewayRequest,
  type DeleteInterconnectRequest,
  type DeleteLagRequest,
  type DeleteVirtualInterfaceRequest,
  type DescribeConnectionLoaRequest,
  type DescribeConnectionsOnInterconnectRequest,
  type DescribeConnectionsRequest,
  type DescribeDirectConnectGatewayAssociationProposalsRequest,
  type DescribeDirectConnectGatewayAssociationsRequest,
  type DescribeDirectConnectGatewayAttachmentsRequest,
  type DescribeDirectConnectGatewaysRequest,
  type DescribeHostedConnectionsRequest,
  type DescribeInterconnectLoaRequest,
  type DescribeInterconnectsRequest,
  type DescribeLagsRequest,
  type DescribeLoaRequest,
  type DescribeRouterConfigurationRequest,
  type DescribeTagsRequest,
  type DescribeVirtualInterfacesRequest,
  type DisassociateConnectionFromLagRequest,
  type DisassociateMacSecKeyRequest,
  type JsonObject,
  type ListVirtualInterfaceTestHistoryRequest,
  type StartBgpFailoverTestRequest,
  type StopBgpFailoverTestRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateConnectionRequest,
  type UpdateDirectConnectGatewayAssociationRequest,
  type UpdateDirectConnectGatewayRequest,
  type UpdateLagRequest,
  type UpdateVirtualInterfaceAttributesRequest,
} from "./client";
import { assertBoundedInput, sanitizePayload } from "./guard";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DirectConnectClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DirectConnectClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DirectConnectClient) => Promise<unknown>;
}

let sharedClient: DirectConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DirectConnectClient {
  if (sharedClient === null) {
    sharedClient = new DirectConnectClient();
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
    handler: (input: unknown, client?: DirectConnectClient): Promise<unknown> => {
      assertBoundedInput(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(sanitizePayload(parsed), active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const connectionIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a connection (dxcon-xxxx), interconnect (dxcon-xxxx) or LAG (dxlag-xxxx).");
const virtualInterfaceIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a virtual interface (dxvif-xxxx).");
const directConnectGatewayIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a Direct Connect gateway (a UUID).");
const directConnectGatewayAssociationIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a Direct Connect gateway association (a UUID).");
const proposalIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a Direct Connect gateway association proposal.");
const virtualGatewayIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of a virtual private gateway (vgw-xxxx).");
const lagIdSchema = z.string().min(1).max(1024).describe("ID of a LAG (dxlag-xxxx).");
const interconnectIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("ID of an interconnect (dxcon-xxxx).");
const ownerAccountSchema = z
  .string()
  .min(1)
  .max(12)
  .describe("ID of the Amazon Web Services account that owns the resource.");
const bandwidthSchema = z
  .string()
  .min(1)
  .describe("Bandwidth of the connection, for example 50Mbps, 1Gbps or 10Gbps.");
const nameSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Human readable name of the resource; a-z, 0-9 and hyphen (-) only.");
const locationSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Location code of a Direct Connect location, for example EqSE2.");
const vlanSchema = z.number().int().min(1).max(4094).describe("VLAN identifier of the connection.");
const asnSchema = z
  .number()
  .int()
  .min(1)
  .max(2147483647)
  .describe("Autonomous system number for BGP configuration.");
const longAsnSchema = z
  .number()
  .int()
  .min(0)
  .max(4294967294)
  .describe("64-bit capable autonomous system number for the Amazon side of the connection.");
const addressFamilySchema = z
  .enum(["ipv4", "ipv6"])
  .describe("Address family of the BGP peer.");
const amazonAddressSchema = z
  .string()
  .min(1)
  .describe("IP address assigned to the Amazon interface.");
const customerAddressSchema = z
  .string()
  .min(1)
  .describe("IP address assigned to the customer interface.");
const authKeySchema = z
  .string()
  .min(6)
  .max(80)
  .describe("BGP authentication key; 6 to 80 characters.");
const mtuSchema = z.number().int().min(1500).max(9001).describe("Maximum transmission unit in bytes.");
const nextTokenSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Opaque pagination token returned by a previous call.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return; values above 100 return 100.");
const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag key.");
const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag value.");
const tagSchema = z.object({ key: tagKeySchema, value: tagValueSchema.optional() }).describe("A key-value tag.");
const tagListSchema = z.array(tagSchema).min(1).max(50).describe("One or more tags applied to a resource.");
const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of a Direct Connect resource.");
const routeFilterPrefixSchema = z
  .object({ cidr: z.string().min(1).optional().describe("CIDR block of the advertised route.") })
  .describe("A route filter prefix advertised through BGP.");
const routeFilterPrefixListSchema = z
  .array(routeFilterPrefixSchema)
  .min(1)
  .max(100)
  .describe("Amazon VPC prefixes advertised to the Direct Connect gateway.");
const loaContentTypeSchema = z
  .enum(["application/pdf"])
  .describe("Media type of the LOA-CFA document; only application/pdf is supported.");
const providerNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the service provider establishing connectivity on your behalf.");

const tagsField = tagListSchema.optional().describe("Tags to associate with the new resource.");

const newBGPPeerSchema = z
  .object({
    asn: asnSchema.optional(),
    authKey: authKeySchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
  })
  .describe("Information about a new BGP peer.");

const macSecKeyAssociationFields = {
  secretARN: z
    .string()
    .min(1)
    .max(2000)
    .optional()
    .describe("ARN of the MACsec secret key to associate."),
  ckn: z
    .string()
    .length(64)
    .optional()
    .describe("MACsec Connection Key Name; 64 hexadecimal characters."),
  cak: z
    .string()
    .length(64)
    .optional()
    .describe("MACsec Connectivity Association Key; 64 hexadecimal characters."),
};

const newPrivateVirtualInterfaceAllocationSchema = z
  .object({
    virtualInterfaceName: nameSchema,
    vlan: vlanSchema,
    asn: asnSchema,
    mtu: mtuSchema.optional(),
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    tags: tagListSchema.optional(),
  })
  .describe("Information about a private virtual interface to be provisioned on a connection.");

const newPublicVirtualInterfaceAllocationSchema = z
  .object({
    virtualInterfaceName: nameSchema,
    vlan: vlanSchema,
    asn: asnSchema,
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    routeFilterPrefixes: routeFilterPrefixListSchema.optional(),
    tags: tagListSchema.optional(),
  })
  .describe("Information about a public virtual interface to be provisioned on a connection.");

const newTransitVirtualInterfaceAllocationSchema = z
  .object({
    virtualInterfaceName: nameSchema.optional(),
    vlan: vlanSchema.optional(),
    asn: asnSchema.optional(),
    mtu: mtuSchema.optional(),
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    tags: tagListSchema.optional(),
  })
  .describe("Information about a transit virtual interface to be provisioned on a connection.");

const newPrivateVirtualInterfaceSchema = z
  .object({
    virtualInterfaceName: nameSchema,
    vlan: vlanSchema,
    asn: asnSchema,
    mtu: mtuSchema.optional(),
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    virtualGatewayId: virtualGatewayIdSchema.optional(),
    directConnectGatewayId: directConnectGatewayIdSchema.optional(),
    tags: tagListSchema.optional(),
    enableSiteLink: z.boolean().optional().describe("Whether to enable SiteLink."),
  })
  .describe("Information about a private virtual interface.");

const newPublicVirtualInterfaceSchema = z
  .object({
    virtualInterfaceName: nameSchema,
    vlan: vlanSchema,
    asn: asnSchema,
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    routeFilterPrefixes: routeFilterPrefixListSchema.optional(),
    tags: tagListSchema.optional(),
  })
  .describe("Information about a public virtual interface.");

const newTransitVirtualInterfaceSchema = z
  .object({
    virtualInterfaceName: nameSchema.optional(),
    vlan: vlanSchema.optional(),
    asn: asnSchema.optional(),
    mtu: mtuSchema.optional(),
    authKey: authKeySchema.optional(),
    amazonAddress: amazonAddressSchema.optional(),
    customerAddress: customerAddressSchema.optional(),
    addressFamily: addressFamilySchema.optional(),
    directConnectGatewayId: directConnectGatewayIdSchema.optional(),
    tags: tagListSchema.optional(),
    enableSiteLink: z.boolean().optional().describe("Whether to enable SiteLink."),
  })
  .describe("Information about a transit virtual interface.");

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptDirectConnectGatewayAssociationProposal",
    description:
      "Accepts a proposal request to attach a virtual private gateway or transit gateway to a Direct Connect gateway.",
    method: "POST",
    path: targetPath("AcceptDirectConnectGatewayAssociationProposal"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema,
      proposalId: proposalIdSchema,
      associatedGatewayOwnerAccount: ownerAccountSchema,
      overrideAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
    }),
    handler: (input, client) =>
      client.acceptDirectConnectGatewayAssociationProposal(
        input as AcceptDirectConnectGatewayAssociationProposalRequest
      ),
  }),
  defineTool({
    name: "AllocateConnectionOnInterconnect",
    description:
      "Deprecated. Creates a hosted connection on an interconnect, allocating a VLAN and bandwidth.",
    method: "POST",
    path: targetPath("AllocateConnectionOnInterconnect"),
    inputSchema: z.object({
      bandwidth: bandwidthSchema,
      connectionName: nameSchema,
      ownerAccount: ownerAccountSchema,
      interconnectId: interconnectIdSchema,
      vlan: vlanSchema,
    }),
    handler: (input, client) =>
      client.allocateConnectionOnInterconnect(input as AllocateConnectionOnInterconnectRequest),
  }),
  defineTool({
    name: "AllocateHostedConnection",
    description:
      "Creates a hosted connection on the specified interconnect or LAG of interconnects.",
    method: "POST",
    path: targetPath("AllocateHostedConnection"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      ownerAccount: ownerAccountSchema,
      bandwidth: bandwidthSchema,
      connectionName: nameSchema,
      vlan: vlanSchema,
      tags: tagsField,
    }),
    handler: (input, client) =>
      client.allocateHostedConnection(input as AllocateHostedConnectionRequest),
  }),
  defineTool({
    name: "AllocatePrivateVirtualInterface",
    description: "Provisions a private virtual interface to be owned by the specified account.",
    method: "POST",
    path: targetPath("AllocatePrivateVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      ownerAccount: ownerAccountSchema,
      newPrivateVirtualInterfaceAllocation: newPrivateVirtualInterfaceAllocationSchema,
    }),
    handler: (input, client) =>
      client.allocatePrivateVirtualInterface(input as AllocatePrivateVirtualInterfaceRequest),
  }),
  defineTool({
    name: "AllocatePublicVirtualInterface",
    description: "Provisions a public virtual interface to be owned by the specified account.",
    method: "POST",
    path: targetPath("AllocatePublicVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      ownerAccount: ownerAccountSchema,
      newPublicVirtualInterfaceAllocation: newPublicVirtualInterfaceAllocationSchema,
    }),
    handler: (input, client) =>
      client.allocatePublicVirtualInterface(input as AllocatePublicVirtualInterfaceRequest),
  }),
  defineTool({
    name: "AllocateTransitVirtualInterface",
    description: "Provisions a transit virtual interface to be owned by the specified account.",
    method: "POST",
    path: targetPath("AllocateTransitVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      ownerAccount: ownerAccountSchema,
      newTransitVirtualInterfaceAllocation: newTransitVirtualInterfaceAllocationSchema,
    }),
    handler: (input, client) =>
      client.allocateTransitVirtualInterface(input as AllocateTransitVirtualInterfaceRequest),
  }),
  defineTool({
    name: "AssociateConnectionWithLag",
    description: "Associates an existing connection with a link aggregation group (LAG).",
    method: "POST",
    path: targetPath("AssociateConnectionWithLag"),
    inputSchema: z.object({ connectionId: connectionIdSchema, lagId: lagIdSchema }),
    handler: (input, client) =>
      client.associateConnectionWithLag(input as AssociateConnectionWithLagRequest),
  }),
  defineTool({
    name: "AssociateHostedConnection",
    description:
      "Associates a hosted connection and its virtual interfaces with a LAG or interconnect.",
    method: "POST",
    path: targetPath("AssociateHostedConnection"),
    inputSchema: z.object({
      connectionId: connectionIdSchema.describe("ID of the hosted connection."),
      parentConnectionId: connectionIdSchema.describe("ID of the interconnect or the LAG."),
    }),
    handler: (input, client) =>
      client.associateHostedConnection(input as AssociateHostedConnectionRequest),
  }),
  defineTool({
    name: "AssociateMacSecKey",
    description:
      "Associates a MACsec CKN/CAK pair or secret key with a dedicated connection or LAG.",
    method: "POST",
    path: targetPath("AssociateMacSecKey"),
    inputSchema: z.object({ connectionId: connectionIdSchema, ...macSecKeyAssociationFields }),
    handler: (input, client) => client.associateMacSecKey(input as AssociateMacSecKeyRequest),
  }),
  defineTool({
    name: "AssociateVirtualInterface",
    description: "Associates a virtual interface with a specified LAG or connection.",
    method: "POST",
    path: targetPath("AssociateVirtualInterface"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      connectionId: connectionIdSchema.describe("ID of the LAG or connection."),
    }),
    handler: (input, client) =>
      client.associateVirtualInterface(input as AssociateVirtualInterfaceRequest),
  }),
  defineTool({
    name: "ConfirmConnection",
    description: "Confirms the creation of the specified hosted connection on an interconnect.",
    method: "POST",
    path: targetPath("ConfirmConnection"),
    inputSchema: z.object({ connectionId: connectionIdSchema.describe("ID of the hosted connection.") }),
    handler: (input, client) => client.confirmConnection(input as ConfirmConnectionRequest),
  }),
  defineTool({
    name: "ConfirmCustomerAgreement",
    description:
      "Confirms the terms of agreement when creating the connection or link aggregation group.",
    method: "POST",
    path: targetPath("ConfirmCustomerAgreement"),
    inputSchema: z.object({
      agreementName: z.string().min(1).max(100).optional().describe("Name of the customer agreement."),
    }),
    handler: (input, client) =>
      client.confirmCustomerAgreement(input as ConfirmCustomerAgreementRequest),
  }),
  defineTool({
    name: "ConfirmPrivateVirtualInterface",
    description: "Accepts ownership of a private virtual interface created by another account.",
    method: "POST",
    path: targetPath("ConfirmPrivateVirtualInterface"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      virtualGatewayId: virtualGatewayIdSchema.optional(),
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.confirmPrivateVirtualInterface(input as ConfirmPrivateVirtualInterfaceRequest),
  }),
  defineTool({
    name: "ConfirmPublicVirtualInterface",
    description: "Accepts ownership of a public virtual interface created by another account.",
    method: "POST",
    path: targetPath("ConfirmPublicVirtualInterface"),
    inputSchema: z.object({ virtualInterfaceId: virtualInterfaceIdSchema }),
    handler: (input, client) =>
      client.confirmPublicVirtualInterface(input as ConfirmPublicVirtualInterfaceRequest),
  }),
  defineTool({
    name: "ConfirmTransitVirtualInterface",
    description: "Accepts ownership of a transit virtual interface created by another account.",
    method: "POST",
    path: targetPath("ConfirmTransitVirtualInterface"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      directConnectGatewayId: directConnectGatewayIdSchema,
    }),
    handler: (input, client) =>
      client.confirmTransitVirtualInterface(input as ConfirmTransitVirtualInterfaceRequest),
  }),
  defineTool({
    name: "CreateBGPPeer",
    description: "Creates a BGP peer on the specified virtual interface.",
    method: "POST",
    path: targetPath("CreateBGPPeer"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema.optional(),
      newBGPPeer: newBGPPeerSchema.optional(),
    }),
    handler: (input, client) => client.createBGPPeer(input as CreateBGPPeerRequest),
  }),
  defineTool({
    name: "CreateConnection",
    description: "Creates a connection between a customer network and a Direct Connect location.",
    method: "POST",
    path: targetPath("CreateConnection"),
    inputSchema: z.object({
      location: locationSchema,
      bandwidth: bandwidthSchema,
      connectionName: nameSchema,
      lagId: lagIdSchema.optional(),
      tags: tagsField,
      providerName: providerNameSchema.optional(),
      requestMACSec: z.boolean().optional().describe("Whether the connection should support MACsec."),
    }),
    handler: (input, client) => client.createConnection(input as CreateConnectionRequest),
  }),
  defineTool({
    name: "CreateDirectConnectGateway",
    description: "Creates a Direct Connect gateway that connects virtual interfaces and gateways.",
    method: "POST",
    path: targetPath("CreateDirectConnectGateway"),
    inputSchema: z.object({
      directConnectGatewayName: nameSchema.describe("Name of the Direct Connect gateway."),
      amazonSideAsn: longAsnSchema.optional(),
    }),
    handler: (input, client) =>
      client.createDirectConnectGateway(input as CreateDirectConnectGatewayRequest),
  }),
  defineTool({
    name: "CreateDirectConnectGatewayAssociation",
    description: "Creates an association between a Direct Connect gateway and a virtual private gateway.",
    method: "POST",
    path: targetPath("CreateDirectConnectGatewayAssociation"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema,
      gatewayId: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("ID of the virtual private gateway or transit gateway."),
      addAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
      virtualGatewayId: virtualGatewayIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.createDirectConnectGatewayAssociation(
        input as CreateDirectConnectGatewayAssociationRequest
      ),
  }),
  defineTool({
    name: "CreateDirectConnectGatewayAssociationProposal",
    description:
      "Creates a proposal to associate a virtual private gateway or transit gateway with a Direct Connect gateway.",
    method: "POST",
    path: targetPath("CreateDirectConnectGatewayAssociationProposal"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema,
      directConnectGatewayOwnerAccount: ownerAccountSchema,
      gatewayId: z
        .string()
        .min(1)
        .max(1024)
        .describe("ID of the virtual private gateway or transit gateway."),
      addAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
      removeAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createDirectConnectGatewayAssociationProposal(
        input as CreateDirectConnectGatewayAssociationProposalRequest
      ),
  }),
  defineTool({
    name: "CreateInterconnect",
    description: "Creates an interconnect between a partner network and a Direct Connect location.",
    method: "POST",
    path: targetPath("CreateInterconnect"),
    inputSchema: z.object({
      interconnectName: nameSchema,
      bandwidth: bandwidthSchema,
      location: locationSchema,
      lagId: lagIdSchema.optional(),
      tags: tagsField,
      providerName: providerNameSchema.optional(),
    }),
    handler: (input, client) => client.createInterconnect(input as CreateInterconnectRequest),
  }),
  defineTool({
    name: "CreateLag",
    description: "Creates a link aggregation group (LAG) of bundled dedicated connections.",
    method: "POST",
    path: targetPath("CreateLag"),
    inputSchema: z.object({
      numberOfConnections: z
        .number()
        .int()
        .min(1)
        .max(10)
        .describe("Number of physical dedicated connections initially bundled by the LAG."),
      location: locationSchema,
      connectionsBandwidth: bandwidthSchema,
      lagName: nameSchema,
      connectionId: connectionIdSchema.optional(),
      tags: tagsField,
      childConnectionTags: tagListSchema.optional(),
      providerName: providerNameSchema.optional(),
      requestMACSec: z.boolean().optional().describe("Whether the connection will support MACsec."),
    }),
    handler: (input, client) => client.createLag(input as CreateLagRequest),
  }),
  defineTool({
    name: "CreatePrivateVirtualInterface",
    description: "Creates a private virtual interface.",
    method: "POST",
    path: targetPath("CreatePrivateVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      newPrivateVirtualInterface: newPrivateVirtualInterfaceSchema,
    }),
    handler: (input, client) =>
      client.createPrivateVirtualInterface(input as CreatePrivateVirtualInterfaceRequest),
  }),
  defineTool({
    name: "CreatePublicVirtualInterface",
    description: "Creates a public virtual interface.",
    method: "POST",
    path: targetPath("CreatePublicVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      newPublicVirtualInterface: newPublicVirtualInterfaceSchema,
    }),
    handler: (input, client) =>
      client.createPublicVirtualInterface(input as CreatePublicVirtualInterfaceRequest),
  }),
  defineTool({
    name: "CreateTransitVirtualInterface",
    description: "Creates a transit virtual interface for connecting transit gateways.",
    method: "POST",
    path: targetPath("CreateTransitVirtualInterface"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      newTransitVirtualInterface: newTransitVirtualInterfaceSchema,
    }),
    handler: (input, client) =>
      client.createTransitVirtualInterface(input as CreateTransitVirtualInterfaceRequest),
  }),
  defineTool({
    name: "DeleteBGPPeer",
    description: "Deletes the specified BGP peer on the specified virtual interface.",
    method: "POST",
    path: targetPath("DeleteBGPPeer"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema.optional(),
      asn: asnSchema.optional(),
      customerAddress: customerAddressSchema.optional(),
      bgpPeerId: z.string().min(1).max(1024).optional().describe("ID of the BGP peer."),
    }),
    handler: (input, client) => client.deleteBGPPeer(input as DeleteBGPPeerRequest),
  }),
  defineTool({
    name: "DeleteConnection",
    description: "Deletes the specified connection.",
    method: "POST",
    path: targetPath("DeleteConnection"),
    inputSchema: z.object({ connectionId: connectionIdSchema }),
    handler: (input, client) => client.deleteConnection(input as DeleteConnectionRequest),
  }),
  defineTool({
    name: "DeleteDirectConnectGateway",
    description: "Deletes the specified Direct Connect gateway.",
    method: "POST",
    path: targetPath("DeleteDirectConnectGateway"),
    inputSchema: z.object({ directConnectGatewayId: directConnectGatewayIdSchema }),
    handler: (input, client) =>
      client.deleteDirectConnectGateway(input as DeleteDirectConnectGatewayRequest),
  }),
  defineTool({
    name: "DeleteDirectConnectGatewayAssociation",
    description: "Deletes the association between the specified Direct Connect gateway and gateway.",
    method: "POST",
    path: targetPath("DeleteDirectConnectGatewayAssociation"),
    inputSchema: z.object({
      associationId: directConnectGatewayAssociationIdSchema.optional(),
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
      virtualGatewayId: virtualGatewayIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteDirectConnectGatewayAssociation(
        input as DeleteDirectConnectGatewayAssociationRequest
      ),
  }),
  defineTool({
    name: "DeleteDirectConnectGatewayAssociationProposal",
    description:
      "Deletes the association proposal request between a Direct Connect gateway and a gateway.",
    method: "POST",
    path: targetPath("DeleteDirectConnectGatewayAssociationProposal"),
    inputSchema: z.object({ proposalId: proposalIdSchema }),
    handler: (input, client) =>
      client.deleteDirectConnectGatewayAssociationProposal(
        input as DeleteDirectConnectGatewayAssociationProposalRequest
      ),
  }),
  defineTool({
    name: "DeleteInterconnect",
    description: "Deletes the specified interconnect.",
    method: "POST",
    path: targetPath("DeleteInterconnect"),
    inputSchema: z.object({ interconnectId: interconnectIdSchema }),
    handler: (input, client) => client.deleteInterconnect(input as DeleteInterconnectRequest),
  }),
  defineTool({
    name: "DeleteLag",
    description: "Deletes the specified link aggregation group (LAG).",
    method: "POST",
    path: targetPath("DeleteLag"),
    inputSchema: z.object({ lagId: lagIdSchema }),
    handler: (input, client) => client.deleteLag(input as DeleteLagRequest),
  }),
  defineTool({
    name: "DeleteVirtualInterface",
    description: "Deletes a virtual interface.",
    method: "POST",
    path: targetPath("DeleteVirtualInterface"),
    inputSchema: z.object({ virtualInterfaceId: virtualInterfaceIdSchema }),
    handler: (input, client) =>
      client.deleteVirtualInterface(input as DeleteVirtualInterfaceRequest),
  }),
];

MCP_TOOLS.push(
  defineTool({
    name: "DescribeConnectionLoa",
    description: "Deprecated. Gets the LOA-CFA for a connection; use DescribeLoa instead.",
    method: "POST",
    path: targetPath("DescribeConnectionLoa"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      providerName: providerNameSchema.optional(),
      loaContentType: loaContentTypeSchema.optional(),
    }),
    handler: (input, client) => client.describeConnectionLoa(input as DescribeConnectionLoaRequest),
  }),
  defineTool({
    name: "DescribeConnections",
    description: "Displays the specified connection or all connections in the current region.",
    method: "POST",
    path: targetPath("DescribeConnections"),
    inputSchema: z.object({ connectionId: connectionIdSchema.optional() }),
    handler: (input, client) => client.describeConnections(input as DescribeConnectionsRequest),
  }),
  defineTool({
    name: "DescribeConnectionsOnInterconnect",
    description:
      "Deprecated. Lists the connections provisioned on the specified interconnect; use DescribeHostedConnections.",
    method: "POST",
    path: targetPath("DescribeConnectionsOnInterconnect"),
    inputSchema: z.object({ interconnectId: interconnectIdSchema }),
    handler: (input, client) =>
      client.describeConnectionsOnInterconnect(input as DescribeConnectionsOnInterconnectRequest),
  }),
  defineTool({
    name: "DescribeCustomerMetadata",
    description:
      "Lists customer agreements with their signed status and whether the customer is a partner.",
    method: "POST",
    path: targetPath("DescribeCustomerMetadata"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.describeCustomerMetadata(),
  }),
  defineTool({
    name: "DescribeDirectConnectGatewayAssociationProposals",
    description: "Describes one or more association proposals for a Direct Connect gateway.",
    method: "POST",
    path: targetPath("DescribeDirectConnectGatewayAssociationProposals"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
      proposalId: proposalIdSchema.optional(),
      associatedGatewayId: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("ID of the associated gateway."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDirectConnectGatewayAssociationProposals(
        input as DescribeDirectConnectGatewayAssociationProposalsRequest
      ),
  }),
  defineTool({
    name: "DescribeDirectConnectGatewayAssociations",
    description:
      "Lists the associations between Direct Connect gateways and virtual private or transit gateways.",
    method: "POST",
    path: targetPath("DescribeDirectConnectGatewayAssociations"),
    inputSchema: z.object({
      associationId: directConnectGatewayAssociationIdSchema.optional(),
      associatedGatewayId: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("ID of the associated gateway."),
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      virtualGatewayId: virtualGatewayIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDirectConnectGatewayAssociations(
        input as DescribeDirectConnectGatewayAssociationsRequest
      ),
  }),
  defineTool({
    name: "DescribeDirectConnectGatewayAttachments",
    description:
      "Lists the attachments between Direct Connect gateways and virtual interfaces.",
    method: "POST",
    path: targetPath("DescribeDirectConnectGatewayAttachments"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
      virtualInterfaceId: virtualInterfaceIdSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDirectConnectGatewayAttachments(
        input as DescribeDirectConnectGatewayAttachmentsRequest
      ),
  }),
  defineTool({
    name: "DescribeDirectConnectGateways",
    description: "Lists all Direct Connect gateways or only the specified one.",
    method: "POST",
    path: targetPath("DescribeDirectConnectGateways"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDirectConnectGateways(input as DescribeDirectConnectGatewaysRequest),
  }),
  defineTool({
    name: "DescribeHostedConnections",
    description: "Lists the hosted connections provisioned on an interconnect or LAG.",
    method: "POST",
    path: targetPath("DescribeHostedConnections"),
    inputSchema: z.object({
      connectionId: connectionIdSchema.describe("ID of the interconnect or LAG."),
    }),
    handler: (input, client) =>
      client.describeHostedConnections(input as DescribeHostedConnectionsRequest),
  }),
  defineTool({
    name: "DescribeInterconnectLoa",
    description: "Deprecated. Gets the LOA-CFA for an interconnect; use DescribeLoa instead.",
    method: "POST",
    path: targetPath("DescribeInterconnectLoa"),
    inputSchema: z.object({
      interconnectId: interconnectIdSchema,
      providerName: providerNameSchema.optional(),
      loaContentType: loaContentTypeSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeInterconnectLoa(input as DescribeInterconnectLoaRequest),
  }),
  defineTool({
    name: "DescribeInterconnects",
    description: "Lists the interconnects owned by the account or only the specified one.",
    method: "POST",
    path: targetPath("DescribeInterconnects"),
    inputSchema: z.object({ interconnectId: interconnectIdSchema.optional() }),
    handler: (input, client) => client.describeInterconnects(input as DescribeInterconnectsRequest),
  }),
  defineTool({
    name: "DescribeLags",
    description: "Describes all link aggregation groups or the specified LAG.",
    method: "POST",
    path: targetPath("DescribeLags"),
    inputSchema: z.object({ lagId: lagIdSchema.optional() }),
    handler: (input, client) => client.describeLags(input as DescribeLagsRequest),
  }),
  defineTool({
    name: "DescribeLoa",
    description: "Gets the LOA-CFA for a connection, interconnect, or LAG.",
    method: "POST",
    path: targetPath("DescribeLoa"),
    inputSchema: z.object({
      connectionId: connectionIdSchema.describe("ID of a connection, LAG, or interconnect."),
      providerName: providerNameSchema.optional(),
      loaContentType: loaContentTypeSchema.optional(),
    }),
    handler: (input, client) => client.describeLoa(input as DescribeLoaRequest),
  }),
  defineTool({
    name: "DescribeLocations",
    description: "Lists the Direct Connect locations in the current region.",
    method: "POST",
    path: targetPath("DescribeLocations"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.describeLocations(),
  }),
  defineTool({
    name: "DescribeRouterConfiguration",
    description: "Returns details about the router configuration of a virtual interface.",
    method: "POST",
    path: targetPath("DescribeRouterConfiguration"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      routerTypeIdentifier: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("Vendor, platform and software version, e.g. CiscoSystemsInc-2900SeriesRouters-IOS124."),
    }),
    handler: (input, client) =>
      client.describeRouterConfiguration(input as DescribeRouterConfigurationRequest),
  }),
  defineTool({
    name: "DescribeTags",
    description: "Describes the tags associated with the specified Direct Connect resources.",
    method: "POST",
    path: targetPath("DescribeTags"),
    inputSchema: z.object({
      resourceArns: z.array(resourceArnSchema).min(1).max(200).describe("Resource ARNs to describe."),
    }),
    handler: (input, client) => client.describeTags(input as DescribeTagsRequest),
  }),
  defineTool({
    name: "DescribeVirtualGateways",
    description: "Lists the virtual private gateways owned by the account.",
    method: "POST",
    path: targetPath("DescribeVirtualGateways"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.describeVirtualGateways(),
  }),
  defineTool({
    name: "DescribeVirtualInterfaces",
    description:
      "Displays all virtual interfaces for an account, or those of a connection or interface.",
    method: "POST",
    path: targetPath("DescribeVirtualInterfaces"),
    inputSchema: z.object({
      connectionId: connectionIdSchema.optional(),
      virtualInterfaceId: virtualInterfaceIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeVirtualInterfaces(input as DescribeVirtualInterfacesRequest),
  }),
  defineTool({
    name: "DisassociateConnectionFromLag",
    description: "Disassociates a connection from a link aggregation group (LAG).",
    method: "POST",
    path: targetPath("DisassociateConnectionFromLag"),
    inputSchema: z.object({ connectionId: connectionIdSchema, lagId: lagIdSchema }),
    handler: (input, client) =>
      client.disassociateConnectionFromLag(input as DisassociateConnectionFromLagRequest),
  }),
  defineTool({
    name: "DisassociateMacSecKey",
    description: "Removes the association between a MACsec key and a dedicated connection.",
    method: "POST",
    path: targetPath("DisassociateMacSecKey"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      secretARN: z.string().min(1).max(2000).describe("ARN of the MACsec secret key."),
    }),
    handler: (input, client) => client.disassociateMacSecKey(input as DisassociateMacSecKeyRequest),
  }),
  defineTool({
    name: "ListVirtualInterfaceTestHistory",
    description: "Lists the virtual interface failover test history.",
    method: "POST",
    path: targetPath("ListVirtualInterfaceTestHistory"),
    inputSchema: z.object({
      testId: z.string().min(1).max(1024).optional().describe("ID of the failover test."),
      virtualInterfaceId: virtualInterfaceIdSchema.optional(),
      bgpPeers: z
        .array(z.string().min(1))
        .optional()
        .describe("BGP peers placed in the DOWN state during the test."),
      status: z.string().min(1).optional().describe("Status of the failover test."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listVirtualInterfaceTestHistory(input as ListVirtualInterfaceTestHistoryRequest),
  }),
  defineTool({
    name: "StartBgpFailoverTest",
    description:
      "Starts a failover test by placing BGP peering sessions of a virtual interface in the DOWN state.",
    method: "POST",
    path: targetPath("StartBgpFailoverTest"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      bgpPeers: z.array(z.string().min(1)).optional().describe("BGP peers to place in DOWN state."),
      testDurationInMinutes: z
        .number()
        .int()
        .min(1)
        .max(4320)
        .optional()
        .describe("Duration of the test in minutes; maximum 4320."),
    }),
    handler: (input, client) => client.startBgpFailoverTest(input as StartBgpFailoverTestRequest),
  }),
  defineTool({
    name: "StopBgpFailoverTest",
    description: "Stops the virtual interface failover test.",
    method: "POST",
    path: targetPath("StopBgpFailoverTest"),
    inputSchema: z.object({ virtualInterfaceId: virtualInterfaceIdSchema }),
    handler: (input, client) => client.stopBgpFailoverTest(input as StopBgpFailoverTestRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tags to the specified Direct Connect resource.",
    method: "POST",
    path: targetPath("TagResource"),
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified Direct Connect resource.",
    method: "POST",
    path: targetPath("UntagResource"),
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z.array(tagKeySchema).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateConnection",
    description:
      "Updates the Direct Connect dedicated connection configuration, such as name or encryption mode.",
    method: "POST",
    path: targetPath("UpdateConnection"),
    inputSchema: z.object({
      connectionId: connectionIdSchema,
      connectionName: nameSchema.optional(),
      encryptionMode: z
        .string()
        .min(1)
        .optional()
        .describe("MACsec encryption mode: no_encrypt, should_encrypt or must_encrypt."),
    }),
    handler: (input, client) => client.updateConnection(input as UpdateConnectionRequest),
  }),
  defineTool({
    name: "UpdateDirectConnectGateway",
    description: "Updates the name of a current Direct Connect gateway.",
    method: "POST",
    path: targetPath("UpdateDirectConnectGateway"),
    inputSchema: z.object({
      directConnectGatewayId: directConnectGatewayIdSchema,
      newDirectConnectGatewayName: nameSchema,
    }),
    handler: (input, client) =>
      client.updateDirectConnectGateway(input as UpdateDirectConnectGatewayRequest),
  }),
  defineTool({
    name: "UpdateDirectConnectGatewayAssociation",
    description:
      "Updates the specified attributes of the Direct Connect gateway association, adding or removing prefixes.",
    method: "POST",
    path: targetPath("UpdateDirectConnectGatewayAssociation"),
    inputSchema: z.object({
      associationId: directConnectGatewayAssociationIdSchema.optional(),
      addAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
      removeAllowedPrefixesToDirectConnectGateway: routeFilterPrefixListSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateDirectConnectGatewayAssociation(
        input as UpdateDirectConnectGatewayAssociationRequest
      ),
  }),
  defineTool({
    name: "UpdateLag",
    description: "Updates the attributes of the specified link aggregation group (LAG).",
    method: "POST",
    path: targetPath("UpdateLag"),
    inputSchema: z.object({
      lagId: lagIdSchema,
      lagName: nameSchema.optional(),
      minimumLinks: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Minimum number of operational connections for the LAG to be operational."),
      encryptionMode: z
        .string()
        .min(1)
        .optional()
        .describe("MACsec encryption mode applied to every connection in the LAG."),
    }),
    handler: (input, client) => client.updateLag(input as UpdateLagRequest),
  }),
  defineTool({
    name: "UpdateVirtualInterfaceAttributes",
    description: "Updates the specified attributes of the specified virtual interface.",
    method: "POST",
    path: targetPath("UpdateVirtualInterfaceAttributes"),
    inputSchema: z.object({
      virtualInterfaceId: virtualInterfaceIdSchema,
      mtu: mtuSchema.optional(),
      enableSiteLink: z.boolean().optional().describe("Whether to enable or disable SiteLink."),
      virtualInterfaceName: nameSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateVirtualInterfaceAttributes(input as UpdateVirtualInterfaceAttributesRequest),
  })
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DirectConnectClient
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
