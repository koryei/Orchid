import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutoQRCode,
  type BatchQRCode,
  type BinaryPayload,
  type ContactQRCode,
  type CryptoPaymentQRCode,
  type EmailQRCode,
  type GeolocationQRCode,
  type ImageMetadata,
  type PhoneQRCode,
  type SMSQRCode,
  type TextQRCode,
  type WiFiQRCode,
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

/** Semantic MCP server exposing every operation of the LinQR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-linqr.app-2.0-openapi";
const SERVER_VERSION = "2.0.0";

const colorSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Color as CSS3 name, hex value, rgb()/rgba() or hsl()/hsla() string");

const shapeSchema = z.string().min(1).max(64).describe("Shape name of the QR Code element");

const styleSchema = z
  .object({
    module: z
      .object({ color: colorSchema.optional(), shape: shapeSchema.optional() })
      .strict()
      .optional()
      .describe("Appearance of the QR Code modules"),
    inner_eye: z
      .object({ color: colorSchema.optional(), shape: shapeSchema.optional() })
      .strict()
      .optional()
      .describe("Appearance of the inner eyes"),
    outer_eye: z
      .object({ color: colorSchema.optional(), shape: shapeSchema.optional() })
      .strict()
      .optional()
      .describe("Appearance of the outer eyes"),
    background: z
      .object({ color: colorSchema.optional() })
      .strict()
      .optional()
      .describe("Background color; omitted means a transparent background"),
  })
  .strict()
  .optional()
  .describe("Appearance parameters of modules, eyes and background");

const sizeSchema = z
  .object({
    width: z.number().int().min(10).max(10_000).optional().describe("Image width in pixels"),
    quiet_zone: z.number().int().min(0).max(64).optional().describe("Quiet zone width in modules"),
    error_correction: z.enum(["L", "M", "Q", "H"]).optional().describe("Error correction level"),
  })
  .strict()
  .optional()
  .describe("Dimensions and error correction of the generated QR Code");

const imageSchema = z
  .object({
    uri: z
      .string()
      .min(1)
      .describe("Icon name (icon://...), stored image id or external image URL"),
    modules: z.boolean().optional().describe("Whether modules below the image stay visible"),
  })
  .strict()
  .optional()
  .describe("Custom image placed in the center of the QR Code");

const outputSchema = z
  .object({
    filename: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[\w.@() -]+$/, "filename may only contain word characters, dots, @, parentheses, spaces and dashes")
      .optional()
      .describe("Output filename without extension"),
    format: z.enum(["svg", "png", "pdf", "ps", "jpeg", "webp"]).optional().describe("Output image format"),
  })
  .strict()
  .optional()
  .describe("Name and format of the returned image");

const batchOutputSchema = z
  .object({
    filename: z.string().min(1).max(255).optional().describe("Archive filename"),
    format: z.enum(["zip", "tgz"]).optional().describe("Archive format"),
  })
  .strict()
  .optional()
  .describe("Name and format of the returned archive");

const textDataSchema = z.string().min(1).describe("Arbitrary text or URL encoded in the QR Code");

const wifiDataSchema = z
  .object({
    ssid: z.string().min(1).describe("WiFi network name"),
    password: z.string().optional().describe("WiFi password"),
    security: z.enum(["WEP", "WPA", "nopass"]).optional().describe("WiFi security mode"),
    hidden: z.boolean().optional().describe("Whether the network is hidden"),
  })
  .strict()
  .describe("WiFi access point credentials");

const recipientSchema = z.union([z.string().min(1), z.record(z.string())]);

const emailDataSchema = z
  .object({
    to: z.union([recipientSchema, z.array(recipientSchema)]).describe("Recipient address(es)"),
    cc: z.union([recipientSchema, z.array(recipientSchema)]).optional().describe("Carbon copy"),
    bcc: z.union([recipientSchema, z.array(recipientSchema)]).optional().describe("Blind carbon copy"),
    subject: z.string().optional().describe("Message subject"),
    body: z.string().optional().describe("Message body"),
  })
  .strict()
  .describe("E-mail template");

const contactDataSchema = z
  .object({
    encoding: z.enum(["vcard", "mecard"]).describe("Business card encoding"),
    first_name: z.string().optional().describe("Given name"),
    last_name: z.string().optional().describe("Family name"),
    display_name: z.string().optional().describe("Displayed full name"),
    organization: z.string().optional().describe("Company or organisation"),
    title: z.string().optional().describe("Job title"),
    email: z.string().optional().describe("E-mail address"),
    phone: z.string().optional().describe("Landline number"),
    cell_phone: z.string().optional().describe("Mobile number"),
    url: z.string().optional().describe("Website"),
    street: z.string().optional().describe("Street address"),
    city: z.string().optional().describe("City"),
    region: z.string().optional().describe("Region or state"),
    zip_code: z.string().optional().describe("Postal code"),
    country: z.string().optional().describe("Country"),
    memo: z.string().optional().describe("Free-form note"),
  })
  .passthrough()
  .describe("Electronic business card");

const cryptoDataSchema = z
  .object({
    currency: z.enum(["bitcoin", "bitcoincash", "ethereum", "litecoin", "dash"]).describe("Payment currency"),
    address: z.string().min(1).describe("Wallet address"),
    amount: z.number().gt(0).optional().describe("Decimal payment amount"),
    label: z.string().optional().describe("Label of the wallet address"),
    message: z.string().optional().describe("Transfer description"),
  })
  .strict()
  .describe("Cryptocurrency payment parameters");

const phoneDataSchema = z
  .object({ phone: z.string().min(1).describe("Telephone number to dial") })
  .strict()
  .describe("Telephone number");

const smsDataSchema = z
  .object({
    to: z.string().min(1).describe("Recipient number"),
    message: z.string().optional().describe("Message template"),
  })
  .strict()
  .describe("SMS payload");

const geoDataSchema = z
  .object({
    latitude: z.number().min(-90).max(90).describe("Location latitude"),
    longitude: z.number().min(-180).max(180).describe("Location longitude"),
    format: z.enum(["google", "rfc5870"]).optional().describe("Geolocation URI format"),
  })
  .strict()
  .describe("Geographic coordinates");

const autoDataSchema = z
  .union([
    textDataSchema,
    wifiDataSchema,
    emailDataSchema,
    contactDataSchema,
    cryptoDataSchema,
    phoneDataSchema,
    smsDataSchema,
    geoDataSchema,
  ])
  .describe("QR Code payload; the data type is recognised automatically");

function envelope<Data extends z.ZodTypeAny>(data: Data) {
  return z
    .object({
      data,
      image: imageSchema,
      size: sizeSchema,
      style: styleSchema,
      output: outputSchema,
    })
    .strict();
}

const autoBodySchema = envelope(autoDataSchema);
const textBodySchema = envelope(textDataSchema);
const wifiBodySchema = envelope(wifiDataSchema);
const emailBodySchema = envelope(emailDataSchema);
const contactBodySchema = envelope(contactDataSchema);
const cryptoBodySchema = envelope(cryptoDataSchema);
const phoneBodySchema = envelope(phoneDataSchema);
const smsBodySchema = envelope(smsDataSchema);
const geoBodySchema = envelope(geoDataSchema);

const batchBodySchema = z
  .object({
    items: z.array(autoBodySchema).min(1).describe("QR Codes to generate in one archive"),
    output: batchOutputSchema,
  })
  .strict();

const emptySchema = z.object({}).strict();

const imageIdSchema = z
  .object({ id: z.string().uuid().describe("Identifier of an image stored in LinQR storage") })
  .strict();

const imageUploadSchema = z
  .object({
    image_base64: z
      .string()
      .min(1)
      .describe("Base64 encoded binary image content (maximum 1 MiB decoded)"),
    filename: z.string().min(1).max(255).optional().describe("Source file name"),
    content_type: z.string().min(1).max(128).optional().describe("MIME type of the uploaded image"),
  })
  .strict();

function isBinaryPayload(value: unknown): value is BinaryPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "bytes" in value &&
    (value as BinaryPayload).bytes instanceof Uint8Array
  );
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data instanceof Uint8Array) {
    text = `[binary ${data.byteLength} bytes]`;
  } else if (isBinaryPayload(data)) {
    text = `[binary ${data.bytes.byteLength} bytes, ${data.contentType}]`;
  } else {
    text = JSON.stringify(data);
  }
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function decodeBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "qr_code_batch",
      description:
        "Generate an archive (zip or tgz) containing many QR Codes plus an items.json manifest in a single request (POST /batch/qrcode).",
      method: "POST",
      path: "/batch/qrcode",
      operationId: "qrCodeBatch_batch_qrcode_post",
      inputSchema: batchBodySchema,
      handler: (input) =>
        run(batchBodySchema, input, async (parsed) => client.qrCodeBatch(parsed as BatchQRCode)),
    },
    {
      name: "list_all_images",
      description:
        "List every image hosted in LinQR storage; an empty array means none are stored (GET /images).",
      method: "GET",
      path: "/images",
      operationId: "imageListAll_images_get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ImageMetadata[]> => client.imageListAll()),
    },
    {
      name: "upload_image",
      description:
        "Upload a binary image (base64 encoded) into LinQR storage and return its metadata, including the id usable as a badge (POST /images).",
      method: "POST",
      path: "/images",
      operationId: "imageUpload_images_post",
      inputSchema: imageUploadSchema,
      handler: (input) =>
        run(imageUploadSchema, input, async (parsed) => {
          const blob = new Blob([decodeBase64(parsed.image_base64)], {
            type: parsed.content_type ?? "application/octet-stream",
          });
          return client.imageUpload(blob, parsed.filename ?? "image.png");
        }),
    },
    {
      name: "delete_image",
      description: "Delete a single image hosted in LinQR storage by its identifier (DELETE /images/{id}).",
      method: "DELETE",
      path: "/images/{id}",
      operationId: "imageDelete_images__id__delete",
      inputSchema: imageIdSchema,
      handler: (input) =>
        run(imageIdSchema, input, async (parsed) => {
          await client.imageDelete(parsed.id);
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_image",
      description: "Fetch the metadata of a single image hosted in LinQR storage (GET /images/{id}).",
      method: "GET",
      path: "/images/{id}",
      operationId: "imageList_images__id__get",
      inputSchema: imageIdSchema,
      handler: (input) =>
        run(imageIdSchema, input, async (parsed): Promise<ImageMetadata> => client.imageList(parsed.id)),
    },
    {
      name: "generate_qr_code",
      description:
        "Generate a QR Code for any automatically recognised data type (text, WiFi, e-mail, contact, crypto, phone, SMS, geolocation) (POST /qrcode).",
      method: "POST",
      path: "/qrcode",
      operationId: "dispatcher_qrcode_post",
      inputSchema: autoBodySchema,
      handler: (input) =>
        run(autoBodySchema, input, async (parsed) => client.qrCode(parsed as AutoQRCode)),
    },
    {
      name: "generate_contact_qr_code",
      description:
        "Generate a QR Code storing an electronic business card (vCard or MeCard) so scanners can add the contact (POST /qrcode/contact).",
      method: "POST",
      path: "/qrcode/contact",
      operationId: "dispatcher_qrcode_contact_post",
      inputSchema: contactBodySchema,
      handler: (input) =>
        run(contactBodySchema, input, async (parsed) => client.qrCodeContact(parsed as ContactQRCode)),
    },
    {
      name: "generate_crypto_qr_code",
      description:
        "Generate a QR Code for a cryptocurrency transfer with currency, wallet address and optional amount (POST /qrcode/crypto).",
      method: "POST",
      path: "/qrcode/crypto",
      operationId: "dispatcher_qrcode_crypto_post",
      inputSchema: cryptoBodySchema,
      handler: (input) =>
        run(cryptoBodySchema, input, async (parsed) => client.qrCodeCrypto(parsed as CryptoPaymentQRCode)),
    },
    {
      name: "generate_email_qr_code",
      description:
        "Generate a QR Code pre-filling an e-mail (to, cc, bcc, subject, body) so scanners open the mail client (POST /qrcode/email).",
      method: "POST",
      path: "/qrcode/email",
      operationId: "dispatcher_qrcode_email_post",
      inputSchema: emailBodySchema,
      handler: (input) =>
        run(emailBodySchema, input, async (parsed) => client.qrCodeEmail(parsed as EmailQRCode)),
    },
    {
      name: "generate_geo_qr_code",
      description:
        "Generate a QR Code with geographic coordinates so scanners open the maps application (POST /qrcode/geo).",
      method: "POST",
      path: "/qrcode/geo",
      operationId: "dispatcher_qrcode_geo_post",
      inputSchema: geoBodySchema,
      handler: (input) =>
        run(geoBodySchema, input, async (parsed) => client.qrCodeGeo(parsed as GeolocationQRCode)),
    },
    {
      name: "generate_phone_qr_code",
      description:
        "Generate a QR Code with a telephone number so scanners open the dialer (POST /qrcode/phone).",
      method: "POST",
      path: "/qrcode/phone",
      operationId: "dispatcher_qrcode_phone_post",
      inputSchema: phoneBodySchema,
      handler: (input) =>
        run(phoneBodySchema, input, async (parsed) => client.qrCodePhone(parsed as PhoneQRCode)),
    },
    {
      name: "generate_sms_qr_code",
      description:
        "Generate a QR Code pre-filling an SMS (recipient and message) so scanners open the messaging app (POST /qrcode/sms).",
      method: "POST",
      path: "/qrcode/sms",
      operationId: "dispatcher_qrcode_sms_post",
      inputSchema: smsBodySchema,
      handler: (input) =>
        run(smsBodySchema, input, async (parsed) => client.qrCodeSms(parsed as SMSQRCode)),
    },
    {
      name: "generate_text_qr_code",
      description:
        "Generate a QR Code containing arbitrary text or a URL that scanners can display or open (POST /qrcode/text).",
      method: "POST",
      path: "/qrcode/text",
      operationId: "dispatcher_qrcode_text_post",
      inputSchema: textBodySchema,
      handler: (input) =>
        run(textBodySchema, input, async (parsed) => client.qrCodeText(parsed as TextQRCode)),
    },
    {
      name: "generate_wifi_qr_code",
      description:
        "Generate a QR Code with WiFi credentials (SSID, password, security mode) so scanners join the network (POST /qrcode/wifi).",
      method: "POST",
      path: "/qrcode/wifi",
      operationId: "dispatcher_qrcode_wifi_post",
      inputSchema: wifiBodySchema,
      handler: (input) =>
        run(wifiBodySchema, input, async (parsed) => client.qrCodeWifi(parsed as WiFiQRCode)),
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

export type {
  AutoQRCode,
  BatchQRCode,
  BinaryPayload,
  ContactQRCode,
  CryptoPaymentQRCode,
  EmailQRCode,
  GeolocationQRCode,
  ImageMetadata,
  PhoneQRCode,
  SMSQRCode,
  TextQRCode,
  WiFiQRCode,
};
