import { z } from "zod";
import {
  FraudLabsClient,
  type ClientOptions,
  type FeedbackAction,
  type FraudLabsStatus,
  type ResponseFormat,
} from "./client.js";

const responseFormat = z
  .enum(["json", "xml"])
  .optional()
  .describe("Response serialization format. Defaults to the API default when omitted.");

const feedbackAction = z
  .enum(["APPROVE", "REJECT", "REJECT_BLACKLIST"])
  .describe("Decision applied to the order: APPROVE, REJECT or REJECT_BLACKLIST.");

export const ScreenOrderInput = z
  .object({
    ip: z.string().min(1).describe("IP address of the transaction, IPv4 or IPv6."),
    key: z.string().min(1).describe("FraudLabs Pro API key."),
    format: responseFormat,
    last_name: z.string().optional().describe("Customer last name."),
    first_name: z.string().optional().describe("Customer first name."),
    bill_addr: z.string().optional().describe("Billing street address."),
    bill_city: z.string().optional().describe("Billing city."),
    bill_state: z.string().optional().describe("Billing state or province."),
    bill_country: z.string().optional().describe("Billing country, ISO 3166 alpha-2 code."),
    bill_zip_code: z.string().optional().describe("Billing postal code."),
    ship_addr: z.string().optional().describe("Shipping street address."),
    ship_city: z.string().optional().describe("Shipping city."),
    ship_state: z.string().optional().describe("Shipping state or province."),
    ship_country: z.string().optional().describe("Shipping country, ISO 3166 alpha-2 code."),
    ship_zip_code: z.string().optional().describe("Shipping postal code."),
    email_domain: z.string().optional().describe("Domain of the customer email address."),
    user_phone: z.string().optional().describe("Customer phone number."),
    email: z.string().optional().describe("Customer email address."),
    email_hash: z.string().optional().describe("SHA-256 hash of the customer email address."),
    username_hash: z.string().optional().describe("SHA-256 hash of the customer username."),
    password_hash: z.string().optional().describe("SHA-256 hash of the customer password."),
    bin_no: z.string().optional().describe("First six digits of the credit card number."),
    card_hash: z.string().optional().describe("SHA-256 hash of the credit card number."),
    avs_result: z.string().optional().describe("Address verification system result code."),
    cvv_result: z.string().optional().describe("Card verification value result code."),
    user_order_id: z.string().optional().describe("Merchant order identifier."),
    user_order_memo: z.string().optional().describe("Merchant order memo."),
    amount: z.number().optional().describe("Order amount."),
    quantity: z.number().int().optional().describe("Number of items in the order."),
    currency: z.string().optional().describe("Order currency, ISO 4217 code."),
    department: z.string().optional().describe("Merchant department handling the order."),
    payment_mode: z.string().optional().describe("Payment method, for example creditcard or paypal."),
    flp_checksum: z.string().optional().describe("Checksum returned by a previous FraudLabs Pro call."),
  })
  .strict();

export type ScreenOrderInput = z.infer<typeof ScreenOrderInput>;

export const FeedbackOrderInput = z
  .object({
    id: z.string().min(1).describe("FraudLabs Pro transaction ID returned by the screening call."),
    key: z.string().min(1).describe("FraudLabs Pro API key."),
    action: feedbackAction,
    format: responseFormat,
    notes: z.string().optional().describe("Free-form notes about the feedback decision."),
  })
  .strict();

export type FeedbackOrderInput = z.infer<typeof FeedbackOrderInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<FraudLabsStatus>;
}

export function createScreenOrderTool(options: ClientOptions = {}): McpTool<ScreenOrderInput> {
  return {
    name: "screen_order",
    description:
      "Screen an online order for payment fraud: evaluates the IP, billing and shipping details, email, phone, card and order metadata and returns the FraudLabs Pro risk score, distribution and status.",
    method: "POST",
    path: "/v1/order/screen",
    operationId: "post_v1_order_screen",
    inputSchema: ScreenOrderInput,
    handler: async (input: ScreenOrderInput): Promise<FraudLabsStatus> => {
      const parsed = ScreenOrderInput.parse(input);
      const client = new FraudLabsClient(options);
      return client.screenOrder(parsed);
    },
  };
}

export function createFeedbackOrderTool(options: ClientOptions = {}): McpTool<FeedbackOrderInput> {
  return {
    name: "feedback_order",
    description:
      "Send the final status of an order transaction back to FraudLabs Pro so the risk engine learns from the merchant decision (approve, reject or reject with blacklist).",
    method: "POST",
    path: "/v1/order/feedback",
    operationId: "post_v1_order_feedback",
    inputSchema: FeedbackOrderInput,
    handler: async (input: FeedbackOrderInput): Promise<FraudLabsStatus> => {
      const parsed = FeedbackOrderInput.parse(input);
      const client = new FraudLabsClient(options);
      return client.feedbackOrder(parsed);
    },
  };
}

export type AnyMcpTool = McpTool<ScreenOrderInput> | McpTool<FeedbackOrderInput>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createScreenOrderTool(),
  createFeedbackOrderTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type { FeedbackAction, FraudLabsStatus, ResponseFormat };
