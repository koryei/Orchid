/**
 * Semantic MCP server for AWS Private 5G (API version 2021-12-03).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are bounded (lengths, array sizes, bounded quantifiers) and every
 * parsed input is walked by `assertSafeJson`, so oversized payloads, deep
 * nesting and prototype-poisoning keys are refused before a handler runs.
 */
import { z } from "zod";
import {
  PrivateNetworksClient,
  type AcknowledgeOrderReceiptRequest,
  type ActivateDeviceIdentifierRequest,
  type ActivateNetworkSiteRequest,
  type ConfigureAccessPointRequest,
  type CreateNetworkRequest,
  type CreateNetworkSiteRequest,
  type DeactivateDeviceIdentifierRequest,
  type DeleteNetworkRequest,
  type DeleteNetworkSiteRequest,
  type GetDeviceIdentifierRequest,
  type GetNetworkRequest,
  type GetNetworkResourceRequest,
  type GetNetworkSiteRequest,
  type GetOrderRequest,
  type JsonObject,
  type ListDeviceIdentifiersRequest,
  type ListNetworkResourcesRequest,
  type ListNetworkSitesRequest,
  type ListNetworksRequest,
  type ListOrdersRequest,
  type ListTagsForResourceRequest,
  type PingRequest,
  type StartNetworkResourceUpdateRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateNetworkSitePlanRequest,
  type UpdateNetworkSiteRequest,
} from "./client";
import { SecurityError, assertSafeJson } from "./security";

/** Longest accepted ARN. */
const MAX_ARN_LENGTH = 2048;
/** Longest accepted opaque pagination token. */
const MAX_TOKEN_LENGTH = 2048;

const arnSchema = z
  .string()
  .min(1)
  .max(MAX_ARN_LENGTH)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
    message: "An ARN must not contain control characters.",
  })
  .describe("Amazon Resource Name, e.g. arn:aws:private-networks:us-east-1:123456789012:network/abc.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(100)
  .optional()
  .describe("Unique, case-sensitive idempotency token of at most 100 characters.");

const descriptionSchema = z
  .string()
  .max(100)
  .optional()
  .describe("Human readable description of at most 100 characters.");

const nameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z-]*$/, "Only alphanumeric characters and hyphens are allowed.")
  .describe("Resource name of 1-64 alphanumeric or hyphen characters.");

const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

const tagMapSchema = z
  .record(z.string().max(128), z.string().max(256))
  .superRefine((tags, ctx) => {
    const keys = Object.keys(tags);
    if (keys.length < 1 || keys.length > 50) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "A tag map holds 1-50 entries." });
    }
    for (const key of keys) {
      if (UNSAFE_KEYS.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Refusing unsafe tag key: ${key}` });
      }
    }
  })
  .describe("Map of tag key to tag value.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .optional()
  .describe("Maximum number of results to return in one page (1-20).");

const paginationTokenSchema = z
  .string()
  .max(MAX_TOKEN_LENGTH)
  .optional()
  .describe("Opaque token for the next page of results.");

const filterValuesSchema = z
  .record(z.string().max(256), z.array(z.string().max(256)).max(50))
  .refine((filters) => Object.keys(filters).every((key) => !UNSAFE_KEYS.has(key)), {
    message: "Filter keys must not be prototype-poisoning names.",
  })
  .refine((filters) => Object.keys(filters).length <= 50, {
    message: "At most 50 filters are allowed.",
  })
  .optional()
  .describe("Map of filter key to one or more case-sensitive filter values.");

const addressSchema = z
  .object({
    city: z.string().min(1).max(1024).describe("The city for this address."),
    country: z.string().min(1).max(1024).describe("The country for this address."),
    name: z.string().min(1).max(1024).describe("The recipient's name."),
    postalCode: z.string().min(1).max(1024).describe("The postal code."),
    stateOrProvince: z.string().min(1).max(1024).describe("The state or province."),
    street1: z.string().min(1).max(1024).describe("The first line of the street address."),
    company: z.string().min(1).max(1024).optional().describe("The company name."),
    emailAddress: z.string().min(1).max(1024).optional().describe("The recipient's email address."),
    phoneNumber: z.string().min(1).max(1024).optional().describe("The recipient's phone number."),
    street2: z.string().min(1).max(1024).optional().describe("The second line of the address."),
    street3: z.string().min(1).max(1024).optional().describe("The third line of the address."),
  })
  .describe("Information about an address.");

const positionSchema = z
  .object({
    elevation: z.number().optional().describe("The elevation of the equipment at this position."),
    elevationReference: z.enum(["AGL", "AMSL"]).optional().describe("Reference for the elevation."),
    elevationUnit: z.enum(["FEET"]).optional().describe("Unit used to measure the elevation."),
    latitude: z.number().min(-90).max(90).optional().describe("The latitude of the position."),
    longitude: z.number().min(-180).max(180).optional().describe("The longitude of the position."),
  })
  .describe("Geographic position of a network resource.");

const commitmentLengthSchema = z
  .enum(["SIXTY_DAYS", "ONE_YEAR", "THREE_YEARS"])
  .describe("Duration of the commitment period for the radio unit.");

const commitmentConfigurationSchema = z
  .object({
    automaticRenewal: z
      .boolean()
      .describe("Whether the commitment period automatically renews for one more year."),
    commitmentLength: commitmentLengthSchema,
  })
  .describe("Duration and renewal status of the commitment period for a radio unit.");

const nameValuePairSchema = z
  .object({
    name: z.string().max(256).describe("The name of the pair."),
    value: z.string().max(1024).optional().describe("The value of the pair."),
  })
  .describe("Information about a name/value pair.");

const sitePlanSchema = z
  .object({
    options: z.array(nameValuePairSchema).max(100).optional().describe("The options of the plan."),
    resourceDefinitions: z
      .array(
        z.object({
          count: z.number().int().min(0).describe("The count in the network resource definition."),
          type: z
            .enum(["RADIO_UNIT", "DEVICE_IDENTIFIER"])
            .describe("The type in the network resource definition."),
          options: z
            .array(nameValuePairSchema)
            .max(100)
            .optional()
            .describe("The options of the definition."),
        })
      )
      .max(100)
      .optional()
      .describe("The resource definitions of the plan."),
  })
  .describe("Information about a site plan.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PrivateNetworksClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PrivateNetworksClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PrivateNetworksClient) => Promise<unknown>;
}

let sharedClient: PrivateNetworksClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PrivateNetworksClient {
  if (sharedClient === null) {
    sharedClient = new PrivateNetworksClient();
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
    handler: (input: unknown, client?: PrivateNetworksClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      assertSafeJson(parsed, { maxDepth: 16, maxNodes: 5_000 });
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcknowledgeOrderReceipt",
    description: "Acknowledges that the specified network order was received.",
    method: "POST",
    path: "/v1/orders/acknowledge",
    inputSchema: z.object({ orderArn: arnSchema.describe("The ARN of the order.") }),
    handler: (input, client) =>
      client.acknowledgeOrderReceipt(input as AcknowledgeOrderReceiptRequest),
  }),
  defineTool({
    name: "ActivateDeviceIdentifier",
    description: "Activates the specified device identifier.",
    method: "POST",
    path: "/v1/device-identifiers/activate",
    inputSchema: z.object({
      deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) =>
      client.activateDeviceIdentifier(input as ActivateDeviceIdentifierRequest),
  }),
  defineTool({
    name: "ActivateNetworkSite",
    description: "Activates the specified network site.",
    method: "POST",
    path: "/v1/network-sites/activate",
    inputSchema: z.object({
      networkSiteArn: arnSchema.describe("The ARN of the network site."),
      shippingAddress: addressSchema.describe("The shipping address of the network site."),
      clientToken: clientTokenSchema,
      commitmentConfiguration: commitmentConfigurationSchema.optional(),
    }),
    handler: (input, client) => client.activateNetworkSite(input as ActivateNetworkSiteRequest),
  }),
  defineTool({
    name: "ConfigureAccessPoint",
    description: "Configures the specified network resource, including its geographic position.",
    method: "POST",
    path: "/v1/network-resources/configure",
    inputSchema: z.object({
      accessPointArn: arnSchema.describe("The ARN of the network resource."),
      cpiSecretKey: z.string().min(1).max(100000).optional().describe("Base64 CPI certificate."),
      cpiUserId: z.string().min(1).max(4096).optional().describe("The CPI user ID."),
      cpiUserPassword: z.string().min(1).max(4096).optional().describe("The CPI user password."),
      cpiUsername: z.string().min(1).max(4096).optional().describe("The CPI user name."),
      position: positionSchema.optional(),
    }),
    handler: (input, client) =>
      client.configureAccessPoint(input as ConfigureAccessPointRequest),
  }),
  defineTool({
    name: "CreateNetwork",
    description: "Creates a network.",
    method: "POST",
    path: "/v1/networks",
    inputSchema: z.object({
      networkName: nameSchema.describe("The name of the network; it cannot be changed later."),
      clientToken: clientTokenSchema,
      description: descriptionSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createNetwork(input as CreateNetworkRequest),
  }),
  defineTool({
    name: "CreateNetworkSite",
    description: "Creates a network site.",
    method: "POST",
    path: "/v1/network-sites",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      networkSiteName: nameSchema.describe("The name of the site; it cannot be changed later."),
      availabilityZone: z.string().max(64).optional().describe("The parent Availability Zone."),
      availabilityZoneId: z.string().max(64).optional().describe("The ID of the parent zone."),
      clientToken: clientTokenSchema,
      description: descriptionSchema,
      pendingPlan: sitePlanSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createNetworkSite(input as CreateNetworkSiteRequest),
  }),
  defineTool({
    name: "DeactivateDeviceIdentifier",
    description: "Deactivates the specified device identifier.",
    method: "POST",
    path: "/v1/device-identifiers/deactivate",
    inputSchema: z.object({
      deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) =>
      client.deactivateDeviceIdentifier(input as DeactivateDeviceIdentifierRequest),
  }),
  defineTool({
    name: "DeleteNetwork",
    description: "Deletes the specified network. Network sites must be deleted first.",
    method: "DELETE",
    path: "/v1/networks/{networkArn}",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteNetwork(input as DeleteNetworkRequest),
  }),
  defineTool({
    name: "GetNetwork",
    description: "Gets the specified network.",
    method: "GET",
    path: "/v1/networks/{networkArn}",
    inputSchema: z.object({ networkArn: arnSchema.describe("The ARN of the network.") }),
    handler: (input, client) => client.getNetwork(input as GetNetworkRequest),
  }),
  defineTool({
    name: "DeleteNetworkSite",
    description: "Deletes the specified network site.",
    method: "DELETE",
    path: "/v1/network-sites/{networkSiteArn}",
    inputSchema: z.object({
      networkSiteArn: arnSchema.describe("The ARN of the network site."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.deleteNetworkSite(input as DeleteNetworkSiteRequest),
  }),
  defineTool({
    name: "GetNetworkSite",
    description: "Gets the specified network site.",
    method: "GET",
    path: "/v1/network-sites/{networkSiteArn}",
    inputSchema: z.object({ networkSiteArn: arnSchema.describe("The ARN of the network site.") }),
    handler: (input, client) => client.getNetworkSite(input as GetNetworkSiteRequest),
  }),
  defineTool({
    name: "GetDeviceIdentifier",
    description: "Gets the specified device identifier.",
    method: "GET",
    path: "/v1/device-identifiers/{deviceIdentifierArn}",
    inputSchema: z.object({
      deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
    }),
    handler: (input, client) => client.getDeviceIdentifier(input as GetDeviceIdentifierRequest),
  }),
  defineTool({
    name: "GetNetworkResource",
    description: "Gets the specified network resource.",
    method: "GET",
    path: "/v1/network-resources/{networkResourceArn}",
    inputSchema: z.object({
      networkResourceArn: arnSchema.describe("The ARN of the network resource."),
    }),
    handler: (input, client) => client.getNetworkResource(input as GetNetworkResourceRequest),
  }),
  defineTool({
    name: "GetOrder",
    description: "Gets the specified order.",
    method: "GET",
    path: "/v1/orders/{orderArn}",
    inputSchema: z.object({ orderArn: arnSchema.describe("The ARN of the order.") }),
    handler: (input, client) => client.getOrder(input as GetOrderRequest),
  }),
  defineTool({
    name: "ListDeviceIdentifiers",
    description: "Lists device identifiers, optionally filtered by order, status or traffic group.",
    method: "POST",
    path: "/v1/device-identifiers/list",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      filters: filterValuesSchema,
      maxResults: maxResultsSchema,
      startToken: paginationTokenSchema,
    }),
    handler: (input, client) =>
      client.listDeviceIdentifiers(input as ListDeviceIdentifiersRequest),
  }),
  defineTool({
    name: "ListNetworkResources",
    description: "Lists network resources, optionally filtered by order or status.",
    method: "POST",
    path: "/v1/network-resources",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      filters: filterValuesSchema,
      maxResults: maxResultsSchema,
      startToken: paginationTokenSchema,
    }),
    handler: (input, client) =>
      client.listNetworkResources(input as ListNetworkResourcesRequest),
  }),
  defineTool({
    name: "ListNetworkSites",
    description: "Lists network sites, optionally filtered by status.",
    method: "POST",
    path: "/v1/network-sites/list",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      filters: filterValuesSchema,
      maxResults: maxResultsSchema,
      startToken: paginationTokenSchema,
    }),
    handler: (input, client) => client.listNetworkSites(input as ListNetworkSitesRequest),
  }),
  defineTool({
    name: "ListNetworks",
    description: "Lists networks, optionally filtered by status.",
    method: "POST",
    path: "/v1/networks/list",
    inputSchema: z.object({
      filters: filterValuesSchema,
      maxResults: maxResultsSchema,
      startToken: paginationTokenSchema,
    }),
    handler: (input, client) => client.listNetworks(input as ListNetworksRequest),
  }),
  defineTool({
    name: "ListOrders",
    description: "Lists orders, optionally filtered by network site or status.",
    method: "POST",
    path: "/v1/orders/list",
    inputSchema: z.object({
      networkArn: arnSchema.describe("The ARN of the network."),
      filters: filterValuesSchema,
      maxResults: maxResultsSchema,
      startToken: paginationTokenSchema,
    }),
    handler: (input, client) => client.listOrders(input as ListOrdersRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("The ARN of the resource.") }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("The ARN of the resource."),
      tags: tagMapSchema.describe("The tags to add to the resource."),
    }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "Ping",
    description: "Checks the health of the service.",
    method: "GET",
    path: "/ping",
    inputSchema: z.object({}).describe("This operation takes no input."),
    handler: (input, client) => client.ping(input as PingRequest),
  }),
  defineTool({
    name: "StartNetworkResourceUpdate",
    description:
      "Updates a radio unit commitment, requests a replacement, or requests a return of a network resource.",
    method: "POST",
    path: "/v1/network-resources/update",
    inputSchema: z.object({
      networkResourceArn: arnSchema.describe("The ARN of the network resource."),
      updateType: z.enum(["REPLACE", "RETURN", "COMMITMENT"]).describe("The update type."),
      commitmentConfiguration: commitmentConfigurationSchema.optional(),
      returnReason: z.string().max(1000).optional().describe("The reason for the return."),
      shippingAddress: addressSchema.optional(),
    }),
    handler: (input, client) =>
      client.startNetworkResourceUpdate(input as StartNetworkResourceUpdateRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("The ARN of the resource."),
      tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("The tag keys."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateNetworkSite",
    description: "Updates the specified network site.",
    method: "PUT",
    path: "/v1/network-sites/site",
    inputSchema: z.object({
      networkSiteArn: arnSchema.describe("The ARN of the network site."),
      clientToken: clientTokenSchema,
      description: descriptionSchema,
    }),
    handler: (input, client) => client.updateNetworkSite(input as UpdateNetworkSiteRequest),
  }),
  defineTool({
    name: "UpdateNetworkSitePlan",
    description: "Updates the specified network site plan.",
    method: "PUT",
    path: "/v1/network-sites/plan",
    inputSchema: z.object({
      networkSiteArn: arnSchema.describe("The ARN of the network site."),
      pendingPlan: sitePlanSchema.describe("The pending plan."),
      clientToken: clientTokenSchema,
    }),
    handler: (input, client) =>
      client.updateNetworkSitePlan(input as UpdateNetworkSitePlanRequest),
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
  client?: PrivateNetworksClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new SecurityError(`Unknown MCP tool: ${name}`);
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
