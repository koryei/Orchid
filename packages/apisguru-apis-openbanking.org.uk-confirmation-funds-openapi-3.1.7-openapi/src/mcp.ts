import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FundsConfirmationConsentRequest,
  type FundsConfirmationConsentResponse,
  type FundsConfirmationRequest,
  type FundsConfirmationResponse,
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

/** Semantic MCP server exposing every operation of the Confirmation of Funds API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openbanking.org.uk-confirmation-funds-openapi-3.1.7-openapi";
const SERVER_VERSION = "0.0.1";

const fapiHeadersShape = {
  authorization: z.string().min(1).optional().describe("Authorisation token as per RFC 6750 (Authorization header)"),
  xFapiAuthDate: z
    .string()
    .min(1)
    .optional()
    .describe("Time the PSU last logged in with the TPP (RFC 7231 full date)"),
  xFapiCustomerIpAddress: z.string().min(1).optional().describe("PSU IP address when logged in with the TPP"),
  xFapiInteractionId: z.string().min(1).optional().describe("RFC4122 UID used as a correlation id"),
  xCustomerUserAgent: z.string().min(1).optional().describe("User agent the PSU is using"),
};

const debtorAccountSchema = z
  .object({
    SchemeName: z
      .enum(["UK.OBIE.BBAN", "UK.OBIE.IBAN", "UK.OBIE.PAN", "UK.OBIE.Paym", "UK.OBIE.SortCodeAccountNumber"])
      .describe("Name of the identification scheme"),
    Identification: z.string().min(1).max(256).describe("Identification assigned by an institution to an account"),
    Name: z.string().min(1).max(350).optional().describe("Name of the account, as assigned by the ASPSP"),
    SecondaryIdentification: z
      .string()
      .min(1)
      .max(34)
      .optional()
      .describe("Secondary identification of the account, e.g. a building society roll number"),
  })
  .strict();

const instructedAmountSchema = z
  .object({
    Amount: z
      .string()
      .regex(/^\d{1,13}$|^\d{1,13}\.\d{1,5}$/)
      .describe("Monetary units in an active ISO 4217 currency"),
    Currency: z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217 currency code"),
  })
  .strict();

const consentCreateSchema = z
  .object({
    ...fapiHeadersShape,
    body: z
      .object({
        Data: z
          .object({
            DebtorAccount: debtorAccountSchema,
            ExpirationDateTime: z.string().datetime().optional().describe("Expiry of the consent authorisation"),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

const consentIdSchema = z
  .object({
    ...fapiHeadersShape,
    ConsentId: z.string().min(1).describe("Unique consent identifier assigned by the ASPSP"),
  })
  .strict();

const confirmationCreateSchema = z
  .object({
    ...fapiHeadersShape,
    body: z
      .object({
        Data: z
          .object({
            ConsentId: z.string().min(1).max(128).describe("Consent the confirmation refers to"),
            Reference: z.string().min(1).max(35).describe("CBPII reference for the funds confirmation"),
            InstructedAmount: instructedAmountSchema,
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_funds_confirmation_consents",
      description:
        "Create a funds confirmation consent for a debtor account (POST /funds-confirmation-consents).",
      method: "POST",
      path: "/funds-confirmation-consents",
      operationId: "CreateFundsConfirmationConsents",
      inputSchema: consentCreateSchema,
      handler: (input) =>
        run(
          consentCreateSchema,
          input,
          async (parsed): Promise<FundsConfirmationConsentResponse> =>
            client.createFundsConfirmationConsent(
              parsed.body as FundsConfirmationConsentRequest,
              parsed
            )
        ),
    },
    {
      name: "get_funds_confirmation_consents_consent_id",
      description: "Read a funds confirmation consent by ConsentId (GET /funds-confirmation-consents/{ConsentId}).",
      method: "GET",
      path: "/funds-confirmation-consents/{ConsentId}",
      operationId: "GetFundsConfirmationConsentsConsentId",
      inputSchema: consentIdSchema,
      handler: (input) =>
        run(
          consentIdSchema,
          input,
          async (parsed): Promise<FundsConfirmationConsentResponse> =>
            client.getFundsConfirmationConsent(parsed.ConsentId, parsed)
        ),
    },
    {
      name: "delete_funds_confirmation_consents_consent_id",
      description:
        "Delete a funds confirmation consent by ConsentId (DELETE /funds-confirmation-consents/{ConsentId}).",
      method: "DELETE",
      path: "/funds-confirmation-consents/{ConsentId}",
      operationId: "DeleteFundsConfirmationConsentsConsentId",
      inputSchema: consentIdSchema,
      handler: (input) =>
        run(consentIdSchema, input, async (parsed): Promise<void> => {
          await client.deleteFundsConfirmationConsent(parsed.ConsentId, parsed);
        }),
    },
    {
      name: "create_funds_confirmations",
      description:
        "Confirm whether funds are available for a consent (POST /funds-confirmations).",
      method: "POST",
      path: "/funds-confirmations",
      operationId: "CreateFundsConfirmations",
      inputSchema: confirmationCreateSchema,
      handler: (input) =>
        run(
          confirmationCreateSchema,
          input,
          async (parsed): Promise<FundsConfirmationResponse> =>
            client.createFundsConfirmation(parsed.body as FundsConfirmationRequest, parsed)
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
