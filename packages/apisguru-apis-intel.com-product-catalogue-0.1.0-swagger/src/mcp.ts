import { z } from "zod";
import {
  ProductCatalogueClient,
  type ClientOptions,
  type CodenameResponse,
  type OrderingInfoResponse,
  type ProductInfoResponse,
  type ProductListResponse,
} from "./client.js";

export const LOCALE_GEOS = [
  "zh-TW",
  "de-DE",
  "en-US",
  "es-ES",
  "fr-FR",
  "it-IT",
  "ja-JP",
  "ko-KR",
  "nl-NL",
  "pl-PL",
  "pt-BR",
  "ru-RU",
  "sv-SE",
  "th-TH",
  "tr-TR",
  "ur-PK",
  "id-ID",
  "uk-UA",
  "vi-VN",
  "si-LK",
  "en-NE",
  "zh-CN",
  "en-UK",
  "es-MX",
  "pt-PT",
  "bn-BD",
  "en-EG",
  "en-AU",
  "en-CA",
  "en-NZ",
  "en-IE",
  "en-VE",
  "en-CO",
  "en-PE",
  "en-AR",
  "en-PH",
  "es-CL",
  "en-HK",
  "en-IN",
  "en-MY",
  "en-SG",
  "en-ZA",
  "es-XL",
  "fr-CA",
  "en-XR",
  "en-XA",
] as const;

export const LocaleGeoSchema = z.enum(LOCALE_GEOS);

export const ProductListInput = z
  .object({
    localeGeoId: LocaleGeoSchema.describe("Locale and geo code used to get localised data."),
    categoryId: z
      .string()
      .min(1)
      .optional()
      .describe('Category ids, e.g. ["873"]. Either categoryId or productId is mandatory.'),
    productId: z
      .string()
      .min(1)
      .optional()
      .describe('Product ids, e.g. ["123003"]. Either categoryId or productId is mandatory.'),
    highlights: z
      .string()
      .min(1)
      .optional()
      .describe('Specification values to pull, e.g. ["CoreCount", "StatusCodeText"].'),
    sort: z
      .string()
      .min(1)
      .optional()
      .describe('Sort fields as objects, e.g. [{"field":"name","order":"ASC"}].'),
    filters: z
      .string()
      .min(1)
      .optional()
      .describe('Filter objects, e.g. [{"type":"specvalue","name":"ThreadCount","gteq":"4"}].'),
    perPage: z.number().int().positive().optional().describe("Number of products per page."),
    pageNo: z.number().int().positive().optional().describe("Page number for pagination."),
  })
  .strict();

export const ProductInfoInput = z
  .object({
    localeGeoId: LocaleGeoSchema.describe("Locale and geo code used to get localised data."),
    productId: z
      .string()
      .min(1)
      .describe('Product ids to fetch, max 40, e.g. ["223","224"].'),
    includeReference: z
      .string()
      .min(1)
      .optional()
      .describe('Pass "true" to include variant/compatible info. Default is false.'),
  })
  .strict();

export const OrderingInfoInput = z
  .object({
    productId: z.string().min(1).describe('Product ids, e.g. ["123003"].'),
    localeGeoId: LocaleGeoSchema.describe("Locale and geo code used to get localised data."),
  })
  .strict();

export const CodenameInput = z
  .object({
    localeGeoId: LocaleGeoSchema.describe("Locale and geo code used to get localised data."),
  })
  .strict();

export type ProductListInput = z.infer<typeof ProductListInput>;
export type ProductInfoInput = z.infer<typeof ProductInfoInput>;
export type OrderingInfoInput = z.infer<typeof OrderingInfoInput>;
export type CodenameInput = z.infer<typeof CodenameInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createProductListTool(
  options: ClientOptions = {}
): McpTool<ProductListInput, ProductListResponse> {
  return {
    name: "get_product_list",
    description:
      "Find Intel products by product id or category id with pagination, sorting, highlighting and filtering.",
    method: "GET",
    path: "/api/products/get-products",
    operationId: "getProductList",
    inputSchema: ProductListInput,
    handler: async (input: ProductListInput): Promise<ProductListResponse> => {
      const parsed = ProductListInput.parse(input);
      return new ProductCatalogueClient(options).getProductList(parsed);
    },
  };
}

export function createProductInfoTool(
  options: ClientOptions = {}
): McpTool<ProductInfoInput, ProductInfoResponse> {
  return {
    name: "get_product_info",
    description:
      "Get complete technical specification, media assets and reference details for up to 40 Intel product ids.",
    method: "GET",
    path: "/api/products/get-products-info",
    operationId: "getProductInfo",
    inputSchema: ProductInfoInput,
    handler: async (input: ProductInfoInput): Promise<ProductInfoResponse> => {
      const parsed = ProductInfoInput.parse(input);
      return new ProductCatalogueClient(options).getProductInfo(parsed);
    },
  };
}

export function createOrderingInfoTool(
  options: ClientOptions = {}
): McpTool<OrderingInfoInput, OrderingInfoResponse> {
  return {
    name: "get_ordering_info",
    description: "Fetch ordering code details (MM numbers, tray and boxed codes) for Intel product ids.",
    method: "GET",
    path: "/api/products/get-ordering-info",
    operationId: "getorderinginfo",
    inputSchema: OrderingInfoInput,
    handler: async (input: OrderingInfoInput): Promise<OrderingInfoResponse> => {
      const parsed = OrderingInfoInput.parse(input);
      return new ProductCatalogueClient(options).getOrderingInfo(parsed);
    },
  };
}

export function createCodenameTool(options: ClientOptions = {}): McpTool<CodenameInput, CodenameResponse> {
  return {
    name: "get_codename",
    description: "List Intel product codenames with their display text and URL slug for a locale.",
    method: "GET",
    path: "/api/products/get-codename",
    operationId: "getCodeName",
    inputSchema: CodenameInput,
    handler: async (input: CodenameInput): Promise<CodenameResponse> => {
      const parsed = CodenameInput.parse(input);
      return new ProductCatalogueClient(options).getCodeName(parsed);
    },
  };
}

export type AnyMcpTool =
  | McpTool<ProductListInput, ProductListResponse>
  | McpTool<ProductInfoInput, ProductInfoResponse>
  | McpTool<OrderingInfoInput, OrderingInfoResponse>
  | McpTool<CodenameInput, CodenameResponse>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createProductListTool(),
  createProductInfoTool(),
  createOrderingInfoTool(),
  createCodenameTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
