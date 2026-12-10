/**
 * Semantic MCP server for the Twilio Messaging REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TwilioMessagingClient}.
 */
import { z } from "zod";
import {
  TwilioMessagingClient,
  type ClientConfig,
  type CreateBrandRegistrationsParams,
  type FormBody,
  type HttpMethod,
} from "./client.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwilioMessagingClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<unknown>;
}

function defineTool<TInput>(definition: ToolDefinition<TInput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

const domainSid = z
  .string()
  .regex(/^DN[0-9a-fA-F]{32}$/)
  .describe("The domain SID, e.g. DNaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.");
const messagingServiceSid = z
  .string()
  .regex(/^MG[0-9a-fA-F]{32}$/)
  .describe("The Messaging Service SID, e.g. MGaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.");
const serviceSid = z
  .string()
  .regex(/^MG[0-9a-fA-F]{32}$/)
  .describe("The Messaging Service SID that owns the resource.");
const resourceSid = z.string().min(1).describe("The SID of the sub-resource.");
const qeSid = z
  .string()
  .regex(/^QE[0-9a-fA-F]{32}$/)
  .describe("The US A2P compliance SID, e.g. QEaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.");
const brandSid = z
  .string()
  .regex(/^BN[0-9a-fA-F]{32}$/)
  .describe("The A2P brand registration SID.");
const vettingSid = z
  .string()
  .regex(/^VT[0-9a-fA-F]{32}$/)
  .describe("The third-party vetting record SID.");
const tollfreeSid = z
  .string()
  .regex(/^HH[0-9a-fA-F]{32}$/)
  .describe("The Tollfree Verification SID.");
const httpMethod = z
  .enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"])
  .describe("HTTP method used when calling the configured webhook URL.");

const pageShape = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  Page: z.number().int().min(0).optional().describe("The page index. This value is for client state only."),
  PageToken: z.string().optional().describe("The page token provided by the API."),
};

interface PageInput {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
}

function toPage(input: PageInput): { pageSize?: number; page?: number; pageToken?: string } {
  return { pageSize: input.PageSize, page: input.Page, pageToken: input.PageToken };
}

function toForm(input: object): FormBody {
  return input as FormBody;
}

const scanMessageContent = z
  .enum(["inherit", "enable", "disable"])
  .describe("Reserved: controls message content scanning.");

const optInType = z
  .enum(["VERBAL", "WEB_FORM", "PAPER_FORM", "VIA_TEXT", "MOBILE_QR_CODE"])
  .describe("Describe how a user opts-in to text messages.");

const tollfreeStatus = z
  .enum(["PENDING_REVIEW", "IN_REVIEW", "TWILIO_APPROVED", "TWILIO_REJECTED"])
  .describe("The compliance status of the Tollfree Verification record.");

const vettingProvider = z
  .enum(["campaign-verify"])
  .describe("The third-party provider of the vetting.");

const serviceBodyShape = {
  AreaCodeGeomatch: z.boolean().optional().describe("Whether to enable Area Code Geomatch."),
  FallbackMethod: httpMethod.optional(),
  FallbackToLongCode: z.boolean().optional().describe("Former feature to fall back to a long code sender."),
  FallbackUrl: z.string().optional().describe("URL called with fallback_method when the inbound request fails."),
  FriendlyName: z.string().max(64).optional().describe("A descriptive string, up to 64 characters."),
  InboundMethod: httpMethod.optional(),
  InboundRequestUrl: z.string().optional().describe("URL called with inbound_method for received messages."),
  MmsConverter: z.boolean().optional().describe("Whether to enable the MMS Converter."),
  ScanMessageContent: scanMessageContent.optional(),
  SmartEncoding: z.boolean().optional().describe("Whether to enable Smart Encoding."),
  StatusCallback: z.string().optional().describe("URL called with message delivery status updates."),
  StickySender: z.boolean().optional().describe("Whether to enable Sticky Sender."),
  SynchronousValidation: z.boolean().optional().describe("Reserved."),
  UseInboundWebhookOnNumber: z
    .boolean()
    .optional()
    .describe("Whether the phone number webhook overrides the service inbound/fallback URLs."),
  Usecase: z
    .string()
    .optional()
    .describe("Scenario such as notifications, marketing, verification, discussion, poll or undeclared."),
  ValidityPeriod: z
    .number()
    .int()
    .min(1)
    .max(14400)
    .optional()
    .describe("How long, in seconds, sent messages stay valid (1-14400)."),
};

const tollfreeBodyShape = {
  AdditionalInformation: z.string().optional().describe("Additional information for the verification."),
  BusinessCity: z.string().optional().describe("City of the business using the Tollfree number."),
  BusinessContactEmail: z.string().optional().describe("Email of the business contact."),
  BusinessContactFirstName: z.string().optional().describe("First name of the business contact."),
  BusinessContactLastName: z.string().optional().describe("Last name of the business contact."),
  BusinessContactPhone: z.string().optional().describe("E.164 phone number of the business contact."),
  BusinessCountry: z.string().optional().describe("Country of the business."),
  BusinessName: z.string().optional().describe("Name of the business or organization."),
  BusinessPostalCode: z.string().optional().describe("Postal code of the business."),
  BusinessStateProvinceRegion: z.string().optional().describe("State, province or region of the business."),
  BusinessStreetAddress: z.string().optional().describe("Street address of the business."),
  BusinessStreetAddress2: z.string().optional().describe("Second line of the business address."),
  BusinessWebsite: z.string().optional().describe("Website of the business."),
  CustomerProfileSid: z.string().optional().describe("Customer profile bundle SID."),
  ExternalReferenceId: z.string().optional().describe("Optional customer supplied reference ID."),
  MessageVolume: z.string().optional().describe("Estimated monthly message volume."),
  NotificationEmail: z.string().optional().describe("Email address that receives verification results."),
  OptInImageUrls: z.array(z.string()).optional().describe("Publicly hosted images showing the opt-in workflow."),
  OptInType: optInType.optional(),
  ProductionMessageSample: z.string().optional().describe("An example of message content."),
  TollfreePhoneNumberSid: z.string().optional().describe("SID of the phone number being verified."),
  UseCaseCategories: z.array(z.string()).optional().describe("Applicable use case categories."),
  UseCaseSummary: z.string().optional().describe("Explanation of how messaging is used."),
};

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "twilio_messaging_fetchDeactivation",
    description: "Fetch the list of United States numbers deactivated on a specific date.",
    method: "GET",
    path: "/v1/Deactivations",
    operationId: "FetchDeactivation",
    inputSchema: z
      .object({ Date: z.string().optional().describe("Deactivation date in YYYY-MM-DD format.") })
      .strict(),
    handler: (input: { Date?: string }, { client }) => client.fetchDeactivation({ date: input.Date }),
  }),
  defineTool({
    name: "twilio_messaging_deleteDomainCertV4",
    description: "Delete the TLS certificate associated with a Link Shortening domain.",
    method: "DELETE",
    path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate",
    operationId: "DeleteDomainCertV4",
    inputSchema: z.object({ DomainSid: domainSid }).strict(),
    handler: (input: { DomainSid: string }, { client }) => client.deleteDomainCertV4(input.DomainSid),
  }),
  defineTool({
    name: "twilio_messaging_fetchDomainCertV4",
    description: "Fetch the TLS certificate associated with a Link Shortening domain.",
    method: "GET",
    path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate",
    operationId: "FetchDomainCertV4",
    inputSchema: z.object({ DomainSid: domainSid }).strict(),
    handler: (input: { DomainSid: string }, { client }) => client.fetchDomainCertV4(input.DomainSid),
  }),
  defineTool({
    name: "twilio_messaging_updateDomainCertV4",
    description: "Upload or replace the TLS certificate for a Link Shortening domain.",
    method: "POST",
    path: "/v1/LinkShortening/Domains/{DomainSid}/Certificate",
    operationId: "UpdateDomainCertV4",
    inputSchema: z
      .object({
        DomainSid: domainSid,
        TlsCert: z.string().min(1).describe("Full TLS certificate and private key in PEM format."),
      })
      .strict(),
    handler: (input: { DomainSid: string; TlsCert: string }, { client }) =>
      client.updateDomainCertV4(input.DomainSid, { TlsCert: input.TlsCert }),
  }),
  defineTool({
    name: "twilio_messaging_fetchDomainConfig",
    description: "Fetch the Link Shortening configuration of a domain.",
    method: "GET",
    path: "/v1/LinkShortening/Domains/{DomainSid}/Config",
    operationId: "FetchDomainConfig",
    inputSchema: z.object({ DomainSid: domainSid }).strict(),
    handler: (input: { DomainSid: string }, { client }) => client.fetchDomainConfig(input.DomainSid),
  }),
  defineTool({
    name: "twilio_messaging_updateDomainConfig",
    description: "Update the Link Shortening configuration of a domain.",
    method: "POST",
    path: "/v1/LinkShortening/Domains/{DomainSid}/Config",
    operationId: "UpdateDomainConfig",
    inputSchema: z
      .object({
        DomainSid: domainSid,
        CallbackUrl: z.string().optional().describe("URL receiving click events for shortened links."),
        ContinueOnFailure: z.boolean().optional().describe("Delivery preference when link shortening fails."),
        DisableHttps: z.boolean().optional().describe("Send shortened links without the https:// prefix."),
        FallbackUrl: z.string().optional().describe("URL used for requests that match no shortened message."),
      })
      .strict(),
    handler: (
      input: {
        DomainSid: string;
        CallbackUrl?: string;
        ContinueOnFailure?: boolean;
        DisableHttps?: boolean;
        FallbackUrl?: string;
      },
      { client }
    ) =>
      client.updateDomainConfig(input.DomainSid, {
        CallbackUrl: input.CallbackUrl,
        ContinueOnFailure: input.ContinueOnFailure,
        DisableHttps: input.DisableHttps,
        FallbackUrl: input.FallbackUrl,
      }),
  }),
  defineTool({
    name: "twilio_messaging_deleteLinkshorteningMessagingService",
    description: "Dissociate a domain from a Messaging Service used for link shortening.",
    method: "DELETE",
    path: "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
    operationId: "DeleteLinkshorteningMessagingService",
    inputSchema: z.object({ DomainSid: domainSid, MessagingServiceSid: messagingServiceSid }).strict(),
    handler: (input: { DomainSid: string; MessagingServiceSid: string }, { client }) =>
      client.deleteLinkshorteningMessagingService(input.DomainSid, input.MessagingServiceSid),
  }),
  defineTool({
    name: "twilio_messaging_createLinkshorteningMessagingService",
    description: "Associate a domain with a Messaging Service used for link shortening.",
    method: "POST",
    path: "/v1/LinkShortening/Domains/{DomainSid}/MessagingServices/{MessagingServiceSid}",
    operationId: "CreateLinkshorteningMessagingService",
    inputSchema: z.object({ DomainSid: domainSid, MessagingServiceSid: messagingServiceSid }).strict(),
    handler: (input: { DomainSid: string; MessagingServiceSid: string }, { client }) =>
      client.createLinkshorteningMessagingService(input.DomainSid, input.MessagingServiceSid),
  }),
  defineTool({
    name: "twilio_messaging_fetchDomainConfigMessagingService",
    description: "Fetch the domain configuration attached to a Messaging Service.",
    method: "GET",
    path: "/v1/LinkShortening/MessagingService/{MessagingServiceSid}/DomainConfig",
    operationId: "FetchDomainConfigMessagingService",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid }).strict(),
    handler: (input: { MessagingServiceSid: string }, { client }) =>
      client.fetchDomainConfigMessagingService(input.MessagingServiceSid),
  }),
  defineTool({
    name: "twilio_messaging_fetchLinkshorteningMessagingServiceDomainAssociation",
    description: "Fetch the domain associated with a Messaging Service for link shortening.",
    method: "GET",
    path: "/v1/LinkShortening/MessagingServices/{MessagingServiceSid}/Domain",
    operationId: "FetchLinkshorteningMessagingServiceDomainAssociation",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid }).strict(),
    handler: (input: { MessagingServiceSid: string }, { client }) =>
      client.fetchLinkshorteningMessagingServiceDomainAssociation(input.MessagingServiceSid),
  }),
  defineTool({
    name: "twilio_messaging_listService",
    description: "List the Messaging Services of the account.",
    method: "GET",
    path: "/v1/Services",
    operationId: "ListService",
    inputSchema: z.object(pageShape).strict(),
    handler: (input: PageInput, { client }) => client.listService(toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createService",
    description: "Create a Messaging Service.",
    method: "POST",
    path: "/v1/Services",
    operationId: "CreateService",
    inputSchema: z
      .object({
        ...serviceBodyShape,
        FriendlyName: z.string().max(64).describe("A descriptive string, up to 64 characters."),
      })
      .strict(),
    handler: (input: object, { client }) =>
      client.createService(toForm(input) as { FriendlyName: string } & FormBody),
  }),
  defineTool({
    name: "twilio_messaging_createExternalCampaign",
    description: "Associate a preregistered campaign with a Messaging Service.",
    method: "POST",
    path: "/v1/Services/PreregisteredUsa2p",
    operationId: "CreateExternalCampaign",
    inputSchema: z
      .object({
        CampaignId: z.string().min(1).describe("ID of the preregistered campaign."),
        MessagingServiceSid: messagingServiceSid,
      })
      .strict(),
    handler: (input: { CampaignId: string; MessagingServiceSid: string }, { client }) =>
      client.createExternalCampaign(input),
  }),
  defineTool({
    name: "twilio_messaging_fetchUsecase",
    description: "Fetch the use cases available to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/Usecases",
    operationId: "FetchUsecase",
    inputSchema: z.object({}).strict(),
    handler: (_input: Record<string, never>, { client }) => client.fetchUsecase(),
  }),
  defineTool({
    name: "twilio_messaging_listChannelSender",
    description: "List the channel senders attached to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/ChannelSenders",
    operationId: "ListChannelSender",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid, ...pageShape }).strict(),
    handler: (input: { MessagingServiceSid: string } & PageInput, { client }) =>
      client.listChannelSender(input.MessagingServiceSid, toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_fetchChannelSender",
    description: "Fetch a single channel sender of a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/ChannelSenders/{Sid}",
    operationId: "FetchChannelSender",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid, Sid: resourceSid }).strict(),
    handler: (input: { MessagingServiceSid: string; Sid: string }, { client }) =>
      client.fetchChannelSender(input.MessagingServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_listUsAppToPerson",
    description: "List the A2P campaigns registered for a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p",
    operationId: "ListUsAppToPerson",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid, ...pageShape }).strict(),
    handler: (input: { MessagingServiceSid: string } & PageInput, { client }) =>
      client.listUsAppToPerson(input.MessagingServiceSid, toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createUsAppToPerson",
    description: "Register a new A2P campaign for a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p",
    operationId: "CreateUsAppToPerson",
    inputSchema: z
      .object({
        MessagingServiceSid: messagingServiceSid,
        AgeGated: z.boolean().optional().describe("Whether the campaign is age gated."),
        BrandRegistrationSid: brandSid,
        Description: z.string().min(40).max(4096).describe("Short description (40-4096 characters)."),
        DirectLending: z.boolean().optional().describe("Whether the campaign allows direct lending."),
        HasEmbeddedLinks: z.boolean().describe("Whether messages contain links."),
        HasEmbeddedPhone: z.boolean().describe("Whether messages contain phone numbers."),
        HelpKeywords: z.array(z.string()).optional().describe("Keywords that trigger the help message."),
        HelpMessage: z.string().optional().describe("Auto-reply sent when a help keyword is received."),
        MessageFlow: z.string().min(40).max(2048).describe("How consumers opt in (40-2048 characters)."),
        MessageSamples: z.array(z.string()).min(2).max(5).describe("Two to five sample messages."),
        OptInKeywords: z.array(z.string()).optional().describe("Keywords that start the subscription."),
        OptInMessage: z.string().optional().describe("Auto-reply sent on opt-in."),
        OptOutKeywords: z.array(z.string()).optional().describe("Keywords that stop the subscription."),
        OptOutMessage: z.string().optional().describe("Auto-reply sent on opt-out."),
        SubscriberOptIn: z.boolean().optional().describe("Whether the campaign has subscriber opt-in."),
        UsAppToPersonUsecase: z.string().describe("A2P campaign use case, e.g. 2FA or MARKETING."),
      })
      .strict(),
    handler: (input: { MessagingServiceSid: string } & object, { client }) =>
      client.createUsAppToPerson(input.MessagingServiceSid, toForm(input)),
  }),
  defineTool({
    name: "twilio_messaging_fetchUsAppToPersonUsecase",
    description: "Fetch the A2P use cases available to a Messaging Service brand.",
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/Usecases",
    operationId: "FetchUsAppToPersonUsecase",
    inputSchema: z
      .object({ MessagingServiceSid: messagingServiceSid, BrandRegistrationSid: brandSid.optional() })
      .strict(),
    handler: (input: { MessagingServiceSid: string; BrandRegistrationSid?: string }, { client }) =>
      client.fetchUsAppToPersonUsecase(input.MessagingServiceSid, input.BrandRegistrationSid),
  }),
  defineTool({
    name: "twilio_messaging_deleteUsAppToPerson",
    description: "Delete an A2P campaign from a Messaging Service.",
    method: "DELETE",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "DeleteUsAppToPerson",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid, Sid: qeSid }).strict(),
    handler: (input: { MessagingServiceSid: string; Sid: string }, { client }) =>
      client.deleteUsAppToPerson(input.MessagingServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchUsAppToPerson",
    description: "Fetch a single A2P campaign of a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "FetchUsAppToPerson",
    inputSchema: z.object({ MessagingServiceSid: messagingServiceSid, Sid: qeSid }).strict(),
    handler: (input: { MessagingServiceSid: string; Sid: string }, { client }) =>
      client.fetchUsAppToPerson(input.MessagingServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_updateUsAppToPerson",
    description: "Update an A2P campaign of a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{MessagingServiceSid}/Compliance/Usa2p/{Sid}",
    operationId: "UpdateUsAppToPerson",
    inputSchema: z
      .object({
        MessagingServiceSid: messagingServiceSid,
        Sid: qeSid,
        AgeGated: z.boolean().describe("Whether the campaign requires an age gate."),
        Description: z.string().min(40).max(4096).describe("Short description (40-4096 characters)."),
        DirectLending: z.boolean().describe("Whether the campaign allows direct lending."),
        HasEmbeddedLinks: z.boolean().describe("Whether messages contain links."),
        HasEmbeddedPhone: z.boolean().describe("Whether messages contain phone numbers."),
        MessageFlow: z.string().min(40).max(2048).describe("How consumers opt in (40-2048 characters)."),
        MessageSamples: z.array(z.string()).min(2).max(5).describe("Two to five sample messages."),
      })
      .strict(),
    handler: (input: { MessagingServiceSid: string; Sid: string } & object, { client }) =>
      client.updateUsAppToPerson(input.MessagingServiceSid, input.Sid, toForm(input)),
  }),
  defineTool({
    name: "twilio_messaging_listAlphaSender",
    description: "List the alpha senders of a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/AlphaSenders",
    operationId: "ListAlphaSender",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageShape }).strict(),
    handler: (input: { ServiceSid: string } & PageInput, { client }) =>
      client.listAlphaSender(input.ServiceSid, toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createAlphaSender",
    description: "Add an alpha sender to a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/AlphaSenders",
    operationId: "CreateAlphaSender",
    inputSchema: z
      .object({
        ServiceSid: serviceSid,
        AlphaSender: z
          .string()
          .max(11)
          .describe("Alphanumeric sender ID, up to 11 characters, cannot be all digits."),
      })
      .strict(),
    handler: (input: { ServiceSid: string; AlphaSender: string }, { client }) =>
      client.createAlphaSender(input.ServiceSid, { AlphaSender: input.AlphaSender }),
  }),
  defineTool({
    name: "twilio_messaging_deleteAlphaSender",
    description: "Remove an alpha sender from a Messaging Service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}",
    operationId: "DeleteAlphaSender",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.deleteAlphaSender(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchAlphaSender",
    description: "Fetch a single alpha sender of a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/AlphaSenders/{Sid}",
    operationId: "FetchAlphaSender",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.fetchAlphaSender(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_listPhoneNumber",
    description: "List the phone numbers attached to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers",
    operationId: "ListPhoneNumber",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageShape }).strict(),
    handler: (input: { ServiceSid: string } & PageInput, { client }) =>
      client.listPhoneNumber(input.ServiceSid, toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createPhoneNumber",
    description: "Attach a phone number to a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers",
    operationId: "CreatePhoneNumber",
    inputSchema: z
      .object({
        ServiceSid: serviceSid,
        PhoneNumberSid: z
          .string()
          .regex(/^PN[0-9a-fA-F]{32}$/)
          .describe("The SID of the phone number being added."),
      })
      .strict(),
    handler: (input: { ServiceSid: string; PhoneNumberSid: string }, { client }) =>
      client.createPhoneNumber(input.ServiceSid, { PhoneNumberSid: input.PhoneNumberSid }),
  }),
  defineTool({
    name: "twilio_messaging_deletePhoneNumber",
    description: "Detach a phone number from a Messaging Service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    operationId: "DeletePhoneNumber",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.deletePhoneNumber(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchPhoneNumber",
    description: "Fetch a single phone number attached to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    operationId: "FetchPhoneNumber",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.fetchPhoneNumber(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_listShortCode",
    description: "List the short codes attached to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/ShortCodes",
    operationId: "ListShortCode",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageShape }).strict(),
    handler: (input: { ServiceSid: string } & PageInput, { client }) =>
      client.listShortCode(input.ServiceSid, toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createShortCode",
    description: "Attach a short code to a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/ShortCodes",
    operationId: "CreateShortCode",
    inputSchema: z
      .object({
        ServiceSid: serviceSid,
        ShortCodeSid: z
          .string()
          .regex(/^SC[0-9a-fA-F]{32}$/)
          .describe("The SID of the short code being added."),
      })
      .strict(),
    handler: (input: { ServiceSid: string; ShortCodeSid: string }, { client }) =>
      client.createShortCode(input.ServiceSid, { ShortCodeSid: input.ShortCodeSid }),
  }),
  defineTool({
    name: "twilio_messaging_deleteShortCode",
    description: "Detach a short code from a Messaging Service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    operationId: "DeleteShortCode",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.deleteShortCode(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchShortCode",
    description: "Fetch a single short code attached to a Messaging Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    operationId: "FetchShortCode",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: resourceSid }).strict(),
    handler: (input: { ServiceSid: string; Sid: string }, { client }) =>
      client.fetchShortCode(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_deleteService",
    description: "Delete a Messaging Service.",
    method: "DELETE",
    path: "/v1/Services/{Sid}",
    operationId: "DeleteService",
    inputSchema: z.object({ Sid: messagingServiceSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.deleteService(input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchService",
    description: "Fetch a Messaging Service by SID.",
    method: "GET",
    path: "/v1/Services/{Sid}",
    operationId: "FetchService",
    inputSchema: z.object({ Sid: messagingServiceSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchService(input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_updateService",
    description: "Update the configuration of a Messaging Service.",
    method: "POST",
    path: "/v1/Services/{Sid}",
    operationId: "UpdateService",
    inputSchema: z.object({ Sid: messagingServiceSid, ...serviceBodyShape }).strict(),
    handler: (input: { Sid: string } & object, { client }) => client.updateService(input.Sid, toForm(input)),
  }),
  defineTool({
    name: "twilio_messaging_listTollfreeVerification",
    description: "List the Tollfree Verification records of the account.",
    method: "GET",
    path: "/v1/Tollfree/Verifications",
    operationId: "ListTollfreeVerification",
    inputSchema: z
      .object({
        TollfreePhoneNumberSid: z.string().optional().describe("Filter by the SID of the phone number."),
        Status: tollfreeStatus.optional(),
        ...pageShape,
      })
      .strict(),
    handler: (input: { TollfreePhoneNumberSid?: string; Status?: string } & PageInput, { client }) =>
      client.listTollfreeVerification({
        tollfreePhoneNumberSid: input.TollfreePhoneNumberSid,
        status: input.Status,
        ...toPage(input),
      }),
  }),
  defineTool({
    name: "twilio_messaging_createTollfreeVerification",
    description: "Submit a Tollfree Verification request.",
    method: "POST",
    path: "/v1/Tollfree/Verifications",
    operationId: "CreateTollfreeVerification",
    inputSchema: z
      .object({
        ...tollfreeBodyShape,
        BusinessName: z.string().min(1).describe("Name of the business or organization."),
        BusinessWebsite: z.string().min(1).describe("Website of the business."),
        NotificationEmail: z.string().min(1).describe("Email address that receives verification results."),
        UseCaseCategories: z.array(z.string()).min(1).describe("Applicable use case categories."),
        UseCaseSummary: z.string().min(1).describe("Explanation of how messaging is used."),
        ProductionMessageSample: z.string().min(1).describe("An example of message content."),
        OptInImageUrls: z.array(z.string()).min(1).describe("Publicly hosted opt-in workflow images."),
        OptInType: optInType,
        MessageVolume: z.string().min(1).describe("Estimated monthly message volume."),
        TollfreePhoneNumberSid: z.string().min(1).describe("SID of the phone number being verified."),
      })
      .strict(),
    handler: (input: object, { client }) => client.createTollfreeVerification(toForm(input)),
  }),
  defineTool({
    name: "twilio_messaging_deleteTollfreeVerification",
    description: "Delete a Tollfree Verification record.",
    method: "DELETE",
    path: "/v1/Tollfree/Verifications/{Sid}",
    operationId: "DeleteTollfreeVerification",
    inputSchema: z.object({ Sid: tollfreeSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.deleteTollfreeVerification(input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_fetchTollfreeVerification",
    description: "Fetch a Tollfree Verification record.",
    method: "GET",
    path: "/v1/Tollfree/Verifications/{Sid}",
    operationId: "FetchTollfreeVerification",
    inputSchema: z.object({ Sid: tollfreeSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchTollfreeVerification(input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_updateTollfreeVerification",
    description: "Edit a Tollfree Verification request.",
    method: "POST",
    path: "/v1/Tollfree/Verifications/{Sid}",
    operationId: "UpdateTollfreeVerification",
    inputSchema: z
      .object({
        Sid: tollfreeSid,
        ...tollfreeBodyShape,
        EditReason: z.string().min(1).describe("Why the verification is being edited."),
      })
      .strict(),
    handler: (input: object, { client }) => {
      const { Sid, ...rest } = input as { Sid: string } & FormBody;
      return client.updateTollfreeVerification(Sid, rest);
    },
  }),
  defineTool({
    name: "twilio_messaging_listBrandRegistrations",
    description: "List the A2P brand registrations of the account.",
    method: "GET",
    path: "/v1/a2p/BrandRegistrations",
    operationId: "ListBrandRegistrations",
    inputSchema: z.object(pageShape).strict(),
    handler: (input: PageInput, { client }) => client.listBrandRegistrations(toPage(input)),
  }),
  defineTool({
    name: "twilio_messaging_createBrandRegistrations",
    description: "Create an A2P brand registration.",
    method: "POST",
    path: "/v1/a2p/BrandRegistrations",
    operationId: "CreateBrandRegistrations",
    inputSchema: z
      .object({
        A2PProfileBundleSid: z.string().describe("A2P Messaging Profile Bundle SID."),
        BrandType: z.string().optional().describe("STANDARD or SOLE_PROPRIETOR."),
        CustomerProfileBundleSid: z.string().describe("Customer profile bundle SID."),
        Mock: z.boolean().optional().describe("Register the brand as a mock brand."),
        SkipAutomaticSecVet: z.boolean().optional().describe("Disable automatic secondary vetting."),
      })
      .strict(),
    handler: (
      input: { A2PProfileBundleSid: string; CustomerProfileBundleSid: string } & object,
      { client }
    ) => client.createBrandRegistrations(toForm(input) as CreateBrandRegistrationsParams),
  }),
  defineTool({
    name: "twilio_messaging_createBrandRegistrationOtp",
    description: "Retry OTP verification for a Sole Proprietor brand registration.",
    method: "POST",
    path: "/v1/a2p/BrandRegistrations/{BrandRegistrationSid}/SmsOtp",
    operationId: "CreateBrandRegistrationOtp",
    inputSchema: z.object({ BrandRegistrationSid: brandSid }).strict(),
    handler: (input: { BrandRegistrationSid: string }, { client }) =>
      client.createBrandRegistrationOtp(input.BrandRegistrationSid),
  }),
  defineTool({
    name: "twilio_messaging_listBrandVetting",
    description: "List the vetting records of a brand registration.",
    method: "GET",
    path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings",
    operationId: "ListBrandVetting",
    inputSchema: z
      .object({ BrandSid: brandSid, VettingProvider: vettingProvider.optional(), ...pageShape })
      .strict(),
    handler: (input: { BrandSid: string; VettingProvider?: string } & PageInput, { client }) =>
      client.listBrandVetting(input.BrandSid, { vettingProvider: input.VettingProvider, ...toPage(input) }),
  }),
  defineTool({
    name: "twilio_messaging_createBrandVetting",
    description: "Create a vetting record for a brand registration.",
    method: "POST",
    path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings",
    operationId: "CreateBrandVetting",
    inputSchema: z
      .object({
        BrandSid: brandSid,
        VettingId: z.string().optional().describe("The unique ID of the vetting."),
        VettingProvider: vettingProvider,
      })
      .strict(),
    handler: (input: { BrandSid: string; VettingId?: string; VettingProvider: string }, { client }) =>
      client.createBrandVetting(input.BrandSid, {
        VettingProvider: input.VettingProvider,
        VettingId: input.VettingId,
      }),
  }),
  defineTool({
    name: "twilio_messaging_fetchBrandVetting",
    description: "Fetch a single vetting record of a brand registration.",
    method: "GET",
    path: "/v1/a2p/BrandRegistrations/{BrandSid}/Vettings/{BrandVettingSid}",
    operationId: "FetchBrandVetting",
    inputSchema: z.object({ BrandSid: brandSid, BrandVettingSid: vettingSid }).strict(),
    handler: (input: { BrandSid: string; BrandVettingSid: string }, { client }) =>
      client.fetchBrandVetting(input.BrandSid, input.BrandVettingSid),
  }),
  defineTool({
    name: "twilio_messaging_fetchBrandRegistrations",
    description: "Fetch an A2P brand registration.",
    method: "GET",
    path: "/v1/a2p/BrandRegistrations/{Sid}",
    operationId: "FetchBrandRegistrations",
    inputSchema: z.object({ Sid: brandSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.fetchBrandRegistrations(input.Sid),
  }),
  defineTool({
    name: "twilio_messaging_updateBrandRegistrations",
    description: "Retry the vetting of an A2P brand registration.",
    method: "POST",
    path: "/v1/a2p/BrandRegistrations/{Sid}",
    operationId: "UpdateBrandRegistrations",
    inputSchema: z.object({ Sid: brandSid }).strict(),
    handler: (input: { Sid: string }, { client }) => client.updateBrandRegistrations(input.Sid),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwilioMessagingClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
