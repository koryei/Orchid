import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CampaignSettings,
  type ClientOptions,
  type FileUploadOptions,
  type JsonPayload,
  type MerchantNameAddPayload,
  type ReceiptFeedbackAddPayload,
  type StoragePayload,
  type UrlPayload,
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

/** Semantic MCP server exposing every operation of the TAGGUN Receipt OCR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-taggun.io-1.15.0-swagger";
const SERVER_VERSION = "1.15.0";

const languageSchema = z
  .enum(["en", "es", "fr", "jp", "he", "iw", "et", "lv", "lt", "fi", "el", "zh"])
  .describe("Language hint; omit for auto detection");

const sharedUploadFields = {
  file: z.instanceof(Blob).describe("Receipt file (PDF, JPG, PNG, GIF, HEIC) under 20MB"),
  filename: z.string().min(1).optional().describe("Optional filename for the uploaded blob"),
  refresh: z.boolean().optional().describe("Force re-processing when the receipt is already stored"),
  incognito: z.boolean().optional().describe("Avoid saving the receipt in storage"),
  ipAddress: z.string().optional().describe("IP address of the end user"),
  near: z.string().optional().describe("Geo location hint such as city, state, country"),
  ignoreMerchantName: z.string().optional().describe("Merchant name to ignore when detected"),
  language: languageSchema.optional(),
  extractTime: z.boolean().optional().describe("Return the time found on the receipt"),
  subAccountId: z.string().max(50).optional().describe("Sub-account ID for billing"),
  referenceId: z.string().max(50).optional().describe("Unique reference ID for feedback and training"),
};

const uploadShape = z.object(sharedUploadFields).strict();

const matchFileShape = z
  .object({
    ...sharedUploadFields,
    primaryKeywords: z.array(z.string().min(1)).optional().describe("Primary keywords to match"),
    secondaryKeywords: z.array(z.string().min(1)).optional().describe("Lower confidence secondary keywords"),
    stopWords: z.array(z.string().min(1)).optional().describe("Words that negate a match"),
  })
  .strict();

const encodedShape = z
  .object({
    image: z.string().min(1).describe("Base64 encoded receipt image"),
    filename: z.string().min(1).describe("Filename of the encoded image"),
    contentType: z.string().min(1).describe("MIME type of the encoded image"),
    extractTime: z.boolean().optional(),
    ignoreMerchantName: z.string().optional(),
    incognito: z.boolean().optional(),
    ipAddress: z.string().optional(),
    language: languageSchema.optional(),
    near: z.string().optional(),
    referenceId: z.string().max(50).optional(),
    refresh: z.boolean().optional(),
    subAccountId: z.string().max(50).optional(),
  })
  .strict();

const storageShape = z
  .object({
    md5: z.string().min(1).describe("MD5 hash of the stored receipt"),
    contentType: z.string().min(1).describe("MIME type of the stored receipt"),
    extractTime: z.boolean().optional(),
    ignoreMerchantName: z.string().optional(),
    ipAddress: z.string().optional(),
    language: languageSchema.optional(),
    near: z.string().optional(),
    referenceId: z.string().max(50).optional(),
    refresh: z.boolean().optional(),
    subAccountId: z.string().max(50).optional(),
  })
  .strict();

const urlShape = z
  .object({
    url: z.string().url().describe("HTTPS URL containing the receipt file"),
    headers: z.record(z.string()).optional().describe("Custom headers forwarded to the target URL"),
    extractTime: z.boolean().optional(),
    ignoreMerchantName: z.string().optional(),
    incognito: z.boolean().optional(),
    ipAddress: z.string().optional(),
    language: languageSchema.optional(),
    near: z.string().optional(),
    referenceId: z.string().max(50).optional(),
    refresh: z.boolean().optional(),
    subAccountId: z.string().max(50).optional(),
  })
  .strict();

const feedbackShape = z
  .object({
    referenceId: z.string().min(1).describe("Reference ID of the receipt being corrected"),
    currencyCode: z.string().optional(),
    date: z.string().optional(),
    masterCategory: z.string().optional(),
    merchantName: z.string().optional(),
    taxAmount: z.number().optional(),
    totalAmount: z.number().optional(),
  })
  .strict();

const merchantNameShape = z
  .object({ merchantName: z.string().min(1).describe("Merchant name keyword to learn") })
  .strict();

const campaignIdShape = z.object({ campaignId: z.string().min(1).max(50) }).strict();

const rangeShape = z.object({ min: z.number(), max: z.number(), skip: z.boolean().optional() }).strict();

const settingsShape = z
  .object({
    campaignId: z.string().min(1).max(50).describe("Campaign whose settings are written"),
    balanceOwing: rangeShape.optional(),
    date: z.object({ start: z.string(), end: z.string() }).strict().optional(),
    merchantNames: z
      .object({ list: z.array(z.string()).optional(), returnFromTheList: z.boolean().optional(), skip: z.boolean().optional() })
      .strict()
      .optional(),
    productCodes: z.object({ list: z.array(z.string()).optional(), skip: z.boolean().optional() }).strict().optional(),
    productLineItems: z
      .object({ names: z.array(z.string()).optional(), quantity: rangeShape.optional(), totalPrice: rangeShape.optional(), skip: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const getSettingsShape = z.object({ campaignId: z.string().min(1).max(50) }).strict();

const emptyShape = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function uploadParams(parsed: z.infer<typeof uploadShape>): FileUploadOptions {
  return { ...parsed };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "add_receipt_feedback",
      description: "Add manually verified receipt data for feedback and training (POST /api/account/v1/feedback).",
      method: "POST",
      path: "/api/account/v1/feedback",
      operationId: "postApiAccountV1Feedback",
      inputSchema: feedbackShape,
      handler: (input) =>
        run(feedbackShape, input, (parsed) => client.addFeedback(parsed as ReceiptFeedbackAddPayload)),
    },
    {
      name: "add_merchant_name",
      description: "Teach the account model a new merchant name keyword (POST /api/account/v1/merchantname/add).",
      method: "POST",
      path: "/api/account/v1/merchantname/add",
      operationId: "postApiAccountV1MerchantnameAdd",
      inputSchema: merchantNameShape,
      handler: (input) =>
        run(merchantNameShape, input, (parsed) => client.addMerchantName(parsed as MerchantNameAddPayload)),
    },
    {
      name: "match_receipt_file",
      description: "Deprecated: match a receipt against keywords by uploading a file (POST /api/receipt/v1/match/file).",
      method: "POST",
      path: "/api/receipt/v1/match/file",
      operationId: "postApiReceiptV1MatchFile",
      inputSchema: matchFileShape,
      handler: (input) => run(matchFileShape, input, (parsed) => client.matchReceiptFile(parsed)),
    },
    {
      name: "transcribe_simple_encoded",
      description: "Transcribe a base64 encoded receipt image from JSON (POST /api/receipt/v1/simple/encoded).",
      method: "POST",
      path: "/api/receipt/v1/simple/encoded",
      operationId: "postApiReceiptV1SimpleEncoded",
      inputSchema: encodedShape,
      handler: (input) =>
        run(encodedShape, input, (parsed) => client.transcribeSimpleEncoded(parsed as JsonPayload)),
    },
    {
      name: "transcribe_simple_file",
      description: "Transcribe a receipt by uploading an image file (POST /api/receipt/v1/simple/file).",
      method: "POST",
      path: "/api/receipt/v1/simple/file",
      operationId: "postApiReceiptV1SimpleFile",
      inputSchema: uploadShape,
      handler: (input) =>
        run(uploadShape, input, (parsed) => client.transcribeSimpleFile(uploadParams(parsed))),
    },
    {
      name: "transcribe_simple_storage",
      description: "Deprecated: transcribe a receipt already in storage (POST /api/receipt/v1/simple/storage).",
      method: "POST",
      path: "/api/receipt/v1/simple/storage",
      operationId: "postApiReceiptV1SimpleStorage",
      inputSchema: storageShape,
      handler: (input) =>
        run(storageShape, input, (parsed) => client.transcribeSimpleStorage(parsed as StoragePayload)),
    },
    {
      name: "transcribe_simple_url",
      description: "Transcribe a receipt from a remote URL (POST /api/receipt/v1/simple/url).",
      method: "POST",
      path: "/api/receipt/v1/simple/url",
      operationId: "postApiReceiptV1SimpleUrl",
      inputSchema: urlShape,
      handler: (input) => run(urlShape, input, (parsed) => client.transcribeSimpleUrl(parsed as UrlPayload)),
    },
    {
      name: "transcribe_verbose_encoded",
      description: "Transcribe a base64 encoded receipt with detailed entities (POST /api/receipt/v1/verbose/encoded).",
      method: "POST",
      path: "/api/receipt/v1/verbose/encoded",
      operationId: "postApiReceiptV1VerboseEncoded",
      inputSchema: encodedShape,
      handler: (input) =>
        run(encodedShape, input, (parsed) => client.transcribeVerboseEncoded(parsed as JsonPayload)),
    },
    {
      name: "transcribe_verbose_file",
      description: "Transcribe an uploaded receipt with detailed entities (POST /api/receipt/v1/verbose/file).",
      method: "POST",
      path: "/api/receipt/v1/verbose/file",
      operationId: "postApiReceiptV1VerboseFile",
      inputSchema: uploadShape,
      handler: (input) =>
        run(uploadShape, input, (parsed) => client.transcribeVerboseFile(uploadParams(parsed))),
    },
    {
      name: "transcribe_verbose_storage",
      description: "Deprecated: detailed transcription of a stored receipt (POST /api/receipt/v1/verbose/storage).",
      method: "POST",
      path: "/api/receipt/v1/verbose/storage",
      operationId: "postApiReceiptV1VerboseStorage",
      inputSchema: storageShape,
      handler: (input) =>
        run(storageShape, input, (parsed) => client.transcribeVerboseStorage(parsed as StoragePayload)),
    },
    {
      name: "transcribe_verbose_url",
      description: "Detailed transcription of a receipt from a URL (POST /api/receipt/v1/verbose/url).",
      method: "POST",
      path: "/api/receipt/v1/verbose/url",
      operationId: "postApiReceiptV1VerboseUrl",
      inputSchema: urlShape,
      handler: (input) => run(urlShape, input, (parsed) => client.transcribeVerboseUrl(parsed as UrlPayload)),
    },
    {
      name: "validate_campaign_file",
      description: "Validate an uploaded receipt against a campaign (POST /api/validation/v1/campaign/file).",
      method: "POST",
      path: "/api/validation/v1/campaign/file",
      operationId: "postApiValidationV1CampaignFile",
      inputSchema: z.object({ ...sharedUploadFields, campaignId: z.string().min(1).max(50) }).strict(),
      handler: (input) =>
        run(
          z.object({ ...sharedUploadFields, campaignId: z.string().min(1).max(50) }).strict(),
          input,
          (parsed) => client.validateCampaignFile(parsed)
        ),
    },
    {
      name: "validate_campaign_product_file",
      description: "Validate user-submitted product info on an uploaded receipt (POST /api/validation/v1/campaign/product-validation/file).",
      method: "POST",
      path: "/api/validation/v1/campaign/product-validation/file",
      operationId: "postApiValidationV1CampaignProductvalidationFile",
      inputSchema: z
        .object({ ...sharedUploadFields, productVerificationNumber: z.string().min(1).max(50) })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...sharedUploadFields, productVerificationNumber: z.string().min(1).max(50) }).strict(),
          input,
          (parsed) => client.validateCampaignProductFile(parsed)
        ),
    },
    {
      name: "create_campaign_settings",
      description: "Create validation settings for a campaign (POST /api/validation/v1/campaign/settings/create/{campaignId}).",
      method: "POST",
      path: "/api/validation/v1/campaign/settings/create/{campaignId}",
      operationId: "postApiValidationV1CampaignSettingsCreateCampaignid",
      inputSchema: settingsShape,
      handler: (input) =>
        run(settingsShape, input, async (parsed) => {
          const { campaignId, ...settings } = parsed;
          return client.createCampaignSettings(campaignId, settings as CampaignSettings);
        }),
    },
    {
      name: "delete_campaign_settings",
      description: "Delete validation settings of a campaign (DELETE /api/validation/v1/campaign/settings/delete/{campaignId}).",
      method: "DELETE",
      path: "/api/validation/v1/campaign/settings/delete/{campaignId}",
      operationId: "deleteApiValidationV1CampaignSettingsDeleteCampaignid",
      inputSchema: campaignIdShape,
      handler: (input) =>
        run(campaignIdShape, input, (parsed) => client.deleteCampaignSettings(parsed.campaignId)),
    },
    {
      name: "list_campaign_settings",
      description: "List every campaign setting ID of the account (GET /api/validation/v1/campaign/settings/list).",
      method: "GET",
      path: "/api/validation/v1/campaign/settings/list",
      operationId: "getApiValidationV1CampaignSettingsList",
      inputSchema: emptyShape,
      handler: (input) => run(emptyShape, input, () => client.listCampaignSettings()),
    },
    {
      name: "update_campaign_settings",
      description: "Update validation settings of a campaign (PUT /api/validation/v1/campaign/settings/update/{campaignId}).",
      method: "PUT",
      path: "/api/validation/v1/campaign/settings/update/{campaignId}",
      operationId: "putApiValidationV1CampaignSettingsUpdateCampaignid",
      inputSchema: settingsShape,
      handler: (input) =>
        run(settingsShape, input, async (parsed) => {
          const { campaignId, ...settings } = parsed;
          return client.updateCampaignSettings(campaignId, settings as CampaignSettings);
        }),
    },
    {
      name: "get_campaign_settings",
      description: "Read validation settings of a campaign (GET /api/validation/v1/campaign/settings/{campaignId}).",
      method: "GET",
      path: "/api/validation/v1/campaign/settings/{campaignId}",
      operationId: "getApiValidationV1CampaignSettingsCampaignid",
      inputSchema: getSettingsShape,
      handler: (input) =>
        run(getSettingsShape, input, (parsed) => client.getCampaignSettings(parsed.campaignId)),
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
