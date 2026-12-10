import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SubscriptionCreationResult,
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

/** Semantic MCP server exposing every operation of the Azure Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-subscription-subscriptions-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CREATE_SUBSCRIPTION_PATH =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription";
const CREATE_CSP_SUBSCRIPTION_PATH =
  "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription";
const SUBSCRIPTION_OPERATION_PATH = "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; the server default is 2018-11-01-preview");

const billingAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Microsoft Customer Agreement billing account for the subscription");

const adPrincipalSchema = z
  .object({
    objectId: z.string().min(1).describe("Object id of the Active Directory principal"),
  })
  .strict();

const modernSubscriptionCreationParametersSchema = z
  .object({
    displayName: z.string().describe("The friendly name of the subscription"),
    billingProfileId: z.string().describe("The ARM ID of the billing profile for the subscription"),
    skuId: z
      .string()
      .describe(
        "The SKU ID of the Azure plan: 001 for Microsoft Azure Plan and 002 for Microsoft Azure Plan for DevTest"
      ),
    costCenter: z.string().optional().describe("Cost center shown on the Azure usage and charges file"),
    managementGroupId: z
      .string()
      .optional()
      .describe("The identifier of the management group for this subscription"),
    owner: adPrincipalSchema.optional().describe("The Active Directory principal that owns the subscription"),
    additionalParameters: z
      .record(z.string(), z.object({}).passthrough())
      .optional()
      .describe("Additional untyped parameters for custom subscription creation scenarios"),
  })
  .strict();

const modernCspSubscriptionCreationParametersSchema = z
  .object({
    displayName: z.string().describe("The friendly name of the subscription"),
    skuId: z.string().describe("The SKU ID of the Azure plan"),
    resellerId: z.string().optional().describe("Reseller ID, basically the MPN Id"),
    serviceProviderId: z.string().optional().describe("Service provider ID, basically the MPN Id"),
  })
  .strict();

const createSubscriptionSchema = z
  .object({
    billingAccountName: billingAccountNameSchema,
    billingProfileName: z.string().min(1).describe("The name of the billing profile in the billing account"),
    invoiceSectionName: z.string().min(1).describe("The name of the invoice section in the billing account"),
    body: modernSubscriptionCreationParametersSchema.describe("The subscription creation parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createCspSubscriptionSchema = z
  .object({
    billingAccountName: billingAccountNameSchema,
    customerName: z.string().min(1).describe("The name of the customer"),
    body: modernCspSubscriptionCreationParametersSchema.describe("The subscription creation parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOperationGetSchema = z
  .object({
    operationId: z
      .string()
      .min(1)
      .describe("The operation ID from the Location field of a create-subscription response"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscription_factory_create_subscription",
      description:
        "Creates a new WebDirect or EA Azure subscription from POST " + `${CREATE_SUBSCRIPTION_PATH}.`,
      method: "POST",
      path: CREATE_SUBSCRIPTION_PATH,
      operationId: "SubscriptionFactory_CreateSubscription",
      inputSchema: createSubscriptionSchema,
      handler: (input) =>
        run(
          createSubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionCreationResult> =>
            client.createSubscription({
              billingAccountName: parsed.billingAccountName,
              billingProfileName: parsed.billingProfileName,
              invoiceSectionName: parsed.invoiceSectionName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subscription_factory_create_csp_subscription",
      description: "Creates a new CSP subscription from POST " + `${CREATE_CSP_SUBSCRIPTION_PATH}.`,
      method: "POST",
      path: CREATE_CSP_SUBSCRIPTION_PATH,
      operationId: "SubscriptionFactory_CreateCspSubscription",
      inputSchema: createCspSubscriptionSchema,
      handler: (input) =>
        run(
          createCspSubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionCreationResult> =>
            client.createCspSubscription({
              billingAccountName: parsed.billingAccountName,
              customerName: parsed.customerName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subscription_operation_get",
      description:
        "Gets the status of a pending Microsoft.Subscription API operation from GET " +
        `${SUBSCRIPTION_OPERATION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_OPERATION_PATH,
      operationId: "SubscriptionOperation_Get",
      inputSchema: subscriptionOperationGetSchema,
      handler: (input) =>
        run(
          subscriptionOperationGetSchema,
          input,
          async (parsed): Promise<SubscriptionCreationResult> =>
            client.subscriptionOperationGet({
              operationId: parsed.operationId,
              apiVersion: parsed.apiVersion,
            })
        ),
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

export type { ClientOptions };
