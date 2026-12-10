/**
 * Semantic MCP server for the Twilio Trunking REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TwilioTrunkingClient}.
 */
import { z } from "zod";
import {
  TwilioTrunkingClient,
  type ClientConfig,
  type CredentialList,
  type CredentialListPage,
  type IpAccessControlList,
  type IpAccessControlListPage,
  type OriginationUrl,
  type OriginationUrlForm,
  type OriginationUrlPage,
  type PageQuery,
  type PhoneNumber,
  type PhoneNumberPage,
  type Recording,
  type RecordingForm,
  type Trunk,
  type TrunkForm,
  type TrunkPage,
} from "./client.js";

const trunkSid = z
  .string()
  .regex(/^TK[0-9a-fA-F]{32}$/)
  .describe("The SID of the Trunk, e.g. 'TKaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'.");
const credentialListSid = z
  .string()
  .regex(/^CL[0-9a-fA-F]{32}$/)
  .describe("The SID of the CredentialList resource, prefixed with 'CL'.");
const ipAccessControlListSid = z
  .string()
  .regex(/^AL[0-9a-fA-F]{32}$/)
  .describe("The SID of the IpAccessControlList resource, prefixed with 'AL'.");
const originationUrlSid = z
  .string()
  .regex(/^OU[0-9a-fA-F]{32}$/)
  .describe("The SID of the OriginationUrl resource, prefixed with 'OU'.");
const phoneNumberSid = z
  .string()
  .regex(/^PN[0-9a-fA-F]{32}$/)
  .describe("The SID of the IncomingPhoneNumber resource, prefixed with 'PN'.");

const pageQueryShape = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  Page: z.number().int().min(0).optional().describe("The page index, used for client state only."),
  PageToken: z.string().optional().describe("The page token provided by the API."),
};

const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const transferMode = z.enum(["disable-all", "enable-all", "sip-only"]);
const transferCallerId = z.enum(["from-transferee", "from-transferor"]);
const recordingMode = z.enum([
  "do-not-record",
  "record-from-ringing",
  "record-from-answer",
  "record-from-ringing-dual",
  "record-from-answer-dual",
]);
const recordingTrim = z.enum(["trim-silence", "do-not-trim"]);

const trunkFormShape = {
  FriendlyName: z.string().max(64).optional().describe("A descriptive string for the resource, up to 64 characters."),
  DomainName: z
    .string()
    .optional()
    .describe("The unique address reserved on Twilio for routing SIP traffic; must end with 'pstn.twilio.com'."),
  DisasterRecoveryUrl: z
    .string()
    .optional()
    .describe("The URL called with disaster_recovery_method when sending SIP traffic fails."),
  DisasterRecoveryMethod: httpMethod.optional().describe("The HTTP method used to call disaster_recovery_url."),
  TransferMode: transferMode.optional().describe("The call transfer settings for the trunk."),
  TransferCallerId: transferCallerId.optional().describe("The caller id used for transfer targets."),
  CnamLookupEnabled: z
    .boolean()
    .optional()
    .describe("Whether Caller ID Name lookup is enabled for inbound US and Canada calls."),
  Secure: z
    .boolean()
    .optional()
    .describe("Whether Secure Trunking (SRTP media, TLS signaling) is enabled."),
};

const originationUrlFormShape = {
  Weight: z.number().int().min(1).max(65535).optional().describe("Relative load share for URIs of equal priority."),
  Priority: z.number().int().min(0).max(65535).optional().describe("Relative importance; lower is more important."),
  Enabled: z.boolean().optional().describe("Whether the URL is enabled. Defaults to true."),
  FriendlyName: z.string().max(64).optional().describe("A descriptive string for the resource."),
  SipUrl: z.string().optional().describe("The SIP address Twilio routes origination calls to."),
};

const createOriginationUrlSchema = z
  .object({
    trunkSid,
    Weight: z.number().int().min(1).max(65535).describe("Relative load share for URIs of equal priority."),
    Priority: z.number().int().min(0).max(65535).describe("Relative importance; lower is more important."),
    Enabled: z.boolean().describe("Whether the URL is enabled."),
    FriendlyName: z.string().max(64).describe("A descriptive string for the resource."),
    SipUrl: z.string().describe("The SIP address Twilio routes origination calls to."),
  })
  .strict();

const updateOriginationUrlSchema = z.object({ trunkSid, sid: originationUrlSid, ...originationUrlFormShape }).strict();

const emptySchema = z.object({}).strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TwilioTrunkingClient;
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

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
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

type EmptyInput = Record<string, never>;

function pageQuery(input: PageQuery): PageQuery {
  return { PageSize: input.PageSize, Page: input.Page, PageToken: input.PageToken };
}

function trunkForm(input: TrunkForm): TrunkForm {
  return {
    FriendlyName: input.FriendlyName,
    DomainName: input.DomainName,
    DisasterRecoveryUrl: input.DisasterRecoveryUrl,
    DisasterRecoveryMethod: input.DisasterRecoveryMethod,
    TransferMode: input.TransferMode,
    TransferCallerId: input.TransferCallerId,
    CnamLookupEnabled: input.CnamLookupEnabled,
    Secure: input.Secure,
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "trunking_ListTrunk",
    description: "List all SIP trunks belonging to the account.",
    method: "GET",
    path: "/v1/Trunks",
    operationId: "ListTrunk",
    inputSchema: z.object(pageQueryShape).strict(),
    handler: (input: PageQuery, { client }): Promise<TrunkPage> => client.listTrunks(pageQuery(input)),
  }),
  defineTool({
    name: "trunking_CreateTrunk",
    description: "Create a new SIP trunk.",
    method: "POST",
    path: "/v1/Trunks",
    operationId: "CreateTrunk",
    inputSchema: z.object(trunkFormShape).strict(),
    handler: (input: TrunkForm, { client }): Promise<Trunk> => client.createTrunk(trunkForm(input)),
  }),
  defineTool({
    name: "trunking_DeleteTrunk",
    description: "Delete an existing SIP trunk.",
    method: "DELETE",
    path: "/v1/Trunks/{Sid}",
    operationId: "DeleteTrunk",
    inputSchema: z.object({ sid: trunkSid }).strict(),
    handler: (input: { sid: string }, { client }): Promise<void> => client.deleteTrunk(input.sid),
  }),
  defineTool({
    name: "trunking_FetchTrunk",
    description: "Fetch a single SIP trunk by its SID.",
    method: "GET",
    path: "/v1/Trunks/{Sid}",
    operationId: "FetchTrunk",
    inputSchema: z.object({ sid: trunkSid }).strict(),
    handler: (input: { sid: string }, { client }): Promise<Trunk> => client.fetchTrunk(input.sid),
  }),
  defineTool({
    name: "trunking_UpdateTrunk",
    description: "Update the configuration of an existing SIP trunk.",
    method: "POST",
    path: "/v1/Trunks/{Sid}",
    operationId: "UpdateTrunk",
    inputSchema: z.object({ sid: trunkSid, ...trunkFormShape }).strict(),
    handler: (input: TrunkForm & { sid: string }, { client }): Promise<Trunk> =>
      client.updateTrunk(input.sid, trunkForm(input)),
  }),
  defineTool({
    name: "trunking_ListCredentialList",
    description: "List the credential lists associated with a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/CredentialLists",
    operationId: "ListCredentialList",
    inputSchema: z.object({ trunkSid, ...pageQueryShape }).strict(),
    handler: (input: PageQuery & { trunkSid: string }, { client }): Promise<CredentialListPage> =>
      client.listCredentialLists(input.trunkSid, pageQuery(input)),
  }),
  defineTool({
    name: "trunking_CreateCredentialList",
    description: "Associate a credential list with a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/CredentialLists",
    operationId: "CreateCredentialList",
    inputSchema: z.object({ trunkSid, CredentialListSid: credentialListSid }).strict(),
    handler: (input: { trunkSid: string; CredentialListSid: string }, { client }): Promise<CredentialList> =>
      client.createCredentialList(input.trunkSid, input.CredentialListSid),
  }),
  defineTool({
    name: "trunking_DeleteCredentialList",
    description: "Remove a credential list from a trunk.",
    method: "DELETE",
    path: "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}",
    operationId: "DeleteCredentialList",
    inputSchema: z.object({ trunkSid, sid: credentialListSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<void> =>
      client.deleteCredentialList(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_FetchCredentialList",
    description: "Fetch a credential list associated with a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/CredentialLists/{Sid}",
    operationId: "FetchCredentialList",
    inputSchema: z.object({ trunkSid, sid: credentialListSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<CredentialList> =>
      client.fetchCredentialList(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_ListIpAccessControlList",
    description: "List all IP Access Control Lists for a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists",
    operationId: "ListIpAccessControlList",
    inputSchema: z.object({ trunkSid, ...pageQueryShape }).strict(),
    handler: (input: PageQuery & { trunkSid: string }, { client }): Promise<IpAccessControlListPage> =>
      client.listIpAccessControlLists(input.trunkSid, pageQuery(input)),
  }),
  defineTool({
    name: "trunking_CreateIpAccessControlList",
    description: "Associate an IP Access Control List with a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists",
    operationId: "CreateIpAccessControlList",
    inputSchema: z.object({ trunkSid, IpAccessControlListSid: ipAccessControlListSid }).strict(),
    handler: (
      input: { trunkSid: string; IpAccessControlListSid: string },
      { client }
    ): Promise<IpAccessControlList> =>
      client.createIpAccessControlList(input.trunkSid, input.IpAccessControlListSid),
  }),
  defineTool({
    name: "trunking_DeleteIpAccessControlList",
    description: "Remove an associated IP Access Control List from a trunk.",
    method: "DELETE",
    path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}",
    operationId: "DeleteIpAccessControlList",
    inputSchema: z.object({ trunkSid, sid: ipAccessControlListSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<void> =>
      client.deleteIpAccessControlList(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_FetchIpAccessControlList",
    description: "Fetch an IP Access Control List associated with a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/IpAccessControlLists/{Sid}",
    operationId: "FetchIpAccessControlList",
    inputSchema: z.object({ trunkSid, sid: ipAccessControlListSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<IpAccessControlList> =>
      client.fetchIpAccessControlList(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_ListOriginationUrl",
    description: "List the origination URLs configured for a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/OriginationUrls",
    operationId: "ListOriginationUrl",
    inputSchema: z.object({ trunkSid, ...pageQueryShape }).strict(),
    handler: (input: PageQuery & { trunkSid: string }, { client }): Promise<OriginationUrlPage> =>
      client.listOriginationUrls(input.trunkSid, pageQuery(input)),
  }),
  defineTool({
    name: "trunking_CreateOriginationUrl",
    description: "Create an origination URL entry point for a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/OriginationUrls",
    operationId: "CreateOriginationUrl",
    inputSchema: createOriginationUrlSchema,
    handler: (input: OriginationUrlForm & { trunkSid: string }, { client }): Promise<OriginationUrl> =>
      client.createOriginationUrl(input.trunkSid, {
        Weight: input.Weight,
        Priority: input.Priority,
        Enabled: input.Enabled,
        FriendlyName: input.FriendlyName,
        SipUrl: input.SipUrl,
      }),
  }),
  defineTool({
    name: "trunking_DeleteOriginationUrl",
    description: "Delete an origination URL from a trunk.",
    method: "DELETE",
    path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}",
    operationId: "DeleteOriginationUrl",
    inputSchema: z.object({ trunkSid, sid: originationUrlSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<void> =>
      client.deleteOriginationUrl(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_FetchOriginationUrl",
    description: "Fetch a single origination URL of a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}",
    operationId: "FetchOriginationUrl",
    inputSchema: z.object({ trunkSid, sid: originationUrlSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<OriginationUrl> =>
      client.fetchOriginationUrl(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_UpdateOriginationUrl",
    description: "Update an origination URL of a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/OriginationUrls/{Sid}",
    operationId: "UpdateOriginationUrl",
    inputSchema: updateOriginationUrlSchema,
    handler: (
      input: OriginationUrlForm & { trunkSid: string; sid: string },
      { client }
    ): Promise<OriginationUrl> =>
      client.updateOriginationUrl(input.trunkSid, input.sid, {
        Weight: input.Weight,
        Priority: input.Priority,
        Enabled: input.Enabled,
        FriendlyName: input.FriendlyName,
        SipUrl: input.SipUrl,
      }),
  }),
  defineTool({
    name: "trunking_ListPhoneNumber",
    description: "List the phone numbers associated with a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/PhoneNumbers",
    operationId: "ListPhoneNumber",
    inputSchema: z.object({ trunkSid, ...pageQueryShape }).strict(),
    handler: (input: PageQuery & { trunkSid: string }, { client }): Promise<PhoneNumberPage> =>
      client.listPhoneNumbers(input.trunkSid, pageQuery(input)),
  }),
  defineTool({
    name: "trunking_CreatePhoneNumber",
    description: "Associate an incoming phone number with a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/PhoneNumbers",
    operationId: "CreatePhoneNumber",
    inputSchema: z.object({ trunkSid, PhoneNumberSid: phoneNumberSid }).strict(),
    handler: (input: { trunkSid: string; PhoneNumberSid: string }, { client }): Promise<PhoneNumber> =>
      client.createPhoneNumber(input.trunkSid, input.PhoneNumberSid),
  }),
  defineTool({
    name: "trunking_DeletePhoneNumber",
    description: "Remove a phone number from a trunk.",
    method: "DELETE",
    path: "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}",
    operationId: "DeletePhoneNumber",
    inputSchema: z.object({ trunkSid, sid: phoneNumberSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<void> =>
      client.deletePhoneNumber(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_FetchPhoneNumber",
    description: "Fetch a phone number associated with a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/PhoneNumbers/{Sid}",
    operationId: "FetchPhoneNumber",
    inputSchema: z.object({ trunkSid, sid: phoneNumberSid }).strict(),
    handler: (input: { trunkSid: string; sid: string }, { client }): Promise<PhoneNumber> =>
      client.fetchPhoneNumber(input.trunkSid, input.sid),
  }),
  defineTool({
    name: "trunking_FetchRecording",
    description: "Fetch the recording settings of a trunk.",
    method: "GET",
    path: "/v1/Trunks/{TrunkSid}/Recording",
    operationId: "FetchRecording",
    inputSchema: z.object({ trunkSid }).strict(),
    handler: (input: { trunkSid: string }, { client }): Promise<Recording> => client.fetchRecording(input.trunkSid),
  }),
  defineTool({
    name: "trunking_UpdateRecording",
    description: "Update the recording settings of a trunk.",
    method: "POST",
    path: "/v1/Trunks/{TrunkSid}/Recording",
    operationId: "UpdateRecording",
    inputSchema: z
      .object({
        trunkSid,
        Mode: recordingMode.optional().describe("The recording mode for the trunk."),
        Trim: recordingTrim.optional().describe("The recording trim setting for the trunk."),
      })
      .strict(),
    handler: (input: RecordingForm & { trunkSid: string }, { client }): Promise<Recording> =>
      client.updateRecording(input.trunkSid, { Mode: input.Mode, Trim: input.Trim }),
  }),
];

export const EMPTY_INPUT_SCHEMA = emptySchema;

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TwilioTrunkingClient(config) };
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
