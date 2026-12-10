import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdPrincipal,
  type ClientOptions,
  type SubscriptionCreationParameters,
  type SubscriptionCreationResult,
  type SubscriptionOperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Subscription client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-subscription-subscriptions-2018-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CREATE_SUBSCRIPTION_PATH =
  "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountName}/providers/Microsoft.Subscription/createSubscription";
const OPERATIONS_PATH = "/providers/Microsoft.Subscription/subscriptionOperations";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-03-01-preview");

const enrollmentAccountNameSchema = z
  .string()
  .min(1)
  .describe("The name of the enrollment account to which the subscription will be billed");

const adPrincipalSchema = z
  .object({
    objectId: z.string().min(1).describe("Object id of the Principal"),
  })
  .strict();

const subscriptionCreationParametersSchema = z
  .object({
    additionalParameters: z
      .record(z.string(), z.record(z.string(), z.unknown()))
      .optional()
      .describe("Additional, untyped parameters to support custom subscription creation scenarios"),
    displayName: z.string().optional().describe("The display name of the subscription"),
    offerType: z
      .enum(["MS-AZR-0017P", "MS-AZR-0148P"])
      .optional()
      .describe("The offer type of the subscription, only valid in an enrollment account scope"),
    owners: z
      .array(adPrincipalSchema)
      .optional()
      .describe("The list of principals that should be granted Owner access on the subscription"),
  })
  .strict();

const createSubscriptionSchema = z
  .object({
    enrollmentAccountName: enrollmentAccountNameSchema,
    body: subscriptionCreationParametersSchema.describe("The subscription creation parameters"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOperationsListSchema = z
  .object({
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

function toCreationParameters(
  parsed: z.infer<typeof subscriptionCreationParametersSchema>
): SubscriptionCreationParameters {
  const owners: readonly AdPrincipal[] | undefined = parsed.owners?.map((owner) => ({
    objectId: owner.objectId,
  }));
  const parameters: SubscriptionCreationParameters = {
    ...(parsed.additionalParameters === undefined
      ? {}
      : { additionalParameters: parsed.additionalParameters }),
    ...(parsed.displayName === undefined ? {} : { displayName: parsed.displayName }),
    ...(parsed.offerType === undefined ? {} : { offerType: parsed.offerType }),
    ...(owners === undefined ? {} : { owners }),
  };
  return parameters;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_subscription_in_enrollment_account",
      description:
        "Creates an Azure subscription in the given billing enrollment account from POST " +
        `${CREATE_SUBSCRIPTION_PATH}.`,
      method: "POST",
      path: CREATE_SUBSCRIPTION_PATH,
      operationId: "SubscriptionFactory_CreateSubscriptionInEnrollmentAccount",
      inputSchema: createSubscriptionSchema,
      handler: (input) =>
        run(
          createSubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionCreationResult> =>
            client.createSubscriptionInEnrollmentAccount({
              enrollmentAccountName: parsed.enrollmentAccountName,
              body: toCreationParameters(parsed.body),
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "subscription_operations_list",
      description:
        "Lists all of the available pending Microsoft.Subscription API operations from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "SubscriptionOperations_List",
      inputSchema: subscriptionOperationsListSchema,
      handler: (input) =>
        run(
          subscriptionOperationsListSchema,
          input,
          async (parsed): Promise<SubscriptionOperationListResult> =>
            client.subscriptionOperationsList({ apiVersion: parsed.apiVersion })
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
