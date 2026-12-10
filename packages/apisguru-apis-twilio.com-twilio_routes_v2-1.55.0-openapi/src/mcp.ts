import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PhoneNumberResource,
  type SipDomainResource,
  type TrunkResource,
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

/** Semantic MCP server exposing every operation of the Twilio Routes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_routes_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const phoneNumberParams = {
  phoneNumber: z.string().min(1).describe("The phone number in E.164 format"),
};

const sipDomainParams = {
  sipDomain: z.string().min(1).describe("The SIP domain to configure"),
};

const trunkParams = {
  sipTrunkDomain: z.string().min(1).describe("The absolute URL of the SIP Trunk"),
};

const fetchPhoneNumberSchema = z.object(phoneNumberParams).strict();

const updatePhoneNumberSchema = z
  .object({
    ...phoneNumberParams,
    friendlyName: z.string().max(64).optional().describe("Human readable description, up to 64 characters"),
    voiceRegion: z.string().min(1).optional().describe("Inbound Processing Region used for voice"),
  })
  .strict();

const fetchSipDomainSchema = z.object(sipDomainParams).strict();

const updateSipDomainSchema = z
  .object({
    ...sipDomainParams,
    friendlyName: z.string().optional().describe("Human readable description of the SIP domain"),
    voiceRegion: z.string().min(1).optional().describe("Inbound Processing Region used for voice"),
  })
  .strict();

const fetchTrunksSchema = z.object(trunkParams).strict();

const updateTrunksSchema = z
  .object({
    ...trunkParams,
    friendlyName: z.string().max(64).optional().describe("Human readable description, up to 64 characters"),
    voiceRegion: z.string().min(1).optional().describe("Inbound Processing Region used for voice"),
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
      name: "fetch_phone_number",
      description:
        "Fetch the Inbound Processing Region assigned to a phone number from GET /v2/PhoneNumbers/{PhoneNumber}.",
      method: "GET",
      path: "/v2/PhoneNumbers/{PhoneNumber}",
      operationId: "FetchPhoneNumber",
      inputSchema: fetchPhoneNumberSchema,
      handler: (input) =>
        run(fetchPhoneNumberSchema, input, async (parsed): Promise<PhoneNumberResource> =>
          client.fetchPhoneNumber(parsed.phoneNumber)
        ),
    },
    {
      name: "update_phone_number",
      description:
        "Assign an Inbound Processing Region to a phone number via POST /v2/PhoneNumbers/{PhoneNumber}.",
      method: "POST",
      path: "/v2/PhoneNumbers/{PhoneNumber}",
      operationId: "UpdatePhoneNumber",
      inputSchema: updatePhoneNumberSchema,
      handler: (input) =>
        run(updatePhoneNumberSchema, input, async (parsed): Promise<PhoneNumberResource> =>
          client.updatePhoneNumber(parsed.phoneNumber, {
            FriendlyName: parsed.friendlyName,
            VoiceRegion: parsed.voiceRegion,
          })
        ),
    },
    {
      name: "fetch_sip_domain",
      description: "Fetch the routing configuration of a SIP domain from GET /v2/SipDomains/{SipDomain}.",
      method: "GET",
      path: "/v2/SipDomains/{SipDomain}",
      operationId: "FetchSipDomain",
      inputSchema: fetchSipDomainSchema,
      handler: (input) =>
        run(fetchSipDomainSchema, input, async (parsed): Promise<SipDomainResource> =>
          client.fetchSipDomain(parsed.sipDomain)
        ),
    },
    {
      name: "update_sip_domain",
      description:
        "Assign an Inbound Processing Region to a SIP domain via POST /v2/SipDomains/{SipDomain}.",
      method: "POST",
      path: "/v2/SipDomains/{SipDomain}",
      operationId: "UpdateSipDomain",
      inputSchema: updateSipDomainSchema,
      handler: (input) =>
        run(updateSipDomainSchema, input, async (parsed): Promise<SipDomainResource> =>
          client.updateSipDomain(parsed.sipDomain, {
            FriendlyName: parsed.friendlyName,
            VoiceRegion: parsed.voiceRegion,
          })
        ),
    },
    {
      name: "fetch_trunks",
      description:
        "Fetch the Inbound Processing Region assigned to a SIP Trunk from GET /v2/Trunks/{SipTrunkDomain}.",
      method: "GET",
      path: "/v2/Trunks/{SipTrunkDomain}",
      operationId: "FetchTrunks",
      inputSchema: fetchTrunksSchema,
      handler: (input) =>
        run(fetchTrunksSchema, input, async (parsed): Promise<TrunkResource> =>
          client.fetchTrunks(parsed.sipTrunkDomain)
        ),
    },
    {
      name: "update_trunks",
      description:
        "Assign an Inbound Processing Region to a SIP Trunk via POST /v2/Trunks/{SipTrunkDomain}.",
      method: "POST",
      path: "/v2/Trunks/{SipTrunkDomain}",
      operationId: "UpdateTrunks",
      inputSchema: updateTrunksSchema,
      handler: (input) =>
        run(updateTrunksSchema, input, async (parsed): Promise<TrunkResource> =>
          client.updateTrunks(parsed.sipTrunkDomain, {
            FriendlyName: parsed.friendlyName,
            VoiceRegion: parsed.voiceRegion,
          })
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
