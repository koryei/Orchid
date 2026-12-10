import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdTrackingDocument,
  type AdTrackingEvent,
  type AdsResponse,
  type UserAdDocument,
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

/** Semantic MCP server exposing every operation of the Sponsorship Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-npr.org-sponsorship-2-swagger";
const SERVER_VERSION = "2.0.0";

const adTrackingEventSchema = z
  .enum(["start", "firstQuartile", "midpoint", "thirdQuartile", "complete"])
  .describe("The user-interaction event to submit tracking for");

const adTrackingDataSchema = z
  .object({
    adId: z.string().min(1).describe("The VAST Ad node `id` attribute value, e.g. AdswizzAd12345"),
    event: adTrackingEventSchema,
  })
  .strict();

const adTrackingDocumentSchema = z
  .object({
    version: z.string().min(1).optional().describe("The Collection.Doc+JSON spec version"),
    href: z.string().min(1).optional().describe("URL representation of the resource"),
    attributes: adTrackingDataSchema,
    items: z.array(z.record(z.unknown())).optional().describe("Not used"),
    links: z.record(z.unknown()).optional(),
    errors: z.array(z.record(z.unknown())).optional(),
  })
  .strict();

const userAdDataSchema = z
  .object({
    ipAddress: z
      .string()
      .min(1)
      .optional()
      .describe("TCP/IP address of the client; the server normally derives it from headers"),
    userAgent: z
      .string()
      .min(1)
      .optional()
      .describe("Identifying User-Agent string; the server normally derives it from headers"),
  })
  .strict();

const getAdsInputSchema = z
  .object({
    forceResult: z
      .boolean()
      .optional()
      .describe("Force a synchronous call to the external sponsorship provider"),
    adCount: z
      .number()
      .int()
      .min(1)
      .max(5)
      .optional()
      .describe("How many sponsorship units to request in one call (1-5, default 1)"),
  })
  .strict();

const receiveAdTrackingInputSchema = z
  .object({
    version: z.string().min(1).optional().describe("The Collection.Doc+JSON spec version"),
    href: z.string().min(1).optional().describe("URL representation of the resource"),
    attributes: userAdDataSchema,
    items: z
      .array(adTrackingDocumentSchema)
      .optional()
      .describe("Sponsorship tracking documents to submit to the external provider"),
    links: z.record(z.unknown()).optional(),
    errors: z.array(z.record(z.unknown())).optional(),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_ads",
      description:
        "Request VAST sponsorship units for the current user; returns a 202 when the provider call is queued and a 200 VAST document once cached (GET /v2/ads).",
      method: "GET",
      path: "/v2/ads",
      operationId: "getAds",
      inputSchema: getAdsInputSchema,
      handler: (input) =>
        run(getAdsInputSchema, input, async (parsed): Promise<AdsResponse> =>
          client.getAds({ forceResult: parsed.forceResult, adCount: parsed.adCount })
        ),
    },
    {
      name: "receive_ad_tracking",
      description:
        "Submit VAST tracking information for sponsorship units obtained from GET /v2/ads; responds 204 with no body (POST /v2/ads).",
      method: "POST",
      path: "/v2/ads",
      operationId: "receiveAdTracking",
      inputSchema: receiveAdTrackingInputSchema,
      handler: (input) =>
        run(receiveAdTrackingInputSchema, input, async (parsed): Promise<string> => {
          const document: UserAdDocument = {
            version: parsed.version,
            href: parsed.href,
            attributes: parsed.attributes,
            items: parsed.items as readonly AdTrackingDocument[] | undefined,
            links: parsed.links,
            errors: parsed.errors,
          };
          await client.receiveAdTracking(document);
          return "204 No Content: tracking submitted";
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

export type { AdTrackingDocument, AdTrackingEvent, AdsResponse };
