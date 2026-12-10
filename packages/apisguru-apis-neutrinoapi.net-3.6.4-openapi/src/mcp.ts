import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Neutrino API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-neutrinoapi.net-3.6.4-openapi";
const SERVER_VERSION = "0.0.1";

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

function tool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  meta: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    schema: Schema;
  },
  call: (parsed: z.infer<Schema>, options: RequestOptions) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: meta.schema,
    handler: (input: unknown) => run(meta.schema, input, (parsed) => call(parsed, {})),
  };
}

const optStr = (description: string) => z.string().min(1).optional().describe(description);
const optInt = (description: string) => z.number().int().optional().describe(description);
const optNum = (description: string) => z.number().optional().describe(description);
const optBool = (description: string) => z.boolean().optional().describe(description);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      client,
      {
        name: "bad_word_filter",
        description: "Detect bad words, swear words and profanity in a given text (POST /bad-word-filter).",
        method: "POST",
        path: "/bad-word-filter",
        operationId: "BadWordFilter",
        schema: z
          .object({
            content: z.string().min(1).describe("The content to scan"),
            catalog: optStr("Which catalog of bad words to use: strict or obscene"),
            censorCharacter: optStr("The character to use to censor out the bad words found"),
          })
          .strict(),
      },
      (p) => client.badWordFilter(p)
    ),
    tool(
      client,
      {
        name: "bin_list_download",
        description: "Download our entire BIN database for direct use on your own systems (GET /bin-list-download).",
        method: "GET",
        path: "/bin-list-download",
        operationId: "BINListDownload",
        schema: z
          .object({
            includeIso3: optBool("Include ISO 3-letter country and currency codes in the data"),
            include8digit: optBool("Include 8-digit and higher BIN codes"),
          })
          .strict(),
      },
      (p) => client.binListDownload(p)
    ),
    tool(
      client,
      {
        name: "bin_lookup",
        description: "Perform a BIN (Bank Identification Number) or IIN lookup (GET /bin-lookup).",
        method: "GET",
        path: "/bin-lookup",
        operationId: "BINLookup",
        schema: z
          .object({
            binNumber: z.string().min(1).describe("The BIN or IIN number (first 6, 8 or 10 digits of a card)"),
            customerIp: optStr("Pass in the customers IP address for extra information"),
          })
          .strict(),
      },
      (p) => client.binLookup(p)
    ),
    tool(
      client,
      {
        name: "browser_bot",
        description:
          "Browser bot can extract content, interact with keyboard and mouse events, and execute JavaScript on a website (POST /browser-bot).",
        method: "POST",
        path: "/browser-bot",
        operationId: "BrowserBot",
        schema: z
          .object({
            url: z.string().min(1).describe("The URL to load"),
            delay: optInt("Delay in seconds to wait before capturing any page data"),
            exec: z.array(z.string()).optional().describe("JavaScript statements to execute on the website"),
            ignoreCertificateErrors: optBool("Ignore any TLS/SSL certificate errors"),
            selector: optStr("CSS selector used to extract content from the page DOM"),
            timeout: optInt("Timeout in seconds"),
            userAgent: optStr("Override the browsers default user-agent string"),
          })
          .strict(),
      },
      (p) => client.browserBot(p)
    ),
    tool(
      client,
      {
        name: "convert",
        description: "A currency and unit conversion tool (GET /convert).",
        method: "GET",
        path: "/convert",
        operationId: "Convert",
        schema: z
          .object({
            fromValue: z.string().min(1).describe("The value to convert from (e.g. 10.95)"),
            fromType: z.string().min(1).describe("The type of the value to convert from (e.g. USD)"),
            toType: z.string().min(1).describe("The type to convert to (e.g. EUR)"),
          })
          .strict(),
      },
      (p) => client.convert(p)
    ),
    tool(
      client,
      {
        name: "domain_lookup",
        description: "Retrieve domain name details and detect potentially malicious domains (GET /domain-lookup).",
        method: "GET",
        path: "/domain-lookup",
        operationId: "DomainLookup",
        schema: z
          .object({
            host: z.string().min(1).describe("A domain name, hostname, FQDN, URL, HTML link or email address"),
            live: optBool("Perform various live checks and realtime reconnaissance"),
          })
          .strict(),
      },
      (p) => client.domainLookup(p)
    ),
    tool(
      client,
      {
        name: "email_validate",
        description: "Parse, validate and clean an email address (GET /email-validate).",
        method: "GET",
        path: "/email-validate",
        operationId: "EmailValidate",
        schema: z
          .object({
            email: z.string().min(1).describe("An email address"),
            fixTypos: optBool("Automatically attempt to fix typos in the address"),
          })
          .strict(),
      },
      (p) => client.emailValidate(p)
    ),
    tool(
      client,
      {
        name: "email_verify",
        description: "SMTP based email address verification (GET /email-verify).",
        method: "GET",
        path: "/email-verify",
        operationId: "EmailVerify",
        schema: z
          .object({
            email: z.string().min(1).describe("An email address"),
            fixTypos: optBool("Automatically attempt to fix typos in the address"),
          })
          .strict(),
      },
      (p) => client.emailVerify(p)
    ),
    tool(
      client,
      {
        name: "geocode_address",
        description: "Geocode an address, partial address or just the name of a place (GET /geocode-address).",
        method: "GET",
        path: "/geocode-address",
        operationId: "GeocodeAddress",
        schema: z
          .object({
            address: optStr("The full address, partial address or place name"),
            houseNumber: optStr("The house/building number to locate"),
            street: optStr("The street/road name to locate"),
            city: optStr("The city/town name to locate"),
            county: optStr("The county/region name to locate"),
            state: optStr("The state name to locate"),
            postalCode: optStr("The postal code to locate"),
            countryCode: optStr("Limit result to this country"),
            languageCode: optStr("The language to display results in"),
            fuzzySearch: optBool("Recursively fuzzy search when no matches are found"),
          })
          .strict(),
      },
      (p) => client.geocodeAddress(p)
    ),
    tool(
      client,
      {
        name: "geocode_reverse",
        description: "Convert a geographic coordinate into a real world address (GET /geocode-reverse).",
        method: "GET",
        path: "/geocode-reverse",
        operationId: "GeocodeReverse",
        schema: z
          .object({
            latitude: z.string().min(1).describe("The location latitude in decimal degrees format"),
            longitude: z.string().min(1).describe("The location longitude in decimal degrees format"),
            languageCode: optStr("The language to display results in"),
            zoom: optStr("The zoom level to respond with: address, street, city, state or country"),
          })
          .strict(),
      },
      (p) => client.geocodeReverse(p)
    ),
    tool(
      client,
      {
        name: "hlr_lookup",
        description: "Connect to the global mobile cellular network and retrieve mobile device status (GET /hlr-lookup).",
        method: "GET",
        path: "/hlr-lookup",
        operationId: "HLRLookup",
        schema: z
          .object({
            number: z.string().min(1).describe("A phone number"),
            countryCode: optStr("ISO 2-letter country code the number is based in"),
          })
          .strict(),
      },
      (p) => client.hlrLookup(p)
    ),
    tool(
      client,
      {
        name: "host_reputation",
        description: "Check the reputation of a host against blacklists and blocklists (GET /host-reputation).",
        method: "GET",
        path: "/host-reputation",
        operationId: "HostReputation",
        schema: z
          .object({
            host: z.string().min(1).describe("An IP address, domain name, FQDN or URL"),
            listRating: optInt("Only check lists with this rating or better"),
            zones: optStr("Only check these DNSBL zones/hosts, comma-separated"),
          })
          .strict(),
      },
      (p) => client.hostReputation(p)
    ),
    tool(
      client,
      {
        name: "html_clean",
        description: "Clean and sanitize untrusted HTML (POST /html-clean).",
        method: "POST",
        path: "/html-clean",
        operationId: "HTMLClean",
        schema: z
          .object({
            content: z.string().min(1).describe("The HTML content"),
            outputType: z.string().min(1).describe("The level of sanitization"),
          })
          .strict(),
      },
      (p) => client.htmlClean(p)
    ),
    tool(
      client,
      {
        name: "html_render",
        description: "Render HTML content to PDF, JPG or PNG (POST /html-render).",
        method: "POST",
        path: "/html-render",
        operationId: "HTMLRender",
        schema: z
          .object({
            content: z.string().min(1).describe("The HTML content"),
            css: optStr("Inject custom CSS into the HTML"),
            delay: optInt("Number of seconds to wait before rendering the page"),
            footer: optStr("The footer HTML to insert into each page"),
            format: optStr("Which format to output: PDF, PNG or JPG"),
            grayscale: optBool("Render the final document in grayscale"),
            header: optStr("The header HTML to insert into each page"),
            ignoreCertificateErrors: optBool("Ignore any TLS/SSL certificate errors"),
            imageHeight: optInt("Image height in pixels"),
            imageWidth: optInt("Image width in pixels"),
            landscape: optBool("Set the document to landscape orientation"),
            margin: optNum("The document margin in mm"),
            marginBottom: optNum("The document bottom margin in mm"),
            marginLeft: optNum("The document left margin in mm"),
            marginRight: optNum("The document right margin in mm"),
            marginTop: optNum("The document top margin in mm"),
            pageHeight: optNum("Set the PDF page height explicitly in mm"),
            pageSize: optStr("Set the document page size"),
            pageWidth: optNum("Set the PDF page width explicitly in mm"),
            timeout: optInt("Timeout in seconds"),
            title: optStr("The document title"),
            zoom: optNum("Set the zoom factor when rendering the page"),
          })
          .strict(),
      },
      (p) => client.htmlRender(p)
    ),
    tool(
      client,
      {
        name: "image_resize",
        description: "Resize an image and output as either JPEG or PNG (POST /image-resize).",
        method: "POST",
        path: "/image-resize",
        operationId: "ImageResize",
        schema: z
          .object({
            imageUrl: z.string().min(1).describe("The URL or Base64 encoded Data URL for the source image"),
            width: z.number().int().describe("The width to resize to in px"),
            height: optInt("The height to resize to in px"),
            bgColor: optStr("The image background color in hexadecimal notation"),
            format: optStr("The output image format, png or jpg"),
            resizeMode: optStr("The resize mode: scale, pad or crop"),
          })
          .strict(),
      },
      (p) => client.imageResize(p)
    ),
    tool(
      client,
      {
        name: "image_watermark",
        description: "Watermark one image with another image (POST /image-watermark).",
        method: "POST",
        path: "/image-watermark",
        operationId: "ImageWatermark",
        schema: z
          .object({
            imageUrl: z.string().min(1).describe("The URL or Base64 encoded Data URL for the source image"),
            watermarkUrl: z.string().min(1).describe("The URL or Base64 encoded Data URL for the watermark image"),
            width: optInt("Resize the resulting image to this width in px"),
            height: optInt("Resize the resulting image to this height in px"),
            bgColor: optStr("The image background color in hexadecimal notation"),
            format: optStr("The output image format, png or jpg"),
            opacity: optInt("The opacity of the watermark (0 to 100)"),
            position: optStr("The position of the watermark image"),
            resizeMode: optStr("The resize mode: scale, pad or crop"),
          })
          .strict(),
      },
      (p) => client.imageWatermark(p)
    ),
    tool(
      client,
      {
        name: "ip_blocklist",
        description: "Detect potentially malicious or dangerous IP addresses (GET /ip-blocklist).",
        method: "GET",
        path: "/ip-blocklist",
        operationId: "IPBlocklist",
        schema: z
          .object({
            ip: z.string().min(1).describe("An IPv4 or IPv6 address"),
            vpnLookup: optBool("Include public VPN provider IP addresses"),
          })
          .strict(),
      },
      (p) => client.ipBlocklist(p)
    ),
    tool(
      client,
      {
        name: "ip_blocklist_download",
        description: "This API is a direct feed to our IP blocklist data (GET /ip-blocklist-download).",
        method: "GET",
        path: "/ip-blocklist-download",
        operationId: "IPBlocklistDownload",
        schema: z
          .object({
            format: optStr("The data format, CSV or TXT"),
            includeVpn: optBool("Include public VPN provider addresses"),
            cidr: optBool("Output IPs using CIDR notation"),
            ip6: optBool("Output the IPv6 version of the blocklist"),
          })
          .strict(),
      },
      (p) => client.ipBlocklistDownload(p)
    ),
    tool(
      client,
      {
        name: "ip_info",
        description: "Get location information about an IP address and do reverse DNS lookups (GET /ip-info).",
        method: "GET",
        path: "/ip-info",
        operationId: "IPInfo",
        schema: z
          .object({
            ip: z.string().min(1).describe("IPv4 or IPv6 address"),
            reverseLookup: optBool("Do a reverse DNS (PTR) lookup"),
          })
          .strict(),
      },
      (p) => client.ipInfo(p)
    ),
    tool(
      client,
      {
        name: "ip_probe",
        description: "Execute a realtime network probe against an IPv4 or IPv6 address (GET /ip-probe).",
        method: "GET",
        path: "/ip-probe",
        operationId: "IPProbe",
        schema: z.object({ ip: z.string().min(1).describe("IPv4 or IPv6 address") }).strict(),
      },
      (p) => client.ipProbe(p)
    ),
    tool(
      client,
      {
        name: "phone_playback",
        description: "Make an automated call to any valid phone number and playback an audio message (POST /phone-playback).",
        method: "POST",
        path: "/phone-playback",
        operationId: "PhonePlayback",
        schema: z
          .object({
            number: z.string().min(1).describe("The phone number to call in international format"),
            audioUrl: z.string().min(1).describe("A URL to a valid audio file (MP3, WAV or OGG)"),
            limit: optInt("Limit the total number of calls allowed to the supplied phone number"),
            limitTtl: optInt("The TTL in days that the limit option remembers a phone number"),
          })
          .strict(),
      },
      (p) => client.phonePlayback(p)
    ),
    tool(
      client,
      {
        name: "phone_validate",
        description: "Parse, validate and get location information about a phone number (GET /phone-validate).",
        method: "GET",
        path: "/phone-validate",
        operationId: "PhoneValidate",
        schema: z
          .object({
            number: z.string().min(1).describe("A phone number in international or local format"),
            countryCode: optStr("ISO 2-letter country code the number is based in"),
            ip: optStr("A users IP address used to infer the country"),
          })
          .strict(),
      },
      (p) => client.phoneValidate(p)
    ),
    tool(
      client,
      {
        name: "phone_verify",
        description: "Make an automated call to any valid phone number and playback a unique security code (POST /phone-verify).",
        method: "POST",
        path: "/phone-verify",
        operationId: "PhoneVerify",
        schema: z
          .object({
            number: z.string().min(1).describe("The phone number to send the verification code to"),
            codeLength: optInt("The number of digits to use in the security code (between 4 and 12)"),
            countryCode: optStr("ISO 2-letter country code the number is based in"),
            languageCode: optStr("The language to playback the verification code in"),
            limit: optInt("Limit the total number of calls allowed to the supplied phone number"),
            limitTtl: optInt("The TTL in days that the limit option remembers a phone number"),
            playbackDelay: optInt("The delay in milliseconds between playback of each code digit"),
            securityCode: optInt("Pass in your own security code"),
          })
          .strict(),
      },
      (p) => client.phoneVerify(p)
    ),
    tool(
      client,
      {
        name: "qr_code",
        description: "Generate a QR code as a PNG image (POST /qr-code).",
        method: "POST",
        path: "/qr-code",
        operationId: "QRCode",
        schema: z
          .object({
            content: z.string().min(1).describe("The content to encode into the QR code"),
            bgColor: optStr("The QR code background color"),
            fgColor: optStr("The QR code foreground color"),
            height: optInt("The height of the QR code in px"),
            width: optInt("The width of the QR code in px"),
          })
          .strict(),
      },
      (p) => client.qrCode(p)
    ),
    tool(
      client,
      {
        name: "sms_verify",
        description: "Send a unique security code to any mobile device via SMS (POST /sms-verify).",
        method: "POST",
        path: "/sms-verify",
        operationId: "SMSVerify",
        schema: z
          .object({
            number: z.string().min(1).describe("The phone number to send a verification code to"),
            codeLength: optInt("The number of digits to use in the security code (between 4 and 12)"),
            countryCode: optStr("ISO 2-letter country code the number is based in"),
            languageCode: optStr("The language to send the verification code in"),
            limit: optInt("Limit the total number of SMS allowed to the supplied phone number"),
            limitTtl: optInt("The TTL in days that the limit option remembers a phone number"),
            securityCode: optInt("Pass in your own security code"),
          })
          .strict(),
      },
      (p) => client.smsVerify(p)
    ),
    tool(
      client,
      {
        name: "ua_lookup",
        description: "Parse, validate and get detailed user-agent information (GET /ua-lookup).",
        method: "GET",
        path: "/ua-lookup",
        operationId: "UALookup",
        schema: z
          .object({
            ua: z.string().min(1).describe("The user-agent string to lookup"),
            uaVersion: optStr("The UA-Full-Version header or uaFullVersion"),
            uaPlatform: optStr("The UA-Platform header or platform"),
            uaPlatformVersion: optStr("The UA-Platform-Version header or platformVersion"),
            uaMobile: optStr("The UA-Mobile header or mobile"),
            deviceModel: optStr("The UA-Model header or model, or a device model name"),
            deviceBrand: optStr("The device brand or manufacturer name"),
          })
          .strict(),
      },
      (p) => client.uaLookup(p)
    ),
    tool(
      client,
      {
        name: "url_info",
        description: "Parse, analyze and retrieve content from the supplied URL (GET /url-info).",
        method: "GET",
        path: "/url-info",
        operationId: "URLInfo",
        schema: z
          .object({
            url: z.string().min(1).describe("The URL to probe"),
            fetchContent: optBool("Return the response if the URL responds with html, text, json or xml"),
            ignoreCertificateErrors: optBool("Ignore any TLS/SSL certificate errors"),
            timeout: optInt("Timeout in seconds"),
            retry: optInt("Try again this many times if the request fails"),
          })
          .strict(),
      },
      (p) => client.urlInfo(p)
    ),
    tool(
      client,
      {
        name: "verify_security_code",
        description: "Check if a security code sent via SMS Verify or Phone Verify is valid (GET /verify-security-code).",
        method: "GET",
        path: "/verify-security-code",
        operationId: "VerifySecurityCode",
        schema: z
          .object({
            securityCode: z.string().min(1).describe("The security code to verify"),
            limitBy: optStr("Enable brute-force protection by limiting attempts per identifier"),
          })
          .strict(),
      },
      (p) => client.verifySecurityCode(p)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
