/**
 * Zod vocabulary of the Direct Connect request fields.
 *
 * Every kind named by a row of the operation table resolves to one schema
 * here, so the MCP tool input schemas are generated from the table instead of
 * being typed out once per endpoint.
 */
import { z } from "zod";
import {
  boundedStringHex,
  routePrefixSchema,
  tagListSchema,
  nestedSchemas,
} from "./models";

const idSchema = (what: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(1024)
    .describe(`ID of ${what}.`);

/** Schemas of the scalar kinds, keyed by the kind used in the table rows. */
export const SCALAR_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  id: idSchema("a Direct Connect resource"),
  vifId: idSchema("a virtual interface (dxvif-xxxx)"),
  lagId: idSchema("a link aggregation group (dxlag-xxxx)"),
  interconnectId: idSchema("an interconnect (dxcon-xxxx)"),
  gwId: idSchema("a Direct Connect gateway (a UUID)"),
  gwId2: idSchema("a virtual private gateway or transit gateway"),
  vgwId: idSchema("a virtual private gateway (vgw-xxxx)"),
  assoc: idSchema("a Direct Connect gateway association (a UUID)"),
  proposal: idSchema("a Direct Connect gateway association proposal"),
  peerId: idSchema("a BGP peer"),
  owner: z
    .string()
    .min(1)
    .max(12)
    .describe("ID of the Amazon Web Services account that owns the resource."),
  bandwidth: z
    .string()
    .min(1)
    .describe("Bandwidth of the connection, for example 50Mbps, 1Gbps or 10Gbps."),
  name: z
    .string()
    .min(1)
    .max(1024)
    .describe("Human readable name of the resource; a-z, 0-9 and hyphen (-) only."),
  location: z
    .string()
    .min(1)
    .max(1024)
    .describe("Location code of a Direct Connect location, for example EqSE2."),
  vlan: z.number().int().min(1).max(4094).describe("VLAN identifier of the connection."),
  asn: z
    .number()
    .int()
    .min(1)
    .max(2147483647)
    .describe("Autonomous system number for BGP configuration."),
  longAsn: z
    .number()
    .int()
    .min(0)
    .max(4294967294)
    .describe("64-bit capable autonomous system number for the Amazon side of the connection."),
  customerAddr: z.string().min(1).describe("IP address assigned to the customer interface."),
  provider: z
    .string()
    .min(1)
    .max(255)
    .describe("Name of the service provider establishing connectivity on your behalf."),
  loaType: z
    .enum(["application/pdf"])
    .describe("Media type of the LOA-CFA document; only application/pdf is supported."),
  max: z
    .number()
    .int()
    .min(1)
    .max(100)
    .describe("Maximum number of results to return; values above 100 return 100."),
  token: z
    .string()
    .min(1)
    .max(10000)
    .describe("Opaque pagination token returned by a previous call."),
  count: z.number().int().min(0).describe("Number of connections or links."),
  duration: z
    .number()
    .int()
    .min(1)
    .max(4320)
    .describe("Duration of the failover test in minutes; maximum 4320."),
  mtu: z.number().int().min(1500).max(9001).describe("Maximum transmission unit in bytes."),
  bool: z.boolean().describe("Boolean flag."),
  encryption: z
    .string()
    .min(1)
    .describe("MACsec encryption mode: no_encrypt, should_encrypt or must_encrypt."),
  agreement: z.string().min(1).max(100).describe("Name of the customer agreement."),
  routerType: z
    .string()
    .min(1)
    .max(1024)
    .describe("Vendor, platform and software version, e.g. CiscoSystemsInc-2900SeriesRouters-IOS124."),
  secretArn: z.string().min(1).max(2000).describe("ARN of the MACsec secret key."),
  ckn: z.string().length(64).describe("MACsec Connection Key Name; 64 hexadecimal characters."),
  cak: z.string().length(64).describe("MACsec Connectivity Association Key; 64 hexadecimal characters."),
  str: z.string().min(1).describe("Status of the failover test."),
  arn: boundedStringHex(2048, "Amazon Resource Name (ARN) of a Direct Connect resource."),
  prefixes: routePrefixSchema,
  tags: tagListSchema,
  arnList: z
    .array(boundedStringHex(2048, "Resource ARN."))
    .min(1)
    .max(200)
    .describe("Resource ARNs to describe."),
  tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
  peerList: z
    .array(z.string().min(1))
    .describe("BGP peers placed in the DOWN state during the test."),
};

/** Every field kind, scalars plus the nested request structures. */
export const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  ...SCALAR_SCHEMAS,
  ...nestedSchemas,
};
