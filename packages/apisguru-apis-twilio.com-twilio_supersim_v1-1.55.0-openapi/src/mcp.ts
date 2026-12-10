import { z } from "zod";
import {
  ApiError,
  SupersimClient,
  type ClientOptions,
  type EsimProfile,
  type Fleet,
  type IpCommand,
  type Network,
  type NetworkAccessProfile,
  type NetworkAccessProfileNetwork,
  type Page,
  type SettingsUpdate,
  type Sim,
  type SmsCommand,
  type UsageRecord,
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

/** Listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Twilio Super SIM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const sid = z.string().min(1);
const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const pageShape = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).optional(),
  PageToken: z.string().optional(),
};
const callbackShape = {
  CallbackMethod: httpMethod.optional(),
  CallbackUrl: z.string().min(1).optional(),
};
const direction = z.enum(["to_sim", "from_sim"]);

const sidSchema = z.object({ Sid: sid }).strict();

const listEsimProfileSchema = z
  .object({
    Eid: z.string().optional(),
    SimSid: z.string().optional(),
    Status: z.enum(["new", "reserving", "available", "downloaded", "installed", "failed"]).optional(),
    ...pageShape,
  })
  .strict();

const createEsimProfileSchema = z
  .object({ ...callbackShape, Eid: z.string().optional(), GenerateMatchingId: z.boolean().optional() })
  .strict();

const listFleetSchema = z
  .object({ NetworkAccessProfile: z.string().optional(), ...pageShape })
  .strict();

const createFleetSchema = z
  .object({
    DataEnabled: z.boolean().optional(),
    DataLimit: z.number().int().min(1).max(2_000_000).optional(),
    IpCommandsMethod: httpMethod.optional(),
    IpCommandsUrl: z.string().min(1).optional(),
    NetworkAccessProfile: z.string().min(1),
    SmsCommandsEnabled: z.boolean().optional(),
    SmsCommandsMethod: httpMethod.optional(),
    SmsCommandsUrl: z.string().min(1).optional(),
    UniqueName: z.string().optional(),
  })
  .strict();

const updateFleetShape = {
  DataLimit: z.number().int().min(1).max(2_000_000).optional(),
  IpCommandsMethod: httpMethod.optional(),
  IpCommandsUrl: z.string().min(1).optional(),
  NetworkAccessProfile: z.string().optional(),
  SmsCommandsMethod: httpMethod.optional(),
  SmsCommandsUrl: z.string().min(1).optional(),
  UniqueName: z.string().optional(),
};

const updateFleetSchema = z.object({ Sid: sid, ...updateFleetShape }).strict();

const listIpCommandSchema = z
  .object({
    Sim: z.string().optional(),
    SimIccid: z.string().optional(),
    Status: z.enum(["queued", "sent", "received", "failed"]).optional(),
    Direction: direction.optional(),
    ...pageShape,
  })
  .strict();

const createIpCommandSchema = z
  .object({
    ...callbackShape,
    DevicePort: z.number().int().min(0),
    Payload: z.string().max(1300),
    PayloadType: z.enum(["text", "binary"]).optional(),
    Sim: z.string().min(1),
  })
  .strict();

const createNetworkAccessProfileSchema = z
  .object({ Networks: z.array(z.string().min(1)).optional(), UniqueName: z.string().optional() })
  .strict();

const updateNetworkAccessProfileSchema = z.object({ Sid: sid, UniqueName: z.string().optional() }).strict();

const createNetworkAccessProfileNetworkSchema = z
  .object({ NetworkAccessProfileSid: sid, Network: z.string().min(1) })
  .strict();

const napNetworkSchema = z.object({ NetworkAccessProfileSid: sid, Sid: sid }).strict();

const napPageSchema = z.object({ NetworkAccessProfileSid: sid, ...pageShape }).strict();

const listNetworkSchema = z
  .object({
    IsoCountry: z.string().optional(),
    Mcc: z.string().optional(),
    Mnc: z.string().optional(),
    ...pageShape,
  })
  .strict();

const listSettingsUpdateSchema = z
  .object({
    Sim: z.string().optional(),
    Status: z.enum(["scheduled", "in-progress", "successful", "failed"]).optional(),
    ...pageShape,
  })
  .strict();

const listSimSchema = z
  .object({
    Status: z.enum(["new", "ready", "active", "inactive", "scheduled"]).optional(),
    Fleet: z.string().optional(),
    Iccid: z.string().optional(),
    ...pageShape,
  })
  .strict();

const createSimSchema = z
  .object({ Iccid: z.string().min(1), RegistrationCode: z.string().min(1) })
  .strict();

const updateSimSchema = z
  .object({
    Sid: sid,
    AccountSid: z.string().optional(),
    ...callbackShape,
    Fleet: z.string().optional(),
    Status: z.enum(["ready", "active", "inactive"]).optional(),
    UniqueName: z.string().optional(),
  })
  .strict();

const simPageSchema = z.object({ SimSid: sid, ...pageShape }).strict();

const listSmsCommandSchema = z
  .object({
    Sim: z.string().optional(),
    Status: z.enum(["queued", "sent", "delivered", "received", "failed"]).optional(),
    Direction: direction.optional(),
    ...pageShape,
  })
  .strict();

const createSmsCommandSchema = z
  .object({ ...callbackShape, Payload: z.string().min(1), Sim: z.string().min(1) })
  .strict();

const listUsageRecordSchema = z
  .object({
    Sim: z.string().optional(),
    Fleet: z.string().optional(),
    Network: z.string().optional(),
    IsoCountry: z.string().optional(),
    Group: z.enum(["sim", "fleet", "network", "isoCountry"]).optional(),
    Granularity: z.enum(["hour", "day", "all"]).optional(),
    StartTime: z.string().optional(),
    EndTime: z.string().optional(),
    ...pageShape,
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
export function createMcpTools(client: SupersimClient): readonly McpTool[] {
  return [
    {
      name: "list_esim_profile",
      description:
        "List the eSIM Profiles that can be loaded onto consumer eUICC SIMs, filterable by EId, SIM SID or status (GET /v1/ESimProfiles).",
      method: "GET",
      path: "/v1/ESimProfiles",
      operationId: "ListEsimProfile",
      inputSchema: listEsimProfileSchema,
      handler: (input) =>
        run(listEsimProfileSchema, input, (parsed): Promise<Page<"esim_profiles", EsimProfile>> =>
          client.listEsimProfile(parsed)
        ),
    },
    {
      name: "create_esim_profile",
      description: "Order an eSIM Profile for a device eUICC (POST /v1/ESimProfiles).",
      method: "POST",
      path: "/v1/ESimProfiles",
      operationId: "CreateEsimProfile",
      inputSchema: createEsimProfileSchema,
      handler: (input) =>
        run(createEsimProfileSchema, input, (parsed): Promise<EsimProfile> =>
          client.createEsimProfile(parsed)
        ),
    },
    {
      name: "fetch_esim_profile",
      description: "Fetch a single eSIM Profile by SID (GET /v1/ESimProfiles/{Sid}).",
      method: "GET",
      path: "/v1/ESimProfiles/{Sid}",
      operationId: "FetchEsimProfile",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<EsimProfile> => client.fetchEsimProfile(parsed.Sid)),
    },
    {
      name: "list_fleet",
      description:
        "List the Fleets of Super SIMs in your account, filterable by Network Access Profile (GET /v1/Fleets).",
      method: "GET",
      path: "/v1/Fleets",
      operationId: "ListFleet",
      inputSchema: listFleetSchema,
      handler: (input) =>
        run(listFleetSchema, input, (parsed): Promise<Page<"fleets", Fleet>> =>
          client.listFleet(parsed)
        ),
    },
    {
      name: "create_fleet",
      description:
        "Create a Fleet that shares data and command settings across its Super SIMs (POST /v1/Fleets).",
      method: "POST",
      path: "/v1/Fleets",
      operationId: "CreateFleet",
      inputSchema: createFleetSchema,
      handler: (input) =>
        run(createFleetSchema, input, (parsed): Promise<Fleet> => client.createFleet(parsed)),
    },
    {
      name: "fetch_fleet",
      description: "Fetch a Fleet instance by SID (GET /v1/Fleets/{Sid}).",
      method: "GET",
      path: "/v1/Fleets/{Sid}",
      operationId: "FetchFleet",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<Fleet> => client.fetchFleet(parsed.Sid)),
    },
    {
      name: "update_fleet",
      description: "Update the given properties of a Fleet (POST /v1/Fleets/{Sid}).",
      method: "POST",
      path: "/v1/Fleets/{Sid}",
      operationId: "UpdateFleet",
      inputSchema: updateFleetSchema,
      handler: (input) =>
        run(updateFleetSchema, input, (parsed): Promise<Fleet> => {
          const { Sid: fleetSid, ...rest } = parsed;
          return client.updateFleet(fleetSid, rest);
        }),
    },
    {
      name: "list_ip_command",
      description:
        "List the IP Commands sent to or from Super SIMs, filterable by SIM, ICCID, status or direction (GET /v1/IpCommands).",
      method: "GET",
      path: "/v1/IpCommands",
      operationId: "ListIpCommand",
      inputSchema: listIpCommandSchema,
      handler: (input) =>
        run(listIpCommandSchema, input, (parsed): Promise<Page<"ip_commands", IpCommand>> =>
          client.listIpCommand(parsed)
        ),
    },
    {
      name: "create_ip_command",
      description:
        "Send an IP Command with a payload and device port to a Super SIM (POST /v1/IpCommands).",
      method: "POST",
      path: "/v1/IpCommands",
      operationId: "CreateIpCommand",
      inputSchema: createIpCommandSchema,
      handler: (input) =>
        run(createIpCommandSchema, input, (parsed): Promise<IpCommand> =>
          client.createIpCommand(parsed)
        ),
    },
    {
      name: "fetch_ip_command",
      description: "Fetch an IP Command by SID (GET /v1/IpCommands/{Sid}).",
      method: "GET",
      path: "/v1/IpCommands/{Sid}",
      operationId: "FetchIpCommand",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<IpCommand> => client.fetchIpCommand(parsed.Sid)),
    },
    {
      name: "list_network_access_profile",
      description: "List the Network Access Profiles of your account (GET /v1/NetworkAccessProfiles).",
      method: "GET",
      path: "/v1/NetworkAccessProfiles",
      operationId: "ListNetworkAccessProfile",
      inputSchema: z.object({ ...pageShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...pageShape }).strict(),
          input,
          (parsed): Promise<Page<"network_access_profiles", NetworkAccessProfile>> =>
            client.listNetworkAccessProfile(parsed)
        ),
    },
    {
      name: "create_network_access_profile",
      description: "Create a Network Access Profile optionally preloaded with Networks (POST /v1/NetworkAccessProfiles).",
      method: "POST",
      path: "/v1/NetworkAccessProfiles",
      operationId: "CreateNetworkAccessProfile",
      inputSchema: createNetworkAccessProfileSchema,
      handler: (input) =>
        run(createNetworkAccessProfileSchema, input, (parsed): Promise<NetworkAccessProfile> =>
          client.createNetworkAccessProfile(parsed)
        ),
    },
    {
      name: "list_network_access_profile_network",
      description:
        "List the Networks attached to a Network Access Profile (GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks).",
      method: "GET",
      path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
      operationId: "ListNetworkAccessProfileNetwork",
      inputSchema: napPageSchema,
      handler: (input) =>
        run(napPageSchema, input, (parsed): Promise<Page<"networks", NetworkAccessProfileNetwork>> => {
          const { NetworkAccessProfileSid: napSid, ...rest } = parsed;
          return client.listNetworkAccessProfileNetwork(napSid, rest);
        }),
    },
    {
      name: "create_network_access_profile_network",
      description:
        "Attach a Network to a Network Access Profile (POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks).",
      method: "POST",
      path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks",
      operationId: "CreateNetworkAccessProfileNetwork",
      inputSchema: createNetworkAccessProfileNetworkSchema,
      handler: (input) =>
        run(
          createNetworkAccessProfileNetworkSchema,
          input,
          (parsed): Promise<NetworkAccessProfileNetwork> =>
            client.createNetworkAccessProfileNetwork(parsed.NetworkAccessProfileSid, {
              Network: parsed.Network,
            })
        ),
    },
    {
      name: "delete_network_access_profile_network",
      description:
        "Detach a Network from a Network Access Profile (DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}).",
      method: "DELETE",
      path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
      operationId: "DeleteNetworkAccessProfileNetwork",
      inputSchema: napNetworkSchema,
      handler: (input) =>
        run(napNetworkSchema, input, async (parsed): Promise<string> => {
          await client.deleteNetworkAccessProfileNetwork(parsed.NetworkAccessProfileSid, parsed.Sid);
          return "deleted";
        }),
    },
    {
      name: "fetch_network_access_profile_network",
      description:
        "Fetch a Network attached to a Network Access Profile (GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}).",
      method: "GET",
      path: "/v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}",
      operationId: "FetchNetworkAccessProfileNetwork",
      inputSchema: napNetworkSchema,
      handler: (input) =>
        run(napNetworkSchema, input, (parsed): Promise<NetworkAccessProfileNetwork> =>
          client.fetchNetworkAccessProfileNetwork(parsed.NetworkAccessProfileSid, parsed.Sid)
        ),
    },
    {
      name: "fetch_network_access_profile",
      description: "Fetch a Network Access Profile by SID (GET /v1/NetworkAccessProfiles/{Sid}).",
      method: "GET",
      path: "/v1/NetworkAccessProfiles/{Sid}",
      operationId: "FetchNetworkAccessProfile",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<NetworkAccessProfile> =>
          client.fetchNetworkAccessProfile(parsed.Sid)
        ),
    },
    {
      name: "update_network_access_profile",
      description: "Rename a Network Access Profile (POST /v1/NetworkAccessProfiles/{Sid}).",
      method: "POST",
      path: "/v1/NetworkAccessProfiles/{Sid}",
      operationId: "UpdateNetworkAccessProfile",
      inputSchema: updateNetworkAccessProfileSchema,
      handler: (input) =>
        run(updateNetworkAccessProfileSchema, input, (parsed): Promise<NetworkAccessProfile> => {
          const { Sid: napSid, ...rest } = parsed;
          return client.updateNetworkAccessProfile(napSid, rest);
        }),
    },
    {
      name: "list_network",
      description:
        "List the mobile operator Networks Super SIMs can connect to, filterable by country, MCC and MNC (GET /v1/Networks).",
      method: "GET",
      path: "/v1/Networks",
      operationId: "ListNetwork",
      inputSchema: listNetworkSchema,
      handler: (input) =>
        run(listNetworkSchema, input, (parsed): Promise<Page<"networks", Network>> =>
          client.listNetwork(parsed)
        ),
    },
    {
      name: "fetch_network",
      description: "Fetch a Network by SID (GET /v1/Networks/{Sid}).",
      method: "GET",
      path: "/v1/Networks/{Sid}",
      operationId: "FetchNetwork",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<Network> => client.fetchNetwork(parsed.Sid)),
    },
    {
      name: "list_settings_update",
      description:
        "List the Settings Updates applied to Super SIMs, filterable by SIM and status (GET /v1/SettingsUpdates).",
      method: "GET",
      path: "/v1/SettingsUpdates",
      operationId: "ListSettingsUpdate",
      inputSchema: listSettingsUpdateSchema,
      handler: (input) =>
        run(
          listSettingsUpdateSchema,
          input,
          (parsed): Promise<Page<"settings_updates", SettingsUpdate>> =>
            client.listSettingsUpdate(parsed)
        ),
    },
    {
      name: "list_sim",
      description:
        "List the Super SIMs in your account, filterable by status, Fleet and ICCID (GET /v1/Sims).",
      method: "GET",
      path: "/v1/Sims",
      operationId: "ListSim",
      inputSchema: listSimSchema,
      handler: (input) =>
        run(listSimSchema, input, (parsed): Promise<Page<"sims", Sim>> => client.listSim(parsed)),
    },
    {
      name: "create_sim",
      description: "Register a Super SIM to your Account with its ICCID and registration code (POST /v1/Sims).",
      method: "POST",
      path: "/v1/Sims",
      operationId: "CreateSim",
      inputSchema: createSimSchema,
      handler: (input) =>
        run(createSimSchema, input, (parsed): Promise<Sim> => client.createSim(parsed)),
    },
    {
      name: "fetch_sim",
      description: "Fetch a Super SIM by SID (GET /v1/Sims/{Sid}).",
      method: "GET",
      path: "/v1/Sims/{Sid}",
      operationId: "FetchSim",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<Sim> => client.fetchSim(parsed.Sid)),
    },
    {
      name: "update_sim",
      description:
        "Update the given properties of a Super SIM, including Fleet assignment and status (POST /v1/Sims/{Sid}).",
      method: "POST",
      path: "/v1/Sims/{Sid}",
      operationId: "UpdateSim",
      inputSchema: updateSimSchema,
      handler: (input) =>
        run(updateSimSchema, input, (parsed): Promise<Sim> => {
          const { Sid: simSid, ...rest } = parsed;
          return client.updateSim(simSid, rest);
        }),
    },
    {
      name: "list_billing_period",
      description: "List the Billing Periods of a Super SIM (GET /v1/Sims/{SimSid}/BillingPeriods).",
      method: "GET",
      path: "/v1/Sims/{SimSid}/BillingPeriods",
      operationId: "ListBillingPeriod",
      inputSchema: simPageSchema,
      handler: (input) =>
        run(simPageSchema, input, (parsed) => {
          const { SimSid: simSid, ...rest } = parsed;
          return client.listBillingPeriod(simSid, rest);
        }),
    },
    {
      name: "list_sim_ip_address",
      description: "List the IP Addresses assigned to a Super SIM (GET /v1/Sims/{SimSid}/IpAddresses).",
      method: "GET",
      path: "/v1/Sims/{SimSid}/IpAddresses",
      operationId: "ListSimIpAddress",
      inputSchema: simPageSchema,
      handler: (input) =>
        run(simPageSchema, input, (parsed) => {
          const { SimSid: simSid, ...rest } = parsed;
          return client.listSimIpAddress(simSid, rest);
        }),
    },
    {
      name: "list_sms_command",
      description:
        "List the SMS Commands sent to or from SIMs, filterable by SIM, status or direction (GET /v1/SmsCommands).",
      method: "GET",
      path: "/v1/SmsCommands",
      operationId: "ListSmsCommand",
      inputSchema: listSmsCommandSchema,
      handler: (input) =>
        run(listSmsCommandSchema, input, (parsed): Promise<Page<"sms_commands", SmsCommand>> =>
          client.listSmsCommand(parsed)
        ),
    },
    {
      name: "create_sms_command",
      description: "Send an SMS Command with a payload to a SIM (POST /v1/SmsCommands).",
      method: "POST",
      path: "/v1/SmsCommands",
      operationId: "CreateSmsCommand",
      inputSchema: createSmsCommandSchema,
      handler: (input) =>
        run(createSmsCommandSchema, input, (parsed): Promise<SmsCommand> =>
          client.createSmsCommand(parsed)
        ),
    },
    {
      name: "fetch_sms_command",
      description: "Fetch an SMS Command by SID (GET /v1/SmsCommands/{Sid}).",
      method: "GET",
      path: "/v1/SmsCommands/{Sid}",
      operationId: "FetchSmsCommand",
      inputSchema: sidSchema,
      handler: (input) =>
        run(sidSchema, input, (parsed): Promise<SmsCommand> => client.fetchSmsCommand(parsed.Sid)),
    },
    {
      name: "list_usage_record",
      description:
        "List Usage Records aggregated over Super SIMs, Fleets, Networks and countries (GET /v1/UsageRecords).",
      method: "GET",
      path: "/v1/UsageRecords",
      operationId: "ListUsageRecord",
      inputSchema: listUsageRecordSchema,
      handler: (input) =>
        run(
          listUsageRecordSchema,
          input,
          (parsed): Promise<Page<"usage_records", UsageRecord>> => client.listUsageRecord(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SupersimClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SupersimClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SupersimClient());

export type { ClientOptions };
