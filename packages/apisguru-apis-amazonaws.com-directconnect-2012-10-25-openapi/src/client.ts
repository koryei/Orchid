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

/** Configuration for {@link DirectConnectClient}. */
export interface DirectConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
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

/** Amazon Web Services region name. */
export type Region = string;
/** Identifier of a Direct Connect connection, for example dxcon-xxxx. */
export type ConnectionId = string;
/** Identifier of a Direct Connect interconnect. */
export type InterconnectId = string;
/** Identifier of a link aggregation group (LAG). */
export type LagId = string;
/** Identifier of a virtual interface. */
export type VirtualInterfaceId = string;
/** Identifier of a Direct Connect gateway. */
export type DirectConnectGatewayId = string;
/** Identifier of a Direct Connect gateway association. */
export type DirectConnectGatewayAssociationId = string;
/** Identifier of a Direct Connect gateway association proposal. */
export type DirectConnectGatewayAssociationProposalId = string;
/** Identifier of a virtual private gateway. */
export type VirtualGatewayId = string;
/** Identifier of an associated gateway (virtual private or transit gateway). */
export type AssociatedGatewayId = string;
/** Identifier of a gateway to associate with a Direct Connect gateway. */
export type GatewayIdToAssociate = string;
/** Identifier of a gateway (generic). */
export type GatewayIdentifier = string;
/** Identifier of a BGP peer. */
export type BGPPeerId = string;
/** Identifier of a virtual interface failover test. */
export type TestId = string;
/** Amazon Resource Name. */
export type ResourceArn = string;
/** Amazon Resource Name of a MAC Security (MACsec) secret key. */
export type SecretARN = string;
/** MACsec Connection Key Name. */
export type Ckn = string;
/** MACsec Connectivity Association Key. */
export type Cak = string;
/** Name of a customer agreement. */
export type AgreementName = string;
/** Owner account identifier. */
export type OwnerAccount = string;
/** Connection bandwidth, for example 1Gbps or 10Gbps. */
export type Bandwidth = string;
/** Name of a connection. */
export type ConnectionName = string;
/** Name of an interconnect. */
export type InterconnectName = string;
/** Name of a LAG. */
export type LagName = string;
/** Name of a Direct Connect gateway. */
export type DirectConnectGatewayName = string;
/** Name of a virtual interface as assigned by the customer network. */
export type VirtualInterfaceName = string;
/** Virtual LAN identifier. */
export type VLAN = number;
/** Autonomous system number. */
export type ASN = number;
/** 64-bit capable autonomous system number. */
export type LongAsn = number;
/** Location code of a Direct Connect location, for example EqSE2. */
export type LocationCode = string;
/** Human readable name of a Direct Connect location. */
export type LocationName = string;
/** Name of a service provider. */
export type ProviderName = string;
/** Name of a partner. */
export type PartnerName = string;
/** Border Gateway Protocol authentication key. */
export type BGPAuthKey = string;
/** IP address assigned to the Amazon interface. */
export type AmazonAddress = string;
/** IP address assigned to the customer interface. */
export type CustomerAddress = string;
/** Classless inter-domain routing block. */
export type CIDR = string;
/** Maximum transmission unit in bytes. */
export type MTU = number;
/** Number of items, or a link count. */
export type Count = number;
/** Maximum number of results returned by a paginated call. */
export type MaxResultSetSize = number;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Boolean flag value. */
export type BooleanFlag = boolean;
/** Whether SiteLink is enabled. */
export type EnableSiteLink = boolean;
/** Whether MAC Security (MACsec) is requested. */
export type RequestMACSec = boolean;
/** Whether jumbo frames are supported. */
export type JumboFrameCapable = boolean;
/** Whether MAC Security (MACsec) is supported. */
export type MacSecCapable = boolean;
/** Port speed, for example 1Gbps. */
export type PortSpeed = string;
/** Duration of a virtual interface failover test in minutes. */
export type TestDuration = number;
/** Status string of a customer agreement. */
export type Status = string;
/** State of a MACsec secret key. */
export type State = string;
/** Date on which a MACsec secret key takes effect. */
export type StartOnDate = string;
/** Error message describing a failed state transition. */
export type StateChangeError = string;
/** ISO-8601 timestamp. */
export type StartTime = string;
/** ISO-8601 timestamp. */
export type EndTime = string;
/** Status of a virtual interface failover test in the history list. */
export type FailureTestHistoryStatus = string;
/** Router vendor name. */
export type Vendor = string;
/** Router platform name. */
export type Platform = string;
/** Router software version. */
export type Software = string;
/** Name of the XSLT template used to render router configuration. */
export type XsltTemplateName = string;
/** Name of the MACsec XSLT template used to render router configuration. */
export type XsltTemplateNameForMacSec = string;
/** Identifier of a router type. */
export type RouterTypeIdentifier = string;
/** Router configuration rendered as text. */
export type RouterConfig = string;
/** Binary contents of a LOA-CFA document, base64 encoded. */
export type LoaContent = string;
/** Virtual gateway state string. */
export type VirtualGatewayState = string;
/** Type of a virtual interface. */
export type VirtualInterfaceType = string;
/** Region in which a virtual interface is located. */
export type VirtualInterfaceRegion = string;
/** Region in which a virtual gateway is located. */
export type VirtualGatewayRegion = string;

/** Address family of a BGP peer. */
export type AddressFamily = "ipv4" | "ipv6";
/** Gateway type that can be associated with a Direct Connect gateway. */
export type GatewayType = "virtualPrivateGateway" | "transitGateway";
/** State of a connection. */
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
/** State of a virtual interface. */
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
/** State of an interconnect. */
export type InterconnectState =
  | "requested"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "unknown";
/** State of a LAG. */
export type LagState =
  | "requested"
  | "pending"
  | "available"
  | "down"
  | "deleting"
  | "deleted"
  | "unknown";
/** State of a BGP peer. */
export type BGPPeerState = "verifying" | "pending" | "available" | "deleting" | "deleted";
/** BGP session status. */
export type BGPStatus = "up" | "down" | "unknown";
/** Whether a resource supports logical redundancy. */
export type HasLogicalRedundancy = "unknown" | "yes" | "no";
/** State of a Direct Connect gateway. */
export type DirectConnectGatewayState = "pending" | "available" | "deleting" | "deleted";
/** State of a Direct Connect gateway association. */
export type DirectConnectGatewayAssociationState =
  | "associating"
  | "associated"
  | "disassociating"
  | "disassociated"
  | "updating";
/** State of a Direct Connect gateway association proposal. */
export type DirectConnectGatewayAssociationProposalState = "requested" | "accepted" | "deleted";
/** State of a Direct Connect gateway attachment. */
export type DirectConnectGatewayAttachmentState =
  | "attaching"
  | "attached"
  | "detaching"
  | "detached";
/** Type of a Direct Connect gateway attachment. */
export type DirectConnectGatewayAttachmentType =
  | "TransitVirtualInterface"
  | "PrivateVirtualInterface";
/** Media type of a LOA-CFA document. */
export type LoaContentType = "application/pdf";
/** Type of network-to-network interface partner. */
export type NniPartnerType = "v1" | "v2" | "nonPartner";

/** A key-value tag applied to a Direct Connect resource. */
export interface Tag {
  key: string;
  value?: string;
}

/** One or more tags applied to a resource. */
export type TagList = Tag[];

/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;

/** A route filter prefix advertised through BGP over a public virtual interface. */
export interface RouteFilterPrefix {
  cidr?: CIDR;
}

/** List of route filter prefixes. */
export type RouteFilterPrefixList = RouteFilterPrefix[];

/** Information about a MACsec secret key. */
export interface MacSecKey {
  secretARN?: SecretARN;
  ckn?: Ckn;
  state?: State;
  startOn?: StartOnDate;
}

/** List of MACsec secret keys. */
export type MacSecKeyList = MacSecKey[];

/** Information about a BGP peer. */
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

/** List of BGP peers. */
export type BGPPeerList = BGPPeer[];
/** List of BGP peer identifiers. */
export type BGPPeerIdList = BGPPeerId[];

/** Information about a new BGP peer. */
export interface NewBGPPeer {
  asn?: ASN;
  authKey?: BGPAuthKey;
  addressFamily?: AddressFamily;
  amazonAddress?: AmazonAddress;
  customerAddress?: CustomerAddress;
}

/** Information about a Direct Connect connection. */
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

/** List of connections. */
export type ConnectionList = Connection[];

/** Information about an interconnect. */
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

/** List of interconnects. */
export type InterconnectList = Interconnect[];

/** Information about a link aggregation group (LAG). */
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

/** List of LAGs. */
export type LagList = Lag[];

/** A public virtual interface address family. */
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

/** List of virtual interfaces. */
export type VirtualInterfaceList = VirtualInterface[];

/** Information about a private virtual interface to be provisioned on a connection. */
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

/** Information about a public virtual interface to be provisioned on a connection. */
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

/** Information about a transit virtual interface to be provisioned on a connection. */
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

/** Information about a private virtual interface. */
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

/** Information about a public virtual interface. */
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

/** Information about a transit virtual interface. */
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

/** Information about the associated gateway. */
export interface AssociatedGateway {
  id?: GatewayIdentifier;
  type?: GatewayType;
  ownerAccount?: OwnerAccount;
  region?: Region;
}

/** Information about a Direct Connect gateway. */
export interface DirectConnectGateway {
  directConnectGatewayId?: DirectConnectGatewayId;
  directConnectGatewayName?: DirectConnectGatewayName;
  amazonSideAsn?: LongAsn;
  ownerAccount?: OwnerAccount;
  directConnectGatewayState?: DirectConnectGatewayState;
  stateChangeError?: StateChangeError;
}

/** List of Direct Connect gateways. */
export type DirectConnectGatewayList = DirectConnectGateway[];

/** Information about an association between a Direct Connect gateway and a gateway. */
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

/** List of Direct Connect gateway associations. */
export type DirectConnectGatewayAssociationList = DirectConnectGatewayAssociation[];

/** Information about the proposal to attach a gateway to a Direct Connect gateway. */
export interface DirectConnectGatewayAssociationProposal {
  proposalId?: DirectConnectGatewayAssociationProposalId;
  directConnectGatewayId?: DirectConnectGatewayId;
  directConnectGatewayOwnerAccount?: OwnerAccount;
  proposalState?: DirectConnectGatewayAssociationProposalState;
  associatedGateway?: AssociatedGateway;
  existingAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
  requestedAllowedPrefixesToDirectConnectGateway?: RouteFilterPrefixList;
}

/** List of Direct Connect gateway association proposals. */
export type DirectConnectGatewayAssociationProposalList = DirectConnectGatewayAssociationProposal[];

/** Information about an attachment between a Direct Connect gateway and a virtual interface. */
export interface DirectConnectGatewayAttachment {
  directConnectGatewayId?: DirectConnectGatewayId;
  virtualInterfaceId?: VirtualInterfaceId;
  virtualInterfaceRegion?: VirtualInterfaceRegion;
  virtualInterfaceOwnerAccount?: OwnerAccount;
  attachmentState?: DirectConnectGatewayAttachmentState;
  attachmentType?: DirectConnectGatewayAttachmentType;
  stateChangeError?: StateChangeError;
}

/** List of Direct Connect gateway attachments. */
export type DirectConnectGatewayAttachmentList = DirectConnectGatewayAttachment[];

/** Information about a Direct Connect location. */
export interface Location {
  locationCode?: LocationCode;
  locationName?: LocationName;
  region?: Region;
  availablePortSpeeds?: PortSpeed[];
  availableProviders?: ProviderName[];
  availableMacSecPortSpeeds?: PortSpeed[];
}

/** List of Direct Connect locations. */
export type LocationList = Location[];

/** Information about the virtual router. */
export interface RouterType {
  vendor?: Vendor;
  platform?: Platform;
  software?: Software;
  xsltTemplateName?: XsltTemplateName;
  xsltTemplateNameForMacSec?: XsltTemplateNameForMacSec;
  routerTypeIdentifier?: RouterTypeIdentifier;
}

/** Information about a Letter of Authorization - Connecting Facility Assignment. */
export interface Loa {
  loaContent?: LoaContent;
  loaContentType?: LoaContentType;
}

/** The name and status of a customer agreement. */
export interface CustomerAgreement {
  agreementName?: AgreementName;
  status?: Status;
}

/** List of customer agreements. */
export type AgreementList = CustomerAgreement[];

/** Information about a tag associated with a Direct Connect resource. */
export interface ResourceTag {
  resourceArn?: ResourceArn;
  tags?: TagList;
}

/** List of resource tags. */
export type ResourceTagList = ResourceTag[];

/** Information about a virtual private gateway for a private virtual interface. */
export interface VirtualGateway {
  virtualGatewayId?: VirtualGatewayId;
  virtualGatewayState?: VirtualGatewayState;
}

/** List of virtual private gateways. */
export type VirtualGatewayList = VirtualGateway[];

/** Information about the virtual interface failover test. */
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

/** List of virtual interface failover tests. */
export type VirtualInterfaceTestHistoryList = VirtualInterfaceTestHistory[];

/** Information about a MACsec secret key associated with a connection. */
export interface MacSecKeyListHolder {
  macSecKeys?: MacSecKeyList;
}

/** Empty body returned by operations whose OpenAPI response carries no payload. */
export type EmptyResult = JsonObject;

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Direct Connect.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DirectConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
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
        if (error instanceof DirectConnectApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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
    return this.invoke<ConfirmCustomerAgreementResponse>(
      "ConfirmCustomerAgreement",
      body,
      options
    );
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
  describeCustomerMetadata(
    options?: RequestOptions
  ): Promise<DescribeCustomerMetadataResponse> {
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
  describeTags(
    body: DescribeTagsRequest,
    options?: RequestOptions
  ): Promise<DescribeTagsResponse> {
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
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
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
