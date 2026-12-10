import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AgreementTerms,
  type ClientOptions,
  type OfferType,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the MarketplaceOrdering RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MarketplaceOrdering/operations";
const AGREEMENTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements";
const AGREEMENT_PATH = `${AGREEMENTS_PATH}/{publisherId}/offers/{offerId}/plans/{planId}`;
const AGREEMENT_CANCEL_PATH = `${AGREEMENT_PATH}/cancel`;
const AGREEMENT_SIGN_PATH = `${AGREEMENT_PATH}/sign`;
const OFFER_TYPE_AGREEMENT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}" +
  "/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2015-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const publisherIdSchema = z.string().min(1).describe("Publisher identifier string of image being deployed");
const offerIdSchema = z.string().min(1).describe("Offer identifier string of image being deployed");
const planIdSchema = z.string().min(1).describe("Plan identifier string of image being deployed");
const offerTypeSchema = z
  .enum(["virtualmachine"])
  .describe("Offer Type, currently only virtualmachine type is supported");

const agreementPropertiesSchema = z
  .object({
    accepted: z.boolean().optional().describe("If any version of the terms have been accepted, otherwise false"),
    licenseTextLink: z.string().optional().describe("Link to HTML with Microsoft and Publisher terms"),
    plan: z.string().optional().describe("Plan identifier string of image being deployed"),
    privacyPolicyLink: z.string().optional().describe("Link to the privacy policy of the publisher"),
    product: z.string().optional().describe("Offer identifier string of image being deployed"),
    publisher: z.string().optional().describe("Publisher identifier string of image being deployed"),
    retrieveDatetime: z
      .string()
      .optional()
      .describe("Date and time in UTC of when the terms were accepted; empty if accepted is false"),
    signature: z.string().optional().describe("Terms signature"),
  })
  .strict();

const agreementTermsSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: agreementPropertiesSchema.optional(),
  })
  .strict()
  .describe("Terms properties for the provided Publisher/Offer/Plan tuple");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const agreementTupleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    publisherId: publisherIdSchema,
    offerId: offerIdSchema,
    planId: planIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const offerTypeAgreementSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    offerType: offerTypeSchema,
    publisherId: publisherIdSchema,
    offerId: offerIdSchema,
    planId: planIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createAgreementSchema = offerTypeAgreementSchema
  .extend({ body: agreementTermsSchema })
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
      name: "operations_list",
      description:
        "Lists all of the available Microsoft.MarketplaceOrdering REST API operations from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "marketplace_agreements_list",
      description: `List marketplace agreements in the subscription from GET ${AGREEMENTS_PATH}.`,
      method: "GET",
      path: AGREEMENTS_PATH,
      operationId: "MarketplaceAgreements_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<readonly AgreementTerms[]> =>
          client.marketplaceAgreementsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplace_agreements_get_agreement",
      description: `Get marketplace agreement from GET ${AGREEMENT_PATH}.`,
      method: "GET",
      path: AGREEMENT_PATH,
      operationId: "MarketplaceAgreements_GetAgreement",
      inputSchema: agreementTupleSchema,
      handler: (input) =>
        run(agreementTupleSchema, input, async (parsed): Promise<AgreementTerms> =>
          client.marketplaceAgreementsGetAgreement({
            subscriptionId: parsed.subscriptionId,
            publisherId: parsed.publisherId,
            offerId: parsed.offerId,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplace_agreements_cancel",
      description: `Cancel marketplace terms from POST ${AGREEMENT_CANCEL_PATH}.`,
      method: "POST",
      path: AGREEMENT_CANCEL_PATH,
      operationId: "MarketplaceAgreements_Cancel",
      inputSchema: agreementTupleSchema,
      handler: (input) =>
        run(agreementTupleSchema, input, async (parsed): Promise<AgreementTerms> =>
          client.marketplaceAgreementsCancel({
            subscriptionId: parsed.subscriptionId,
            publisherId: parsed.publisherId,
            offerId: parsed.offerId,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplace_agreements_sign",
      description: `Sign marketplace terms from POST ${AGREEMENT_SIGN_PATH}.`,
      method: "POST",
      path: AGREEMENT_SIGN_PATH,
      operationId: "MarketplaceAgreements_Sign",
      inputSchema: agreementTupleSchema,
      handler: (input) =>
        run(agreementTupleSchema, input, async (parsed): Promise<AgreementTerms> =>
          client.marketplaceAgreementsSign({
            subscriptionId: parsed.subscriptionId,
            publisherId: parsed.publisherId,
            offerId: parsed.offerId,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplace_agreements_get",
      description: `Get marketplace terms from GET ${OFFER_TYPE_AGREEMENT_PATH}.`,
      method: "GET",
      path: OFFER_TYPE_AGREEMENT_PATH,
      operationId: "MarketplaceAgreements_Get",
      inputSchema: offerTypeAgreementSchema,
      handler: (input) =>
        run(offerTypeAgreementSchema, input, async (parsed): Promise<AgreementTerms> =>
          client.marketplaceAgreementsGet({
            subscriptionId: parsed.subscriptionId,
            offerType: parsed.offerType as OfferType,
            publisherId: parsed.publisherId,
            offerId: parsed.offerId,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "marketplace_agreements_create",
      description: `Save marketplace terms from PUT ${OFFER_TYPE_AGREEMENT_PATH}.`,
      method: "PUT",
      path: OFFER_TYPE_AGREEMENT_PATH,
      operationId: "MarketplaceAgreements_Create",
      inputSchema: createAgreementSchema,
      handler: (input) =>
        run(createAgreementSchema, input, async (parsed): Promise<AgreementTerms> =>
          client.marketplaceAgreementsCreate(
            {
              subscriptionId: parsed.subscriptionId,
              offerType: parsed.offerType as OfferType,
              publisherId: parsed.publisherId,
              offerId: parsed.offerId,
              planId: parsed.planId,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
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
