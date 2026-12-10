/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio Voice API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VoiceClient}.
 */
import { z } from "zod";
import { VoiceClient } from "./client";

/** A single MCP tool exposing one voice operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VoiceClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: VoiceClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: VoiceClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const sid = z
  .string()
  .min(34)
  .max(34)
  .regex(/^[A-Z]{2}[0-9a-fA-F]{32}$/, "Twilio resource SID")
  .describe("Twilio-provided 34 character resource SID");

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "UTC date in YYYY-MM-DD form")
  .describe("The date of the Call in UTC (YYYY-MM-DD)");

const isoCode = z
  .string()
  .length(2)
  .regex(/^[A-Z]{2}$/, "ISO 3166-1 alpha-2 country code")
  .describe("ISO 3166-1 alpha-2 country code, e.g. US");

const httpMethod = z
  .enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"])
  .describe("HTTP method used when Twilio calls the callback URL");

const paging = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("Resources per page (1-1000, default 50)"),
  Page: z.number().int().min(0).optional().describe("Page index, for client state only"),
  PageToken: z.string().optional().describe("Page token provided by the API"),
};

const byocTrunkFields = {
  CnamLookupEnabled: z.boolean().optional().describe("Enable Caller ID Name lookup for inbound calls"),
  ConnectionPolicySid: z.string().optional().describe("Connection Policy SID used for routing"),
  FriendlyName: z.string().max(255).optional().describe("Descriptive, non-unique name"),
  FromDomainSid: z.string().optional().describe("SIP Domain SID used in the From header"),
  StatusCallbackMethod: httpMethod.optional(),
  StatusCallbackUrl: z.string().url().optional().describe("URL receiving status parameters"),
  VoiceFallbackMethod: httpMethod.optional(),
  VoiceFallbackUrl: z.string().url().optional().describe("URL called when TwiML execution fails"),
  VoiceMethod: httpMethod.optional(),
  VoiceUrl: z.string().url().optional().describe("URL called when the trunk receives a call"),
};

const connectionPolicyFields = {
  FriendlyName: z.string().max(255).optional().describe("Descriptive, non-unique name"),
};

const targetFields = {
  Enabled: z.boolean().optional().describe("Whether the target is enabled"),
  FriendlyName: z.string().max(255).optional().describe("Descriptive, non-unique name"),
  Priority: z.number().int().min(0).max(65535).optional().describe("Relative importance (0-65535, default 10)"),
  Weight: z.number().int().min(1).max(65535).optional().describe("Relative load share (1-65535, default 10)"),
};

const target = z.string().min(1).describe("SIP address to route calls to; sips is not supported");

const ipAddress = z.string().min(1).describe("IPv4 address in dotted decimal notation");

const cidrPrefixLength = z.number().int().min(0).max(32).optional().describe("CIDR prefix length, default 32 for IPv4");

const friendlyName = z.string().max(255).optional().describe("Descriptive, non-unique name");

const connectionPolicySidParam = z.string().min(1).max(34).describe("Connection Policy SID that owns the target");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_archived_call",
    description: "Delete an archived call record from Bulk Export (the Voice API record is kept).",
    method: "DELETE",
    path: "/v1/Archives/{Date}/Calls/{Sid}",
    inputSchema: z.object({ Date: date, Sid: sid }).strict(),
    handler: (input, client) => client.deleteArchivedCall(input.Date, input.Sid),
  }),
  defineTool({
    name: "list_byoc_trunks",
    description: "List the BYOC trunks that let you bring your own voice carrier to Twilio.",
    method: "GET",
    path: "/v1/ByocTrunks",
    inputSchema: z.object({ ...paging }).strict(),
    handler: (input, client) => client.listByocTrunks(input),
  }),
  defineTool({
    name: "create_byoc_trunk",
    description: "Create a BYOC trunk describing how inbound and outbound calls are handled.",
    method: "POST",
    path: "/v1/ByocTrunks",
    inputSchema: z.object({ ...byocTrunkFields }).strict(),
    handler: (input, client) => client.createByocTrunk(input),
  }),
  defineTool({
    name: "delete_byoc_trunk",
    description: "Delete a BYOC trunk.",
    method: "DELETE",
    path: "/v1/ByocTrunks/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteByocTrunk(input.Sid),
  }),
  defineTool({
    name: "fetch_byoc_trunk",
    description: "Fetch a single BYOC trunk by SID.",
    method: "GET",
    path: "/v1/ByocTrunks/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchByocTrunk(input.Sid),
  }),
  defineTool({
    name: "update_byoc_trunk",
    description: "Update the configuration of a BYOC trunk.",
    method: "POST",
    path: "/v1/ByocTrunks/{Sid}",
    inputSchema: z.object({ Sid: sid, ...byocTrunkFields }).strict(),
    handler: (input, client) => {
      const { Sid: trunkSid, ...fields } = input;
      return client.updateByocTrunk(trunkSid, fields);
    },
  }),
  defineTool({
    name: "list_connection_policies",
    description: "List the connection policies used to send traffic to your infrastructure.",
    method: "GET",
    path: "/v1/ConnectionPolicies",
    inputSchema: z.object({ ...paging }).strict(),
    handler: (input, client) => client.listConnectionPolicies(input),
  }),
  defineTool({
    name: "create_connection_policy",
    description: "Create a connection policy for routing traffic to your communications infrastructure.",
    method: "POST",
    path: "/v1/ConnectionPolicies",
    inputSchema: z.object({ ...connectionPolicyFields }).strict(),
    handler: (input, client) => client.createConnectionPolicy(input),
  }),
  defineTool({
    name: "list_connection_policy_targets",
    description: "List the network element entry points of a connection policy.",
    method: "GET",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets",
    inputSchema: z.object({ ConnectionPolicySid: connectionPolicySidParam, ...paging }).strict(),
    handler: (input, client) => {
      const { ConnectionPolicySid, ...query } = input;
      return client.listConnectionPolicyTargets(ConnectionPolicySid, query);
    },
  }),
  defineTool({
    name: "create_connection_policy_target",
    description: "Add a network element entry point to a connection policy.",
    method: "POST",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets",
    inputSchema: z
      .object({ ConnectionPolicySid: connectionPolicySidParam, ...targetFields, Target: target })
      .strict(),
    handler: (input, client) => {
      const { ConnectionPolicySid, ...fields } = input;
      return client.createConnectionPolicyTarget(ConnectionPolicySid, fields);
    },
  }),
  defineTool({
    name: "delete_connection_policy_target",
    description: "Delete a target from a connection policy.",
    method: "DELETE",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    inputSchema: z.object({ ConnectionPolicySid: connectionPolicySidParam, Sid: sid }).strict(),
    handler: (input, client) => client.deleteConnectionPolicyTarget(input.ConnectionPolicySid, input.Sid),
  }),
  defineTool({
    name: "fetch_connection_policy_target",
    description: "Fetch a single connection policy target.",
    method: "GET",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    inputSchema: z.object({ ConnectionPolicySid: connectionPolicySidParam, Sid: sid }).strict(),
    handler: (input, client) => client.fetchConnectionPolicyTarget(input.ConnectionPolicySid, input.Sid),
  }),
  defineTool({
    name: "update_connection_policy_target",
    description: "Update a connection policy target's SIP address, priority or weight.",
    method: "POST",
    path: "/v1/ConnectionPolicies/{ConnectionPolicySid}/Targets/{Sid}",
    inputSchema: z
      .object({ ConnectionPolicySid: connectionPolicySidParam, Sid: sid, ...targetFields, Target: target.optional() })
      .strict(),
    handler: (input, client) => {
      const { ConnectionPolicySid, Sid: targetSid, ...fields } = input;
      return client.updateConnectionPolicyTarget(ConnectionPolicySid, targetSid, fields);
    },
  }),
  defineTool({
    name: "delete_connection_policy",
    description: "Delete a connection policy.",
    method: "DELETE",
    path: "/v1/ConnectionPolicies/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteConnectionPolicy(input.Sid),
  }),
  defineTool({
    name: "fetch_connection_policy",
    description: "Fetch a single connection policy by SID.",
    method: "GET",
    path: "/v1/ConnectionPolicies/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchConnectionPolicy(input.Sid),
  }),
  defineTool({
    name: "update_connection_policy",
    description: "Update the friendly name of a connection policy.",
    method: "POST",
    path: "/v1/ConnectionPolicies/{Sid}",
    inputSchema: z.object({ Sid: sid, ...connectionPolicyFields }).strict(),
    handler: (input, client) => {
      const { Sid: policySid, ...fields } = input;
      return client.updateConnectionPolicy(policySid, fields);
    },
  }),
  defineTool({
    name: "create_dialing_permissions_country_bulk_update",
    description: "Create a bulk update of voice dialing country permissions from a URL encoded JSON array.",
    method: "POST",
    path: "/v1/DialingPermissions/BulkCountryUpdates",
    inputSchema: z
      .object({
        UpdateRequest: z
          .string()
          .min(1)
          .describe("URL encoded JSON array of update objects, e.g. [{ \"iso_code\": \"GB\", ... }]"),
      })
      .strict(),
    handler: (input, client) => client.createDialingPermissionsCountryBulkUpdate(input),
  }),
  defineTool({
    name: "list_dialing_permissions_countries",
    description: "Retrieve all voice dialing country permissions for this account.",
    method: "GET",
    path: "/v1/DialingPermissions/Countries",
    inputSchema: z
      .object({
        IsoCode: isoCode.optional(),
        Continent: z.string().optional().describe("Continent name filter"),
        CountryCode: z.string().optional().describe("E.164 country code filter"),
        LowRiskNumbersEnabled: z.boolean().optional().describe("Filter by low-risk dialing permission"),
        HighRiskSpecialNumbersEnabled: z.boolean().optional().describe("Filter by high-risk special service permission"),
        HighRiskTollfraudNumbersEnabled: z.boolean().optional().describe("Filter by high-risk toll fraud permission"),
        ...paging,
      })
      .strict(),
    handler: (input, client) => client.listDialingPermissionsCountries(input),
  }),
  defineTool({
    name: "fetch_dialing_permissions_country",
    description: "Retrieve voice dialing country permissions for one ISO country code.",
    method: "GET",
    path: "/v1/DialingPermissions/Countries/{IsoCode}",
    inputSchema: z.object({ IsoCode: isoCode }).strict(),
    handler: (input, client) => client.fetchDialingPermissionsCountry(input.IsoCode),
  }),
  defineTool({
    name: "list_dialing_permissions_hrs_prefixes",
    description: "Fetch the high-risk special service number prefixes of a country.",
    method: "GET",
    path: "/v1/DialingPermissions/Countries/{IsoCode}/HighRiskSpecialPrefixes",
    inputSchema: z.object({ IsoCode: isoCode, ...paging }).strict(),
    handler: (input, client) => {
      const { IsoCode, ...query } = input;
      return client.listDialingPermissionsHrsPrefixes(IsoCode, query);
    },
  }),
  defineTool({
    name: "list_ip_records",
    description: "List the IP records holding IP addresses and CIDR blocks associated with your traffic.",
    method: "GET",
    path: "/v1/IpRecords",
    inputSchema: z.object({ ...paging }).strict(),
    handler: (input, client) => client.listIpRecords(input),
  }),
  defineTool({
    name: "create_ip_record",
    description: "Create an IP record for an IPv4 address and optional CIDR prefix length.",
    method: "POST",
    path: "/v1/IpRecords",
    inputSchema: z
      .object({ IpAddress: ipAddress, CidrPrefixLength: cidrPrefixLength, FriendlyName: friendlyName })
      .strict(),
    handler: (input, client) => client.createIpRecord(input),
  }),
  defineTool({
    name: "delete_ip_record",
    description: "Delete an IP record.",
    method: "DELETE",
    path: "/v1/IpRecords/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteIpRecord(input.Sid),
  }),
  defineTool({
    name: "fetch_ip_record",
    description: "Fetch a single IP record by SID.",
    method: "GET",
    path: "/v1/IpRecords/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchIpRecord(input.Sid),
  }),
  defineTool({
    name: "update_ip_record",
    description: "Update the friendly name of an IP record.",
    method: "POST",
    path: "/v1/IpRecords/{Sid}",
    inputSchema: z.object({ Sid: sid, FriendlyName: friendlyName }).strict(),
    handler: (input, client) => client.updateIpRecord(input.Sid, { FriendlyName: input.FriendlyName }),
  }),
  defineTool({
    name: "fetch_dialing_permissions_settings",
    description: "Retrieve voice dialing permissions inheritance for the sub-account.",
    method: "GET",
    path: "/v1/Settings",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.fetchDialingPermissionsSettings(),
  }),
  defineTool({
    name: "update_dialing_permissions_settings",
    description: "Update voice dialing permissions inheritance for the sub-account.",
    method: "POST",
    path: "/v1/Settings",
    inputSchema: z
      .object({
        DialingPermissionsInheritance: z
          .boolean()
          .optional()
          .describe("true to inherit voice dialing permissions from the Master Project"),
      })
      .strict(),
    handler: (input, client) => client.updateDialingPermissionsSettings(input),
  }),
  defineTool({
    name: "list_source_ip_mappings",
    description: "List the source IP mappings that let Twilio recognise SIP requests by origin.",
    method: "GET",
    path: "/v1/SourceIpMappings",
    inputSchema: z.object({ ...paging }).strict(),
    handler: (input, client) => client.listSourceIpMappings(input),
  }),
  defineTool({
    name: "create_source_ip_mapping",
    description: "Map an IP record to a SIP domain so Twilio can recognise the request origin.",
    method: "POST",
    path: "/v1/SourceIpMappings",
    inputSchema: z
      .object({
        IpRecordSid: z.string().min(1).max(34).describe("IP Record SID to map from"),
        SipDomainSid: z.string().min(1).max(34).describe("SIP Domain SID the IP record maps to"),
      })
      .strict(),
    handler: (input, client) => client.createSourceIpMapping(input),
  }),
  defineTool({
    name: "delete_source_ip_mapping",
    description: "Delete a source IP mapping.",
    method: "DELETE",
    path: "/v1/SourceIpMappings/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteSourceIpMapping(input.Sid),
  }),
  defineTool({
    name: "fetch_source_ip_mapping",
    description: "Fetch a single source IP mapping by SID.",
    method: "GET",
    path: "/v1/SourceIpMappings/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchSourceIpMapping(input.Sid),
  }),
  defineTool({
    name: "update_source_ip_mapping",
    description: "Point a source IP mapping at a different SIP domain.",
    method: "POST",
    path: "/v1/SourceIpMappings/{Sid}",
    inputSchema: z
      .object({
        Sid: sid,
        SipDomainSid: z.string().min(1).max(34).describe("SIP Domain SID the IP record maps to"),
      })
      .strict(),
    handler: (input, client) => client.updateSourceIpMapping(input.Sid, { SipDomainSid: input.SipDomainSid }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VoiceClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
