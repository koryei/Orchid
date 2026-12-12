/**
 * Domain models of AWS Direct Connect (2012-10-25): the response shapes the
 * SDK returns and the nested request structures the MCP schemas validate.
 */
import { z } from "zod";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Information about an Direct Connect connection. */
export interface Connection extends JsonObject {
  connectionId?: string;
  connectionName?: string;
  connectionState?: string;
  bandwidth?: string;
  location?: string;
  vlan?: number;
}
export type ConnectionList = Connection[];

/** Information about an interconnect. */
export interface Interconnect extends JsonObject {
  interconnectId?: string;
  interconnectName?: string;
  interconnectState?: string;
}
export type InterconnectList = Interconnect[];

/** Information about a link aggregation group (LAG). */
export interface Lag extends JsonObject {
  lagId?: string;
  lagName?: string;
  lagState?: string;
  numberOfConnections?: number;
}
export type LagList = Lag[];

/** Information about a virtual interface. */
export interface VirtualInterface extends JsonObject {
  virtualInterfaceId?: string;
  virtualInterfaceName?: string;
  virtualInterfaceState?: string;
  connectionId?: string;
  vlan?: number;
}
export type VirtualInterfaceList = VirtualInterface[];

/** Information about a virtual private gateway. */
export interface VirtualGateway extends JsonObject {
  virtualGatewayId?: string;
  virtualGatewayState?: string;
}

/** Information about an Direct Connect location. */
export interface Location extends JsonObject {
  locationCode?: string;
  locationName?: string;
  region?: string;
  availablePortSpeeds?: string[];
}
export type LocationList = Location[];

/** Information about a Letter of Authorization - Connecting Facility Assignment. */
export interface Loa extends JsonObject {
  loaContent?: string;
  loaContentType?: string;
}

/** The name and status of a customer agreement. */
export interface CustomerAgreement extends JsonObject {
  agreementName?: string;
  status?: string;
}
export type AgreementList = CustomerAgreement[];

/** Information about a tag associated with a Direct Connect resource. */
export interface ResourceTag extends JsonObject {
  resourceArn?: string;
  tags?: Array<{ key: string; value?: string }>;
}
export type ResourceTagList = ResourceTag[];

/** A bounded string schema with a service-assigned identifier format. */
export function boundedStringHex(max: number, description: string): z.ZodTypeAny {
  return z.string().min(1).max(max).describe(description);
}

/** One key-value tag. */
export const tagSchema: z.ZodTypeAny = z
  .object({
    key: z
      .string()
      .min(1)
      .max(128)
      .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
      .describe("Tag key."),
    value: z
      .string()
      .max(256)
      .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
      .optional()
      .describe("Tag value."),
  })
  .describe("A key-value tag.");

/** One or more tags applied to a resource. */
export const tagListSchema: z.ZodTypeAny = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags applied to a resource.");

/** Amazon VPC prefixes advertised to the Direct Connect gateway. */
export const routePrefixSchema: z.ZodTypeAny = z
  .array(
    z
      .object({ cidr: z.string().min(1).optional().describe("CIDR block of the advertised route.") })
      .describe("A route filter prefix advertised through BGP.")
  )
  .min(1)
  .max(100)
  .describe("Amazon VPC prefixes advertised to the Direct Connect gateway.");

const vifBase = {
  virtualInterfaceName: z.string().min(1).max(1024).describe("Name of the virtual interface."),
  vlan: z.number().int().min(1).max(4094).describe("VLAN identifier of the virtual interface."),
  asn: z.number().int().min(1).max(2147483647).describe("Autonomous system number of the peer."),
  mtu: z.number().int().min(1500).max(9001).optional().describe("Maximum transmission unit in bytes."),
  authKey: z.string().min(6).max(80).optional().describe("BGP authentication key; 6 to 80 characters."),
  amazonAddress: z.string().min(1).optional().describe("IP address assigned to the Amazon interface."),
  customerAddress: z
    .string()
    .min(1)
    .optional()
    .describe("IP address assigned to the customer interface."),
  addressFamily: z.enum(["ipv4", "ipv6"]).optional().describe("Address family of the BGP peer."),
  tags: tagListSchema.optional(),
};

const gatewayId = z.string().min(1).max(1024).describe("ID of a Direct Connect gateway.");

/** Nested request structures, keyed by the kind used in the table rows. */
export const nestedSchemas: Readonly<Record<string, z.ZodTypeAny>> = {
  newBgpPeer: z
    .object({
      asn: vifBase.asn.optional(),
      authKey: vifBase.authKey,
      addressFamily: vifBase.addressFamily,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
    })
    .describe("Information about a new BGP peer."),
  privateVifAlloc: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName,
      vlan: vifBase.vlan,
      asn: vifBase.asn,
      mtu: vifBase.mtu,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      addressFamily: vifBase.addressFamily,
      customerAddress: vifBase.customerAddress,
      tags: tagListSchema.optional(),
    })
    .describe("Information about a private virtual interface to be provisioned on a connection."),
  publicVifAlloc: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName,
      vlan: vifBase.vlan,
      asn: vifBase.asn,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
      addressFamily: vifBase.addressFamily,
      routeFilterPrefixes: routePrefixSchema.optional(),
      tags: tagListSchema.optional(),
    })
    .describe("Information about a public virtual interface to be provisioned on a connection."),
  transitVifAlloc: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName.optional(),
      vlan: vifBase.vlan.optional(),
      asn: vifBase.asn.optional(),
      mtu: vifBase.mtu,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
      addressFamily: vifBase.addressFamily,
      tags: tagListSchema.optional(),
    })
    .describe("Information about a transit virtual interface to be provisioned on a connection."),
  privateVif: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName,
      vlan: vifBase.vlan,
      asn: vifBase.asn,
      mtu: vifBase.mtu,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
      addressFamily: vifBase.addressFamily,
      virtualGatewayId: z.string().min(1).max(1024).optional(),
      directConnectGatewayId: gatewayId.optional(),
      tags: tagListSchema.optional(),
      enableSiteLink: z.boolean().optional().describe("Whether to enable SiteLink."),
    })
    .describe("Information about a private virtual interface."),
  publicVif: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName,
      vlan: vifBase.vlan,
      asn: vifBase.asn,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
      addressFamily: vifBase.addressFamily,
      routeFilterPrefixes: routePrefixSchema.optional(),
      tags: tagListSchema.optional(),
    })
    .describe("Information about a public virtual interface."),
  transitVif: z
    .object({
      virtualInterfaceName: vifBase.virtualInterfaceName.optional(),
      vlan: vifBase.vlan.optional(),
      asn: vifBase.asn.optional(),
      mtu: vifBase.mtu,
      authKey: vifBase.authKey,
      amazonAddress: vifBase.amazonAddress,
      customerAddress: vifBase.customerAddress,
      addressFamily: vifBase.addressFamily,
      directConnectGatewayId: gatewayId.optional(),
      tags: tagListSchema.optional(),
      enableSiteLink: z.boolean().optional().describe("Whether to enable SiteLink."),
    })
    .describe("Information about a transit virtual interface."),
};
