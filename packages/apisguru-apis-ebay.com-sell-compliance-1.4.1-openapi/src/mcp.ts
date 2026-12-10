import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ComplianceSummary,
  type PagedComplianceViolationCollection,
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

/** Semantic MCP server exposing every operation of the eBay Sell Compliance API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-sell-compliance-1.4.1-openapi";
const SERVER_VERSION = "1.4.1";

const listingViolationsSchema = z
  .object({
    marketplaceId: z
      .string()
      .min(1)
      .describe("Required X-EBAY-C-MARKETPLACE-ID header, e.g. EBAY_US, EBAY_GB, EBAY_DE"),
    complianceType: z
      .string()
      .min(1)
      .optional()
      .describe("Single compliance type to filter on, e.g. ASPECTS_ADOPTION or HTTPS"),
    offset: z.string().regex(/^\d+$/).optional().describe("Zero-based offset of the first violation"),
    listingId: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated eBay listing (item) identifiers, up to 50"),
    limit: z.string().regex(/^\d+$/).optional().describe("Page size, default 100, maximum 200"),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Filter expression, e.g. complianceState:{OUT_OF_COMPLIANCE} or complianceState:{AT_RISK}"),
  })
  .strict();

const listingViolationsSummarySchema = z
  .object({
    marketplaceId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional X-EBAY-C-MARKETPLACE-ID header, e.g. EBAY_US"),
    complianceType: z
      .string()
      .min(1)
      .optional()
      .describe("One or more comma separated compliance types; all types when omitted"),
  })
  .strict();

const suppressViolationSchema = z
  .object({
    complianceType: z
      .string()
      .min(1)
      .describe("Compliance type of the violation to suppress; ASPECTS_ADOPTION is currently supported"),
    listingId: z.string().min(1).describe("Unique identifier of the eBay listing with the violation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_listing_violations",
      description:
        "Retrieve listing policy violations for a seller, grouped by eBay listing ID, with pagination, compliance type, listing ID and compliance-state filters (GET /listing_violation).",
      method: "GET",
      path: "/listing_violation",
      operationId: "getListingViolations",
      inputSchema: listingViolationsSchema,
      handler: (input) =>
        run(
          listingViolationsSchema,
          input,
          async (parsed): Promise<PagedComplianceViolationCollection> =>
            client.getListingViolations({
              marketplaceId: parsed.marketplaceId,
              complianceType: parsed.complianceType,
              offset: parsed.offset,
              listingId: parsed.listingId,
              limit: parsed.limit,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "get_listing_violations_summary",
      description:
        "Retrieve listing violation counts per eBay marketplace and compliance type for a seller (GET /listing_violation_summary).",
      method: "GET",
      path: "/listing_violation_summary",
      operationId: "getListingViolationsSummary",
      inputSchema: listingViolationsSummarySchema,
      handler: (input) =>
        run(
          listingViolationsSummarySchema,
          input,
          async (parsed): Promise<ComplianceSummary> =>
            client.getListingViolationsSummary({
              marketplaceId: parsed.marketplaceId,
              complianceType: parsed.complianceType,
            })
        ),
    },
    {
      name: "suppress_listing_violation",
      description:
        "Suppress an AT_RISK listing violation for a specific listing; returns an empty payload on 204 Success (POST /suppress_listing_violation).",
      method: "POST",
      path: "/suppress_listing_violation",
      operationId: "suppressViolation",
      inputSchema: suppressViolationSchema,
      handler: (input) =>
        run(suppressViolationSchema, input, async (parsed): Promise<{ suppressed: boolean }> => {
          await client.suppressViolation({
            complianceType: parsed.complianceType,
            listingId: parsed.listingId,
          });
          return { suppressed: true };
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
