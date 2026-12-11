import { z } from "zod";
import {
  ApiError,
  AuthorizedBuyersMarketplaceClient,
  ENDPOINT_ROWS,
  OP_PREFIX,
  pathKeys,
  redactSecrets,
  type ClientOptions,
  type EndpointRow,
  type QueryParams,
} from "./client";
import { byteLength } from "./http";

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

/** Semantic MCP server exposing every operation of the Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi";
const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* Input budget guards (ReDoS / oversized / deep-nesting denial of service) */
/* ------------------------------------------------------------------ */

/** Maximum serialized MCP tool input accepted before Zod runs. */
export const MAX_MCP_INPUT_BYTES = 256_000;
/** Maximum JSON nesting depth accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_DEPTH = 16;
/** Maximum number of nodes accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_NODES = 20_000;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Counters threaded through the single budget walk. */
interface Budget {
  nodes: number;
  /** Lower bound of the serialized JSON length, accumulated while walking. */
  size: number;
}

function walkBudget(value: unknown, depth: number, budget: Budget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_MCP_INPUT_NODES) {
    throw new Error("MCP input exceeds node budget");
  }
  if (depth > MAX_MCP_INPUT_DEPTH) {
    throw new Error("MCP input exceeds nesting budget");
  }
  if (typeof value === "string") {
    budget.size += value.length;
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkBudget(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (BLOCKED_KEYS.has(key)) {
        throw new Error(`Blocked prototype-polluting key: ${key}`);
      }
      budget.size += key.length;
      walkBudget(record[key], depth + 1, budget);
    }
  }
}

/**
 * Fail fast on hostile MCP inputs: oversized payloads, pathological nesting,
 * node-count blowups and prototype-polluting keys. Runs before Zod so the
 * schemas never see unbounded data, and never serializes an input whose size
 * is already known to be within budget.
 */
export function assertInputBudget(input: unknown): void {
  if (input === undefined || input === null) {
    return;
  }
  if (typeof input === "string") {
    if (byteLength(input) > MAX_MCP_INPUT_BYTES) {
      throw new Error("MCP input exceeds size budget");
    }
    return;
  }
  if (typeof input !== "object") {
    return;
  }
  const budget: Budget = { nodes: 0, size: 0 };
  walkBudget(input, 0, budget);
  if (budget.size > MAX_MCP_INPUT_BYTES) {
    throw new Error("MCP input exceeds size budget");
  }
  if (JSON.stringify(input) === undefined) {
    throw new Error("MCP input is not JSON serializable");
  }
}

/* ------------------------------------------------------------------ */
/* Shared schema fragments                                            */
/* ------------------------------------------------------------------ */

const MAX_NAME = 255;
const MAX_FILTER = 1_000;

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).max(4_096).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().max(128).optional().describe("JSONP callback name."),
  fields: z.string().max(1_024).optional().describe("Selector specifying which fields to include."),
  key: z.string().max(256).optional().describe("API key."),
  oauthToken: z.string().max(4_096).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller."),
  uploadProtocol: z.string().max(64).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().max(64).optional().describe("Legacy upload protocol for media requests."),
};

const pageShape = {
  pageSize: z.number().int().positive().max(1_000).optional().describe("Maximum number of results per page."),
  pageToken: z.string().min(1).max(4_096).optional().describe("Token identifying the page of results."),
};

const TRAVERSAL_NAME = /(^|[/\\])\.\.?([/\\]|$)/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const resourceName = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .refine((value) => !TRAVERSAL_NAME.test(value), "Path traversal is not allowed")
  .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");

const filterShape = z.string().max(MAX_FILTER).optional();

const moneySchema = z
  .object({
    currencyCode: z.string().max(8).optional().describe("ISO 4217 currency code."),
    units: z.string().max(32).optional().describe("Whole units of the amount."),
    nanos: z.number().int().optional().describe("Nano units of the amount."),
  })
  .strict();

const priceSchema = z
  .object({
    amount: moneySchema.optional().describe("The actual price with currency."),
    type: z.enum(["TYPE_UNSPECIFIED", "CPM", "CPD"]).optional().describe("Pricing type."),
  })
  .strict();

const criteriaTargetingSchema = z
  .object({
    excludedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to exclude."),
    targetedCriteriaIds: z.array(z.string().max(64)).max(500).optional().describe("Numeric IDs to include."),
  })
  .strict();

const adSizeSchema = z
  .object({
    type: z.enum(["TYPE_UNSPECIFIED", "PIXEL", "INTERSTITIAL", "NATIVE", "FLUID"]).optional(),
    width: z.string().max(32).optional(),
    height: z.string().max(32).optional(),
  })
  .strict();

const inventorySizeTargetingSchema = z
  .object({
    excludedInventorySizes: z.array(adSizeSchema).max(200).optional(),
    targetedInventorySizes: z.array(adSizeSchema).max(200).optional(),
  })
  .strict();

const contactSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    email: z.string().max(320).optional(),
  })
  .strict();

const preferredDealTermsSchema = z.object({ fixedPrice: priceSchema.optional() }).strict();

const programmaticGuaranteedTermsSchema = z
  .object({
    fixedPrice: priceSchema.optional(),
    guaranteedLooks: z.string().max(64).optional(),
    impressionCap: z.string().max(64).optional(),
    minimumDailyLooks: z.string().max(64).optional(),
    percentShareOfVoice: z.string().max(64).optional(),
    reservationType: z.enum(["RESERVATION_TYPE_UNSPECIFIED", "STANDARD", "SPONSORSHIP"]).optional(),
  })
  .strict();

const noteSchema = z
  .object({
    note: z.string().max(1024).optional().describe("Text of the note."),
    createTime: z.string().max(64).optional(),
    creatorRole: z.enum(["BUYER_SELLER_ROLE_UNSPECIFIED", "BUYER", "SELLER"]).optional(),
  })
  .strict();

const dealSchema = z
  .object({
    name: resourceName.optional(),
    displayName: z.string().max(MAX_NAME).optional(),
    description: z.string().max(2_000).optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    proposalRevision: z.string().max(64).optional(),
    publisherProfile: resourceName.optional(),
    estimatedGrossSpend: moneySchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
    targeting: z
      .object({
        geoTargeting: criteriaTargetingSchema.optional(),
        userListTargeting: criteriaTargetingSchema.optional(),
        inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const clientSchema = z
  .object({
    displayName: z.string().max(255).optional().describe("Display name shown to publishers."),
    partnerClientId: z.string().max(255).optional().describe("Buyer-namespaced unique identifier."),
    role: z
      .enum(["CLIENT_ROLE_UNSPECIFIED", "CLIENT_DEAL_VIEWER", "CLIENT_DEAL_NEGOTIATOR", "CLIENT_DEAL_APPROVER"])
      .optional()
      .describe("Role assigned to the client."),
    sellerVisible: z.boolean().optional().describe("Whether sellers can see the client."),
  })
  .strict();

const clientUserSchema = z
  .object({
    email: z.string().email().max(320).optional().describe("Email address unique within the client."),
  })
  .strict();

const subscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to subscribe.") })
  .strict();

const unsubscribeClientsSchema = z
  .object({ clients: z.array(resourceName).max(500).optional().describe("Client buyers to unsubscribe.") })
  .strict();

const sendRfpSchema = z
  .object({
    displayName: z.string().max(MAX_NAME).optional(),
    publisherProfile: resourceName.optional(),
    flightStartTime: z.string().max(64).optional(),
    flightEndTime: z.string().max(64).optional(),
    note: z.string().max(1024).optional(),
    client: resourceName.optional(),
    buyerContacts: z.array(contactSchema).max(100).optional(),
    estimatedGrossSpend: moneySchema.optional(),
    geoTargeting: criteriaTargetingSchema.optional(),
    inventorySizeTargeting: inventorySizeTargetingSchema.optional(),
    preferredDealTerms: preferredDealTermsSchema.optional(),
    programmaticGuaranteedTerms: programmaticGuaranteedTermsSchema.optional(),
  })
  .strict();

const addCreativeSchema = z
  .object({ creative: z.string().min(1).max(MAX_NAME).optional().describe("Creative resource name.") })
  .strict();

const acceptProposalSchema = z
  .object({ proposalRevision: z.string().max(64).optional().describe("Last known proposal revision.") })
  .strict();

const pauseSchema = z
  .object({ reason: z.string().max(1000).optional().describe("Reason shown to the seller.") })
  .strict();

const addNoteSchema = z.object({ note: noteSchema.optional() }).strict();

const batchUpdateDealsSchema = z
  .object({
    requests: z
      .array(z.object({ deal: dealSchema.optional(), updateMask: z.string().max(1_024).optional() }).strict())
      .max(100)
      .optional()
      .describe("Deal update requests."),
  })
  .strict();

const emptyBodySchema = z.object({}).strict();

/* ------------------------------------------------------------------ */
/* Tool plumbing                                                      */
/* ------------------------------------------------------------------ */

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

/**
 * Per-operation schema extras, keyed by SDK method name: the request body
 * schema and the operation-specific query parameters. Everything else
 * (path parameters, common parameters, pagination) is derived from the row.
 */
interface ToolExtras {
  readonly body?: z.ZodTypeAny;
  readonly query?: z.ZodRawShape;
}

const TOOL_EXTRAS: Readonly<Record<string, ToolExtras>> = {
  subscribeClients: { body: subscribeClientsSchema },
  unsubscribeClients: { body: unsubscribeClientsSchema },
  sendRfp: { body: sendRfpSchema },
  addCreative: { body: addCreativeSchema },
  acceptProposal: { body: acceptProposalSchema },
  pauseFinalizedDeal: { body: pauseSchema },
  patchDeal: { body: dealSchema, query: { updateMask: z.string().max(1_024).optional() } },
  createClient: { body: clientSchema },
  createClientUser: { body: clientUserSchema },
  batchUpdateDeals: { body: batchUpdateDealsSchema },
  addNote: { body: addNoteSchema },
  listClients: { query: { filter: filterShape } },
  listProposals: { query: { filter: filterShape } },
  listPublisherProfiles: { query: { filter: filterShape } },
  listFinalizedDeals: { query: { filter: filterShape, orderBy: z.string().max(256).optional() } },
};

/** `auctionPackages.subscribeClients` -> `buyers_auction_packages_subscribe_clients`. */
function toolName(suffix: string): string {
  return `buyers_${suffix.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/\./g, "_").toLowerCase()}`;
}

/** `proposals.deals.patch` -> `Proposals deals patch`. */
function describeSuffix(suffix: string): string {
  const words = suffix.replace(/\./g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Build the strict input schema of one tool from its table row. */
function toolSchema(row: EndpointRow): z.ZodTypeAny {
  const [method, path, , name] = row;
  const extras = TOOL_EXTRAS[name] ?? {};
  const pathShape: z.ZodRawShape = {};
  for (const key of pathKeys(path)) {
    pathShape[key] = resourceName;
  }
  const bodyShape: z.ZodRawShape =
    method === "GET" || method === "DELETE" ? {} : { body: (extras.body ?? emptyBodySchema).optional() };
  return z
    .object({
      ...commonShape,
      ...(method === "GET" ? pageShape : {}),
      ...extras.query,
      ...pathShape,
      ...bodyShape,
    })
    .strict();
}

/**
 * Precomputed dispatch plan of one tool: which input keys are path
 * parameters (so the handler never re-scans the template) and whether the
 * row carries a body.
 */
interface ToolPlan {
  readonly pathKeySet: ReadonlySet<string>;
  readonly hasBody: boolean;
}

function planFor(path: string, method: string): ToolPlan {
  return {
    pathKeySet: new Set(pathKeys(path)),
    hasBody: method !== "GET" && method !== "DELETE",
  };
}

/** Split validated tool input into path parameters, query and body. */
function toolExecute(
  client: AuthorizedBuyersMarketplaceClient,
  row: EndpointRow,
  plan: ToolPlan,
  input: Record<string, unknown>
): Promise<unknown> {
  const pathParams: Record<string, string> = {};
  const query: Record<string, unknown> = {};
  for (const key of Object.keys(input)) {
    const value = input[key];
    if (value === undefined) {
      continue;
    }
    if (plan.pathKeySet.has(key)) {
      pathParams[key] = String(value);
    } else if (key !== "body") {
      query[key] = value;
    }
  }
  return plan.hasBody
    ? client.call(row, pathParams, input.body, query as QueryParams)
    : client.call(row, pathParams, query as QueryParams);
}

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                     */
/* ------------------------------------------------------------------ */

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AuthorizedBuyersMarketplaceClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => {
    const [method, path, suffix] = row;
    const inputSchema = toolSchema(row);
    const plan = planFor(path, method);
    return {
      name: toolName(suffix),
      description: `${describeSuffix(suffix)} (${method} ${path}).`,
      method,
      path,
      operationId: OP_PREFIX + suffix,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertInputBudget(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        try {
          return textResult(await toolExecute(client, row, plan, parsed.data as Record<string, unknown>));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AuthorizedBuyersMarketplaceClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AuthorizedBuyersMarketplaceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AuthorizedBuyersMarketplaceClient());

export type { ClientOptions };
