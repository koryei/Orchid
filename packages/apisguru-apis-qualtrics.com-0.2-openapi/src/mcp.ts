import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreateContactInMailingList,
  type CreateDistributionLinks,
  type DistributionsResponse,
  type EventSubscriptionsResponse,
  type RetrieveDistributionLinksResponse,
  type SubscribeToEventBody,
  type SurveyResponse,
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

/** Semantic MCP server exposing every operation of the Qualtrics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-qualtrics.com-0.2-openapi";
const SERVER_VERSION = "0.2.0";

const directoryIdSchema = z
  .string()
  .min(1)
  .describe("ID of the Qualtrics directory that owns the mailing list");

const mailingListIdSchema = z.string().min(1).describe("ID of the mailing list");

const surveyIdSchema = z.string().min(1).describe("ID of the survey (for example SV_123)");

const distributionIdSchema = z.string().min(1).describe("ID of the distribution list");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("ID of the event subscription, as returned by the webhook registration response");

const contactSchema = z
  .object({
    email: z.string().describe("Email address of the contact"),
    firstName: z.string().describe("First name of the contact"),
    lastName: z.string().describe("Last name of the contact"),
    unsubscribed: z.boolean().describe("Whether the contact is unsubscribed from the mailing list"),
  })
  .partial()
  .strict()
  .describe("Contact data to create in the mailing list");

const createDistributionLinksSchema = z
  .object({
    action: z.string().describe("Distribution action to perform"),
    description: z.string().describe("Description stored on the generated distribution"),
    expirationDate: z
      .string()
      .describe("Expiration timestamp of the generated links, for example 2021-01-21 00:00:00"),
    linkType: z.string().describe("Type of individual link to generate"),
    mailingListId: z.string().describe("Mailing list the links are generated for"),
    surveyId: z.string().describe("Survey the links point at"),
  })
  .partial()
  .strict()
  .describe("Parameters for the individual link generation");

const subscribeBodySchema = z
  .object({
    encrypt: z.boolean().optional().describe("Whether the webhook payload is encrypted"),
    publicationUrl: z
      .string()
      .min(1)
      .describe("The internal publication URL that receives the event notifications"),
    topics: z
      .string()
      .min(1)
      .describe("Topics to subscribe to; must follow surveyengine.completedResponse.[SurveyID]"),
  })
  .strict()
  .describe("Request body of the event subscription webhook");

const createContactInputSchema = z
  .object({
    directoryId: directoryIdSchema,
    mailingListId: mailingListIdSchema,
    contact: contactSchema,
  })
  .strict();

const getDistributionsInputSchema = z.object({ surveyId: surveyIdSchema }).strict();

const generateLinksInputSchema = z.object({ options: createDistributionLinksSchema }).strict();

const retrieveLinksInputSchema = z
  .object({ distributionId: distributionIdSchema, surveyId: surveyIdSchema })
  .strict();

const webhookDeleteInputSchema = z.object({ body: subscribeBodySchema }).strict();

const subscribeInputSchema = z.object({ body: subscribeBodySchema }).strict();

const getEventSubscriptionsInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema })
  .strict();

const getSurveyInputSchema = z.object({ surveyId: surveyIdSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "create_contact_in_mailinglist",
      description:
        "Create a contact inside a Qualtrics directory mailing list (POST /directories/{DirectoryId}/mailinglists/{MailingListId}/contacts).",
      method: "POST",
      path: "/directories/{DirectoryId}/mailinglists/{MailingListId}/contacts",
      operationId: "CreateContactInMailinglist",
      inputSchema: createContactInputSchema,
      handler: (input) =>
        run(createContactInputSchema, input, async (parsed) =>
          client.createContactInMailinglist(parsed.directoryId, parsed.mailingListId, {
            ...parsed.contact,
          } satisfies CreateContactInMailingList)
        ),
    },
    {
      name: "get_distributions",
      description:
        "List every distribution of a survey, including send stats and request status (GET /distributions).",
      method: "GET",
      path: "/distributions",
      operationId: "GetDistributions",
      inputSchema: getDistributionsInputSchema,
      handler: (input) =>
        run(getDistributionsInputSchema, input, async (parsed): Promise<DistributionsResponse> =>
          client.getDistributions({ surveyId: parsed.surveyId })
        ),
    },
    {
      name: "generate_distribution_links",
      description:
        "Generate individual distribution links for a survey and mailing list (POST /distributions).",
      method: "POST",
      path: "/distributions",
      operationId: "GenerateDistributionLinks",
      inputSchema: generateLinksInputSchema,
      handler: (input) =>
        run(generateLinksInputSchema, input, async (parsed) =>
          client.generateDistributionLinks({ ...parsed.options } satisfies CreateDistributionLinks)
        ),
    },
    {
      name: "retrieve_distribution_links",
      description:
        "Retrieve every generated individual link of a distribution (GET /distributions/{DistributionId}/links).",
      method: "GET",
      path: "/distributions/{DistributionId}/links",
      operationId: "Retrievedistributionlinks",
      inputSchema: retrieveLinksInputSchema,
      handler: (input) =>
        run(
          retrieveLinksInputSchema,
          input,
          async (parsed): Promise<RetrieveDistributionLinksResponse> =>
            client.retrieveDistributionLinks(parsed.distributionId, {
              surveyId: parsed.surveyId,
            })
        ),
    },
    {
      name: "delete_event_subscription",
      description:
        "Remove an existing response event subscription webhook (DELETE /eventsubscriptions/).",
      method: "DELETE",
      path: "/eventsubscriptions/",
      operationId: "WebhookDelete",
      inputSchema: webhookDeleteInputSchema,
      handler: (input) =>
        run(
          webhookDeleteInputSchema,
          input,
          async (parsed): Promise<EventSubscriptionsResponse> =>
            client.webhookDelete({ ...parsed.body } satisfies SubscribeToEventBody)
        ),
    },
    {
      name: "subscribe_to_response_event",
      description:
        "Subscribe a webhook to be triggered when a response is submitted to a survey (POST /eventsubscriptions/).",
      method: "POST",
      path: "/eventsubscriptions/",
      operationId: "WhenAResponseIsReceived",
      inputSchema: subscribeInputSchema,
      handler: (input) =>
        run(
          subscribeInputSchema,
          input,
          async (parsed): Promise<EventSubscriptionsResponse> =>
            client.whenAResponseIsReceived({ ...parsed.body } satisfies SubscribeToEventBody)
        ),
    },
    {
      name: "get_event_subscriptions",
      description:
        "Fetch the event subscription registered for a given subscription ID (GET /eventsubscriptions/{SubscriptionId}).",
      method: "GET",
      path: "/eventsubscriptions/{SubscriptionId}",
      operationId: "GetEventSubscriptions",
      inputSchema: getEventSubscriptionsInputSchema,
      handler: (input) =>
        run(
          getEventSubscriptionsInputSchema,
          input,
          async (parsed): Promise<EventSubscriptionsResponse> =>
            client.getEventSubscriptions(parsed.subscriptionId)
        ),
    },
    {
      name: "get_survey",
      description:
        "Fetch a single Qualtrics survey definition by its survey ID (GET /survey-definitions/{SurveyId}).",
      method: "GET",
      path: "/survey-definitions/{SurveyId}",
      operationId: "GetSurvey",
      inputSchema: getSurveyInputSchema,
      handler: (input) =>
        run(getSurveyInputSchema, input, async (parsed): Promise<SurveyResponse> =>
          client.getSurvey(parsed.surveyId)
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
