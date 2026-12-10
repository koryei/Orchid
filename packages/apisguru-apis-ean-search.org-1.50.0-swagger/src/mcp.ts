import { z } from "zod";
import {
  ApiError,
  EanSearchClient,
  type Barcode,
  type IssuingCountry,
  type Product,
  type VerifyChecksum,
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

/** Semantic MCP server exposing every operation of the EAN-Search.org API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ean-search.org-1.50.0-swagger";
const SERVER_VERSION = "1.50.0";

const eanSchema = z
  .number()
  .int()
  .min(0)
  .describe("EAN / barcode number to query, e.g. 4000000000000");

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Output format of the API response (json by default)");

const languageSchema = z
  .number()
  .int()
  .optional()
  .describe("Preferred language id for the product name");

const pageSchema = z.number().int().min(0).optional().describe("Zero-based result page");

const barcodeImageSchema = z
  .object({
    ean: eanSchema,
    width: z.number().int().positive().optional().describe("Image width in pixels (default 102)"),
    height: z.number().int().positive().optional().describe("Image height in pixels (default 50)"),
    format: formatSchema,
  })
  .strict();

const barcodeLookupSchema = z
  .object({
    ean: eanSchema,
    language: languageSchema,
    format: formatSchema,
  })
  .strict();

const barcodePrefixSearchSchema = z
  .object({
    prefix: z.string().min(4).describe("Barcode prefix to search for, at least 4 digits"),
    language: languageSchema,
    page: pageSchema,
    format: formatSchema,
  })
  .strict();

const categorySearchSchema = z
  .object({
    category: z.number().int().min(0).describe("Category number"),
    name: z.string().optional().describe("Name or keywords to search for"),
    language: languageSchema,
    page: pageSchema,
    format: formatSchema,
  })
  .strict();

const issuingCountrySchema = z.object({ ean: eanSchema, format: formatSchema }).strict();

const productSearchSchema = z
  .object({
    name: z.string().min(1).describe("Name or keywords to search for"),
    language: languageSchema,
    page: pageSchema,
    format: formatSchema,
  })
  .strict();

const verifyChecksumSchema = z.object({ ean: eanSchema, format: formatSchema }).strict();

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
export function createMcpTools(client: EanSearchClient): readonly McpTool[] {
  return [
    {
      name: "barcode_image",
      description:
        "Generate a PNG barcode image for an EAN code and return it base64 encoded (GET /barcode-image).",
      method: "GET",
      path: "/barcode-image",
      operationId: "barcode-image",
      inputSchema: barcodeImageSchema,
      handler: (input) =>
        run(barcodeImageSchema, input, async (parsed): Promise<Barcode[]> =>
          client.barcodeImage({
            ean: parsed.ean,
            width: parsed.width,
            height: parsed.height,
            format: parsed.format,
          })
        ),
    },
    {
      name: "barcode_lookup",
      description:
        "Look up an EAN code and return the matching product records (GET /barcode-lookup).",
      method: "GET",
      path: "/barcode-lookup",
      operationId: "barcode-lookup",
      inputSchema: barcodeLookupSchema,
      handler: (input) =>
        run(barcodeLookupSchema, input, async (parsed): Promise<Product[]> =>
          client.barcodeLookup({
            ean: parsed.ean,
            language: parsed.language,
            format: parsed.format,
          })
        ),
    },
    {
      name: "barcode_prefix_search",
      description:
        "Query the database for every barcode sharing a prefix of at least 4 digits (GET /barcode-prefix-search).",
      method: "GET",
      path: "/barcode-prefix-search",
      operationId: "barcode-prefix-search",
      inputSchema: barcodePrefixSearchSchema,
      handler: (input) =>
        run(barcodePrefixSearchSchema, input, async (parsed): Promise<Product[]> =>
          client.barcodePrefixSearch({
            prefix: parsed.prefix,
            language: parsed.language,
            page: parsed.page,
            format: parsed.format,
          })
        ),
    },
    {
      name: "category_search",
      description:
        "Search for products belonging to a category, optionally filtered by name (GET /category-search).",
      method: "GET",
      path: "/category-search",
      operationId: "category-search",
      inputSchema: categorySearchSchema,
      handler: (input) =>
        run(categorySearchSchema, input, async (parsed): Promise<Product[]> =>
          client.categorySearch({
            category: parsed.category,
            name: parsed.name,
            language: parsed.language,
            page: parsed.page,
            format: parsed.format,
          })
        ),
    },
    {
      name: "issuing_country",
      description:
        "Return the issuing country of a barcode, always yielding a result even for unknown products (GET /issuing-country).",
      method: "GET",
      path: "/issuing-country",
      operationId: "issuing-country",
      inputSchema: issuingCountrySchema,
      handler: (input) =>
        run(issuingCountrySchema, input, async (parsed): Promise<IssuingCountry[]> =>
          client.issuingCountry({ ean: parsed.ean, format: parsed.format })
        ),
    },
    {
      name: "product_search",
      description: "Search the EAN database by product name (GET /product-search).",
      method: "GET",
      path: "/product-search",
      operationId: "product-search",
      inputSchema: productSearchSchema,
      handler: (input) =>
        run(productSearchSchema, input, async (parsed): Promise<Product[]> =>
          client.productSearch({
            name: parsed.name,
            language: parsed.language,
            page: parsed.page,
            format: parsed.format,
          })
        ),
    },
    {
      name: "verify_checksum",
      description: "Verify the checksum digit of an EAN code (GET /verify-checksum).",
      method: "GET",
      path: "/verify-checksum",
      operationId: "verify-checksum",
      inputSchema: verifyChecksumSchema,
      handler: (input) =>
        run(verifyChecksumSchema, input, async (parsed): Promise<VerifyChecksum[]> =>
          client.verifyChecksum({ ean: parsed.ean, format: parsed.format })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EanSearchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EanSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EanSearchClient());

export type { Barcode, IssuingCountry, Product, VerifyChecksum };
