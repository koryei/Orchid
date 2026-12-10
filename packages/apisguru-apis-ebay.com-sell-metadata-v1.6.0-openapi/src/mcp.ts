import { z } from "zod";
import {
  EbayMetadataClient,
  type AutomotivePartsCompatibilityPolicyResponse,
  type ClientOptions,
  type ExtendedProducerResponsibilityPolicyResponse,
  type HazardousMaterialDetailsResponse,
  type ItemConditionPolicyResponse,
  type ListingStructurePolicyResponse,
  type NegotiatedPricePolicyResponse,
  type ReturnPolicyResponse,
  type SalesTaxJurisdictions,
} from "./client.js";

const marketplaceId = z
  .string()
  .min(1)
  .describe(
    "The eBay marketplace identifier, for example EBAY_US, EBAY_GB or EBAY_DE. Passed as a path parameter and as the X-EBAY-C-MARKETPLACE-ID header."
  );

const marketplaceIdOptional = z
  .string()
  .min(1)
  .optional()
  .describe("Optional value for the X-EBAY-C-MARKETPLACE-ID request header.");

const filter = z
  .string()
  .min(1)
  .optional()
  .describe(
    "URL-encoded category filter expression limiting the response to selected sections of the category tree, for example categoryIds%3A%7B100%7C101%7D. Maximum of 50 category IDs."
  );

export const GetSalesTaxJurisdictionsInput = z
  .object({
    countryCode: z
      .string()
      .min(2)
      .max(2)
      .describe("Two-letter ISO 3166 country code. eBay provides sales tax jurisdictions for CA and US."),
    marketplaceId: marketplaceIdOptional,
  })
  .strict();

export const GetAutomotivePartsCompatibilityPoliciesInput = z.object({ marketplaceId, filter }).strict();
export const GetExtendedProducerResponsibilityPoliciesInput = z.object({ marketplaceId, filter }).strict();
export const GetHazardousMaterialsLabelsInput = z.object({ marketplaceId }).strict();
export const GetItemConditionPoliciesInput = z.object({ marketplaceId, filter }).strict();
export const GetListingStructurePoliciesInput = z.object({ marketplaceId, filter }).strict();
export const GetNegotiatedPricePoliciesInput = z.object({ marketplaceId, filter }).strict();
export const GetReturnPoliciesInput = z.object({ marketplaceId, filter }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): EbayMetadataClient {
  return new EbayMetadataClient(options);
}

export function createGetSalesTaxJurisdictionsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetSalesTaxJurisdictionsInput>, SalesTaxJurisdictions> {
  return {
    name: "get_sales_tax_jurisdictions",
    description:
      "Retrieve every sales tax jurisdiction for a country so a seller can configure tax tables for the jurisdictions they sell to.",
    method: "GET",
    path: "/country/{countryCode}/sales_tax_jurisdiction",
    operationId: "getSalesTaxJurisdictions",
    inputSchema: GetSalesTaxJurisdictionsInput,
    handler: async (input) => {
      const parsed = GetSalesTaxJurisdictionsInput.parse(input);
      return clientFor(options).getSalesTaxJurisdictions(parsed);
    },
  };
}

export function createGetAutomotivePartsCompatibilityPoliciesTool(
  options: ClientOptions = {}
): McpTool<
  z.infer<typeof GetAutomotivePartsCompatibilityPoliciesInput>,
  AutomotivePartsCompatibilityPolicyResponse
> {
  return {
    name: "get_automotive_parts_compatibility_policies",
    description:
      "Retrieve the eBay policies that define how to list automotive-parts-compatibility items in the categories of a marketplace.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies",
    operationId: "getAutomotivePartsCompatibilityPolicies",
    inputSchema: GetAutomotivePartsCompatibilityPoliciesInput,
    handler: async (input) => {
      const parsed = GetAutomotivePartsCompatibilityPoliciesInput.parse(input);
      return clientFor(options).getAutomotivePartsCompatibilityPolicies(parsed);
    },
  };
}

export function createGetExtendedProducerResponsibilityPoliciesTool(
  options: ClientOptions = {}
): McpTool<
  z.infer<typeof GetExtendedProducerResponsibilityPoliciesInput>,
  ExtendedProducerResponsibilityPolicyResponse
> {
  return {
    name: "get_extended_producer_responsibility_policies",
    description:
      "Retrieve the Extended Producer Responsibility policies for one, multiple, or all eBay categories in a marketplace.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_extended_producer_responsibility_policies",
    operationId: "getExtendedProducerResponsibilityPolicies",
    inputSchema: GetExtendedProducerResponsibilityPoliciesInput,
    handler: async (input) => {
      const parsed = GetExtendedProducerResponsibilityPoliciesInput.parse(input);
      return clientFor(options).getExtendedProducerResponsibilityPolicies(parsed);
    },
  };
}

export function createGetHazardousMaterialsLabelsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetHazardousMaterialsLabelsInput>, HazardousMaterialDetailsResponse> {
  return {
    name: "get_hazardous_materials_labels",
    description:
      "Retrieve hazardous materials label information for a marketplace: signal words, hazard statements and pictograms with descriptions and URLs.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_hazardous_materials_labels",
    operationId: "getHazardousMaterialsLabels",
    inputSchema: GetHazardousMaterialsLabelsInput,
    handler: async (input) => {
      const parsed = GetHazardousMaterialsLabelsInput.parse(input);
      return clientFor(options).getHazardousMaterialsLabels(parsed);
    },
  };
}

export function createGetItemConditionPoliciesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetItemConditionPoliciesInput>, ItemConditionPolicyResponse> {
  return {
    name: "get_item_condition_policies",
    description:
      "Retrieve item condition metadata (supported condition IDs, descriptions and whether a condition is required) for categories of a marketplace.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_item_condition_policies",
    operationId: "getItemConditionPolicies",
    inputSchema: GetItemConditionPoliciesInput,
    handler: async (input) => {
      const parsed = GetItemConditionPoliciesInput.parse(input);
      return clientFor(options).getItemConditionPolicies(parsed);
    },
  };
}

export function createGetListingStructurePoliciesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetListingStructurePoliciesInput>, ListingStructurePolicyResponse> {
  return {
    name: "get_listing_structure_policies",
    description:
      "Retrieve the eBay policies that define the allowed listing structures (for example multi-variation listings) for the categories of a marketplace.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_listing_structure_policies",
    operationId: "getListingStructurePolicies",
    inputSchema: GetListingStructurePoliciesInput,
    handler: async (input) => {
      const parsed = GetListingStructurePoliciesInput.parse(input);
      return clientFor(options).getListingStructurePolicies(parsed);
    },
  };
}

export function createGetNegotiatedPricePoliciesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetNegotiatedPricePoliciesInput>, NegotiatedPricePolicyResponse> {
  return {
    name: "get_negotiated_price_policies",
    description:
      "Retrieve the eBay policies that define the supported negotiated price features (best offer auto-accept, auto-decline and counter-offer) per category.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_negotiated_price_policies",
    operationId: "getNegotiatedPricePolicies",
    inputSchema: GetNegotiatedPricePoliciesInput,
    handler: async (input) => {
      const parsed = GetNegotiatedPricePoliciesInput.parse(input);
      return clientFor(options).getNegotiatedPricePolicies(parsed);
    },
  };
}

export function createGetReturnPoliciesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetReturnPoliciesInput>, ReturnPolicyResponse> {
  return {
    name: "get_return_policies",
    description:
      "Retrieve the eBay policies that define whether a return policy is required per category plus the allowed domestic and international return policy details.",
    method: "GET",
    path: "/marketplace/{marketplace_id}/get_return_policies",
    operationId: "getReturnPolicies",
    inputSchema: GetReturnPoliciesInput,
    handler: async (input) => {
      const parsed = GetReturnPoliciesInput.parse(input);
      return clientFor(options).getReturnPolicies(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetSalesTaxJurisdictionsTool() as McpTool<unknown, unknown>,
  createGetAutomotivePartsCompatibilityPoliciesTool() as McpTool<unknown, unknown>,
  createGetExtendedProducerResponsibilityPoliciesTool() as McpTool<unknown, unknown>,
  createGetHazardousMaterialsLabelsTool() as McpTool<unknown, unknown>,
  createGetItemConditionPoliciesTool() as McpTool<unknown, unknown>,
  createGetListingStructurePoliciesTool() as McpTool<unknown, unknown>,
  createGetNegotiatedPricePoliciesTool() as McpTool<unknown, unknown>,
  createGetReturnPoliciesTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
