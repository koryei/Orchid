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

/** Maximum object/array nesting accepted from an MCP client. */
export const MAX_INPUT_DEPTH = 8;
/** Maximum number of values accepted in a single MCP tool input. */
export const MAX_INPUT_NODES = 5_000;
/** Maximum length of a single string accepted from an MCP client. */
export const MAX_INPUT_STRING = 8_192;

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SID_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Reject hostile MCP payloads before they reach a Zod schema: prototype
 * pollution keys, oversized strings, excessive node counts and deep nesting
 * (which would otherwise make validation recursive and expensive).
 */
export function inspectPayload(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Payload rejected: too many values");
    }
    if (next.depth > MAX_INPUT_DEPTH) {
      throw new Error("Payload rejected: nesting too deep");
    }
    const value = next.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        throw new Error("Payload rejected: string too long");
      }
      if (CONTROL_CHARS.test(value)) {
        throw new Error("Payload rejected: control characters");
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: next.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Payload rejected: unsafe key ${key}`);
        }
        stack.push({ value: (value as Record<string, unknown>)[key], depth: next.depth + 1 });
      }
    }
  }
}

/** Bounded string schema that rejects header-splitting control characters. */
const safeString = (max = 256, min = 0): z.ZodType<string> =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "control characters are not allowed" });

const sid = z.string().min(1).max(64).regex(SID_PATTERN);
const httpMethod = z.enum(["HEAD", "GET", "POST", "PATCH", "PUT", "DELETE"]);
const pageShape = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).max(1_000_000).optional(),
  PageToken: safeString(512).optional(),
};
const callbackShape = {
  CallbackMethod: httpMethod.optional(),
  CallbackUrl: safeString(2048).optional(),
};
const direction = z.enum(["to_sim", "from_sim"]);

const sidSchema = z.object({ Sid: sid }).strict();

const listEsimProfileSchema = z
  .object({
    Eid: safeString(128).optional(),
    SimSid: safeString(64).optional(),
    Status: z.enum(["new", "reserving", "available", "downloaded", "installed", "failed"]).optional(),
    ...pageShape,
  })
  .strict();

const createEsimProfileSchema = z
  .object({
    ...callbackShape,
    Eid: safeString(128).optional(),
    GenerateMatchingId: z.boolean().optional(),
  })
  .strict();

const listFleetSchema = z
  .object({ NetworkAccessProfile: safeString(64).optional(), ...pageShape })
  .strict();

const createFleetSchema = z
  .object({
    DataEnabled: z.boolean().optional(),
    DataLimit: z.number().int().min(1).max(2_000_000).optional(),
    IpCommandsMethod: httpMethod.optional(),
    IpCommandsUrl: safeString(2048).optional(),
    NetworkAccessProfile: safeString(64, 1),
    SmsCommandsEnabled: z.boolean().optional(),
    SmsCommandsMethod: httpMethod.optional(),
    SmsCommandsUrl: safeString(2048).optional(),
    UniqueName: safeString(256).optional(),
  })
  .strict();

const updateFleetShape = {
  DataLimit: z.number().int().min(1).max(2_000_000).optional(),
  IpCommandsMethod: httpMethod.optional(),
  IpCommandsUrl: safeString(2048).optional(),
  NetworkAccessProfile: safeString(64).optional(),
  SmsCommandsMethod: httpMethod.optional(),
  SmsCommandsUrl: safeString(2048).optional(),
  UniqueName: safeString(256).optional(),
};

const updateFleetSchema = z.object({ Sid: sid, ...updateFleetShape }).strict();

const listIpCommandSchema = z
  .object({
    Sim: safeString(64).optional(),
    SimIccid: safeString(64).optional(),
    Status: z.enum(["queued", "sent", "received", "failed"]).optional(),
    Direction: direction.optional(),
    ...pageShape,
  })
  .strict();

const createIpCommandSchema = z
  .object({
    ...callbackShape,
    DevicePort: z.number().int().min(0).max(65_535),
    Payload: safeString(1300),
    PayloadType: z.enum(["text", "binary"]).optional(),
    Sim: safeString(64, 1),
  })
  .strict();

const createNetworkAccessProfileSchema = z
  .object({
    Networks: z.array(safeString(64, 1)).max(100).optional(),
    UniqueName: safeString(256).optional(),
  })
  .strict();

const updateNetworkAccessProfileSchema = z
  .object({ Sid: sid, UniqueName: safeString(256).optional() })
  .strict();

const createNetworkAccessProfileNetworkSchema = z
  .object({ NetworkAccessProfileSid: sid, Network: safeString(64, 1) })
  .strict();

const napNetworkSchema = z.object({ NetworkAccessProfileSid: sid, Sid: sid }).strict();

const napPageSchema = z.object({ NetworkAccessProfileSid: sid, ...pageShape }).strict();

const listNetworkSchema = z
  .object({
    IsoCountry: z.string().length(2).optional(),
    Mcc: safeString(8).optional(),
    Mnc: safeString(8).optional(),
    ...pageShape,
  })
  .strict();

const listSettingsUpdateSchema = z
  .object({
    Sim: safeString(64).optional(),
    Status: z.enum(["scheduled", "in-progress", "successful", "failed"]).optional(),
    ...pageShape,
  })
  .strict();

const listSimSchema = z
  .object({
    Status: z.enum(["new", "ready", "active", "inactive", "scheduled"]).optional(),
    Fleet: safeString(64).optional(),
    Iccid: safeString(64).optional(),
    ...pageShape,
  })
  .strict();

const createSimSchema = z
  .object({ Iccid: safeString(64, 1), RegistrationCode: safeString(128, 1) })
  .strict();

const updateSimSchema = z
  .object({
    Sid: sid,
    AccountSid: safeString(64).optional(),
    ...callbackShape,
    Fleet: safeString(64).optional(),
    Status: z.enum(["ready", "active", "inactive"]).optional(),
    UniqueName: safeString(256).optional(),
  })
  .strict();

const simPageSchema = z.object({ SimSid: sid, ...pageShape }).strict();

const listSmsCommandSchema = z
  .object({
    Sim: safeString(64).optional(),
    Status: z.enum(["queued", "sent", "delivered", "received", "failed"]).optional(),
    Direction: direction.optional(),
    ...pageShape,
  })
  .strict();

const createSmsCommandSchema = z
  .object({ ...callbackShape, Payload: safeString(1600, 1), Sim: safeString(64, 1) })
  .strict();

const listUsageRecordSchema = z
  .object({
    Sim: safeString(64).optional(),
    Fleet: safeString(64).optional(),
    Network: safeString(64).optional(),
    IsoCountry: z.string().length(2).optional(),
    Group: z.enum(["sim", "fleet", "network", "isoCountry"]).optional(),
    Granularity: z.enum(["hour", "day", "all"]).optional(),
    StartTime: safeString(64).optional(),
    EndTime: safeString(64).optional(),
    ...pageShape,
  })
  .strict();

const napListSchema = z.object({ ...pageShape }).strict();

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
  try {
    inspectPayload(input);
  } catch (error) {
    return errorResult(error);
  }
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
      inputSchema: napListSchema,
      handler: (input) =>
        run(
          napListSchema,
          input,
          (parsed): Promise<Page<"network_access_profiles", NetworkAccessProfile>> =>
            client.listNetworkAccessProfile(parsed)
        ),
    },
    {
      name: "create_network_access_profile",
      description:
        "Create a Network Access Profile optionally preloaded with Networks (POST /v1/NetworkAccessProfiles).",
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
      description:
        "Register a Super SIM to your Account with its ICCID and registration code (POST /v1/Sims).",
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
