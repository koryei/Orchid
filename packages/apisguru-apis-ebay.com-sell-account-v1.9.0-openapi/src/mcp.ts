import { z } from "zod";
import {
  EbayAccountClient,
  type ClientOptions,
  type CustomPolicy,
  type CustomPolicyCreateRequest,
  type CustomPolicyRequest,
  type CustomPolicyResponse,
  type FulfillmentPolicy,
  type FulfillmentPolicyResponse,
  type JsonObject,
  type KycResponse,
  type PaymentPolicy,
  type PaymentPolicyResponse,
  type PaymentsProgramOnboardingResponse,
  type PaymentsProgramResponse,
  type Program,
  type Programs,
  type RateTableResponse,
  type ReturnPolicy,
  type ReturnPolicyResponse,
  type SalesTax,
  type SalesTaxBase,
  type SalesTaxes,
  type SellerEligibilityMultiProgramResponse,
  type SellingPrivileges,
  type SetFulfillmentPolicyResponse,
  type SetPaymentPolicyResponse,
  type SetReturnPolicyResponse,
  type SubscriptionResponse,
} from "./client.js";

const marketplaceHeader = z
  .string()
  .min(1)
  .describe(
    "Value for the X-EBAY-C-MARKETPLACE-ID request header, for example EBAY_US, EBAY_GB, EBAY_DE or EBAY_AU."
  );

const optionalMarketplaceHeader = marketplaceHeader.optional();

const policyTypes = z
  .string()
  .min(1)
  .optional()
  .describe("Comma-delimited custom policy types: PRODUCT_COMPLIANCE and/or TAKE_BACK. Omit for all types.");

const programTypes = z
  .string()
  .min(1)
  .optional()
  .describe("Comma-separated list of eBay advertising programs. Omit to check every program.");

const jsonBody = z.record(z.unknown()).describe("Request payload for the operation, as a JSON object.");

function idField(name: string, description: string): z.ZodString {
  return z.string().min(1).describe(`${name}: ${description}`);
}

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function makeTool<TSchema extends z.ZodTypeAny, TOutput>(tool: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: TSchema;
  handler: (input: z.infer<TSchema>) => Promise<TOutput>;
}): McpTool<z.infer<TSchema>, TOutput> {
  return tool;
}

function clientFor(options: ClientOptions): EbayAccountClient {
  return new EbayAccountClient(options);
}

export function createGetAdvertisingEligibilityTool(
  options: ClientOptions = {}
): McpTool<{ programTypes?: string; marketplaceId?: string }, SellerEligibilityMultiProgramResponse> {
  return makeTool({
    name: "get_advertising_eligibility",
    description:
      "Check the seller's eligibility status for eBay advertising programs, optionally limited to specific program types.",
    method: "GET",
    path: "/advertising_eligibility",
    operationId: "getAdvertisingEligibility",
    inputSchema: z.object({ programTypes, marketplaceId: optionalMarketplaceHeader }).strict(),
    handler: (input) => clientFor(options).getAdvertisingEligibility(input),
  });
}

export function createGetCustomPoliciesTool(
  options: ClientOptions = {}
): McpTool<{ policyTypes?: string; marketplaceId?: string }, CustomPolicyResponse> {
  return makeTool({
    name: "get_custom_policies",
    description: "Retrieve the seller's custom policies (product compliance and take-back) for a marketplace.",
    method: "GET",
    path: "/custom_policy/",
    operationId: "getCustomPolicies",
    inputSchema: z.object({ policyTypes, marketplaceId: optionalMarketplaceHeader }).strict(),
    handler: (input) => clientFor(options).getCustomPolicies(input),
  });
}

export function createCreateCustomPolicyTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; body: CustomPolicyCreateRequest }, JsonObject> {
  return makeTool({
    name: "create_custom_policy",
    description: "Create a new custom policy (product compliance or take-back) for an eBay marketplace.",
    method: "POST",
    path: "/custom_policy/",
    operationId: "createCustomPolicy",
    inputSchema: z
      .object({
        marketplaceId: marketplaceHeader,
        body: z
          .object({
            description: z.string().optional(),
            label: z.string().optional(),
            name: z.string().optional(),
            policyType: z.string().optional(),
          })
          .describe("Custom policy definition to create."),
      })
      .strict(),
    handler: (input) => clientFor(options).createCustomPolicy(input),
  });
}

export function createGetCustomPolicyTool(
  options: ClientOptions = {}
): McpTool<{ customPolicyId: string; marketplaceId: string }, CustomPolicy> {
  return makeTool({
    name: "get_custom_policy",
    description: "Retrieve a single custom policy by its unique custom policy identifier.",
    method: "GET",
    path: "/custom_policy/{custom_policy_id}",
    operationId: "getCustomPolicy",
    inputSchema: z
      .object({
        customPolicyId: idField("customPolicyId", "unique custom policy identifier"),
        marketplaceId: marketplaceHeader,
      })
      .strict(),
    handler: (input) => clientFor(options).getCustomPolicy(input),
  });
}

export function createUpdateCustomPolicyTool(
  options: ClientOptions = {}
): McpTool<{ customPolicyId: string; marketplaceId: string; body: CustomPolicyRequest }, void> {
  return makeTool({
    name: "update_custom_policy",
    description:
      "Update an existing custom policy; the complete name, label and description must be supplied because the policy is overwritten.",
    method: "PUT",
    path: "/custom_policy/{custom_policy_id}",
    operationId: "updateCustomPolicy",
    inputSchema: z
      .object({
        customPolicyId: idField("customPolicyId", "unique custom policy identifier"),
        marketplaceId: marketplaceHeader,
        body: z
          .object({
            description: z.string().optional(),
            label: z.string().optional(),
            name: z.string().optional(),
          })
          .describe("Full replacement values for the custom policy."),
      })
      .strict(),
    handler: (input) => clientFor(options).updateCustomPolicy(input),
  });
}

export function createGetFulfillmentPoliciesTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string }, FulfillmentPolicyResponse> {
  return makeTool({
    name: "get_fulfillment_policies",
    description: "Retrieve every fulfillment (shipping) business policy defined for a marketplace.",
    method: "GET",
    path: "/fulfillment_policy",
    operationId: "getFulfillmentPolicies",
    inputSchema: z.object({ marketplaceId: marketplaceHeader }).strict(),
    handler: (input) => clientFor(options).getFulfillmentPolicies(input),
  });
}

export function createCreateFulfillmentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ body: JsonObject }, SetFulfillmentPolicyResponse> {
  return makeTool({
    name: "create_fulfillment_policy",
    description: "Create a new fulfillment business policy describing the seller's shipping terms.",
    method: "POST",
    path: "/fulfillment_policy/",
    operationId: "createFulfillmentPolicy",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input) => clientFor(options).createFulfillmentPolicy(input),
  });
}

export function createGetFulfillmentPolicyByNameTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; name: string }, FulfillmentPolicy> {
  return makeTool({
    name: "get_fulfillment_policy_by_name",
    description: "Retrieve a fulfillment policy by its seller-defined name and marketplace.",
    method: "GET",
    path: "/fulfillment_policy/get_by_policy_name",
    operationId: "getFulfillmentPolicyByName",
    inputSchema: z
      .object({
        marketplaceId: marketplaceHeader,
        name: idField("name", "seller-defined fulfillment policy name"),
      })
      .strict(),
    handler: (input) => clientFor(options).getFulfillmentPolicyByName(input),
  });
}

export function createDeleteFulfillmentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ fulfillmentPolicyId: string }, void> {
  return makeTool({
    name: "delete_fulfillment_policy",
    description: "Delete a fulfillment business policy by its policy identifier.",
    method: "DELETE",
    path: "/fulfillment_policy/{fulfillmentPolicyId}",
    operationId: "deleteFulfillmentPolicy",
    inputSchema: z
      .object({ fulfillmentPolicyId: idField("fulfillmentPolicyId", "fulfillment policy identifier") })
      .strict(),
    handler: (input) => clientFor(options).deleteFulfillmentPolicy(input),
  });
}

export function createGetFulfillmentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ fulfillmentPolicyId: string }, FulfillmentPolicy> {
  return makeTool({
    name: "get_fulfillment_policy",
    description: "Retrieve the complete details of a fulfillment business policy.",
    method: "GET",
    path: "/fulfillment_policy/{fulfillmentPolicyId}",
    operationId: "getFulfillmentPolicy",
    inputSchema: z
      .object({ fulfillmentPolicyId: idField("fulfillmentPolicyId", "fulfillment policy identifier") })
      .strict(),
    handler: (input) => clientFor(options).getFulfillmentPolicy(input),
  });
}

export function createUpdateFulfillmentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ fulfillmentPolicyId: string; body: JsonObject }, SetFulfillmentPolicyResponse> {
  return makeTool({
    name: "update_fulfillment_policy",
    description: "Update a fulfillment business policy, overwriting it with the supplied complete payload.",
    method: "PUT",
    path: "/fulfillment_policy/{fulfillmentPolicyId}",
    operationId: "updateFulfillmentPolicy",
    inputSchema: z
      .object({
        fulfillmentPolicyId: idField("fulfillmentPolicyId", "fulfillment policy identifier"),
        body: jsonBody,
      })
      .strict(),
    handler: (input) => clientFor(options).updateFulfillmentPolicy(input),
  });
}

export function createGetKycTool(options: ClientOptions = {}): McpTool<Record<string, never>, KycResponse> {
  return makeTool({
    name: "get_kyc",
    description: "Retrieve the KYC checks still required from the seller; returns no content when none remain.",
    method: "GET",
    path: "/kyc",
    operationId: "getKYC",
    inputSchema: z.object({}).strict(),
    handler: () => clientFor(options).getKYC(),
  });
}

export function createGetPaymentPoliciesTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string }, PaymentPolicyResponse> {
  return makeTool({
    name: "get_payment_policies",
    description: "Retrieve every payment business policy defined for a marketplace.",
    method: "GET",
    path: "/payment_policy",
    operationId: "getPaymentPolicies",
    inputSchema: z.object({ marketplaceId: marketplaceHeader }).strict(),
    handler: (input) => clientFor(options).getPaymentPolicies(input),
  });
}

export function createCreatePaymentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ body: JsonObject }, SetPaymentPolicyResponse> {
  return makeTool({
    name: "create_payment_policy",
    description: "Create a new payment business policy describing the seller's payment terms.",
    method: "POST",
    path: "/payment_policy",
    operationId: "createPaymentPolicy",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input) => clientFor(options).createPaymentPolicy(input),
  });
}

export function createGetPaymentPolicyByNameTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; name: string }, PaymentPolicy> {
  return makeTool({
    name: "get_payment_policy_by_name",
    description: "Retrieve a payment business policy by its seller-defined name and marketplace.",
    method: "GET",
    path: "/payment_policy/get_by_policy_name",
    operationId: "getPaymentPolicyByName",
    inputSchema: z
      .object({
        marketplaceId: marketplaceHeader,
        name: idField("name", "seller-defined payment policy name"),
      })
      .strict(),
    handler: (input) => clientFor(options).getPaymentPolicyByName(input),
  });
}

export function createDeletePaymentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ paymentPolicyId: string }, void> {
  return makeTool({
    name: "delete_payment_policy",
    description: "Delete a payment business policy by its policy identifier.",
    method: "DELETE",
    path: "/payment_policy/{payment_policy_id}",
    operationId: "deletePaymentPolicy",
    inputSchema: z.object({ paymentPolicyId: idField("paymentPolicyId", "payment policy identifier") }).strict(),
    handler: (input) => clientFor(options).deletePaymentPolicy(input),
  });
}

export function createGetPaymentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ paymentPolicyId: string }, PaymentPolicy> {
  return makeTool({
    name: "get_payment_policy",
    description: "Retrieve the complete details of a payment business policy.",
    method: "GET",
    path: "/payment_policy/{payment_policy_id}",
    operationId: "getPaymentPolicy",
    inputSchema: z.object({ paymentPolicyId: idField("paymentPolicyId", "payment policy identifier") }).strict(),
    handler: (input) => clientFor(options).getPaymentPolicy(input),
  });
}

export function createUpdatePaymentPolicyTool(
  options: ClientOptions = {}
): McpTool<{ paymentPolicyId: string; body: JsonObject }, SetPaymentPolicyResponse> {
  return makeTool({
    name: "update_payment_policy",
    description: "Update a payment business policy, overwriting it with the supplied complete payload.",
    method: "PUT",
    path: "/payment_policy/{payment_policy_id}",
    operationId: "updatePaymentPolicy",
    inputSchema: z
      .object({ paymentPolicyId: idField("paymentPolicyId", "payment policy identifier"), body: jsonBody })
      .strict(),
    handler: (input) => clientFor(options).updatePaymentPolicy(input),
  });
}

export function createGetPaymentsProgramTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; paymentsProgramType: string }, PaymentsProgramResponse> {
  return makeTool({
    name: "get_payments_program",
    description: "Retrieve the seller's status for a payments program on a marketplace.",
    method: "GET",
    path: "/payments_program/{marketplace_id}/{payments_program_type}",
    operationId: "getPaymentsProgram",
    inputSchema: z
      .object({
        marketplaceId: idField("marketplaceId", "eBay marketplace identifier for the payments program"),
        paymentsProgramType: idField("paymentsProgramType", "payments program type, for example EBAY_PAYMENTS"),
      })
      .strict(),
    handler: (input) => clientFor(options).getPaymentsProgram(input),
  });
}

export function createGetPaymentsProgramOnboardingTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; paymentsProgramType: string }, PaymentsProgramOnboardingResponse> {
  return makeTool({
    name: "get_payments_program_onboarding",
    description: "Retrieve the seller's onboarding status and step details for a payments program.",
    method: "GET",
    path: "/payments_program/{marketplace_id}/{payments_program_type}/onboarding",
    operationId: "getPaymentsProgramOnboarding",
    inputSchema: z
      .object({
        marketplaceId: idField("marketplaceId", "eBay marketplace identifier for the payments program"),
        paymentsProgramType: idField("paymentsProgramType", "payments program type, for example EBAY_PAYMENTS"),
      })
      .strict(),
    handler: (input) => clientFor(options).getPaymentsProgramOnboarding(input),
  });
}

export function createGetPrivilegesTool(
  options: ClientOptions = {}
): McpTool<Record<string, never>, SellingPrivileges> {
  return makeTool({
    name: "get_privileges",
    description: "Retrieve the seller's current selling privileges, registration state and selling limits.",
    method: "GET",
    path: "/privilege",
    operationId: "getPrivileges",
    inputSchema: z.object({}).strict(),
    handler: () => clientFor(options).getPrivileges(),
  });
}

export function createGetOptedInProgramsTool(
  options: ClientOptions = {}
): McpTool<Record<string, never>, Programs> {
  return makeTool({
    name: "get_opted_in_programs",
    description: "List the eBay seller programs the seller has opted in to.",
    method: "GET",
    path: "/program/get_opted_in_programs",
    operationId: "getOptedInPrograms",
    inputSchema: z.object({}).strict(),
    handler: () => clientFor(options).getOptedInPrograms(),
  });
}

export function createOptInToProgramTool(
  options: ClientOptions = {}
): McpTool<{ body: Program }, JsonObject> {
  return makeTool({
    name: "opt_in_to_program",
    description: "Opt the seller in to an eBay seller program.",
    method: "POST",
    path: "/program/opt_in",
    operationId: "optInToProgram",
    inputSchema: z
      .object({
        body: z
          .object({ programType: z.string().optional() })
          .describe("Seller program to opt in to, for example SELLING_POLICY_MANAGEMENT."),
      })
      .strict(),
    handler: (input) => clientFor(options).optInToProgram(input),
  });
}

export function createOptOutOfProgramTool(
  options: ClientOptions = {}
): McpTool<{ body: Program }, JsonObject> {
  return makeTool({
    name: "opt_out_of_program",
    description: "Opt the seller out of an eBay seller program they previously joined.",
    method: "POST",
    path: "/program/opt_out",
    operationId: "optOutOfProgram",
    inputSchema: z
      .object({
        body: z
          .object({ programType: z.string().optional() })
          .describe("Seller program to opt out of, for example SELLING_POLICY_MANAGEMENT."),
      })
      .strict(),
    handler: (input) => clientFor(options).optOutOfProgram(input),
  });
}

export function createGetRateTablesTool(
  options: ClientOptions = {}
): McpTool<{ countryCode?: string }, RateTableResponse> {
  return makeTool({
    name: "get_rate_tables",
    description: "Retrieve the seller's shipping rate tables, optionally limited to one country.",
    method: "GET",
    path: "/rate_table",
    operationId: "getRateTables",
    inputSchema: z
      .object({
        countryCode: z
          .string()
          .min(1)
          .optional()
          .describe("Two-letter ISO 3166 country code, for example US, GB, DE."),
      })
      .strict(),
    handler: (input) => clientFor(options).getRateTables(input),
  });
}

export function createGetReturnPoliciesTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string }, ReturnPolicyResponse> {
  return makeTool({
    name: "get_return_policies",
    description: "Retrieve every return business policy defined for a marketplace.",
    method: "GET",
    path: "/return_policy",
    operationId: "getReturnPolicies",
    inputSchema: z.object({ marketplaceId: marketplaceHeader }).strict(),
    handler: (input) => clientFor(options).getReturnPolicies(input),
  });
}

export function createCreateReturnPolicyTool(
  options: ClientOptions = {}
): McpTool<{ body: JsonObject }, SetReturnPolicyResponse> {
  return makeTool({
    name: "create_return_policy",
    description: "Create a new return business policy describing the seller's return terms.",
    method: "POST",
    path: "/return_policy",
    operationId: "createReturnPolicy",
    inputSchema: z.object({ body: jsonBody }).strict(),
    handler: (input) => clientFor(options).createReturnPolicy(input),
  });
}

export function createGetReturnPolicyByNameTool(
  options: ClientOptions = {}
): McpTool<{ marketplaceId: string; name: string }, ReturnPolicy> {
  return makeTool({
    name: "get_return_policy_by_name",
    description: "Retrieve a return business policy by its seller-defined name and marketplace.",
    method: "GET",
    path: "/return_policy/get_by_policy_name",
    operationId: "getReturnPolicyByName",
    inputSchema: z
      .object({
        marketplaceId: marketplaceHeader,
        name: idField("name", "seller-defined return policy name"),
      })
      .strict(),
    handler: (input) => clientFor(options).getReturnPolicyByName(input),
  });
}

export function createDeleteReturnPolicyTool(
  options: ClientOptions = {}
): McpTool<{ returnPolicyId: string }, void> {
  return makeTool({
    name: "delete_return_policy",
    description: "Delete a return business policy by its policy identifier.",
    method: "DELETE",
    path: "/return_policy/{return_policy_id}",
    operationId: "deleteReturnPolicy",
    inputSchema: z.object({ returnPolicyId: idField("returnPolicyId", "return policy identifier") }).strict(),
    handler: (input) => clientFor(options).deleteReturnPolicy(input),
  });
}

export function createGetReturnPolicyTool(
  options: ClientOptions = {}
): McpTool<{ returnPolicyId: string }, ReturnPolicy> {
  return makeTool({
    name: "get_return_policy",
    description: "Retrieve the complete details of a return business policy.",
    method: "GET",
    path: "/return_policy/{return_policy_id}",
    operationId: "getReturnPolicy",
    inputSchema: z.object({ returnPolicyId: idField("returnPolicyId", "return policy identifier") }).strict(),
    handler: (input) => clientFor(options).getReturnPolicy(input),
  });
}

export function createUpdateReturnPolicyTool(
  options: ClientOptions = {}
): McpTool<{ returnPolicyId: string; body: JsonObject }, SetReturnPolicyResponse> {
  return makeTool({
    name: "update_return_policy",
    description: "Update a return business policy, overwriting it with the supplied complete payload.",
    method: "PUT",
    path: "/return_policy/{return_policy_id}",
    operationId: "updateReturnPolicy",
    inputSchema: z
      .object({ returnPolicyId: idField("returnPolicyId", "return policy identifier"), body: jsonBody })
      .strict(),
    handler: (input) => clientFor(options).updateReturnPolicy(input),
  });
}

export function createGetSalesTaxesTool(
  options: ClientOptions = {}
): McpTool<{ countryCode: string }, SalesTaxes> {
  return makeTool({
    name: "get_sales_taxes",
    description: "Retrieve all sales tax table entries the seller defined for a country.",
    method: "GET",
    path: "/sales_tax",
    operationId: "getSalesTaxes",
    inputSchema: z
      .object({ countryCode: idField("countryCode", "two-letter ISO 3166 country code") })
      .strict(),
    handler: (input) => clientFor(options).getSalesTaxes(input),
  });
}

export function createDeleteSalesTaxTool(
  options: ClientOptions = {}
): McpTool<{ countryCode: string; jurisdictionId: string }, void> {
  return makeTool({
    name: "delete_sales_tax",
    description: "Delete the sales tax table entry for one jurisdiction.",
    method: "DELETE",
    path: "/sales_tax/{countryCode}/{jurisdictionId}",
    operationId: "deleteSalesTax",
    inputSchema: z
      .object({
        countryCode: idField("countryCode", "two-letter ISO 3166 country code"),
        jurisdictionId: idField("jurisdictionId", "sales tax jurisdiction identifier"),
      })
      .strict(),
    handler: (input) => clientFor(options).deleteSalesTax(input),
  });
}

export function createGetSalesTaxTool(
  options: ClientOptions = {}
): McpTool<{ countryCode: string; jurisdictionId: string }, SalesTax> {
  return makeTool({
    name: "get_sales_tax",
    description: "Retrieve the sales tax table entry for one jurisdiction.",
    method: "GET",
    path: "/sales_tax/{countryCode}/{jurisdictionId}",
    operationId: "getSalesTax",
    inputSchema: z
      .object({
        countryCode: idField("countryCode", "two-letter ISO 3166 country code"),
        jurisdictionId: idField("jurisdictionId", "sales tax jurisdiction identifier"),
      })
      .strict(),
    handler: (input) => clientFor(options).getSalesTax(input),
  });
}

export function createCreateOrReplaceSalesTaxTool(
  options: ClientOptions = {}
): McpTool<{ countryCode: string; jurisdictionId: string; body: SalesTaxBase }, void> {
  return makeTool({
    name: "create_or_replace_sales_tax",
    description: "Create or replace the sales tax table entry for a jurisdiction.",
    method: "PUT",
    path: "/sales_tax/{countryCode}/{jurisdictionId}",
    operationId: "createOrReplaceSalesTax",
    inputSchema: z
      .object({
        countryCode: idField("countryCode", "two-letter ISO 3166 country code"),
        jurisdictionId: idField("jurisdictionId", "sales tax jurisdiction identifier"),
        body: z
          .object({
            salesTaxPercentage: z.string().optional(),
            shippingAndHandlingTaxed: z.boolean().optional(),
          })
          .describe("Sales tax rate and whether shipping and handling are taxed."),
      })
      .strict(),
    handler: (input) => clientFor(options).createOrReplaceSalesTax(input),
  });
}

export function createGetSubscriptionTool(
  options: ClientOptions = {}
): McpTool<{ limit?: string; continuationToken?: string }, SubscriptionResponse> {
  return makeTool({
    name: "get_subscription",
    description: "Retrieve the subscriptions associated with the seller account.",
    method: "GET",
    path: "/subscription",
    operationId: "getSubscription",
    inputSchema: z
      .object({
        limit: z.string().min(1).optional().describe("Reserved for future use: page size."),
        continuationToken: z
          .string()
          .min(1)
          .optional()
          .describe("Reserved for future use: cursor for the next page."),
      })
      .strict(),
    handler: (input) => clientFor(options).getSubscription(input),
  });
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetAdvertisingEligibilityTool() as McpTool<unknown, unknown>,
  createGetCustomPoliciesTool() as McpTool<unknown, unknown>,
  createCreateCustomPolicyTool() as McpTool<unknown, unknown>,
  createGetCustomPolicyTool() as McpTool<unknown, unknown>,
  createUpdateCustomPolicyTool() as McpTool<unknown, unknown>,
  createGetFulfillmentPoliciesTool() as McpTool<unknown, unknown>,
  createCreateFulfillmentPolicyTool() as McpTool<unknown, unknown>,
  createGetFulfillmentPolicyByNameTool() as McpTool<unknown, unknown>,
  createDeleteFulfillmentPolicyTool() as McpTool<unknown, unknown>,
  createGetFulfillmentPolicyTool() as McpTool<unknown, unknown>,
  createUpdateFulfillmentPolicyTool() as McpTool<unknown, unknown>,
  createGetKycTool() as McpTool<unknown, unknown>,
  createGetPaymentPoliciesTool() as McpTool<unknown, unknown>,
  createCreatePaymentPolicyTool() as McpTool<unknown, unknown>,
  createGetPaymentPolicyByNameTool() as McpTool<unknown, unknown>,
  createDeletePaymentPolicyTool() as McpTool<unknown, unknown>,
  createGetPaymentPolicyTool() as McpTool<unknown, unknown>,
  createUpdatePaymentPolicyTool() as McpTool<unknown, unknown>,
  createGetPaymentsProgramTool() as McpTool<unknown, unknown>,
  createGetPaymentsProgramOnboardingTool() as McpTool<unknown, unknown>,
  createGetPrivilegesTool() as McpTool<unknown, unknown>,
  createGetOptedInProgramsTool() as McpTool<unknown, unknown>,
  createOptInToProgramTool() as McpTool<unknown, unknown>,
  createOptOutOfProgramTool() as McpTool<unknown, unknown>,
  createGetRateTablesTool() as McpTool<unknown, unknown>,
  createGetReturnPoliciesTool() as McpTool<unknown, unknown>,
  createCreateReturnPolicyTool() as McpTool<unknown, unknown>,
  createGetReturnPolicyByNameTool() as McpTool<unknown, unknown>,
  createDeleteReturnPolicyTool() as McpTool<unknown, unknown>,
  createGetReturnPolicyTool() as McpTool<unknown, unknown>,
  createUpdateReturnPolicyTool() as McpTool<unknown, unknown>,
  createGetSalesTaxesTool() as McpTool<unknown, unknown>,
  createDeleteSalesTaxTool() as McpTool<unknown, unknown>,
  createGetSalesTaxTool() as McpTool<unknown, unknown>,
  createCreateOrReplaceSalesTaxTool() as McpTool<unknown, unknown>,
  createGetSubscriptionTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
