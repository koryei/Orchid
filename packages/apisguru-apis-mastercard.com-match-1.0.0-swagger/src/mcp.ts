import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Mastercard MATCH API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-match-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("JSON request body");

const paginationSchema = z.object({
  pageOffset: z.number().int().min(0).describe("Zero-based offset of the first result page item"),
  pageLength: z.number().int().min(1).describe("Maximum number of items in the current page"),
});

const addMerchantSchema = z
  .object({
    body: jsonObjectSchema.describe("AddTerminatedMerchantRequest payload, e.g. { AddMerchantRequest: { AcquirerId, Merchant } }"),
  })
  .strict();

const contactDetailsSchema = z
  .object({
    body: jsonObjectSchema.describe("ContactRequest payload, e.g. { ContactRequest: { AcquirerId } }"),
  })
  .strict();

const retroInquiryDetailsSchema = z
  .object({
    acquirerId: z.string().min(1).describe("Member ICA used to validate MATCH database access"),
    body: jsonObjectSchema.describe("RetroInquiryRequest payload, e.g. { RetroInquiryRequest: { InquiryReferenceNumber } }"),
  })
  .strict();

const retroListSchema = z
  .object({
    body: jsonObjectSchema.describe("RetroRequest payload, e.g. { RetroRequest: { AcquirerId } }"),
  })
  .strict();

const terminationInquirySchema = z
  .object({
    pageOffset: paginationSchema.shape.pageOffset,
    pageLength: paginationSchema.shape.pageLength,
    body: jsonObjectSchema.describe("TerminationInquiryRequest payload, e.g. { TerminationInquiryRequest: { AcquirerId, Merchant } }"),
  })
  .strict();

const terminationInquiryHistorySchema = z
  .object({
    irn: z.string().min(1).describe("Inquiry Reference Number returned by the original POST request"),
    pageOffset: paginationSchema.shape.pageOffset,
    pageLength: paginationSchema.shape.pageLength,
    acquirerId: z.string().min(1).describe("Member ICA used to validate MATCH database access"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function asJsonObject(value: Record<string, unknown>): JsonObject {
  return value as JsonObject;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "add_terminated_merchant",
      description:
        "Used by acquirers to add a terminated merchant (and up to five principal owners) to the MATCH system via POST /fraud/merchant/v3/add-merchant.",
      method: "POST",
      path: "/fraud/merchant/v3/add-merchant",
      operationId: "post_fraud_merchant_v3_add-merchant",
      inputSchema: addMerchantSchema,
      handler: (input) =>
        run(addMerchantSchema, input, async (parsed) => client.addMerchant({ body: asJsonObject(parsed.body) })),
    },
    {
      name: "get_contact_details",
      description:
        "Returns the acquirer bank contact information for a given Acquirer ID via POST /fraud/merchant/v3/common/contact-details.",
      method: "POST",
      path: "/fraud/merchant/v3/common/contact-details",
      operationId: "post_fraud_merchant_v3_common_contact-details",
      inputSchema: contactDetailsSchema,
      handler: (input) =>
        run(contactDetailsSchema, input, async (parsed) =>
          client.getContactDetails({ body: asJsonObject(parsed.body) })
        ),
    },
    {
      name: "get_retro_inquiry_details",
      description:
        "Returns detailed information about merchants terminated after an inquiry was made via POST /fraud/merchant/v3/retro/retro-inquiry-details.",
      method: "POST",
      path: "/fraud/merchant/v3/retro/retro-inquiry-details",
      operationId: "post_fraud_merchant_v3_retro_retro-inquiry-details",
      inputSchema: retroInquiryDetailsSchema,
      handler: (input) =>
        run(retroInquiryDetailsSchema, input, async (parsed) =>
          client.getRetroInquiryDetails({
            acquirerId: parsed.acquirerId,
            body: asJsonObject(parsed.body),
          })
        ),
    },
    {
      name: "get_retro_list",
      description:
        "Returns the summary of retroactive inquiry matches for an Acquirer ID via POST /fraud/merchant/v3/retro/retro-list.",
      method: "POST",
      path: "/fraud/merchant/v3/retro/retro-list",
      operationId: "post_fraud_merchant_v3_retro_retro-list",
      inputSchema: retroListSchema,
      handler: (input) =>
        run(retroListSchema, input, async (parsed) => client.getRetroList({ body: asJsonObject(parsed.body) })),
    },
    {
      name: "create_termination_inquiry",
      description:
        "Returns information on terminated merchants and previously inquired merchants with pagination via POST /fraud/merchant/v3/termination-inquiry.",
      method: "POST",
      path: "/fraud/merchant/v3/termination-inquiry",
      operationId: "post_fraud_merchant_v3_termination-inquiry",
      inputSchema: terminationInquirySchema,
      handler: (input) =>
        run(terminationInquirySchema, input, async (parsed) =>
          client.createTerminationInquiry({
            pageOffset: parsed.pageOffset,
            pageLength: parsed.pageLength,
            body: asJsonObject(parsed.body),
          })
        ),
    },
    {
      name: "get_termination_inquiry",
      description:
        "Returns merchants, URLs and principal owners terminated after a previous inquiry via GET /fraud/merchant/v3/termination-inquiry/{IRN}.",
      method: "GET",
      path: "/fraud/merchant/v3/termination-inquiry/{IRN}",
      operationId: "get_fraud_merchant_v3_termination-inquiry_IRN",
      inputSchema: terminationInquiryHistorySchema,
      handler: (input) =>
        run(terminationInquiryHistorySchema, input, async (parsed) =>
          client.getTerminationInquiry({
            irn: parsed.irn,
            pageOffset: parsed.pageOffset,
            pageLength: parsed.pageLength,
            acquirerId: parsed.acquirerId,
          })
        ),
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
