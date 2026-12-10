import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ComptageRequest,
  type HlrRequest,
  type RepertoireCreateRequest,
  type RepertoireModifRequest,
  type ShortlinkRequest,
  type SmsRequest,
  type SmsUniqueRequest,
  type SubaccountAddRequest,
  type SubaccountEditRequest,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the iSendPro SMS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-isendpro.com-1.1.1-openapi";
const SERVER_VERSION = "1.1.1";

const keyidSchema = z.string().min(1).optional().describe("API key (keyid) overriding the client key");

const campagneSchema = z
  .object({
    keyid: keyidSchema,
    rapportCampagne: z.literal("1").describe('Must be "1" to request the campaign report'),
    date_deb: z.string().min(1).describe("Start date, format YYYY-MM-DD hh:mm"),
    date_fin: z.string().min(1).describe("End date, format YYYY-MM-DD hh:mm"),
  })
  .strict();

const comptageSchema = z
  .object({
    comptage: z.literal("1").describe('Must be "1" to count characters'),
    keyid: z.string().min(1).describe("API key"),
    num: z.string().min(1).describe("Phone number, national or international format"),
    sms: z.string().describe("Message text to count"),
    emetteur: z.string().min(4).max(11).optional().describe("Alphanumeric sender, 4 to 11 chars"),
    date_envoi: z.string().optional().describe("Send date YYYY-MM-DD hh:mm"),
    gmt_zone: z.string().optional().describe("Timezone of the send date"),
    nostop: z.string().optional().describe('Set to "1" when STOP was waived'),
    numAzur: z.literal("1").optional().describe("Azure number flag"),
    smslong: z.literal("999").optional().describe("Dynamic long SMS computation"),
    tracker: z.string().max(50).optional().describe("Alphanumeric tracker, under 50 chars"),
    ucs2: z.string().optional().describe('Set to "1" for UCS-2 encoding'),
  })
  .strict();

const creditSchema = z
  .object({
    keyid: keyidSchema,
    credit: z.enum(["1", "2"]).describe("1 for euro, 2 for euro plus SMS quantity estimate"),
  })
  .strict();

const delListeNoireSchema = z
  .object({
    keyid: keyidSchema,
    delListeNoire: z.literal("1").describe('Must be "1"'),
    num: z.string().min(1).describe("Mobile number to remove from the blacklist"),
  })
  .strict();

const getListeNoireSchema = z
  .object({
    keyid: keyidSchema,
    getListeNoire: z.literal("1").describe('Must be "1"'),
  })
  .strict();

const hlrSchema = z
  .object({
    getHLR: z.literal("1").describe('Must be "1"'),
    keyid: z.string().min(1).describe("API key"),
    num: z.array(z.string().min(1)).min(1).describe("Phone numbers to look up"),
  })
  .strict();

const repertoireCreateSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    repertoireEdit: z.literal("create").describe('Must be "create"'),
    repertoireNom: z.string().min(1).describe("Name of the directory to create"),
  })
  .strict();

const contactFields = {
  champ1: z.array(z.string()).optional(),
  champ2: z.array(z.string()).optional(),
  champ3: z.array(z.string()).optional(),
  champ4: z.array(z.string()).optional(),
  champ5: z.array(z.string()).optional(),
  champ6: z.array(z.string()).optional(),
  champ7: z.array(z.string()).optional(),
  champ8: z.array(z.string()).optional(),
  champ9: z.array(z.string()).optional(),
  champ10: z.array(z.string()).optional(),
  champ11: z.array(z.string()).optional(),
  champ12: z.array(z.string()).optional(),
  champ13: z.array(z.string()).optional(),
  champ14: z.array(z.string()).optional(),
  champ15: z.array(z.string()).optional(),
  champ16: z.array(z.string()).optional(),
  champ17: z.array(z.string()).optional(),
  champ18: z.array(z.string()).optional(),
  champ19: z.array(z.string()).optional(),
  champ20: z.array(z.string()).optional(),
  champ21: z.array(z.string()).optional(),
  champ22: z.array(z.string()).optional(),
  champ23: z.array(z.string()).optional(),
  champ24: z.array(z.string()).optional(),
  champ25: z.array(z.string()).optional(),
  champ26: z.array(z.string()).optional(),
  champ27: z.array(z.string()).optional(),
};

const repertoireModifSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    num: z.array(z.string().min(1)).min(1).describe("Phone numbers to add or remove"),
    repertoireEdit: z.enum(["add", "del"]).describe("add to insert numbers, del to remove them"),
    repertoireId: z.string().min(1).describe("Target directory id"),
    ...contactFields,
  })
  .strict();

const setListeNoireSchema = z
  .object({
    keyid: keyidSchema,
    setlisteNoire: z.literal("1").describe('Must be "1"'),
    num: z.string().min(1).describe("Mobile number to blacklist"),
  })
  .strict();

const shortlinkSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    shortlink: z.string().min(1).describe("Long URL to shorten"),
  })
  .strict();

const smsUniqueSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    num: z.string().min(1).describe("Single recipient number"),
    sms: z.string().min(1).describe("Message text"),
    emetteur: z.string().min(4).max(11).optional().describe("Alphanumeric sender, 4 to 11 chars"),
    date_envoi: z.string().optional().describe("Send date YYYY-MM-DD hh:mm"),
    gmt_zone: z.string().optional().describe("Timezone of the send date"),
    nostop: z.string().optional().describe('Set to "1" when STOP was waived'),
    numAzur: z.literal("1").optional().describe("Azure number flag"),
    smslong: z.string().optional().describe("Maximum concatenated SMS count"),
    tracker: z.string().max(50).optional().describe("Alphanumeric tracker, under 50 chars"),
    ucs2: z.string().optional().describe('Set to "1" for UCS-2 encoding'),
  })
  .strict();

const smsMultiSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    num: z.array(z.string().min(1)).min(1).describe("Recipient numbers"),
    sms: z.array(z.string().min(1)).min(1).describe("Messages, one per recipient or a single one"),
    emetteur: z.string().min(4).max(11).optional().describe("Alphanumeric sender, 4 to 11 chars"),
    date_envoi: z.string().optional().describe("Send date YYYY-MM-DD hh:mm"),
    gmt_zone: z.string().optional().describe("Timezone of the send date"),
    nostop: z.string().optional().describe('Set to "1" when STOP was waived'),
    numAzur: z.literal("1").optional().describe("Azure number flag"),
    repertoireId: z.string().optional().describe("Directory id to source numbers from"),
    smslong: z.string().optional().describe("Maximum concatenated SMS count"),
    tracker: z.array(z.string().max(50)).optional().describe("Trackers per recipient"),
    ucs2: z.string().optional().describe('Set to "1" for UCS-2 encoding'),
  })
  .strict();

const subaccountAddSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    subAccountEdit: z.literal("addAccount").describe('Must be "addAccount"'),
    subAccountLogin: z.string().min(1).describe("Login of the sub-account"),
    subAccountPassword: z.string().min(1).describe("Password of the sub-account"),
  })
  .strict();

const subaccountEditSchema = z
  .object({
    keyid: z.string().min(1).describe("API key"),
    subAccountEdit: z
      .enum(["setPrice", "addCredit", "setRestriction"])
      .describe("Action to perform on the sub-account"),
    subAccountKeyId: z.string().optional().describe("Key id of the sub-account"),
    subAccountAddCredit: z.string().optional().describe("Credit amount to add"),
    subAccountCountryCode: z.string().optional().describe("Country code of the sub-account"),
    subAccountPrice: z.string().optional().describe("New price of the sub-account"),
    subAccountRestrictionStop: z.enum(["0", "1"]).optional().describe("STOP restriction flag"),
    subAccountRestrictionTime: z.enum(["0", "1"]).optional().describe("Time restriction flag"),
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
      name: "get_campagne",
      description:
        "Return the SMS sent over a date range as a zipped CSV campaign report from GET /campagne.",
      method: "GET",
      path: "/campagne",
      operationId: "getCampagne",
      inputSchema: campagneSchema,
      handler: (input) =>
        run(campagneSchema, input, async (parsed) =>
          client.getCampagne({
            keyid: parsed.keyid,
            rapportCampagne: parsed.rapportCampagne,
            date_deb: parsed.date_deb,
            date_fin: parsed.date_fin,
          })
        ),
    },
    {
      name: "comptage",
      description: "Count how many SMS a message requires from POST /comptage.",
      method: "POST",
      path: "/comptage",
      operationId: "comptage",
      inputSchema: comptageSchema,
      handler: (input) =>
        run(comptageSchema, input, async (parsed) =>
          client.comptage(parsed as ComptageRequest)
        ),
    },
    {
      name: "get_credit",
      description: "Return the remaining credit of the account from GET /credit.",
      method: "GET",
      path: "/credit",
      operationId: "getCredit",
      inputSchema: creditSchema,
      handler: (input) =>
        run(creditSchema, input, async (parsed) =>
          client.getCredit({ keyid: parsed.keyid, credit: parsed.credit })
        ),
    },
    {
      name: "del_liste_noire",
      description: "Remove a number from the blacklist with POST /dellistenoire.",
      method: "POST",
      path: "/dellistenoire",
      operationId: "delListeNoire",
      inputSchema: delListeNoireSchema,
      handler: (input) =>
        run(delListeNoireSchema, input, async (parsed) =>
          client.delListeNoire({
            keyid: parsed.keyid,
            delListeNoire: parsed.delListeNoire,
            num: parsed.num,
          })
        ),
    },
    {
      name: "get_liste_noire",
      description: "Return the blacklist as a zipped CSV file from POST /getlistenoire.",
      method: "POST",
      path: "/getlistenoire",
      operationId: "getListeNoire",
      inputSchema: getListeNoireSchema,
      handler: (input) =>
        run(getListeNoireSchema, input, async (parsed) =>
          client.getListeNoire({ keyid: parsed.keyid, getListeNoire: parsed.getListeNoire })
        ),
    },
    {
      name: "get_hlr",
      description: "Perform an HLR lookup on phone numbers with POST /hlr.",
      method: "POST",
      path: "/hlr",
      operationId: "getHlr",
      inputSchema: hlrSchema,
      handler: (input) =>
        run(hlrSchema, input, async (parsed) => client.getHlr(parsed as HlrRequest)),
    },
    {
      name: "repertoire_crea",
      description: "Create a new contact directory and return its id with POST /repertoire.",
      method: "POST",
      path: "/repertoire",
      operationId: "repertoireCrea",
      inputSchema: repertoireCreateSchema,
      handler: (input) =>
        run(repertoireCreateSchema, input, async (parsed) =>
          client.repertoireCrea(parsed as RepertoireCreateRequest)
        ),
    },
    {
      name: "repertoire",
      description: "Add or remove numbers in an existing directory with PUT /repertoire.",
      method: "PUT",
      path: "/repertoire",
      operationId: "repertoire",
      inputSchema: repertoireModifSchema,
      handler: (input) =>
        run(repertoireModifSchema, input, async (parsed) =>
          client.repertoire(parsed as RepertoireModifRequest)
        ),
    },
    {
      name: "set_liste_noire",
      description: "Add a number to the blacklist with POST /setlistenoire.",
      method: "POST",
      path: "/setlistenoire",
      operationId: "setListeNoire",
      inputSchema: setListeNoireSchema,
      handler: (input) =>
        run(setListeNoireSchema, input, async (parsed) =>
          client.setListeNoire({
            keyid: parsed.keyid,
            setlisteNoire: parsed.setlisteNoire,
            num: parsed.num,
          })
        ),
    },
    {
      name: "add_shortlink",
      description: "Generate a short link with POST /shortlink.",
      method: "POST",
      path: "/shortlink",
      operationId: "addShortlink",
      inputSchema: shortlinkSchema,
      handler: (input) =>
        run(shortlinkSchema, input, async (parsed) =>
          client.addShortlink(parsed as ShortlinkRequest)
        ),
    },
    {
      name: "send_sms",
      description: "Send one SMS to a single recipient with POST /sms.",
      method: "POST",
      path: "/sms",
      operationId: "sendSms",
      inputSchema: smsUniqueSchema,
      handler: (input) =>
        run(smsUniqueSchema, input, async (parsed) =>
          client.sendSms(parsed as SmsUniqueRequest)
        ),
    },
    {
      name: "send_sms_multi",
      description: "Send SMS to one or more recipients with POST /smsmulti.",
      method: "POST",
      path: "/smsmulti",
      operationId: "sendSmsMulti",
      inputSchema: smsMultiSchema,
      handler: (input) =>
        run(smsMultiSchema, input, async (parsed) => client.sendSmsMulti(parsed as SmsRequest)),
    },
    {
      name: "subaccount_add",
      description: "Create a sub-account with POST /subaccount.",
      method: "POST",
      path: "/subaccount",
      operationId: "subaccountAdd",
      inputSchema: subaccountAddSchema,
      handler: (input) =>
        run(subaccountAddSchema, input, async (parsed) =>
          client.subaccountAdd(parsed as SubaccountAddRequest)
        ),
    },
    {
      name: "subaccount_edit",
      description: "Edit a sub-account (price, credit, restrictions) with PUT /subaccount.",
      method: "PUT",
      path: "/subaccount",
      operationId: "subaccountEdit",
      inputSchema: subaccountEditSchema,
      handler: (input) =>
        run(subaccountEditSchema, input, async (parsed) =>
          client.subaccountEdit(parsed as SubaccountEditRequest)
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
