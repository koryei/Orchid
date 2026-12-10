import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CanceledSubscriptionId,
  type ClientOptions,
  type EnabledSubscriptionId,
  type OperationListResult,
  type RenamedSubscriptionId,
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

const SERVER_NAME = "apisguru-apis-azure.com-subscription-subscriptions-2020-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const adPrincipalSchema = z
  .object({
    objectId: z.string().min(1).describe("Object id of the Active Directory principal"),
  })
  .strict();

const modernCreationSchema = z
  .object({
    billingAccountName: z.string().min(1).describe("Microsoft Customer Agreement billing account name"),
    billingProfileName: z.string().min(1).describe("Billing profile name inside the billing account"),
    invoiceSectionName: z.string().min(1).describe("Invoice section name inside the billing profile"),
    displayName: z.string().min(1).optional().describe("Friendly name of the new subscription"),
    skuId: z.string().min(1).optional().describe("Azure plan SKU id: 001 (Azure Plan) or 002 (DevTest)"),
    costCenter: z.string().min(1).optional().describe("Cost center shown on the usage and charges file"),
    managementGroupId: z.string().min(1).optional().describe("Management group to associate the subscription with"),
    owner: adPrincipalSchema.optional().describe("Principal granted owner access on the new subscription"),
  })
  .strict();

const cspCreationSchema = z
  .object({
    billingAccountName: z.string().min(1).describe("Microsoft Customer Agreement billing account name"),
    customerName: z.string().min(1).describe("Customer name inside the billing account"),
    displayName: z.string().min(1).describe("Friendly name of the new subscription"),
    skuId: z.string().min(1).describe("Azure plan SKU id: 001 (Azure Plan) or 002 (DevTest)"),
    resellerId: z.string().min(1).optional().describe("Reseller ID, basically the MPN id"),
  })
  .strict();

const enrollmentCreationSchema = z
  .object({
    enrollmentAccountName: z.string().min(1).describe("Enrollment account billed for the subscription"),
    displayName: z.string().min(1).optional().describe("Display name of the subscription"),
    managementGroupId: z.string().min(1).optional().describe("Management group id"),
    offerType: z
      .enum(["MS-AZR-0017P", "MS-AZR-0148P"])
      .optional()
      .describe("Offer type: MS-AZR-0017P (EA) or MS-AZR-0148P (EA devTest)"),
    owners: z
      .array(adPrincipalSchema)
      .min(1)
      .optional()
      .describe("Principals granted owner access on the subscription"),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const getOperationSchema = z
  .object({
    operationId: z.string().min(1).describe("Operation id from the Location header of a create subscription response"),
  })
  .strict();

const subscriptionIdSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Subscription id"),
  })
  .strict();

const renameSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Subscription id"),
    subscriptionName: z.string().min(1).describe("New subscription name"),
  })
  .strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_subscription",
      description:
        "Create a new WebDirect or EA Azure subscription under a billing profile invoice section.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/providers/Microsoft.Subscription/createSubscription",
      operationId: "Subscription_CreateSubscription",
      inputSchema: modernCreationSchema,
      handler: (input) =>
        run(modernCreationSchema, input, async (parsed): Promise<SubscriptionCreationResult> =>
          client.createSubscription(
            parsed.billingAccountName,
            parsed.billingProfileName,
            parsed.invoiceSectionName,
            {
              displayName: parsed.displayName,
              skuId: parsed.skuId,
              costCenter: parsed.costCenter,
              managementGroupId: parsed.managementGroupId,
              owner: parsed.owner,
            }
          )
        ),
    },
    {
      name: "create_csp_subscription",
      description: "Create a new CSP Azure subscription for a customer of a billing account.",
      method: "POST",
      path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/providers/Microsoft.Subscription/createSubscription",
      operationId: "Subscription_CreateCspSubscription",
      inputSchema: cspCreationSchema,
      handler: (input) =>
        run(cspCreationSchema, input, async (parsed): Promise<SubscriptionCreationResult> =>
          client.createCspSubscription(parsed.billingAccountName, parsed.customerName, {
            displayName: parsed.displayName,
            skuId: parsed.skuId,
            resellerId: parsed.resellerId,
          })
        ),
    },
    {
      name: "create_subscription_in_enrollment_account",
      description: "Create an Azure subscription billed to an enrollment account.",
      method: "POST",
      path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription",
      operationId: "Subscription_CreateSubscriptionInEnrollmentAccount",
      inputSchema: enrollmentCreationSchema,
      handler: (input) =>
        run(enrollmentCreationSchema, input, async (parsed): Promise<SubscriptionCreationResult> =>
          client.createSubscriptionInEnrollmentAccount(parsed.enrollmentAccountName, {
            displayName: parsed.displayName,
            managementGroupId: parsed.managementGroupId,
            offerType: parsed.offerType,
            owners: parsed.owners,
          })
        ),
    },
    {
      name: "list_operations",
      description: "List all available Microsoft.Subscription API operations.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "get_subscription_operation",
      description: "Get the status of a pending Microsoft.Subscription operation.",
      method: "GET",
      path: "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
      operationId: "SubscriptionOperation_Get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<SubscriptionCreationResult> =>
          client.getSubscriptionOperation(parsed.operationId)
        ),
    },
    {
      name: "cancel_subscription",
      description: "Cancel an Azure subscription and return the id of the canceled subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/cancel",
      operationId: "Subscription_Cancel",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed): Promise<CanceledSubscriptionId> =>
          client.cancelSubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "enable_subscription",
      description: "Enable an Azure subscription and return the id of the enabled subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/enable",
      operationId: "Subscription_Enable",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed): Promise<EnabledSubscriptionId> =>
          client.enableSubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "rename_subscription",
      description: "Rename an Azure subscription and return the id of the renamed subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscription/rename",
      operationId: "Subscription_Rename",
      inputSchema: renameSchema,
      handler: (input) =>
        run(renameSchema, input, async (parsed): Promise<RenamedSubscriptionId> =>
          client.renameSubscription(parsed.subscriptionId, { subscriptionName: parsed.subscriptionName })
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
