import { z } from "zod";
import { ApiError } from "./types.js";
import { MAX_BODY_BYTES, assertNoPrototypePollution } from "./security.js";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

const MAX_NAME_LENGTH = 256;
const MAX_KEY_LENGTH = 128;
const MAX_ARRAY_ITEMS = 256;
const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const UNSAFE_NAME = /[\u0000-\u001f\u007f\\/]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SAFE_NAME = /^[^\u0000-\u001f\u007f\\/]+$/;

/** Strip anything that looks like a bearer credential from a message. */
export function redactToken(message: string): string {
  return message.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}

/** Reject control characters, separators and oversized values in a name. */
function safeName(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .regex(SAFE_NAME, { message: "Name contains unsafe characters" })
    .describe(description);
}

const subscriptionIdSchema = safeName(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const resourceGroupNameSchema = safeName("The name of the resource group.");
const virtualNetworkNameSchema = safeName("The name of the virtual network.");
const subnetNameSchema = safeName("The name of the subnet.");
const virtualNetworkPeeringNameSchema = safeName("The name of the virtual network peering.");
const expandSchema = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .regex(SAFE_NAME, { message: "Name contains unsafe characters" })
  .optional()
  .describe("Expands referenced resources.");
const ipAddressSchema = z
  .string()
  .max(64)
  .regex(/^[0-9A-Fa-f.:]+$/, "Invalid IP address")
  .optional()
  .describe("The private IP address to be verified.");

/** A tag record that cannot pollute prototypes or blow up the payload. */
const tagRecordSchema = z
  .record(z.string().max(MAX_KEY_LENGTH), z.string().max(MAX_NAME_LENGTH))
  .refine(
    (record) =>
      Object.keys(record).every(
        (key) =>
          !DANGEROUS_KEYS.includes(key) &&
          !CONTROL_CHARS.test(key) &&
          !CONTROL_CHARS.test(record[key] ?? "")
      ),
    { message: "Unsafe object key or value rejected" }
  );

const addressSpaceSchema = z
  .object({
    addressPrefixes: z
      .array(z.string().max(MAX_NAME_LENGTH))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("A list of address blocks reserved for this virtual network in CIDR notation."),
  })
  .strict();

const dhcpOptionsSchema = z
  .object({
    dnsServers: z
      .array(z.string().max(MAX_NAME_LENGTH))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("The list of DNS servers IP addresses."),
  })
  .strict();

const subResourceSchema = z
  .object({ id: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource ID.") })
  .strict();

const serviceEndpointSchema = z
  .object({
    locations: z
      .array(z.string().max(MAX_NAME_LENGTH))
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("A list of locations."),
    provisioningState: z.string().max(MAX_NAME_LENGTH).optional().describe("The provisioning state of the resource."),
    service: z.string().max(MAX_NAME_LENGTH).optional().describe("The type of the endpoint service."),
  })
  .strict();

const subnetPropertiesSchema = z
  .object({
    addressPrefix: z.string().max(MAX_NAME_LENGTH).optional().describe("The address prefix for the subnet."),
    provisioningState: z.string().max(MAX_NAME_LENGTH).optional().describe("The provisioning state of the resource."),
    serviceEndpoints: z
      .array(serviceEndpointSchema)
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("An array of service endpoints."),
  })
  .strict();

const subnetSchema = z
  .object({
    etag: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource ID."),
    name: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("The name of the resource that is unique within a resource group."),
    properties: subnetPropertiesSchema.optional().describe("Properties of the subnet."),
  })
  .strict();

const virtualNetworkPropertiesSchema = z
  .object({
    addressSpace: addressSpaceSchema.optional().describe("The address space of the virtual network."),
    dhcpOptions: dhcpOptionsSchema.optional().describe("The DHCP options of the virtual network."),
    enableDdosProtection: z.boolean().optional().describe("Indicates if DDoS protection is enabled."),
    enableVmProtection: z.boolean().optional().describe("Indicates if VM protection is enabled."),
    provisioningState: z.string().max(MAX_NAME_LENGTH).optional().describe("The provisioning state of the resource."),
    resourceGuid: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("The resourceGuid property of the Virtual Network resource."),
    subnets: z.array(subnetSchema).max(MAX_ARRAY_ITEMS).optional().describe("A list of subnets in a Virtual Network."),
  })
  .strict();

const virtualNetworkSchema = z
  .object({
    etag: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("Gets a unique read-only string that changes whenever the resource is updated."),
    id: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource ID."),
    location: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource location."),
    name: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource name."),
    properties: virtualNetworkPropertiesSchema.optional().describe("Properties of the virtual network."),
    tags: tagRecordSchema.optional().describe("Resource tags."),
    type: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagRecordSchema.optional().describe("Resource tags.") }).strict();

const peeringPropertiesSchema = z
  .object({
    allowForwardedTraffic: z.boolean().optional().describe("Whether forwarded traffic from remote VMs is allowed."),
    allowGatewayTransit: z
      .boolean()
      .optional()
      .describe("If gateway links can be used in remote virtual networking."),
    allowVirtualNetworkAccess: z
      .boolean()
      .optional()
      .describe("Whether the VMs in the linked space can access the local space."),
    peeringState: z
      .enum(["Initiated", "Connected", "Disconnected"])
      .optional()
      .describe("The status of the virtual network peering."),
    provisioningState: z.string().max(MAX_NAME_LENGTH).optional().describe("The provisioning state of the resource."),
    remoteAddressSpace: addressSpaceSchema
      .optional()
      .describe("The reference to the remote virtual network address space."),
    remoteVirtualNetwork: subResourceSchema.optional().describe("The reference to the remote virtual network."),
    useRemoteGateways: z.boolean().optional().describe("If remote gateways can be used on this virtual network."),
  })
  .strict();

const peeringSchema = z
  .object({
    etag: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource ID."),
    name: z
      .string()
      .max(MAX_NAME_LENGTH)
      .optional()
      .describe("The name of the resource that is unique within a resource group."),
    properties: peeringPropertiesSchema.optional().describe("Properties of the virtual network peering."),
  })
  .strict();

export const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

export const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

export const virtualNetworkKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
  })
  .strict();

export const virtualNetworkWithExpandSchema = virtualNetworkKeySchema.extend({ expand: expandSchema }).strict();

export const virtualNetworkWithTagsSchema = virtualNetworkKeySchema
  .extend({ body: tagsObjectSchema.describe("Parameters supplied to update virtual network tags.") })
  .strict();

export const virtualNetworkWithBodySchema = virtualNetworkKeySchema
  .extend({
    body: virtualNetworkSchema.describe("Parameters supplied to the create or update virtual network operation."),
  })
  .strict();

export const checkIpAddressAvailabilitySchema = virtualNetworkKeySchema
  .extend({ ipAddress: ipAddressSchema })
  .strict();

export const subnetKeySchema = virtualNetworkKeySchema.extend({ subnetName: subnetNameSchema }).strict();

export const subnetWithExpandSchema = subnetKeySchema.extend({ expand: expandSchema }).strict();

export const subnetWithBodySchema = subnetKeySchema
  .extend({ body: subnetSchema.describe("Parameters supplied to the create or update subnet operation.") })
  .strict();

export const peeringKeySchema = virtualNetworkKeySchema
  .extend({ virtualNetworkPeeringName: virtualNetworkPeeringNameSchema })
  .strict();

export const peeringWithBodySchema = peeringKeySchema
  .extend({
    body: peeringSchema.describe("Parameters supplied to the create or update virtual network peering operation."),
  })
  .strict();

/** Serialize a successful tool payload. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Serialize a failed tool payload without ever echoing a credential. */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactToken(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Guard hostile input (prototype pollution, deep nesting, oversized payloads)
 * before the schema runs, then execute the handler on validated data.
 */
export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertNoPrototypePollution(input);
    const text = JSON.stringify(input ?? null);
    if (text !== undefined && text.length > MAX_BODY_BYTES) {
      return errorResult(new Error("Payload exceeds maximum size"));
    }
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}
