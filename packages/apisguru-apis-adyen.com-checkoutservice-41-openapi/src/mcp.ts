import { z } from "zod";
import { CheckoutClient, type AdyenCheckoutConfig, type JsonObject } from "./client";

const jsonBodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body sent to the Adyen Checkout API");
const headersSchema = z
  .record(z.string(), z.string())
  .describe("Extra HTTP headers merged into the request");

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<JsonObject>;
  handler: (input: JsonObject, client: CheckoutClient) => Promise<JsonObject>;
}

interface ToolDef {
  name: string;
  description: string;
  method: string;
  path: string;
  run: (client: CheckoutClient, input: JsonObject) => Promise<JsonObject>;
}

function bodyOf(input: JsonObject): JsonObject {
  const body = input.body;
  return body && typeof body === "object" ? (body as JsonObject) : {};
}

function str(input: JsonObject, key: string): string {
  const value = input[key];
  return typeof value === "string" ? value : "";
}

function schemaFor(path: string, hasBody: boolean): z.ZodType<JsonObject> {
  const shape: z.ZodRawShape = { headers: headersSchema.optional() };
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key) {
      shape[key] = z.string().min(1).describe(`Path parameter ${key}`);
    }
  }
  if (hasBody) {
    shape.body = jsonBodySchema.optional();
  }
  return z.object(shape).strict() as z.ZodType<JsonObject>;
}

const TOOL_DEFS: ToolDef[] = [
  {
    name: "applePaySessions",
    description: "Get an Apple Pay session for an API-only Apple Pay integration.",
    method: "POST",
    path: "/applePay/sessions",
    run: (client, input) => client.applePaySessions(bodyOf(input)),
  },
  {
    name: "cancels",
    description: "Cancel an authorised payment using a standalone reference.",
    method: "POST",
    path: "/cancels",
    run: (client, input) => client.cancels(bodyOf(input)),
  },
  {
    name: "cardDetails",
    description: "Get the list of brands on a card from its first digits.",
    method: "POST",
    path: "/cardDetails",
    run: (client, input) => client.cardDetails(bodyOf(input)),
  },
  {
    name: "donations",
    description: "Start a transaction for donations using a donation token.",
    method: "POST",
    path: "/donations",
    run: (client, input) => client.donations(bodyOf(input)),
  },
  {
    name: "orders",
    description: "Create an order to be used for partial payments.",
    method: "POST",
    path: "/orders",
    run: (client, input) => client.orders(bodyOf(input)),
  },
  {
    name: "ordersCancel",
    description: "Cancel an order and roll back all payments made in it.",
    method: "POST",
    path: "/orders/cancel",
    run: (client, input) => client.ordersCancel(bodyOf(input)),
  },
  {
    name: "originKeys",
    description: "Create originKey values for the supplied origin domains.",
    method: "POST",
    path: "/originKeys",
    run: (client, input) => client.originKeys(bodyOf(input)),
  },
  {
    name: "createPaymentLink",
    description: "Create a payment link for the hosted payment form.",
    method: "POST",
    path: "/paymentLinks",
    run: (client, input) => client.createPaymentLink(bodyOf(input)),
  },
  {
    name: "getPaymentLink",
    description: "Retrieve the details of a payment link by its identifier.",
    method: "GET",
    path: "/paymentLinks/{linkId}",
    run: (client, input) => client.getPaymentLink(str(input, "linkId")),
  },
  {
    name: "updatePaymentLink",
    description: "Update the status of a payment link, for example to force expiry.",
    method: "PATCH",
    path: "/paymentLinks/{linkId}",
    run: (client, input) => client.updatePaymentLink(str(input, "linkId"), bodyOf(input)),
  },
  {
    name: "paymentMethods",
    description: "Get the list of available payment methods for a transaction context.",
    method: "POST",
    path: "/paymentMethods",
    run: (client, input) => client.paymentMethods(bodyOf(input)),
  },
  {
    name: "paymentMethodsBalance",
    description: "Get the remaining balance of a gift card.",
    method: "POST",
    path: "/paymentMethods/balance",
    run: (client, input) => client.paymentMethodsBalance(bodyOf(input)),
  },
  {
    name: "paymentSession",
    description: "Create a payment session for the classic Checkout SDK.",
    method: "POST",
    path: "/paymentSession",
    run: (client, input) => client.paymentSession(bodyOf(input)),
  },
  {
    name: "payments",
    description: "Start a transaction with the collected payment details.",
    method: "POST",
    path: "/payments",
    run: (client, input) => client.payments(bodyOf(input)),
  },
  {
    name: "paymentDetails",
    description: "Submit details for an ongoing payment.",
    method: "POST",
    path: "/payments/details",
    run: (client, input) => client.paymentDetails(bodyOf(input)),
  },
  {
    name: "paymentResult",
    description: "Verify a payment result payload returned by the Checkout SDK.",
    method: "POST",
    path: "/payments/result",
    run: (client, input) => client.paymentResult(bodyOf(input)),
  },
  {
    name: "amountUpdates",
    description: "Update the authorised amount of a payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/amountUpdates",
    run: (client, input) => client.amountUpdates(str(input, "paymentPspReference"), bodyOf(input)),
  },
  {
    name: "paymentCancels",
    description: "Cancel an authorised payment by its pspReference.",
    method: "POST",
    path: "/payments/{paymentPspReference}/cancels",
    run: (client, input) => client.paymentCancels(str(input, "paymentPspReference"), bodyOf(input)),
  },
  {
    name: "paymentCaptures",
    description: "Capture an authorised payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/captures",
    run: (client, input) => client.paymentCaptures(str(input, "paymentPspReference"), bodyOf(input)),
  },
  {
    name: "paymentRefunds",
    description: "Refund a captured payment.",
    method: "POST",
    path: "/payments/{paymentPspReference}/refunds",
    run: (client, input) => client.paymentRefunds(str(input, "paymentPspReference"), bodyOf(input)),
  },
  {
    name: "paymentReversals",
    description: "Refund or cancel a payment depending on its capture state.",
    method: "POST",
    path: "/payments/{paymentPspReference}/reversals",
    run: (client, input) => client.paymentReversals(str(input, "paymentPspReference"), bodyOf(input)),
  },
];

export const MCP_TOOLS: McpTool[] = TOOL_DEFS.map((def) => ({
  name: def.name,
  description: def.description,
  method: def.method,
  path: def.path,
  inputSchema: schemaFor(def.path, def.method !== "GET"),
  handler: (input: JsonObject, client: CheckoutClient) => def.run(client, input),
}));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: JsonObject, client: CheckoutClient): Promise<JsonObject> {
  const found = findTool(name);
  if (!found) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = found.inputSchema.parse(input);
  return found.handler(parsed, client);
}

export function createMcpServer(config: AdyenCheckoutConfig = {}): {
  tools: McpTool[];
  call: (name: string, input: JsonObject) => Promise<JsonObject>;
} {
  const client = new CheckoutClient(config);
  return {
    tools: MCP_TOOLS,
    call: (name, input) => callTool(name, input, client),
  };
}
