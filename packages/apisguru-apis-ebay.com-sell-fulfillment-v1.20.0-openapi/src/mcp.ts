import { z } from "zod";
import {
  EbayFulfillmentClient,
  type AcceptPaymentDisputeRequest,
  type AddEvidencePaymentDisputeRequest,
  type AddEvidencePaymentDisputeResponse,
  type ClientOptions,
  type ContestPaymentDisputeRequest,
  type DisputeSummaryResponse,
  type FileEvidence,
  type IssueRefundRequest,
  type Order,
  type OrderSearchPagedCollection,
  type PaymentDispute,
  type PaymentDisputeActivityHistory,
  type Refund,
  type ShippingFulfillment,
  type ShippingFulfillmentDetails,
  type ShippingFulfillmentPagedCollection,
  type UpdateEvidencePaymentDisputeRequest,
} from "./client.js";

const marketplaceId = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Value for the X-EBAY-C-MARKETPLACE-ID request header, required for marketplaces outside the US (for example EBAY_GB)."
  );

const orderId = z.string().min(1).describe("The unique identifier of the order.");
const paymentDisputeId = z.string().min(1).describe("The unique identifier of the payment dispute.");
const fieldGroups = z
  .string()
  .min(1)
  .optional()
  .describe("Response type for the order. The only presently supported value is TAX_BREAKDOWN.");
const limit = z
  .string()
  .min(1)
  .optional()
  .describe("Number of records to return per page of the result set.");
const offset = z
  .string()
  .min(1)
  .optional()
  .describe("Zero-based index of the first record returned on the current page.");

const lineItemReference = z
  .object({
    lineItemId: z.string().min(1),
    quantity: z.number().int().positive().optional(),
  })
  .strict();

const orderLineItem = z
  .object({
    itemId: z.string().min(1).optional(),
    lineItemId: z.string().min(1).optional(),
  })
  .strict();

const fileEvidence = z.object({ fileId: z.string().min(1) }).strict();

const simpleAmount = z
  .object({
    value: z.string().min(1).optional(),
    currency: z.string().min(1).optional(),
  })
  .strict();

const returnAddress = z
  .object({
    addressLine1: z.string().optional(),
    addressLine2: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    county: z.string().optional(),
    fullName: z.string().optional(),
    postalCode: z.string().optional(),
    stateOrProvince: z.string().optional(),
    primaryPhone: z
      .object({ countryCode: z.string().optional(), number: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const shippingFulfillmentDetails = z
  .object({
    lineItems: z.array(lineItemReference).optional(),
    shippedDate: z.string().optional(),
    shippingCarrierCode: z.string().optional(),
    trackingNumber: z.string().optional(),
  })
  .strict();

const issueRefundRequest = z
  .object({
    comment: z.string().max(1000).optional(),
    reasonForRefund: z.string().min(1).optional(),
    orderLevelRefundAmount: simpleAmount.optional(),
    refundItems: z
      .array(
        z
          .object({
            lineItemId: z.string().min(1).optional(),
            refundAmount: simpleAmount.optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

export const GetOrdersInput = z
  .object({ fieldGroups, filter: z.string().min(1).optional(), limit, offset, orderIds: z.string().min(1).optional(), marketplaceId })
  .strict();

export const GetOrderInput = z.object({ orderId, fieldGroups, marketplaceId }).strict();

export const GetShippingFulfillmentsInput = z.object({ orderId, marketplaceId }).strict();

export const CreateShippingFulfillmentInput = z
  .object({ orderId, body: shippingFulfillmentDetails, marketplaceId })
  .strict();

export const GetShippingFulfillmentInput = z
  .object({ orderId, fulfillmentId: z.string().min(1), marketplaceId })
  .strict();

export const IssueRefundInput = z.object({ orderId, body: issueRefundRequest.optional(), marketplaceId }).strict();

export const GetPaymentDisputeInput = z.object({ paymentDisputeId, marketplaceId }).strict();

export const AcceptPaymentDisputeInput = z
  .object({
    paymentDisputeId,
    body: z
      .object({ returnAddress: returnAddress.optional(), revision: z.number().int().optional() })
      .strict()
      .optional(),
    marketplaceId,
  })
  .strict();

export const GetActivitiesInput = z.object({ paymentDisputeId, marketplaceId }).strict();

export const AddEvidenceInput = z
  .object({
    paymentDisputeId,
    body: z
      .object({
        evidenceType: z.string().min(1).optional(),
        files: z.array(fileEvidence).optional(),
        lineItems: z.array(orderLineItem).optional(),
      })
      .strict()
      .optional(),
    marketplaceId,
  })
  .strict();

export const ContestPaymentDisputeInput = z
  .object({
    paymentDisputeId,
    body: z
      .object({
        note: z.string().max(1000).optional(),
        returnAddress: returnAddress.optional(),
        revision: z.number().int().optional(),
      })
      .strict()
      .optional(),
    marketplaceId,
  })
  .strict();

export const FetchEvidenceContentInput = z
  .object({
    paymentDisputeId,
    evidenceId: z.string().min(1),
    fileId: z.string().min(1),
    marketplaceId,
  })
  .strict();

export const UpdateEvidenceInput = z
  .object({
    paymentDisputeId,
    body: z
      .object({
        evidenceId: z.string().min(1).optional(),
        evidenceType: z.string().min(1).optional(),
        files: z.array(fileEvidence).optional(),
        lineItems: z.array(orderLineItem).optional(),
      })
      .strict()
      .optional(),
    marketplaceId,
  })
  .strict();

export const UploadEvidenceFileInput = z
  .object({
    paymentDisputeId,
    file: z.union([z.string().min(1), z.instanceof(Uint8Array)]),
    fileName: z.string().min(1).optional(),
    marketplaceId,
  })
  .strict();

export const GetPaymentDisputeSummariesInput = z
  .object({
    orderId: z.string().min(1).optional(),
    buyerUsername: z.string().min(1).optional(),
    openDateFrom: z.string().min(1).optional(),
    openDateTo: z.string().min(1).optional(),
    paymentDisputeStatus: z.string().min(1).optional(),
    limit,
    offset,
    marketplaceId,
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): EbayFulfillmentClient {
  return new EbayFulfillmentClient(options);
}

export function createGetOrdersTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetOrdersInput>, OrderSearchPagedCollection> {
  return {
    name: "get_orders",
    description:
      "Search and retrieve orders by creation date, last modification date or fulfillment status, or by a list of order IDs.",
    method: "GET",
    path: "/order",
    operationId: "getOrders",
    inputSchema: GetOrdersInput,
    handler: async (input) => {
      const parsed = GetOrdersInput.parse(input);
      return clientFor(options).getOrders(parsed);
    },
  };
}

export function createGetOrderTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetOrderInput>, Order> {
  return {
    name: "get_order",
    description: "Retrieve the full contents of a single order by its unique order identifier.",
    method: "GET",
    path: "/order/{orderId}",
    operationId: "getOrder",
    inputSchema: GetOrderInput,
    handler: async (input) => {
      const parsed = GetOrderInput.parse(input);
      return clientFor(options).getOrder(parsed);
    },
  };
}

export function createGetShippingFulfillmentsTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetShippingFulfillmentsInput>, ShippingFulfillmentPagedCollection> {
  return {
    name: "get_shipping_fulfillments",
    description: "Retrieve all shipping fulfillments that are currently defined for a specified order.",
    method: "GET",
    path: "/order/{orderId}/shipping_fulfillment",
    operationId: "getShippingFulfillments",
    inputSchema: GetShippingFulfillmentsInput,
    handler: async (input) => {
      const parsed = GetShippingFulfillmentsInput.parse(input);
      return clientFor(options).getShippingFulfillments(parsed);
    },
  };
}

export function createCreateShippingFulfillmentTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateShippingFulfillmentInput>, Record<string, never>> {
  return {
    name: "create_shipping_fulfillment",
    description:
      "Create a shipping fulfillment (package plan for handling, addressing and shipping) for an order.",
    method: "POST",
    path: "/order/{orderId}/shipping_fulfillment",
    operationId: "createShippingFulfillment",
    inputSchema: CreateShippingFulfillmentInput,
    handler: async (input) => {
      const parsed = CreateShippingFulfillmentInput.parse(input);
      return clientFor(options).createShippingFulfillment({
        orderId: parsed.orderId,
        body: parsed.body as ShippingFulfillmentDetails,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createGetShippingFulfillmentTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetShippingFulfillmentInput>, ShippingFulfillment> {
  return {
    name: "get_shipping_fulfillment",
    description: "Retrieve the contents of a single shipping fulfillment by fulfillment and order identifier.",
    method: "GET",
    path: "/order/{orderId}/shipping_fulfillment/{fulfillmentId}",
    operationId: "getShippingFulfillment",
    inputSchema: GetShippingFulfillmentInput,
    handler: async (input) => {
      const parsed = GetShippingFulfillmentInput.parse(input);
      return clientFor(options).getShippingFulfillment(parsed);
    },
  };
}

export function createIssueRefundTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof IssueRefundInput>, Refund> {
  return {
    name: "issue_refund",
    description: "Issue a full or partial refund to a buyer at the order level or the line item level.",
    method: "POST",
    path: "/order/{order_id}/issue_refund",
    operationId: "issueRefund",
    inputSchema: IssueRefundInput,
    handler: async (input) => {
      const parsed = IssueRefundInput.parse(input);
      return clientFor(options).issueRefund({
        orderId: parsed.orderId,
        body: parsed.body as IssueRefundRequest | undefined,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createGetPaymentDisputeTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetPaymentDisputeInput>, PaymentDispute> {
  return {
    name: "get_payment_dispute",
    description: "Retrieve detailed information on a specific payment dispute by its identifier.",
    method: "GET",
    path: "/payment_dispute/{payment_dispute_id}",
    operationId: "getPaymentDispute",
    inputSchema: GetPaymentDisputeInput,
    handler: async (input) => {
      const parsed = GetPaymentDisputeInput.parse(input);
      return clientFor(options).getPaymentDispute(parsed);
    },
  };
}

export function createAcceptPaymentDisputeTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof AcceptPaymentDisputeInput>, void> {
  return {
    name: "accept_payment_dispute",
    description: "Accept a payment dispute, optionally providing a return address for the buyer.",
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/accept",
    operationId: "acceptPaymentDispute",
    inputSchema: AcceptPaymentDisputeInput,
    handler: async (input) => {
      const parsed = AcceptPaymentDisputeInput.parse(input);
      return clientFor(options).acceptPaymentDispute({
        paymentDisputeId: parsed.paymentDisputeId,
        body: parsed.body as AcceptPaymentDisputeRequest | undefined,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createGetActivitiesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetActivitiesInput>, PaymentDisputeActivityHistory> {
  return {
    name: "get_payment_dispute_activity",
    description: "Retrieve the log of activity for a payment dispute, from creation to resolution.",
    method: "GET",
    path: "/payment_dispute/{payment_dispute_id}/activity",
    operationId: "getActivities",
    inputSchema: GetActivitiesInput,
    handler: async (input) => {
      const parsed = GetActivitiesInput.parse(input);
      return clientFor(options).getActivities(parsed);
    },
  };
}

export function createAddEvidenceTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof AddEvidenceInput>, AddEvidencePaymentDisputeResponse> {
  return {
    name: "add_evidence",
    description: "Create a new evidence set against a payment dispute with one or more evidence files.",
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/add_evidence",
    operationId: "addEvidence",
    inputSchema: AddEvidenceInput,
    handler: async (input) => {
      const parsed = AddEvidenceInput.parse(input);
      return clientFor(options).addEvidence({
        paymentDisputeId: parsed.paymentDisputeId,
        body: parsed.body as AddEvidencePaymentDisputeRequest | undefined,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createContestPaymentDisputeTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof ContestPaymentDisputeInput>, void> {
  return {
    name: "contest_payment_dispute",
    description: "Contest a payment dispute, optionally supplying a note and a return address.",
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/contest",
    operationId: "contestPaymentDispute",
    inputSchema: ContestPaymentDisputeInput,
    handler: async (input) => {
      const parsed = ContestPaymentDisputeInput.parse(input);
      return clientFor(options).contestPaymentDispute({
        paymentDisputeId: parsed.paymentDisputeId,
        body: parsed.body as ContestPaymentDisputeRequest | undefined,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createFetchEvidenceContentTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof FetchEvidenceContentInput>, string> {
  return {
    name: "fetch_evidence_content",
    description: "Retrieve a specific evidence file (binary content) for a payment dispute.",
    method: "GET",
    path: "/payment_dispute/{payment_dispute_id}/fetch_evidence_content",
    operationId: "fetchEvidenceContent",
    inputSchema: FetchEvidenceContentInput,
    handler: async (input) => {
      const parsed = FetchEvidenceContentInput.parse(input);
      return clientFor(options).fetchEvidenceContent(parsed);
    },
  };
}

export function createUpdateEvidenceTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateEvidenceInput>, void> {
  return {
    name: "update_evidence",
    description: "Update an existing evidence set for a payment dispute with one or more evidence files.",
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/update_evidence",
    operationId: "updateEvidence",
    inputSchema: UpdateEvidenceInput,
    handler: async (input) => {
      const parsed = UpdateEvidenceInput.parse(input);
      return clientFor(options).updateEvidence({
        paymentDisputeId: parsed.paymentDisputeId,
        body: parsed.body as UpdateEvidencePaymentDisputeRequest | undefined,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createUploadEvidenceFileTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UploadEvidenceFileInput>, FileEvidence> {
  return {
    name: "upload_evidence_file",
    description: "Upload a single evidence file (JPEG, JPG or PNG) for a contested payment dispute.",
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/upload_evidence_file",
    operationId: "uploadEvidenceFile",
    inputSchema: UploadEvidenceFileInput,
    handler: async (input) => {
      const parsed = UploadEvidenceFileInput.parse(input);
      return clientFor(options).uploadEvidenceFile({
        paymentDisputeId: parsed.paymentDisputeId,
        file: parsed.file,
        fileName: parsed.fileName,
        marketplaceId: parsed.marketplaceId,
      });
    },
  };
}

export function createGetPaymentDisputeSummariesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetPaymentDisputeSummariesInput>, DisputeSummaryResponse> {
  return {
    name: "get_payment_dispute_summaries",
    description:
      "Retrieve payment disputes filed against the seller, filtered by order, buyer, open date range or dispute status.",
    method: "GET",
    path: "/payment_dispute_summary",
    operationId: "getPaymentDisputeSummaries",
    inputSchema: GetPaymentDisputeSummariesInput,
    handler: async (input) => {
      const parsed = GetPaymentDisputeSummariesInput.parse(input);
      return clientFor(options).getPaymentDisputeSummaries(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetOrdersTool() as McpTool<unknown, unknown>,
  createGetOrderTool() as McpTool<unknown, unknown>,
  createGetShippingFulfillmentsTool() as McpTool<unknown, unknown>,
  createCreateShippingFulfillmentTool() as McpTool<unknown, unknown>,
  createGetShippingFulfillmentTool() as McpTool<unknown, unknown>,
  createIssueRefundTool() as McpTool<unknown, unknown>,
  createGetPaymentDisputeTool() as McpTool<unknown, unknown>,
  createAcceptPaymentDisputeTool() as McpTool<unknown, unknown>,
  createGetActivitiesTool() as McpTool<unknown, unknown>,
  createAddEvidenceTool() as McpTool<unknown, unknown>,
  createContestPaymentDisputeTool() as McpTool<unknown, unknown>,
  createFetchEvidenceContentTool() as McpTool<unknown, unknown>,
  createUpdateEvidenceTool() as McpTool<unknown, unknown>,
  createUploadEvidenceFileTool() as McpTool<unknown, unknown>,
  createGetPaymentDisputeSummariesTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
