/**
 * Bounded Zod schemas and result helpers for the semantic MCP server.
 *
 * Every string accepted from a tool caller is length bounded, every path
 * parameter is constrained to one safe segment, and every payload is copied
 * through {@link sanitizeJson} so prototype-polluting keys and deeply nested
 * documents are refused before a handler can run.
 */
import { z } from "zod";
import { ApiError } from "./client";
import { redactSecrets, sanitizeJson } from "./security";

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

/** Largest tool payload accepted, in characters of serialized JSON. */
export const MAX_TOOL_PAYLOAD_CHARS = 512 * 1024;

const PATH_UNSAFE = /[/\\\u0000-\u001f\u007f]/;
const TRAVERSAL = /\.\.|%2e|%2f|%5c/i;
const CONTROL = /[\u0000-\u001f\u007f]/;

/** A single path parameter: no separators, traversal sequences or controls. */
function segment(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !PATH_UNSAFE.test(value) && !TRAVERSAL.test(value), {
      message: `${label} must be one path segment without separators, traversal sequences or control characters`,
    });
}

/** Bounded free text (query values, ip addresses, service names). */
function text(label: string, max: number): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL.test(value), {
      message: `${label} must not contain control characters`,
    });
}

function isUnsafeKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .refine((value) => /^[0-9A-Za-z._-]+$/.test(value), {
    message: "apiVersion must contain only version characters",
  })
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = segment(
  "subscriptionId"
).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = segment("resourceGroupName").describe("The name of the resource group");

const virtualNetworkNameSchema = segment("virtualNetworkName").describe(
  "The name of the virtual network"
);

const subnetNameSchema = segment("subnetName").describe("The name of the subnet");

const peeringNameSchema = segment("virtualNetworkPeeringName").describe(
  "The name of the virtual network peering"
);

const expandSchema = text("$expand", 256).optional().describe("Expands referenced resources");

const tagsSchema = z
  .record(z.string().max(1024))
  .refine((record) => Object.keys(record).every((key) => !isUnsafeKey(key)), {
    message: "Unsafe tag key rejected",
  })
  .optional()
  .describe("Resource tags as a string map");

const ipAddressSchema = text("ipAddress", 64).describe("The private IP address to be verified");

const subnetBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(256).optional(),
        addressPrefixes: z.array(z.string().max(256)).max(256).optional(),
        privateEndpointNetworkPolicies: z.string().max(64).optional(),
        privateLinkServiceNetworkPolicies: z.string().max(64).optional(),
        serviceEndpoints: z
          .array(
            z.object({
              locations: z.array(z.string().max(64)).max(64).optional(),
              service: z.string().max(256).optional(),
            })
          )
          .max(256)
          .optional(),
        delegations: z
          .array(
            z.object({
              id: z.string().max(2048).optional(),
              name: z.string().max(256).optional(),
              properties: z
                .object({
                  actions: z.array(z.string().max(256)).max(64).optional(),
                  serviceName: z.string().max(256).optional(),
                })
                .optional(),
            })
          )
          .max(256)
          .optional(),
      })
      .optional(),
  })
  .describe("Subnet resource to create or update");

const vnetBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().max(128).optional(),
    etag: z.string().max(256).optional(),
    tags: tagsSchema,
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string().max(256)).max(256).optional() }).optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string().max(256)).max(64).optional() }).optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        bgpCommunities: z.object({ virtualNetworkCommunity: z.string().max(256) }).optional(),
        subnets: z.array(z.record(z.unknown())).max(256).optional(),
        virtualNetworkPeerings: z.array(z.record(z.unknown())).max(256).optional(),
      })
      .optional(),
  })
  .describe("Virtual network resource to create or update");

const peeringBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
        remoteAddressSpace: z.object({ addressPrefixes: z.array(z.string().max(256)).max(256).optional() }).optional(),
        remoteVirtualNetwork: z.object({ id: z.string().max(2048).optional() }).optional(),
        useRemoteGateways: z.boolean().optional(),
      })
      .optional(),
  })
  .describe("Virtual network peering resource to create or update");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subnetScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    subnetName: subnetNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: virtualNetworkNameSchema,
    virtualNetworkPeeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetGetSchema = vnetScopeSchema.extend({ expand: expandSchema }).strict();

const subnetGetSchema = subnetScopeSchema.extend({ expand: expandSchema }).strict();

const vnetCheckIpSchema = vnetScopeSchema.extend({ ipAddress: ipAddressSchema }).strict();

const vnetBodyArgsSchema = vnetScopeSchema.extend({ body: vnetBodySchema }).strict();

const vnetTagsSchema = vnetScopeSchema
  .extend({ body: z.object({ tags: tagsSchema }).describe("Tags object for patch operations") })
  .strict();

const subnetBodyArgsSchema = subnetScopeSchema.extend({ body: subnetBodySchema }).strict();

const preparePoliciesSchema = subnetScopeSchema
  .extend({
    body: z
      .object({
        serviceName: z.string().max(256).optional(),
        networkIntentPolicyConfigurations: z
          .array(
            z.object({
              networkIntentPolicyName: z.string().max(256).optional(),
              sourceNetworkIntentPolicy: z.object({ id: z.string().max(2048).optional() }).optional(),
            })
          )
          .max(256)
          .optional(),
      })
      .describe("Parameters supplied to prepare subnet by applying network intent policies"),
  })
  .strict();

const unpreparePoliciesSchema = subnetScopeSchema
  .extend({
    body: z
      .object({ serviceName: z.string().max(256).optional() })
      .describe("Parameters supplied to unprepare subnet to remove network intent policies"),
  })
  .strict();

const peeringBodyArgsSchema = peeringScopeSchema.extend({ body: peeringBodySchema }).strict();

/** The hardened input schemas, keyed by tool argument shape. */
export const schemas = {
  subscriptionScope: subscriptionScopeSchema,
  resourceGroupScope: resourceGroupScopeSchema,
  vnetScope: vnetScopeSchema,
  subnetScope: subnetScopeSchema,
  peeringScope: peeringScopeSchema,
  vnetGet: vnetGetSchema,
  subnetGet: subnetGetSchema,
  vnetCheckIp: vnetCheckIpSchema,
  vnetBodyArgs: vnetBodyArgsSchema,
  vnetTags: vnetTagsSchema,
  subnetBodyArgs: subnetBodyArgsSchema,
  preparePolicies: preparePoliciesSchema,
  unpreparePolicies: unpreparePoliciesSchema,
  peeringBodyArgs: peeringBodyArgsSchema,
};

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

/** Serialize an error without ever echoing a credential. */
export function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = redactSecrets(status > 0 ? `${status}: ${message}` : message);
  return { content: [{ type: "text", text }], isError: true };
}

/**
 * Validate a tool payload and execute the handler.
 *
 * The payload is first copied through {@link sanitizeJson}, which rejects
 * `__proto__` / `constructor` / `prototype` keys and payloads nested deeper
 * than the accepted limit, and is then size checked and parsed by `schema`.
 */
export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let safe: unknown;
  try {
    safe = sanitizeJson(input);
    const serialized = JSON.stringify(safe ?? null);
    if (serialized.length > MAX_TOOL_PAYLOAD_CHARS) {
      throw new Error("Tool payload too large");
    }
  } catch (error) {
    return errorResult(error);
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(safe);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

export { textResult };
