import { z } from "zod";
import { BdssClient, type ClientOptions } from "./client.js";

const DateRangeFields = {
  fromYear: z.number().int().optional().describe("Year from when product files are needed, for example 1999."),
  toYear: z.number().int().optional().describe("Year until when product files are needed, for example 2000."),
  fromMonth: z.number().int().min(1).max(12).optional().describe("Month from when product files are needed, 1-12."),
  toMonth: z.number().int().min(1).max(12).optional().describe("Month until when product files are needed, 1-12."),
  fromDay: z.number().int().min(1).max(31).optional().describe("Day from when product files are needed, 1-31."),
  toDay: z.number().int().min(1).max(31).optional().describe("Day until when product files are needed, 1-31."),
};

const HierarchyField = z
  .enum(["true", "false"])
  .optional()
  .describe("Include the product hierarchy in the response. Defaults to false.");

export const ProductsWithLatestInput = z.object({}).strict();

export const ProductsByNameInput = z
  .object({
    productName: z.string().min(1).describe('Full or partial product name, for example "Trademark".'),
    ...DateRangeFields,
    hierarchy: HierarchyField,
    maxFiles: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of files to retrieve per product. Use -1 for all files. Defaults to 20."),
  })
  .strict();

export const PopularProductsInput = z.object({}).strict();

export const ProductsTreeInput = z.object({}).strict();

export const ProductSubTreeInput = z
  .object({
    shortName: z.string().min(1).describe('Exact product short name, for example "PTISSD".'),
  })
  .strict();

export const ProductsByShortNameInput = z
  .object({
    shortName: z.string().min(1).describe('Product short name, for example "PTGRSP".'),
    ...DateRangeFields,
    fromDate: z.string().optional().describe('Start date as "YYYY-MM-DD". Takes priority over year/month/day fields.'),
    toDate: z.string().optional().describe('End date as "YYYY-MM-DD". Takes priority over year/month/day fields.'),
    hierarchy: HierarchyField,
  })
  .strict();

export const LatestProductFilesInput = z
  .object({
    shortName: z.string().min(1).describe('Product short name, for example "PTGRSP".'),
    year: z.number().int().optional().describe("Release year of the product files, for example 2001."),
    hierarchy: HierarchyField,
  })
  .strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function createProductTools(options: ClientOptions = {}): readonly McpTool[] {
  return [
    {
      name: "get_products_with_latest_product_files",
      description: "Returns all bulk data products with their latest released files.",
      method: "GET",
      path: "/products/all/latest",
      operationId: "getProductsWithLatestProductFiles",
      inputSchema: ProductsWithLatestInput,
      handler: async (input: unknown) => {
        ProductsWithLatestInput.parse(input);
        return new BdssClient(options).getProductsWithLatestProductFiles();
      },
    },
    {
      name: "get_products_by_name",
      description:
        "Searches bulk data services by full or partial product name and optional release date range.",
      method: "GET",
      path: "/products/byname/{productName}",
      operationId: "getProductsByName",
      inputSchema: ProductsByNameInput,
      handler: async (input: unknown) => {
        const parsed = ProductsByNameInput.parse(input);
        return new BdssClient(options).getProductsByName(parsed);
      },
    },
    {
      name: "get_popular_products",
      description: "Returns the most popular bulk data products along with their latest files.",
      method: "GET",
      path: "/products/popular",
      operationId: "getPopulartProducts",
      inputSchema: PopularProductsInput,
      handler: async (input: unknown) => {
        PopularProductsInput.parse(input);
        return new BdssClient(options).getPopulartProducts();
      },
    },
    {
      name: "get_products_tree",
      description:
        "Returns short names and parent/child relationships for the whole bulk data product hierarchy.",
      method: "GET",
      path: "/products/tree",
      operationId: "getProductsTree",
      inputSchema: ProductsTreeInput,
      handler: async (input: unknown) => {
        ProductsTreeInput.parse(input);
        return new BdssClient(options).getProductsTree();
      },
    },
    {
      name: "get_product_sub_tree",
      description: "Returns the product hierarchy subtree rooted at the given product short name.",
      method: "GET",
      path: "/products/tree/{shortName}",
      operationId: "getProductSubTree",
      inputSchema: ProductSubTreeInput,
      handler: async (input: unknown) => {
        const parsed = ProductSubTreeInput.parse(input);
        return new BdssClient(options).getProductSubTree(parsed.shortName);
      },
    },
    {
      name: "get_products_by_short_name",
      description:
        "Returns a product and its associated files by short name, filtered by a release date range.",
      method: "GET",
      path: "/products/{shortName}",
      operationId: "getProductsByShortName",
      inputSchema: ProductsByShortNameInput,
      handler: async (input: unknown) => {
        const parsed = ProductsByShortNameInput.parse(input);
        return new BdssClient(options).getProductsByShortName(parsed);
      },
    },
    {
      name: "get_latest_product_files_by_product_id_and_time",
      description: "Returns a product with the latest files released within the given year.",
      method: "GET",
      path: "/products/{shortName}/latest",
      operationId: "getLatestProductFilesByProductIdAndTime",
      inputSchema: LatestProductFilesInput,
      handler: async (input: unknown) => {
        const parsed = LatestProductFilesInput.parse(input);
        return new BdssClient(options).getLatestProductFilesByProductIdAndTime(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createProductTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
