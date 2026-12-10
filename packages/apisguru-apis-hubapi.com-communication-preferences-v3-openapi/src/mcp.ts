import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicSubscriptionStatus,
  type PublicSubscriptionStatusesResponse,
  type PublicUpdateSubscriptionStatusRequest,
  type SubscriptionDefinitionsResponse,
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

/** Semantic MCP server exposing every operation of the communication preferences API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-communication-preferences-v3-openapi";
const SERVER_VERSION = "0.0.1";

const legalBasisSchema = z
  .enum([
    "LEGITIMATE_INTEREST_PQL",
    "LEGITIMATE_INTEREST_CLIENT",
    "PERFORMANCE_OF_CONTRACT",
    "CONSENT_WITH_NOTICE",
    "NON_GDPR",
    "PROCESS_AND_STORE",
    "LEGITIMATE_INTEREST_OTHER",
  ])
  .describe("Legal basis for the status change (required for GDPR enabled portals)");

const definitionsSchema = z.object({}).strict();

const emailStatusSchema = z
  .object({
    emailAddress: z.string().min(1).describe("Email address of the contact"),
  })
  .strict();

const updateStatusSchema = z
  .object({
    emailAddress: z.string().min(1).describe("Contact's email address"),
    subscriptionId: z.string().min(1).describe("ID of the subscription being updated for the contact"),
    legalBasis: legalBasisSchema.optional(),
    legalBasisExplanation: z
      .string()
      .min(1)
      .optional()
      .describe("A more detailed explanation to go with the legal basis"),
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
      name: "get_subscription_definitions",
      description:
        "Retrieve every subscription definition available in the portal (names, descriptions, active flags, communication methods) from GET /communication-preferences/v3/definitions.",
      method: "GET",
      path: "/communication-preferences/v3/definitions",
      operationId: "getPage",
      inputSchema: definitionsSchema,
      handler: (input) =>
        run(definitionsSchema, input, async (): Promise<SubscriptionDefinitionsResponse> => client.getDefinitions()),
    },
    {
      name: "get_contact_subscription_statuses",
      description:
        "Read all subscriptions and their opt-in status for one contact identified by email address from GET /communication-preferences/v3/status/email/{emailAddress}.",
      method: "GET",
      path: "/communication-preferences/v3/status/email/{emailAddress}",
      operationId: "getEmailStatus",
      inputSchema: emailStatusSchema,
      handler: (input) =>
        run(emailStatusSchema, input, async (parsed): Promise<PublicSubscriptionStatusesResponse> =>
          client.getEmailStatus(parsed.emailAddress)
        ),
    },
    {
      name: "subscribe_contact",
      description:
        "Opt a contact in to a subscription type by posting email address, subscription id and optional legal basis to POST /communication-preferences/v3/subscribe.",
      method: "POST",
      path: "/communication-preferences/v3/subscribe",
      operationId: "subscribe",
      inputSchema: updateStatusSchema,
      handler: (input) =>
        run(updateStatusSchema, input, async (parsed): Promise<PublicSubscriptionStatus> =>
          client.subscribe({
            emailAddress: parsed.emailAddress,
            subscriptionId: parsed.subscriptionId,
            legalBasis: parsed.legalBasis,
            legalBasisExplanation: parsed.legalBasisExplanation,
          } satisfies PublicUpdateSubscriptionStatusRequest)
        ),
    },
    {
      name: "unsubscribe_contact",
      description:
        "Opt a contact out of a subscription type by posting email address, subscription id and optional legal basis to POST /communication-preferences/v3/unsubscribe.",
      method: "POST",
      path: "/communication-preferences/v3/unsubscribe",
      operationId: "unsubscribe",
      inputSchema: updateStatusSchema,
      handler: (input) =>
        run(updateStatusSchema, input, async (parsed): Promise<PublicSubscriptionStatus> =>
          client.unsubscribe({
            emailAddress: parsed.emailAddress,
            subscriptionId: parsed.subscriptionId,
            legalBasis: parsed.legalBasis,
            legalBasisExplanation: parsed.legalBasisExplanation,
          } satisfies PublicUpdateSubscriptionStatusRequest)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
