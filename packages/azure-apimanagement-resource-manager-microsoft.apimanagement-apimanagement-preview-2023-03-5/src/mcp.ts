import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiManagementSku,
  type ApiManagementSkusResult,
  type ClientOptions,
} from "./client";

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

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the SKUs provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-5";
const SERVER_VERSION = "0.0.1";

const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2023-03-01-preview)");

const listSkusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listAllSkusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    tier: z
      .string()
      .min(1)
      .optional()
      .describe("Only return SKUs whose tier matches this value (for example Developer, Standard, Premium)"),
  })
  .strict();

/** Zod schema mirroring the `ApiManagementSkuCapabilities` component schema. */
export const skuCapabilitiesSchema = z
  .object({ name: z.string().optional(), value: z.string().optional() })
  .describe("Describes the SKU capabilities object");

/** Zod schema mirroring the `ApiManagementSkuCapacity` component schema. */
export const skuCapacitySchema = z
  .object({
    minimum: z.number().optional(),
    maximum: z.number().optional(),
    default: z.number().optional(),
    scaleType: z.enum(["Automatic", "Manual", "None"]).optional(),
  })
  .describe("Describes scaling information of a SKU");

/** Zod schema mirroring the `ApiManagementSkuRestrictions` component schema. */
export const skuRestrictionsSchema = z
  .object({
    type: z.enum(["Location", "Zone"]).optional(),
    values: z.array(z.string()).optional(),
    restrictionInfo: z
      .object({ locations: z.array(z.string()).optional(), zones: z.array(z.string()).optional() })
      .optional(),
    reasonCode: z.enum(["QuotaId", "NotAvailableForSubscription"]).optional(),
  })
  .describe("Describes scaling information of a SKU");

/** Zod schema mirroring the `ApiManagementSku` component schema. */
export const skuSchema = z
  .object({
    resourceType: z.string().optional(),
    name: z.string().optional(),
    tier: z.string().optional(),
    size: z.string().optional(),
    family: z.string().optional(),
    kind: z.string().optional(),
    capacity: skuCapacitySchema.optional(),
    locations: z.array(z.string()).optional(),
    locationInfo: z
      .array(
        z.object({
          location: z.string().optional(),
          zones: z.array(z.string()).optional(),
          zoneDetails: z.array(z.unknown()).optional(),
        })
      )
      .optional(),
    apiVersions: z.array(z.string()).optional(),
    costs: z
      .array(
        z.object({
          meterID: z.string().optional(),
          quantity: z.number().optional(),
          extendedUnit: z.string().optional(),
        })
      )
      .optional(),
    capabilities: z.array(skuCapabilitiesSchema).optional(),
    restrictions: z.array(skuRestrictionsSchema).optional(),
  })
  .describe("Describes an available ApiManagement SKU");

/** Zod schema mirroring the `ApiManagementSkusResult` component schema. */
export const skusResultSchema = z
  .object({
    value: z.array(skuSchema),
    nextLink: z.string().optional(),
  })
  .describe("The List Resource Skus operation response");

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function matchesTier(sku: ApiManagementSku, tier: string | undefined): boolean {
  if (tier === undefined) {
    return true;
  }
  return (sku.tier ?? "").toLowerCase() === tier.toLowerCase();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_skus_list",
      description:
        "Gets the list of Microsoft.ApiManagement SKUs available for your subscription (GET .../Microsoft.ApiManagement/skus).",
      method: "GET",
      path: SKUS_PATH,
      operationId: "ApiManagementSkus_List",
      inputSchema: listSkusSchema,
      handler: (input) =>
        run(listSkusSchema, input, async (parsed): Promise<ApiManagementSkusResult> =>
          client.apiManagementSkusList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_management_skus_list_all",
      description:
        "Follows nextLink pagination and returns every Microsoft.ApiManagement SKU for the subscription, optionally filtered by tier.",
      method: "GET",
      path: SKUS_PATH,
      operationId: "ApiManagementSkus_List",
      inputSchema: listAllSkusSchema,
      handler: (input) =>
        run(listAllSkusSchema, input, async (parsed): Promise<readonly ApiManagementSku[]> => {
          const all = await client.apiManagementSkusListAll(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          );
          return all.filter((sku) => matchesTier(sku, parsed.tier));
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
