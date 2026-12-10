/**
 * Semantic MCP server for the Twilio Proxy API (v1, 1.55.0).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ProxyClient,
  type CreateMessageInteractionRequest,
  type CreateParticipantRequest,
  type CreatePhoneNumberRequest,
  type CreateServiceRequest,
  type CreateSessionRequest,
  type CreateShortCodeRequest,
  type PageParams,
  type UpdatePhoneNumberRequest,
  type UpdateServiceRequest,
  type UpdateSessionRequest,
  type UpdateShortCodeRequest,
} from "./client";

const sid = z.string().min(34).max(34).describe("Twilio resource SID.");
const serviceSid = z
  .string()
  .min(34)
  .max(34)
  .describe("SID of the parent Proxy Service (KS-prefixed).");
const sessionSid = z
  .string()
  .min(34)
  .max(34)
  .describe("SID of the parent Proxy Session (KC-prefixed).");
const participantSid = z
  .string()
  .min(34)
  .max(34)
  .describe("SID of the Proxy Participant (KP-prefixed).");

const pageSchema = {
  pageSize: z.number().int().min(1).max(1000).optional().describe("Records per page (default 50)."),
  page: z.number().int().min(0).optional().describe("Page index, for client state."),
  pageToken: z.string().optional().describe("Page token provided by the API."),
};

const geoMatchLevelSchema = z.enum(["area-code", "overlay", "radius", "country"]);
const numberSelectionBehaviorSchema = z.enum(["avoid-sticky", "prefer-sticky"]);
const sessionModeSchema = z.enum(["message-only", "voice-only", "voice-and-message"]);
const sessionStatusSchema = z.enum(["open", "in-progress", "closed", "failed", "unknown"]);

const serviceFields = {
  CallbackUrl: z.string().optional().describe("URL called when the interaction status changes."),
  ChatInstanceSid: z.string().optional().describe("Chat Service Instance SID managed by Proxy."),
  DefaultTtl: z.number().int().optional().describe("Default Session TTL in seconds."),
  GeoMatchLevel: geoMatchLevelSchema.optional(),
  InterceptCallbackUrl: z.string().optional().describe("URL called on each interaction."),
  NumberSelectionBehavior: numberSelectionBehaviorSchema.optional(),
  OutOfSessionCallbackUrl: z.string().optional().describe("URL called out of session."),
};

const sessionFields = {
  DateExpiry: z.string().optional().describe("ISO 8601 date when the Session expires."),
  Status: sessionStatusSchema.optional(),
  Ttl: z.number().int().optional().describe("Session TTL in seconds."),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ProxyClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ProxyClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ProxyClient) => Promise<unknown>;
}

let sharedClient: ProxyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ProxyClient {
  if (sharedClient === null) {
    sharedClient = new ProxyClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ProxyClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ListService",
    description: "Retrieve a list of all Services for Twilio Proxy.",
    method: "GET",
    path: "/v1/Services",
    inputSchema: z.object(pageSchema),
    handler: (input, client) => client.listServices(input as PageParams),
  }),
  defineTool({
    name: "CreateService",
    description: "Create a new Service for Twilio Proxy.",
    method: "POST",
    path: "/v1/Services",
    inputSchema: z.object({
      ...serviceFields,
      UniqueName: z.string().max(191).describe("Unique, PII-free application-defined name."),
    }),
    handler: (input, client) => client.createService(input as CreateServiceRequest),
  }),
  defineTool({
    name: "FetchService",
    description: "Fetch a specific Service.",
    method: "GET",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({ Sid: sid }),
    handler: (input, client) => client.fetchService(input.Sid),
  }),
  defineTool({
    name: "UpdateService",
    description: "Update a specific Service.",
    method: "POST",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({
      Sid: sid,
      ...serviceFields,
      UniqueName: z.string().max(191).optional(),
    }),
    handler: (input, client) => {
      const { Sid, ...body } = input;
      return client.updateService(Sid, body as UpdateServiceRequest);
    },
  }),
  defineTool({
    name: "DeleteService",
    description: "Delete a specific Service.",
    method: "DELETE",
    path: "/v1/Services/{Sid}",
    inputSchema: z.object({ Sid: sid }),
    handler: (input, client) => client.deleteService(input.Sid),
  }),
  defineTool({
    name: "ListPhoneNumber",
    description: "Retrieve a list of all Phone Numbers in the Proxy Number Pool for a Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageSchema }),
    handler: (input, client) => {
      const { ServiceSid, ...page } = input;
      return client.listPhoneNumbers(ServiceSid, page as PageParams);
    },
  }),
  defineTool({
    name: "CreatePhoneNumber",
    description: "Add a Phone Number to a Service's Proxy Number Pool.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      IsReserved: z.boolean().optional(),
      PhoneNumber: z.string().optional().describe("Phone number in E.164 format."),
      Sid: z.string().optional().describe("SID of the IncomingPhoneNumber to assign."),
    }),
    handler: (input, client) => {
      const { ServiceSid, ...body } = input;
      return client.createPhoneNumber(ServiceSid, body as CreatePhoneNumberRequest);
    },
  }),
  defineTool({
    name: "FetchPhoneNumber",
    description: "Fetch a specific Phone Number.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sid }),
    handler: (input, client) => client.fetchPhoneNumber(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "UpdatePhoneNumber",
    description: "Update a specific Proxy Number.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      Sid: sid,
      IsReserved: z.boolean().optional(),
    }),
    handler: (input, client) => {
      const { ServiceSid, Sid, ...body } = input;
      return client.updatePhoneNumber(ServiceSid, Sid, body as UpdatePhoneNumberRequest);
    },
  }),
  defineTool({
    name: "DeletePhoneNumber",
    description: "Delete a specific Phone Number from a Service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/PhoneNumbers/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sid }),
    handler: (input, client) => client.deletePhoneNumber(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "ListSession",
    description: "Retrieve a list of all Sessions for the Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageSchema }),
    handler: (input, client) => {
      const { ServiceSid, ...page } = input;
      return client.listSessions(ServiceSid, page as PageParams);
    },
  }),
  defineTool({
    name: "CreateSession",
    description: "Create a new Session in a Proxy Service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      DateExpiry: sessionFields.DateExpiry,
      Mode: sessionModeSchema.optional(),
      Participants: z.array(z.unknown()).optional().describe("Participant objects to include."),
      Status: sessionStatusSchema.optional(),
      Ttl: sessionFields.Ttl,
      UniqueName: z.string().max(191).optional(),
    }),
    handler: (input, client) => {
      const { ServiceSid, ...body } = input;
      return client.createSession(ServiceSid, body as CreateSessionRequest);
    },
  }),
  defineTool({
    name: "FetchSession",
    description: "Fetch a specific Session.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sid }),
    handler: (input, client) => client.fetchSession(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "UpdateSession",
    description: "Update a specific Session.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sessionSid, ...sessionFields }),
    handler: (input, client) => {
      const { ServiceSid, Sid, ...body } = input;
      return client.updateSession(ServiceSid, Sid, body as UpdateSessionRequest);
    },
  }),
  defineTool({
    name: "DeleteSession",
    description: "Delete a specific Session.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sessionSid }),
    handler: (input, client) => client.deleteSession(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "ListInteraction",
    description: "Retrieve a list of all Interactions for a Session.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, ...pageSchema }),
    handler: (input, client) => {
      const { ServiceSid, SessionSid, ...page } = input;
      return client.listInteractions(ServiceSid, SessionSid, page as PageParams);
    },
  }),
  defineTool({
    name: "FetchInteraction",
    description: "Retrieve an Interaction for a given Session.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid }),
    handler: (input, client) =>
      client.fetchInteraction(input.ServiceSid, input.SessionSid, input.Sid),
  }),
  defineTool({
    name: "DeleteInteraction",
    description: "Delete a specific Interaction.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, Sid: sid }),
    handler: (input, client) =>
      client.deleteInteraction(input.ServiceSid, input.SessionSid, input.Sid),
  }),
  defineTool({
    name: "ListParticipant",
    description: "Retrieve a list of all Participants in a Session.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, ...pageSchema }),
    handler: (input, client) => {
      const { ServiceSid, SessionSid, ...page } = input;
      return client.listParticipants(ServiceSid, SessionSid, page as PageParams);
    },
  }),
  defineTool({
    name: "CreateParticipant",
    description: "Add a new Participant to the Session.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      SessionSid: sessionSid,
      Identifier: z.string().min(1).describe("Phone number or channel identifier."),
      FriendlyName: z.string().max(255).optional(),
      ProxyIdentifier: z.string().optional(),
      ProxyIdentifierSid: z.string().optional(),
    }),
    handler: (input, client) => {
      const { ServiceSid, SessionSid, ...body } = input;
      return client.createParticipant(
        ServiceSid,
        SessionSid,
        body as CreateParticipantRequest
      );
    },
  }),
  defineTool({
    name: "FetchParticipant",
    description: "Fetch a specific Participant.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, Sid: participantSid }),
    handler: (input, client) =>
      client.fetchParticipant(input.ServiceSid, input.SessionSid, input.Sid),
  }),
  defineTool({
    name: "DeleteParticipant",
    description: "Soft-delete a specific Participant from a Session.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, SessionSid: sessionSid, Sid: participantSid }),
    handler: (input, client) =>
      client.deleteParticipant(input.ServiceSid, input.SessionSid, input.Sid),
  }),
  defineTool({
    name: "ListMessageInteraction",
    description: "Retrieve the message Interactions for a Participant.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      SessionSid: sessionSid,
      ParticipantSid: participantSid,
      ...pageSchema,
    }),
    handler: (input, client) => {
      const { ServiceSid, SessionSid, ParticipantSid, ...page } = input;
      return client.listMessageInteractions(
        ServiceSid,
        SessionSid,
        ParticipantSid,
        page as PageParams
      );
    },
  }),
  defineTool({
    name: "CreateMessageInteraction",
    description: "Send a message directly from your system to one Participant.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      SessionSid: sessionSid,
      ParticipantSid: participantSid,
      Body: z.string().optional().describe("The message to send to the participant."),
      MediaUrl: z.array(z.string()).optional().describe("Reserved; not currently supported."),
    }),
    handler: (input, client) => {
      const { ServiceSid, SessionSid, ParticipantSid, ...body } = input;
      return client.createMessageInteraction(
        ServiceSid,
        SessionSid,
        ParticipantSid,
        body as CreateMessageInteractionRequest
      );
    },
  }),
  defineTool({
    name: "FetchMessageInteraction",
    description: "Fetch a specific MessageInteraction.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid}",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      SessionSid: sessionSid,
      ParticipantSid: participantSid,
      Sid: sid,
    }),
    handler: (input, client) =>
      client.fetchMessageInteraction(
        input.ServiceSid,
        input.SessionSid,
        input.ParticipantSid,
        input.Sid
      ),
  }),
  defineTool({
    name: "ListShortCode",
    description: "Retrieve a list of all Short Codes in the Proxy Number Pool for the Service.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/ShortCodes",
    inputSchema: z.object({ ServiceSid: serviceSid, ...pageSchema }),
    handler: (input, client) => {
      const { ServiceSid, ...page } = input;
      return client.listShortCodes(ServiceSid, page as PageParams);
    },
  }),
  defineTool({
    name: "CreateShortCode",
    description: "Add a Short Code to the Proxy Number Pool for the Service.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/ShortCodes",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      Sid: z.string().describe("SID of the Twilio ShortCode resource to assign."),
    }),
    handler: (input, client) => {
      const { ServiceSid, ...body } = input;
      return client.createShortCode(ServiceSid, body as CreateShortCodeRequest);
    },
  }),
  defineTool({
    name: "FetchShortCode",
    description: "Fetch a specific Short Code.",
    method: "GET",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sid }),
    handler: (input, client) => client.fetchShortCode(input.ServiceSid, input.Sid),
  }),
  defineTool({
    name: "UpdateShortCode",
    description: "Update a specific Short Code.",
    method: "POST",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    inputSchema: z.object({
      ServiceSid: serviceSid,
      Sid: sid,
      IsReserved: z.boolean().optional(),
    }),
    handler: (input, client) => {
      const { ServiceSid, Sid, ...body } = input;
      return client.updateShortCode(ServiceSid, Sid, body as UpdateShortCodeRequest);
    },
  }),
  defineTool({
    name: "DeleteShortCode",
    description: "Delete a specific Short Code from a Service.",
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/ShortCodes/{Sid}",
    inputSchema: z.object({ ServiceSid: serviceSid, Sid: sid }),
    handler: (input, client) => client.deleteShortCode(input.ServiceSid, input.Sid),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: ProxyClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
