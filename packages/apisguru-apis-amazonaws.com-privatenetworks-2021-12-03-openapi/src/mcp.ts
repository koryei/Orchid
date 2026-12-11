/**
 * Semantic MCP server for AWS Private 5G (API version 2021-12-03).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool list is derived from the SDK route table, so the MCP surface can
 * never drift from the endpoints the client implements. Schemas are bounded
 * (lengths, array sizes) and every parsed input is walked by `assertSafeJson`,
 * so oversized payloads, deep nesting and prototype-poisoning keys are refused
 * before a handler runs.
 */
import { z } from "zod";
import {
  PrivateNetworksClient,
  ROUTES,
  parseRoute,
  type JsonObject,
  type Route,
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

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("The tag keys to remove.");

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

const commitmentConfigurationSchema = z
  .object({
    automaticRenewal: z
      .boolean()
      .describe("Whether the commitment period automatically renews for one more year."),
    commitmentLength: z
      .enum(["SIXTY_DAYS", "ONE_YEAR", "THREE_YEARS"])
      .describe("Duration of the commitment period for the radio unit."),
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

/** Schema of each query parameter used by the route table. */
const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  clientToken: clientTokenSchema,
  maxResults: maxResultsSchema,
  startToken: paginationTokenSchema,
  tagKeys: tagKeysSchema,
};

/** Schema of each path parameter used by the route table. */
const PATH_SCHEMAS: Record<string, z.ZodTypeAny> = {
  networkArn: arnSchema.describe("The ARN of the network."),
  networkSiteArn: arnSchema.describe("The ARN of the network site."),
  deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
  networkResourceArn: arnSchema.describe("The ARN of the network resource."),
  orderArn: arnSchema.describe("The ARN of the order."),
  resourceArn: arnSchema.describe("The ARN of the resource."),
};

/** Request body fields of each operation that carries one. */
const BODY_SCHEMAS: Record<string, z.ZodRawShape> = {
  AcknowledgeOrderReceipt: { orderArn: arnSchema.describe("The ARN of the order.") },
  ActivateDeviceIdentifier: {
    deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
    clientToken: clientTokenSchema,
  },
  ActivateNetworkSite: {
    networkSiteArn: arnSchema.describe("The ARN of the network site."),
    shippingAddress: addressSchema.describe("The shipping address of the network site."),
    clientToken: clientTokenSchema,
    commitmentConfiguration: commitmentConfigurationSchema.optional(),
  },
  ConfigureAccessPoint: {
    accessPointArn: arnSchema.describe("The ARN of the network resource."),
    cpiSecretKey: z.string().min(1).max(100000).optional().describe("Base64 CPI certificate."),
    cpiUserId: z.string().min(1).max(4096).optional().describe("The CPI user ID."),
    cpiUserPassword: z.string().min(1).max(4096).optional().describe("The CPI user password."),
    cpiUsername: z.string().min(1).max(4096).optional().describe("The CPI user name."),
    position: positionSchema.optional(),
  },
  CreateNetwork: {
    networkName: nameSchema.describe("The name of the network; it cannot be changed later."),
    clientToken: clientTokenSchema,
    description: descriptionSchema,
    tags: tagMapSchema.optional(),
  },
  CreateNetworkSite: {
    networkArn: arnSchema.describe("The ARN of the network."),
    networkSiteName: nameSchema.describe("The name of the site; it cannot be changed later."),
    availabilityZone: z.string().max(64).optional().describe("The parent Availability Zone."),
    availabilityZoneId: z.string().max(64).optional().describe("The ID of the parent zone."),
    clientToken: clientTokenSchema,
    description: descriptionSchema,
    pendingPlan: sitePlanSchema.optional(),
    tags: tagMapSchema.optional(),
  },
  DeactivateDeviceIdentifier: {
    deviceIdentifierArn: arnSchema.describe("The ARN of the device identifier."),
    clientToken: clientTokenSchema,
  },
  ListDeviceIdentifiers: {
    networkArn: arnSchema.describe("The ARN of the network."),
    filters: filterValuesSchema,
  },
  ListNetworkResources: {
    networkArn: arnSchema.describe("The ARN of the network."),
    filters: filterValuesSchema,
  },
  ListNetworkSites: {
    networkArn: arnSchema.describe("The ARN of the network."),
    filters: filterValuesSchema,
  },
  ListNetworks: { filters: filterValuesSchema },
  ListOrders: {
    networkArn: arnSchema.describe("The ARN of the network."),
    filters: filterValuesSchema,
  },
  TagResource: {
    tags: tagMapSchema.describe("The tags to add to the resource."),
  },
  StartNetworkResourceUpdate: {
    networkResourceArn: arnSchema.describe("The ARN of the network resource."),
    updateType: z.enum(["REPLACE", "RETURN", "COMMITMENT"]).describe("The update type."),
    commitmentConfiguration: commitmentConfigurationSchema.optional(),
    returnReason: z.string().max(1000).optional().describe("The reason for the return."),
    shippingAddress: addressSchema.optional(),
  },
  UpdateNetworkSite: {
    networkSiteArn: arnSchema.describe("The ARN of the network site."),
    clientToken: clientTokenSchema,
    description: descriptionSchema,
  },
  UpdateNetworkSitePlan: {
    networkSiteArn: arnSchema.describe("The ARN of the network site."),
    pendingPlan: sitePlanSchema.describe("The pending plan."),
    clientToken: clientTokenSchema,
  },
};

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

let sharedClient: PrivateNetworksClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PrivateNetworksClient {
  if (sharedClient === null) {
    sharedClient = new PrivateNetworksClient();
  }
  return sharedClient;
}

/** Turns `AcknowledgeOrderReceipt` into `Acknowledge Order Receipt`. */
function humanize(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

/** Builds the strict input schema of one route from its path, query and body. */
function schemaFor(route: Route): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of route.ps) {
    shape[param] =
      PATH_SCHEMAS[param] ?? z.string().min(1).max(MAX_ARN_LENGTH).describe(`The ${param}.`);
  }
  for (const key of route.q) {
    shape[key] =
      QUERY_SCHEMAS[key] ?? z.string().max(MAX_TOKEN_LENGTH).optional().describe(`The ${key}.`);
  }
  return z.object({ ...shape, ...(BODY_SCHEMAS[route.id] ?? {}) });
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTES.map((row) => {
  const route = parseRoute(row);
  const inputSchema = schemaFor(route);
  return {
    name: route.id,
    description: `${humanize(route.id)} via ${route.m} ${route.p}.`,
    method: route.m,
    path: route.p,
    inputSchema,
    handler: (input: unknown, client?: PrivateNetworksClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      assertSafeJson(parsed, { maxDepth: 16, maxNodes: 5_000 });
      const active = client ?? getSharedClient();
      return active.request(route, parsed);
    },
  };
});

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
