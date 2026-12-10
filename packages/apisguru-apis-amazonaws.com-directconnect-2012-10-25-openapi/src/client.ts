/**
 * Zero-dependency TypeScript SDK for AWS Direct Connect (2012-10-25).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Requests
 * follow the AWS JSON 1.1 protocol: every operation is a POST to the service
 * root with an `X-Amz-Target` header naming the operation and a JSON body.
 */
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Supplies the credential sent as `Authorization` for a request.
 *
 * May perform I/O (for example an OAuth token refresh). Concurrent callers
 * share a single in-flight invocation, so a burst of requests triggers at most
 * one refresh.
 */
export type TokenProvider = () => Promise<string>;

/** Configuration for {@link DirectConnectClient}. */
export interface DirectConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: TokenProvider;
}

/** Error thrown for every non-2xx response. */
export class DirectConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "DirectConnectApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://directconnect.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "OvertureService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

// Scalar aliases mirror the OpenAPI primitive definitions.
export type Region = string;
export type ConnectionId = string;
export type InterconnectId = string;
export type LagId = string;
export type VirtualInterfaceId = string;
export type DirectConnectGatewayId = string;
export type DirectConnectGatewayAssociationId = string;
export type DirectConnectGatewayAssociationProposalId = string;
export type VirtualGatewayId = string;
export type AssociatedGatewayId = string;
export type GatewayIdToAssociate = string;
export type GatewayIdentifier = string;
export type BGPPeerId = string;
export type TestId = string;
export type ResourceArn = string;
export type SecretARN = string;
export type Ckn = string;
export type Cak = string;
export type AgreementName = string;
export type OwnerAccount = string;
export type Bandwidth = string;
export type ConnectionName = string;
export type InterconnectName = string;
export type LagName = string;
export type DirectConnectGatewayName = string;
export type VirtualInterfaceName = string;
export type VLAN = number;
export type ASN = number;
export type LongAsn = number;
export type LocationCode = string;
export type LocationName = string;
export type ProviderName = string;
export type PartnerName = string;
export type BGPAuthKey = string;
export type AmazonAddress = string;
export type CustomerAddress = string;
export type CIDR = string;
export type MTU = number;
export type Count = number;
export type MaxResultSetSize = number;
export type PaginationToken = string;
export type BooleanFlag = boolean;
export type EnableSiteLink = boolean;
export type RequestMACSec = boolean;
export type JumboFrameCapable = boolean;
export type MacSecCapable = boolean;
export type PortSpeed = string;
export type TestDuration = number;
export type Status = string;
export type State = string;
export type StartOnDate = string;
export type StateChangeError = string;
export type StartTime = string;
export type EndTime = string;
export type FailureTestHistoryStatus = string;
export type Vendor = string;
export type Platform = string;
export type Software = string;
export type XsltTemplateName = string;
export type XsltTemplateNameForMacSec = string;
export type RouterTypeIdentifier = string;
export type RouterConfig = string;
export type LoaContent = string;
export type VirtualGatewayState = string;
export type VirtualInterfaceType = string;
export type VirtualInterfaceRegion = string;
export type VirtualGatewayRegion = string;
export type TagKey = string;
export type TagValue = string;

// Enumerated aliases mirror the OpenAPI string enums.
export type AddressFamily = "ipv4" | "ipv6";
export type GatewayType = "virtualPrivateGateway" | "transitGateway";
export type ConnectionState =
  | "ordering"
  | "requested"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "rejected"
  | "unknown";
export type VirtualInterfaceState =
  | "confirming"
  | "verifying"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "rejected"
  | "unknown";
export type InterconnectState =
  | "requested"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "unknown";
export type LagState =
  | "requested"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "unknown";
export type BGPPeerState = "verifying" | "pending" | "available" | "deleting" | "deleted";
export type BGPStatus = "up" | "down" | "unknown";
export type HasLogicalRedundancy = "unknown" | "yes" | "no";
export type DirectConnectGatewayState = "pending" | "available" | "deleting" | "deleted";
export type DirectConnectGatewayAssociationState =
  | "associating"
  | "associated"
  | "disassociating"
  | "disassociated"
  | "updating";
export type DirectConnectGatewayAssociationProposalState = "requested" | "accepted" | "deleted";
export type DirectConnectGatewayAttachmentState = "attaching" | "attached" | "detaching" | "detached";
export type DirectConnectGatewayAttachmentType =
  | "TransitVirtualInterface"
  | "PrivateVirtualInterface";
export type LoaContentType = "application/pdf";
export type NniPartnerType = "v1" | "v2" | "nonPartner";

// Shared payload shapes.
export interface Tag {
  key: string;
  value?: string;
}
export type TagList = Tag[];

export interface RouteFilterPrefix {
  cidr?: CIDR;
}
export type RouteFilterPrefixList = RouteFilterPrefix[];

export interface MacSecKey {
  secretARN?: SecretARN;
  ckn?: Ckn;
  state?: State;
  startOn?: StartOnDate;
}
export type MacSecKeyList = MacSecKey[];

export interface BGPPeer {
  bgpPeerId?: BGPPeerId;
  asn?: ASN;
  authKey?: BGPAuthKey;
  addressFamily?: AddressFamily;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  bgpPeerState?: BGPPeerState;
  bgpStatus?: BGPStatus;
  awsDeviceV2?: string;
  awsLogicalDeviceId?: string;
}
export type BGPPeerList = BGPPeer[];
export type BGPPeerIdList = BGPPeerId[];

export interface NewBGPPeer {
  asn?: ASN;
  authKey?: BGPAuthKey;
  addressFamily?: AddressFamily;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
}

export interface Connection {
  ownerAccount?: OwnerAccount;
  connectionId?: ConnectionId;
  connectionName?: ConnectionName;
  connectionState?: ConnectionState;
  region?: Region;
  location?: LocationCode;
  bandwidth?: Bandwidth;
  vlan?: VLAN;
  partnerName?: PartnerName;
  loaIssueTime?: string;
  lagId?: LagId;
  awsDevice?: string;
  jumboFrameCapable?: JumboFrameCapable;
  awsDeviceV2?: string;
  awsLogicalDeviceId?: string;
  hasLogicalRedundancy?: HasLogicalRedundancy;
  tags?: TagList;
  providerName?: ProviderName;
  macSecCapable?: MacSecCapable;
  portEncryptionStatus?: string;
  encryptionMode?: string;
  macSecKeys?: MacSecKeyList;
}
export type ConnectionList = Connection[];

export interface Interconnect {
  interconnectId?: InterconnectId;
  interconnectName?: InterconnectName;
  interconnectState?: InterconnectState;
  region?: Region;
  location?: LocationCode;
  bandwidth?: Bandwidth;
  loaIssueTime?: string;
  lagId?: LagId;
  awsDevice?: string;
  jumboFrameCapable?: JumboFrameCapable;
  awsDeviceV2?: string;
  awsLogicalDeviceId?: string;
  hasLogicalRedundancy?: HasLogicalRedundancy;
  tags?: TagList;
  providerName?: ProviderName;
}
export type InterconnectList = Interconnect[];

export interface Lag {
  connectionsBandwidth?: Bandwidth;
  numberOfConnections?: Count;
  lagId?: LagId;
  ownerAccount?: OwnerAccount;
  lagName?: LagName;
  lagState?: LagState;
  location?: LocationCode;
  region?: Region;
  minimumLinks?: Count;
  awsDevice?: string;
  awsDeviceV2?: string;
  awsLogicalDeviceId?: string;
  connections?: ConnectionList;
  allowsHostedConnections?: BooleanFlag;
  jumboFrameCapable?: JumboFrameCapable;
  hasLogicalRedundancy?: HasLogicalRedundancy;
  tags?: TagList;
  providerName?: ProviderName;
  macSecCapable?: MacSecCapable;
  encryptionMode?: string;
  macSecKeys?: MacSecKeyList;
}
export type LagList = Lag[];

export interface VirtualInterface {
  ownerAccount?: OwnerAccount;
  virtualInterfaceId?: VirtualInterfaceId;
  location?: LocationCode;
  connectionId?: ConnectionId;
  virtualInterfaceType?: VirtualInterfaceType;
  virtualInterfaceName?: VirtualInterfaceName;
  vlan?: VLAN;
  asn?: ASN;
  amazonSideAsn?: LongAsn;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  virtualInterfaceState?: VirtualInterfaceState;
  customerRouterConfig?: RouterConfig;
  mtu?: MTU;
  jumboFrameCapable?: JumboFrameCapable;
  virtualGatewayId?: VirtualGatewayId;
  directConnectGatewayId?: DirectConnectGatewayId;
  routeFilterPrefixes?: RouteFilterPrefixList;
  bgpPeers?: BGPPeerList;
  region?: Region;
  awsDeviceV2?: string;
  awsLogicalDeviceId?: string;
  tags?: TagList;
  siteLinkEnabled?: boolean;
}
export type VirtualInterfaceList = VirtualInterface[];

export interface NewPrivateVirtualInterfaceAllocation {
  virtualInterfaceName: VirtualInterfaceName;
  vlan: VLAN;
  asn: ASN;
  mtu?: MTU;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  addressFamily?: AddressFamily;
  customerAddress?: CustomerAddress;
  tags?: TagList;
}

export interface NewPublicVirtualInterfaceAllocation {
  virtualInterfaceName: VirtualInterfaceName;
  vlan: VLAN;
  asn: ASN;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  routeFilterPrefixes?: RouteFilterPrefixList;
  tags?: TagList;
}

export interface NewTransitVirtualInterfaceAllocation {
  virtualInterfaceName?: VirtualInterfaceName;
  vlan?: VLAN;
  asn?: ASN;
  mtu?: MTU;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  tags?: TagList;
}

export interface NewPrivateVirtualInterface {
  virtualInterfaceName: VirtualInterfaceName;
  vlan: VLAN;
  asn: ASN;
  mtu?: MTU;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  virtualGatewayId?: VirtualGatewayId;
  directConnectGatewayId?: DirectConnectGatewayId;
  tags?: TagList;
  enableSiteLink?: EnableSiteLink;
}

export interface NewPublicVirtualInterface {
  virtualInterfaceName: VirtualInterfaceName;
  vlan: VLAN;
  asn: ASN;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  routeFilterPrefixes?: RouteFilterPrefixList;
  tags?: TagList;
}

export interface NewTransitVirtualInterface {
  virtualInterfaceName?: VirtualInterfaceName;
  vlan?: VLAN;
  asn?: ASN;
  mtu?: MTU;
  authKey?: BGPAuthKey;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
  addressFamily?: AddressFamily;
  directConnectGatewayId?: DirectConnectGatewayId;
  tags?: TagList;
  enableSiteLink?: EnableSiteLink;
}

export interface AssociatedGateway {
  id?: GatewayIdentifier;
  type?: GatewayType;
  ownerAccount?: OwnerAccount;
  region?: Region;
}

export interface DirectConnectGateway {
  directConnectGatewayId?: DirectConnectGatewayId;
  directConnectGatewayName?: DirectConnectGatewayName;
  amazonSideAsn?: LongAsn;
  ownerAccount?: OwnerAccount;
  directConnectGatewayState?: DirectConnectGatewayState;
  stateChangeError?: StateChangeError;
}
export type DirectConnectGatewayList = DirectConnectGateway[];

export interface DirectConnectGatewayAssociation {
  directConnectGatewayId?: DirectConnectGatewayId;
  directConnectGatewayOwnerAccount?: OwnerAccount;
  associationState?: DirectConnectGatewayAssociationState;
  stateChangeError?: StateChangeError;
  associatedGateway?: AssociatedGateway;
  associationId?: DirectConnectGatewayAssociationId;
  allowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  virtualGatewayId?: VirtualGatewayId;
  virtualGatewayRegion?: VirtualGatewayRegion;
  virtualGatewayOwnerAccount?: OwnerAccount;
}
export type DirectConnectGatewayAssociationList = DirectConnectGatewayAssociation[];

export interface DirectConnectGatewayAssociationProposal {
  proposalId?: DirectConnectGatewayAssociationProposalId;
  directConnectGatewayId?: DirectConnectGatewayId;
  directConnectGatewayOwnerAccount?: OwnerAccount;
  proposalState?: DirectConnectGatewayAssociationProposalState;
  associatedGateway?: AssociatedGateway;
  existingAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  requestedAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
}
export type DirectConnectGatewayAssociationProposalList = DirectConnectGatewayAssociationProposal[];

export interface DirectConnectGatewayAttachment {
  directConnectGatewayId?: DirectConnectGatewayId;
  virtualInterfaceId?: VirtualInterfaceId;
  virtualInterfaceRegion?: VirtualInterfaceRegion;
  virtualInterfaceOwnerAccount?: OwnerAccount;
  attachmentState?: DirectConnectGatewayAttachmentState;
  attachmentType?: DirectConnectGatewayAttachmentType;
  stateChangeError?: StateChangeError;
}
export type DirectConnectGatewayAttachmentList = DirectConnectGatewayAttachment[];

export interface Location {
  locationCode?: LocationCode;
  locationName?: LocationName;
  region?: Region;
  availablePortSpeeds?: PortSpeed[];
  availableProviders?: ProviderName[];
  availableMacSecPortSpeeds?: PortSpeed[];
}
export type LocationList = Location[];

export interface RouterType {
  vendor?: Vendor;
  platform?: Platform;
  software?: Software;
  xsltTemplateName?: XsltTemplateName;
  xsltTemplateNameForMacSec?: XsltTemplateNameForMacSec;
  routerTypeIdentifier?: RouterTypeIdentifier;
}

export interface Loa {
  loaContent?: LoaContent;
  loaContentType?: LoaContentType;
}

export interface CustomerAgreement {
  agreementName?: AgreementName;
  status?: Status;
}
export type AgreementList = CustomerAgreement[];

export interface ResourceTag {
  resourceArn?: ResourceArn;
  tags?: TagList;
}
export type ResourceTagList = ResourceTag[];

export interface VirtualGateway {
  virtualGatewayId?: VirtualGatewayId;
  virtualGatewayState?: VirtualGatewayState;
}
export type VirtualGatewayList = VirtualGateway[];

export interface VirtualInterfaceTestHistory {
  testId?: TestId;
  virtualInterfaceId?: VirtualInterfaceId;
  bgpPeers?: BGPPeerIdList;
  status?: FailureTestHistoryStatus;
  ownerAccount?: OwnerAccount;
  testDurationInMinutes?: TestDuration;
  startTime?: StartTime;
  endTime?: EndTime;
}
export type VirtualInterfaceTestHistoryList = VirtualInterfaceTestHistory[];

export interface MacSecKeyListHolder {
  macSecKeys?: MacSecKeyList;
}

/** Empty body returned by operations whose OpenAPI response carries no payload. */
export type EmptyResult = JsonObject;

// Request and response payloads, one pair per OpenAPI operation.
export interface AcceptDirectConnectGatewayAssociationProposalRequest extends JsonObject {
  directConnectGatewayId: DirectConnectGatewayId;
  proposalId: DirectConnectGatewayAssociationProposalId;
  associatedGatewayOwnerAccount: OwnerAccount;
  overrideAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
}
export interface AcceptDirectConnectGatewayAssociationProposalResult extends JsonObject {
  directConnectGatewayAssociation?: DirectConnectGatewayAssociation;
}
export interface AllocateConnectionOnInterconnectRequest extends JsonObject {
  bandwidth: Bandwidth;
  connectionName: ConnectionName;
  ownerAccount: OwnerAccount;
  interconnectId: InterconnectId;
  vlan: VLAN;
}
export interface AllocateHostedConnectionRequest extends JsonObject {
  connectionId: ConnectionId;
  ownerAccount: OwnerAccount;
  bandwidth: Bandwidth;
  connectionName: ConnectionName;
  vlan: VLAN;
  tags?: TagList;
}
export interface AllocatePrivateVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  ownerAccount: OwnerAccount;
  newPrivateVirtualInterfaceAllocation: NewPrivateVirtualInterfaceAllocation;
}
export interface AllocatePublicVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  ownerAccount: OwnerAccount;
  newPublicVirtualInterfaceAllocation: NewPublicVirtualInterfaceAllocation;
}
export interface AllocateTransitVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  ownerAccount: OwnerAccount;
  newTransitVirtualInterfaceAllocation: NewTransitVirtualInterfaceAllocation;
}
export interface AllocateTransitVirtualInterfaceResult extends JsonObject {
  virtualInterface?: VirtualInterface;
}
export interface AssociateConnectionWithLagRequest extends JsonObject {
  connectionId: ConnectionId;
  lagId: LagId;
}
export interface AssociateHostedConnectionRequest extends JsonObject {
  connectionId: ConnectionId;
  parentConnectionId: ConnectionId;
}
export interface AssociateMacSecKeyRequest extends JsonObject {
  connectionId: ConnectionId;
  secretARN?: SecretARN;
  ckn?: Ckn;
  cak?: Cak;
}
export interface AssociateMacSecKeyResponse extends JsonObject {
  connectionId?: ConnectionId;
  macSecKeys?: MacSecKeyList;
}
export interface AssociateVirtualInterfaceRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  connectionId: ConnectionId;
}
export interface ConfirmConnectionRequest extends JsonObject {
  connectionId: ConnectionId;
}
export interface ConfirmConnectionResponse extends JsonObject {
  connectionState?: ConnectionState;
}
export interface ConfirmCustomerAgreementRequest extends JsonObject {
  agreementName?: AgreementName;
}
export interface ConfirmCustomerAgreementResponse extends JsonObject {
  status?: Status;
}
export interface ConfirmPrivateVirtualInterfaceRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  virtualGatewayId?: VirtualGatewayId;
  directConnectGatewayId?: DirectConnectGatewayId;
}
export interface ConfirmPrivateVirtualInterfaceResponse extends JsonObject {
  virtualInterfaceState?: VirtualInterfaceState;
}
export interface ConfirmPublicVirtualInterfaceRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
}
export interface ConfirmPublicVirtualInterfaceResponse extends JsonObject {
  virtualInterfaceState?: VirtualInterfaceState;
}
export interface ConfirmTransitVirtualInterfaceRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  directConnectGatewayId: DirectConnectGatewayId;
}
export interface ConfirmTransitVirtualInterfaceResponse extends JsonObject {
  virtualInterfaceState?: VirtualInterfaceState;
}
export interface CreateBGPPeerRequest extends JsonObject {
  virtualInterfaceId?: VirtualInterfaceId;
  newBGPPeer?: NewBGPPeer;
}
export interface CreateBGPPeerResponse extends JsonObject {
  virtualInterface?: VirtualInterface;
}
export interface CreateConnectionRequest extends JsonObject {
  location: LocationCode;
  bandwidth: Bandwidth;
  connectionName: ConnectionName;
  lagId?: LagId;
  tags?: TagList;
  providerName?: ProviderName;
  requestMACSec?: RequestMACSec;
}
export interface CreateDirectConnectGatewayRequest extends JsonObject {
  directConnectGatewayName: DirectConnectGatewayName;
  amazonSideAsn?: LongAsn;
}
export interface CreateDirectConnectGatewayResult extends JsonObject {
  directConnectGateway?: DirectConnectGateway;
}
export interface CreateDirectConnectGatewayAssociationRequest extends JsonObject {
  directConnectGatewayId: DirectConnectGatewayId;
  gatewayId?: GatewayIdToAssociate;
  addAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  virtualGatewayId?: VirtualGatewayId;
}
export interface CreateDirectConnectGatewayAssociationResult extends JsonObject {
  directConnectGatewayAssociation?: DirectConnectGatewayAssociation;
}
export interface CreateDirectConnectGatewayAssociationProposalRequest extends JsonObject {
  directConnectGatewayId: DirectConnectGatewayId;
  directConnectGatewayOwnerAccount: OwnerAccount;
  gatewayId: GatewayIdToAssociate;
  addAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  removeAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
}
export interface CreateDirectConnectGatewayAssociationProposalResult extends JsonObject {
  directConnectGatewayAssociationProposal?: DirectConnectGatewayAssociationProposal;
}
export interface CreateInterconnectRequest extends JsonObject {
  interconnectName: InterconnectName;
  bandwidth: Bandwidth;
  location: LocationCode;
  lagId?: LagId;
  tags?: TagList;
  providerName?: ProviderName;
}
export interface CreateLagRequest extends JsonObject {
  numberOfConnections: Count;
  location: LocationCode;
  connectionsBandwidth: Bandwidth;
  lagName: LagName;
  connectionId?: ConnectionId;
  tags?: TagList;
  childConnectionTags?: TagList;
  providerName?: ProviderName;
  requestMACSec?: RequestMACSec;
}
export interface CreatePrivateVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  newPrivateVirtualInterface: NewPrivateVirtualInterface;
}
export interface CreatePublicVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  newPublicVirtualInterface: NewPublicVirtualInterface;
}
export interface CreateTransitVirtualInterfaceRequest extends JsonObject {
  connectionId: ConnectionId;
  newTransitVirtualInterface: NewTransitVirtualInterface;
}
export interface CreateTransitVirtualInterfaceResult extends JsonObject {
  virtualInterface?: VirtualInterface;
}
export interface DeleteBGPPeerRequest extends JsonObject {
  virtualInterfaceId?: VirtualInterfaceId;
  asn?: ASN;
  customerAddress?: CustomerAddress;
  bgpPeerId?: BGPPeerId;
}
export interface DeleteBGPPeerResponse extends JsonObject {
  virtualInterface?: VirtualInterface;
}
export interface DeleteConnectionRequest extends JsonObject {
  connectionId: ConnectionId;
}
export interface DeleteDirectConnectGatewayRequest extends JsonObject {
  directConnectGatewayId: DirectConnectGatewayId;
}
export interface DeleteDirectConnectGatewayResult extends JsonObject {
  directConnectGateway?: DirectConnectGateway;
}
export interface DeleteDirectConnectGatewayAssociationRequest extends JsonObject {
  associationId?: DirectConnectGatewayAssociationId;
  directConnectGatewayId?: DirectConnectGatewayId;
  virtualGatewayId?: VirtualGatewayId;
}
export interface DeleteDirectConnectGatewayAssociationResult extends JsonObject {
  directConnectGatewayAssociation?: DirectConnectGatewayAssociation;
}
export interface DeleteDirectConnectGatewayAssociationProposalRequest extends JsonObject {
  proposalId: DirectConnectGatewayAssociationProposalId;
}
export interface DeleteDirectConnectGatewayAssociationProposalResult extends JsonObject {
  directConnectGatewayAssociationProposal?: DirectConnectGatewayAssociationProposal;
}
export interface DeleteInterconnectRequest extends JsonObject {
  interconnectId: InterconnectId;
}
export interface DeleteInterconnectResponse extends JsonObject {
  interconnectState?: InterconnectState;
}
export interface DeleteLagRequest extends JsonObject {
  lagId: LagId;
}
export interface DeleteVirtualInterfaceRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
}
export interface DeleteVirtualInterfaceResponse extends JsonObject {
  virtualInterfaceState?: VirtualInterfaceState;
}
export interface DescribeConnectionLoaRequest extends JsonObject {
  connectionId: ConnectionId;
  providerName?: ProviderName;
  loaContentType?: LoaContentType;
}
export interface DescribeConnectionLoaResponse extends JsonObject {
  loa?: Loa;
}
export interface DescribeConnectionsRequest extends JsonObject {
  connectionId?: ConnectionId;
}
export interface Connections extends JsonObject {
  connections?: ConnectionList;
}
export interface DescribeConnectionsOnInterconnectRequest extends JsonObject {
  interconnectId: InterconnectId;
}
export interface DescribeCustomerMetadataResponse extends JsonObject {
  agreements?: AgreementList;
  nniPartnerType?: NniPartnerType;
}
export interface DescribeDirectConnectGatewayAssociationProposalsRequest extends JsonObject {
  directConnectGatewayId?: DirectConnectGatewayId;
  proposalId?: DirectConnectGatewayAssociationProposalId;
  associatedGatewayId?: AssociatedGatewayId;
  maxResults?: MaxResultSetSize;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewayAssociationProposalsResult extends JsonObject {
  directConnectGatewayAssociationProposals?: DirectConnectGatewayAssociationProposalList;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewayAssociationsRequest extends JsonObject {
  associationId?: DirectConnectGatewayAssociationId;
  associatedGatewayId?: AssociatedGatewayId;
  directConnectGatewayId?: DirectConnectGatewayId;
  maxResults?: MaxResultSetSize;
  nextToken?: PaginationToken;
  virtualGatewayId?: VirtualGatewayId;
}
export interface DescribeDirectConnectGatewayAssociationsResult extends JsonObject {
  directConnectGatewayAssociations?: DirectConnectGatewayAssociationList;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewayAttachmentsRequest extends JsonObject {
  directConnectGatewayId?: DirectConnectGatewayId;
  virtualInterfaceId?: VirtualInterfaceId;
  maxResults?: MaxResultSetSize;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewayAttachmentsResult extends JsonObject {
  directConnectGatewayAttachments?: DirectConnectGatewayAttachmentList;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewaysRequest extends JsonObject {
  directConnectGatewayId?: DirectConnectGatewayId;
  maxResults?: MaxResultSetSize;
  nextToken?: PaginationToken;
}
export interface DescribeDirectConnectGatewaysResult extends JsonObject {
  directConnectGateways?: DirectConnectGatewayList;
  nextToken?: PaginationToken;
}
export interface DescribeHostedConnectionsRequest extends JsonObject {
  connectionId: ConnectionId;
}
export interface DescribeInterconnectLoaRequest extends JsonObject {
  interconnectId: InterconnectId;
  providerName?: ProviderName;
  loaContentType?: LoaContentType;
}
export interface DescribeInterconnectLoaResponse extends JsonObject {
  loa?: Loa;
}
export interface DescribeInterconnectsRequest extends JsonObject {
  interconnectId?: InterconnectId;
}
export interface Interconnects extends JsonObject {
  interconnects?: InterconnectList;
}
export interface DescribeLagsRequest extends JsonObject {
  lagId?: LagId;
}
export interface Lags extends JsonObject {
  lags?: LagList;
}
export interface DescribeLoaRequest extends JsonObject {
  connectionId: ConnectionId;
  providerName?: ProviderName;
  loaContentType?: LoaContentType;
}
export interface DescribeLocationsResult extends JsonObject {
  locations?: LocationList;
}
export interface DescribeRouterConfigurationRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  routerTypeIdentifier?: RouterTypeIdentifier;
}
export interface DescribeRouterConfigurationResponse extends JsonObject {
  customerRouterConfig?: RouterConfig;
  router?: RouterType;
  virtualInterfaceId?: VirtualInterfaceId;
  virtualInterfaceName?: VirtualInterfaceName;
}
export interface DescribeTagsRequest extends JsonObject {
  resourceArns: ResourceArn[];
}
export interface DescribeTagsResponse extends JsonObject {
  resourceTags?: ResourceTagList;
}
export interface DescribeVirtualGatewaysResult extends JsonObject {
  virtualGateways?: VirtualGatewayList;
}
export interface DescribeVirtualInterfacesRequest extends JsonObject {
  connectionId?: ConnectionId;
  virtualInterfaceId?: VirtualInterfaceId;
}
export interface VirtualInterfaces extends JsonObject {
  virtualInterfaces?: VirtualInterfaceList;
}
export interface DisassociateConnectionFromLagRequest extends JsonObject {
  connectionId: ConnectionId;
  lagId: LagId;
}
export interface DisassociateMacSecKeyRequest extends JsonObject {
  connectionId: ConnectionId;
  secretARN: SecretARN;
}
export interface DisassociateMacSecKeyResponse extends JsonObject {
  connectionId?: ConnectionId;
  macSecKeys?: MacSecKeyList;
}
export interface ListVirtualInterfaceTestHistoryRequest extends JsonObject {
  testId?: TestId;
  virtualInterfaceId?: VirtualInterfaceId;
  bgpPeers?: BGPPeerIdList;
  status?: FailureTestHistoryStatus;
  maxResults?: MaxResultSetSize;
  nextToken?: PaginationToken;
}
export interface ListVirtualInterfaceTestHistoryResponse extends JsonObject {
  virtualInterfaceTestHistory?: VirtualInterfaceTestHistoryList;
  nextToken?: PaginationToken;
}
export interface StartBgpFailoverTestRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  bgpPeers?: BGPPeerIdList;
  testDurationInMinutes?: TestDuration;
}
export interface StartBgpFailoverTestResponse extends JsonObject {
  virtualInterfaceTest?: VirtualInterfaceTestHistory;
}
export interface StopBgpFailoverTestRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
}
export interface StopBgpFailoverTestResponse extends JsonObject {
  virtualInterfaceTest?: VirtualInterfaceTestHistory;
}
export interface TagResourceRequest extends JsonObject {
  resourceArn: ResourceArn;
  tags: TagList;
}
export interface TagResourceResponse extends JsonObject {}
export interface UntagResourceRequest extends JsonObject {
  resourceArn: ResourceArn;
  tagKeys: TagKey[];
}
export interface UntagResourceResponse extends JsonObject {}
export interface UpdateConnectionRequest extends JsonObject {
  connectionId: ConnectionId;
  connectionName?: ConnectionName;
  encryptionMode?: string;
}
export interface UpdateDirectConnectGatewayRequest extends JsonObject {
  directConnectGatewayId: DirectConnectGatewayId;
  newDirectConnectGatewayName: DirectConnectGatewayName;
}
export interface UpdateDirectConnectGatewayResponse extends JsonObject {
  directConnectGateway?: DirectConnectGateway;
}
export interface UpdateDirectConnectGatewayAssociationRequest extends JsonObject {
  associationId?: DirectConnectGatewayAssociationId;
  addAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  removeAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
}
export interface UpdateDirectConnectGatewayAssociationResult extends JsonObject {
  directConnectGatewayAssociation?: DirectConnectGatewayAssociation;
}
export interface UpdateLagRequest extends JsonObject {
  lagId: LagId;
  lagName?: LagName;
  minimumLinks?: Count;
  encryptionMode?: string;
}
export interface UpdateVirtualInterfaceAttributesRequest extends JsonObject {
  virtualInterfaceId: VirtualInterfaceId;
  mtu?: MTU;
  enableSiteLink?: EnableSiteLink;
  virtualInterfaceName?: VirtualInterfaceName;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AcceptDirectConnectGatewayAssociationProposal",
  "AllocateConnectionOnInterconnect",
  "AllocateHostedConnection",
  "AllocatePrivateVirtualInterface",
  "AllocatePublicVirtualInterface",
  "AllocateTransitVirtualInterface",
  "AssociateConnectionWithLag",
  "AssociateHostedConnection",
  "AssociateMacSecKey",
  "AssociateVirtualInterface",
  "ConfirmConnection",
  "ConfirmCustomerAgreement",
  "ConfirmPrivateVirtualInterface",
  "ConfirmPublicVirtualInterface",
  "ConfirmTransitVirtualInterface",
  "CreateBGPPeer",
  "CreateConnection",
  "CreateDirectConnectGateway",
  "CreateDirectConnectGatewayAssociation",
  "CreateDirectConnectGatewayAssociationProposal",
  "CreateInterconnect",
  "CreateLag",
  "CreatePrivateVirtualInterface",
  "CreatePublicVirtualInterface",
  "CreateTransitVirtualInterface",
  "DeleteBGPPeer",
  "DeleteConnection",
  "DeleteDirectConnectGateway",
  "DeleteDirectConnectGatewayAssociation",
  "DeleteDirectConnectGatewayAssociationProposal",
  "DeleteInterconnect",
  "DeleteLag",
  "DeleteVirtualInterface",
  "DescribeConnectionLoa",
  "DescribeConnections",
  "DescribeConnectionsOnInterconnect",
  "DescribeCustomerMetadata",
  "DescribeDirectConnectGatewayAssociationProposals",
  "DescribeDirectConnectGatewayAssociations",
  "DescribeDirectConnectGatewayAttachments",
  "DescribeDirectConnectGateways",
  "DescribeHostedConnections",
  "DescribeInterconnectLoa",
  "DescribeInterconnects",
  "DescribeLags",
  "DescribeLoa",
  "DescribeLocations",
  "DescribeRouterConfiguration",
  "DescribeTags",
  "DescribeVirtualGateways",
  "DescribeVirtualInterfaces",
  "DisassociateConnectionFromLag",
  "DisassociateMacSecKey",
  "ListVirtualInterfaceTestHistory",
  "StartBgpFailoverTest",
  "StopBgpFailoverTest",
  "TagResource",
  "UntagResource",
  "UpdateConnection",
  "UpdateDirectConnectGateway",
  "UpdateDirectConnectGatewayAssociation",
  "UpdateLag",
  "UpdateVirtualInterfaceAttributes",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

const MAX_BACKOFF_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True when the signal exists and has fired. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Abortable sleep used between retries so a cancelled request stops at once. */
function sleepOrAbort(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal === undefined) {
    return sleep(ms);
  }
  if (isAborted(signal)) {
    return Promise.reject(new Error("Request aborted during retry backoff"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted during retry backoff"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Seconds from a `Retry-After` header, accepting only delay-seconds values. */
function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) {
    return undefined;
  }
  const trimmed = header.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return undefined;
  }
  const seconds = Number(trimmed);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = parseRetryAfter(retryAfter);
  if (seconds !== undefined) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(baseDelayMs * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Single-flight wrapper around a {@link TokenProvider}.
 *
 * Concurrent callers share one in-flight refresh: a second call while a
 * refresh is running receives the same promise instead of starting another.
 * A rejected refresh clears the slot so the next caller retries cleanly.
 */
export class TokenRefresher {
  private readonly provider: TokenProvider;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private started = 0;

  constructor(provider: TokenProvider) {
    this.provider = provider;
  }

  /** Number of refreshes actually started so far. */
  get refreshes(): number {
    return this.started;
  }

  /** Returns the cached token or awaits the single in-flight refresh. */
  async get(): Promise<string> {
    if (this.cached !== null) {
      return this.cached;
    }
    if (this.inflight === null) {
      this.started += 1;
      this.inflight = this.provider()
        .then((token) => {
          this.cached = token;
          return token;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  /** Drops the cached token so the next caller refreshes again. */
  invalidate(): void {
    this.cached = null;
  }
}

/**
 * Client for AWS Direct Connect.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * refresh) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class DirectConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokens: TokenRefresher | null;

  constructor(config: DirectConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://directconnect.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokens =
      config.tokenProvider === undefined ? null : new TokenRefresher(config.tokenProvider);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(this.operationPath(operationId));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request for ${operationId} aborted`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        if (this.tokens !== null) {
          headers.set("Authorization", await this.tokens.get());
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok && (response.status === 204 || text.trim().length === 0)) {
          return {} as T;
        }
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokens !== null) {
          this.tokens.invalidate();
        }
        if (!isAborted(external) && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleepOrAbort(backoffMs(attempt, 50, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new DirectConnectApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DirectConnectApiError || isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleepOrAbort(backoffMs(attempt, 50, null), external);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Accepts a proposal to attach a virtual private gateway or transit gateway to a Direct Connect gateway. */
  acceptDirectConnectGatewayAssociationProposal(
    body: AcceptDirectConnectGatewayAssociationProposalRequest,
    options?: RequestOptions
  ): Promise<AcceptDirectConnectGatewayAssociationProposalResult> {
    return this.invoke<AcceptDirectConnectGatewayAssociationProposalResult>(
      "AcceptDirectConnectGatewayAssociationProposal",
      body,
      options
    );
  }

  /** Creates a hosted connection on an interconnect. Deprecated in favour of AllocateHostedConnection. */
  allocateConnectionOnInterconnect(
    body: AllocateConnectionOnInterconnectRequest,
    options?: RequestOptions
  ): Promise<Connection> {
    return this.invoke<Connection>("AllocateConnectionOnInterconnect", body, options);
  }

  /** Creates a hosted connection on an interconnect or a LAG of interconnects. */
  allocateHostedConnection(
    body: AllocateHostedConnectionRequest,
    options?: RequestOptions
  ): Promise<Connection> {
    return this.invoke<Connection>("AllocateHostedConnection", body, options);
  }

  /** Provisions a private virtual interface owned by the specified account. */
  allocatePrivateVirtualInterface(
    body: AllocatePrivateVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("AllocatePrivateVirtualInterface", body, options);
  }

  /** Provisions a public virtual interface owned by the specified account. */
  allocatePublicVirtualInterface(
    body: AllocatePublicVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("AllocatePublicVirtualInterface", body, options);
  }

  /** Provisions a transit virtual interface owned by the specified account. */
  allocateTransitVirtualInterface(
    body: AllocateTransitVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<AllocateTransitVirtualInterfaceResult> {
    return this.invoke<AllocateTransitVirtualInterfaceResult>(
      "AllocateTransitVirtualInterface",
      body,
      options
    );
  }

  /** Associates an existing connection with a LAG. */
  associateConnectionWithLag(
    body: AssociateConnectionWithLagRequest,
    options?: RequestOptions
  ): Promise<Connection> {
    return this.invoke<Connection>("AssociateConnectionWithLag", body, options);
  }

  /** Associates a hosted connection and its virtual interfaces with a LAG or interconnect. */
  associateHostedConnection(
    body: AssociateHostedConnectionRequest,
    options?: RequestOptions
  ): Promise<Connection> {
    return this.invoke<Connection>("AssociateHostedConnection", body, options);
  }

  /** Associates a MACsec CKN/CAK pair or secret key with a dedicated connection. */
  associateMacSecKey(
    body: AssociateMacSecKeyRequest,
    options?: RequestOptions
  ): Promise<AssociateMacSecKeyResponse> {
    return this.invoke<AssociateMacSecKeyResponse>("AssociateMacSecKey", body, options);
  }

  /** Associates a virtual interface with a LAG or connection. */
  associateVirtualInterface(
    body: AssociateVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("AssociateVirtualInterface", body, options);
  }

  /** Confirms the creation of a hosted connection on an interconnect. */
  confirmConnection(
    body: ConfirmConnectionRequest,
    options?: RequestOptions
  ): Promise<ConfirmConnectionResponse> {
    return this.invoke<ConfirmConnectionResponse>("ConfirmConnection", body, options);
  }

  /** Confirms the terms of agreement when creating a connection or LAG. */
  confirmCustomerAgreement(
    body: ConfirmCustomerAgreementRequest,
    options?: RequestOptions
  ): Promise<ConfirmCustomerAgreementResponse> {
    return this.invoke<ConfirmCustomerAgreementResponse>("ConfirmCustomerAgreement", body, options);
  }

  /** Accepts ownership of a private virtual interface created by another account. */
  confirmPrivateVirtualInterface(
    body: ConfirmPrivateVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<ConfirmPrivateVirtualInterfaceResponse> {
    return this.invoke<ConfirmPrivateVirtualInterfaceResponse>(
      "ConfirmPrivateVirtualInterface",
      body,
      options
    );
  }

  /** Accepts ownership of a public virtual interface created by another account. */
  confirmPublicVirtualInterface(
    body: ConfirmPublicVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<ConfirmPublicVirtualInterfaceResponse> {
    return this.invoke<ConfirmPublicVirtualInterfaceResponse>(
      "ConfirmPublicVirtualInterface",
      body,
      options
    );
  }

  /** Accepts ownership of a transit virtual interface created by another account. */
  confirmTransitVirtualInterface(
    body: ConfirmTransitVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<ConfirmTransitVirtualInterfaceResponse> {
    return this.invoke<ConfirmTransitVirtualInterfaceResponse>(
      "ConfirmTransitVirtualInterface",
      body,
      options
    );
  }

  /** Creates a BGP peer on the specified virtual interface. */
  createBGPPeer(
    body: CreateBGPPeerRequest,
    options?: RequestOptions
  ): Promise<CreateBGPPeerResponse> {
    return this.invoke<CreateBGPPeerResponse>("CreateBGPPeer", body, options);
  }

  /** Creates a connection between a customer network and a Direct Connect location. */
  createConnection(body: CreateConnectionRequest, options?: RequestOptions): Promise<Connection> {
    return this.invoke<Connection>("CreateConnection", body, options);
  }

  /** Creates a Direct Connect gateway. */
  createDirectConnectGateway(
    body: CreateDirectConnectGatewayRequest,
    options?: RequestOptions
  ): Promise<CreateDirectConnectGatewayResult> {
    return this.invoke<CreateDirectConnectGatewayResult>(
      "CreateDirectConnectGateway",
      body,
      options
    );
  }

  /** Associates a Direct Connect gateway with a virtual private gateway. */
  createDirectConnectGatewayAssociation(
    body: CreateDirectConnectGatewayAssociationRequest,
    options?: RequestOptions
  ): Promise<CreateDirectConnectGatewayAssociationResult> {
    return this.invoke<CreateDirectConnectGatewayAssociationResult>(
      "CreateDirectConnectGatewayAssociation",
      body,
      options
    );
  }

  /** Creates a proposal to associate a gateway with a Direct Connect gateway. */
  createDirectConnectGatewayAssociationProposal(
    body: CreateDirectConnectGatewayAssociationProposalRequest,
    options?: RequestOptions
  ): Promise<CreateDirectConnectGatewayAssociationProposalResult> {
    return this.invoke<CreateDirectConnectGatewayAssociationProposalResult>(
      "CreateDirectConnectGatewayAssociationProposal",
      body,
      options
    );
  }

  /** Creates an interconnect between a partner network and a Direct Connect location. */
  createInterconnect(
    body: CreateInterconnectRequest,
    options?: RequestOptions
  ): Promise<Interconnect> {
    return this.invoke<Interconnect>("CreateInterconnect", body, options);
  }

  /** Creates a link aggregation group (LAG) of bundled dedicated connections. */
  createLag(body: CreateLagRequest, options?: RequestOptions): Promise<Lag> {
    return this.invoke<Lag>("CreateLag", body, options);
  }

  /** Creates a private virtual interface. */
  createPrivateVirtualInterface(
    body: CreatePrivateVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("CreatePrivateVirtualInterface", body, options);
  }

  /** Creates a public virtual interface. */
  createPublicVirtualInterface(
    body: CreatePublicVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("CreatePublicVirtualInterface", body, options);
  }

  /** Creates a transit virtual interface. */
  createTransitVirtualInterface(
    body: CreateTransitVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<CreateTransitVirtualInterfaceResult> {
    return this.invoke<CreateTransitVirtualInterfaceResult>(
      "CreateTransitVirtualInterface",
      body,
      options
    );
  }

  /** Deletes the specified BGP peer from a virtual interface. */
  deleteBGPPeer(
    body: DeleteBGPPeerRequest,
    options?: RequestOptions
  ): Promise<DeleteBGPPeerResponse> {
    return this.invoke<DeleteBGPPeerResponse>("DeleteBGPPeer", body, options);
  }

  /** Deletes the specified connection. */
  deleteConnection(body: DeleteConnectionRequest, options?: RequestOptions): Promise<Connection> {
    return this.invoke<Connection>("DeleteConnection", body, options);
  }

  /** Deletes the specified Direct Connect gateway. */
  deleteDirectConnectGateway(
    body: DeleteDirectConnectGatewayRequest,
    options?: RequestOptions
  ): Promise<DeleteDirectConnectGatewayResult> {
    return this.invoke<DeleteDirectConnectGatewayResult>(
      "DeleteDirectConnectGateway",
      body,
      options
    );
  }

  /** Deletes the association between a Direct Connect gateway and a virtual private gateway. */
  deleteDirectConnectGatewayAssociation(
    body: DeleteDirectConnectGatewayAssociationRequest,
    options?: RequestOptions
  ): Promise<DeleteDirectConnectGatewayAssociationResult> {
    return this.invoke<DeleteDirectConnectGatewayAssociationResult>(
      "DeleteDirectConnectGatewayAssociation",
      body,
      options
    );
  }

  /** Deletes the association proposal between a Direct Connect gateway and a gateway. */
  deleteDirectConnectGatewayAssociationProposal(
    body: DeleteDirectConnectGatewayAssociationProposalRequest,
    options?: RequestOptions
  ): Promise<DeleteDirectConnectGatewayAssociationProposalResult> {
    return this.invoke<DeleteDirectConnectGatewayAssociationProposalResult>(
      "DeleteDirectConnectGatewayAssociationProposal",
      body,
      options
    );
  }

  /** Deletes the specified interconnect. */
  deleteInterconnect(
    body: DeleteInterconnectRequest,
    options?: RequestOptions
  ): Promise<DeleteInterconnectResponse> {
    return this.invoke<DeleteInterconnectResponse>("DeleteInterconnect", body, options);
  }

  /** Deletes the specified LAG. */
  deleteLag(body: DeleteLagRequest, options?: RequestOptions): Promise<Lag> {
    return this.invoke<Lag>("DeleteLag", body, options);
  }

  /** Deletes a virtual interface. */
  deleteVirtualInterface(
    body: DeleteVirtualInterfaceRequest,
    options?: RequestOptions
  ): Promise<DeleteVirtualInterfaceResponse> {
    return this.invoke<DeleteVirtualInterfaceResponse>("DeleteVirtualInterface", body, options);
  }

  /** Gets the LOA-CFA for a connection. Deprecated in favour of DescribeLoa. */
  describeConnectionLoa(
    body: DescribeConnectionLoaRequest,
    options?: RequestOptions
  ): Promise<DescribeConnectionLoaResponse> {
    return this.invoke<DescribeConnectionLoaResponse>("DescribeConnectionLoa", body, options);
  }

  /** Displays the specified connection or all connections in the region. */
  describeConnections(
    body: DescribeConnectionsRequest = {},
    options?: RequestOptions
  ): Promise<Connections> {
    return this.invoke<Connections>("DescribeConnections", body, options);
  }

  /** Lists the connections provisioned on an interconnect. Deprecated in favour of DescribeHostedConnections. */
  describeConnectionsOnInterconnect(
    body: DescribeConnectionsOnInterconnectRequest,
    options?: RequestOptions
  ): Promise<Connections> {
    return this.invoke<Connections>("DescribeConnectionsOnInterconnect", body, options);
  }

  /** Lists customer agreements with their signed status and partner type. */
  describeCustomerMetadata(options?: RequestOptions): Promise<DescribeCustomerMetadataResponse> {
    return this.invoke<DescribeCustomerMetadataResponse>(
      "DescribeCustomerMetadata",
      undefined,
      options
    );
  }

  /** Describes association proposals between a gateway and a Direct Connect gateway. */
  describeDirectConnectGatewayAssociationProposals(
    body: DescribeDirectConnectGatewayAssociationProposalsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeDirectConnectGatewayAssociationProposalsResult> {
    return this.invoke<DescribeDirectConnectGatewayAssociationProposalsResult>(
      "DescribeDirectConnectGatewayAssociationProposals",
      body,
      options
    );
  }

  /** Lists the associations between Direct Connect gateways and gateways. */
  describeDirectConnectGatewayAssociations(
    body: DescribeDirectConnectGatewayAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeDirectConnectGatewayAssociationsResult> {
    return this.invoke<DescribeDirectConnectGatewayAssociationsResult>(
      "DescribeDirectConnectGatewayAssociations",
      body,
      options
    );
  }

  /** Lists the attachments between Direct Connect gateways and virtual interfaces. */
  describeDirectConnectGatewayAttachments(
    body: DescribeDirectConnectGatewayAttachmentsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeDirectConnectGatewayAttachmentsResult> {
    return this.invoke<DescribeDirectConnectGatewayAttachmentsResult>(
      "DescribeDirectConnectGatewayAttachments",
      body,
      options
    );
  }

  /** Lists all Direct Connect gateways or only the specified one. */
  describeDirectConnectGateways(
    body: DescribeDirectConnectGatewaysRequest = {},
    options?: RequestOptions
  ): Promise<DescribeDirectConnectGatewaysResult> {
    return this.invoke<DescribeDirectConnectGatewaysResult>(
      "DescribeDirectConnectGateways",
      body,
      options
    );
  }

  /** Lists the hosted connections provisioned on an interconnect or LAG. */
  describeHostedConnections(
    body: DescribeHostedConnectionsRequest,
    options?: RequestOptions
  ): Promise<Connections> {
    return this.invoke<Connections>("DescribeHostedConnections", body, options);
  }

  /** Gets the LOA-CFA for an interconnect. Deprecated in favour of DescribeLoa. */
  describeInterconnectLoa(
    body: DescribeInterconnectLoaRequest,
    options?: RequestOptions
  ): Promise<DescribeInterconnectLoaResponse> {
    return this.invoke<DescribeInterconnectLoaResponse>("DescribeInterconnectLoa", body, options);
  }

  /** Lists the interconnects owned by the account or only the specified one. */
  describeInterconnects(
    body: DescribeInterconnectsRequest = {},
    options?: RequestOptions
  ): Promise<Interconnects> {
    return this.invoke<Interconnects>("DescribeInterconnects", body, options);
  }

  /** Describes all LAGs or the specified LAG. */
  describeLags(body: DescribeLagsRequest = {}, options?: RequestOptions): Promise<Lags> {
    return this.invoke<Lags>("DescribeLags", body, options);
  }

  /** Gets the LOA-CFA for a connection, interconnect, or LAG. */
  describeLoa(body: DescribeLoaRequest, options?: RequestOptions): Promise<Loa> {
    return this.invoke<Loa>("DescribeLoa", body, options);
  }

  /** Lists the Direct Connect locations in the current region. */
  describeLocations(options?: RequestOptions): Promise<DescribeLocationsResult> {
    return this.invoke<DescribeLocationsResult>("DescribeLocations", undefined, options);
  }

  /** Returns details about the router of a virtual interface. */
  describeRouterConfiguration(
    body: DescribeRouterConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeRouterConfigurationResponse> {
    return this.invoke<DescribeRouterConfigurationResponse>(
      "DescribeRouterConfiguration",
      body,
      options
    );
  }

  /** Describes the tags associated with the specified resources. */
  describeTags(body: DescribeTagsRequest, options?: RequestOptions): Promise<DescribeTagsResponse> {
    return this.invoke<DescribeTagsResponse>("DescribeTags", body, options);
  }

  /** Lists the virtual private gateways owned by the account. */
  describeVirtualGateways(options?: RequestOptions): Promise<DescribeVirtualGatewaysResult> {
    return this.invoke<DescribeVirtualGatewaysResult>("DescribeVirtualGateways", undefined, options);
  }

  /** Displays all virtual interfaces for an account, or those of a connection or interface. */
  describeVirtualInterfaces(
    body: DescribeVirtualInterfacesRequest = {},
    options?: RequestOptions
  ): Promise<VirtualInterfaces> {
    return this.invoke<VirtualInterfaces>("DescribeVirtualInterfaces", body, options);
  }

  /** Disassociates a connection from a LAG. */
  disassociateConnectionFromLag(
    body: DisassociateConnectionFromLagRequest,
    options?: RequestOptions
  ): Promise<Connection> {
    return this.invoke<Connection>("DisassociateConnectionFromLag", body, options);
  }

  /** Removes the association between a MACsec key and a dedicated connection. */
  disassociateMacSecKey(
    body: DisassociateMacSecKeyRequest,
    options?: RequestOptions
  ): Promise<DisassociateMacSecKeyResponse> {
    return this.invoke<DisassociateMacSecKeyResponse>("DisassociateMacSecKey", body, options);
  }

  /** Lists the virtual interface failover test history. */
  listVirtualInterfaceTestHistory(
    body: ListVirtualInterfaceTestHistoryRequest = {},
    options?: RequestOptions
  ): Promise<ListVirtualInterfaceTestHistoryResponse> {
    return this.invoke<ListVirtualInterfaceTestHistoryResponse>(
      "ListVirtualInterfaceTestHistory",
      body,
      options
    );
  }

  /** Starts a virtual interface failover test by placing BGP peers in the DOWN state. */
  startBgpFailoverTest(
    body: StartBgpFailoverTestRequest,
    options?: RequestOptions
  ): Promise<StartBgpFailoverTestResponse> {
    return this.invoke<StartBgpFailoverTestResponse>("StartBgpFailoverTest", body, options);
  }

  /** Stops the virtual interface failover test. */
  stopBgpFailoverTest(
    body: StopBgpFailoverTestRequest,
    options?: RequestOptions
  ): Promise<StopBgpFailoverTestResponse> {
    return this.invoke<StopBgpFailoverTestResponse>("StopBgpFailoverTest", body, options);
  }

  /** Adds the specified tags to the specified Direct Connect resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.invoke<TagResourceResponse>("TagResource", body, options);
  }

  /** Removes one or more tags from the specified Direct Connect resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.invoke<UntagResourceResponse>("UntagResource", body, options);
  }

  /** Updates the Direct Connect dedicated connection configuration. */
  updateConnection(body: UpdateConnectionRequest, options?: RequestOptions): Promise<Connection> {
    return this.invoke<Connection>("UpdateConnection", body, options);
  }

  /** Updates the name of a current Direct Connect gateway. */
  updateDirectConnectGateway(
    body: UpdateDirectConnectGatewayRequest,
    options?: RequestOptions
  ): Promise<UpdateDirectConnectGatewayResponse> {
    return this.invoke<UpdateDirectConnectGatewayResponse>(
      "UpdateDirectConnectGateway",
      body,
      options
    );
  }

  /** Updates the specified attributes of a Direct Connect gateway association. */
  updateDirectConnectGatewayAssociation(
    body: UpdateDirectConnectGatewayAssociationRequest = {},
    options?: RequestOptions
  ): Promise<UpdateDirectConnectGatewayAssociationResult> {
    return this.invoke<UpdateDirectConnectGatewayAssociationResult>(
      "UpdateDirectConnectGatewayAssociation",
      body,
      options
    );
  }

  /** Updates the attributes of the specified LAG. */
  updateLag(body: UpdateLagRequest, options?: RequestOptions): Promise<Lag> {
    return this.invoke<Lag>("UpdateLag", body, options);
  }

  /** Updates the specified attributes of a virtual interface. */
  updateVirtualInterfaceAttributes(
    body: UpdateVirtualInterfaceAttributesRequest,
    options?: RequestOptions
  ): Promise<VirtualInterface> {
    return this.invoke<VirtualInterface>("UpdateVirtualInterfaceAttributes", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DirectConnectClientConfig = {}): DirectConnectClient {
  return new DirectConnectClient(config);
}
