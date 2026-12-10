/**
 * Semantic MCP server for the Corrently.io API (v2.0).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CorrentlyClient,
  type Balance,
  type BalanceVariation,
  type ClientOptions,
  type ComponentsH0,
  type EaseeCharger,
  type GsiDispatch,
  type GsiMarketData,
  type GsiPrediction,
  type MeterReading,
  type OmMeter,
  type QuittungTse,
  type StromkontoLoginResult,
  type Tariffh0,
  type WimStatus,
} from "./client.js";

export interface McpTool<TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<TOutput>;
}

const Variation = z.enum(["gsb", "erzeugung", "eigenstrom", "co2", "baeume"]);

const AccountQuery = z
  .object({ account: z.string().min(1).optional().describe("Stromkonto account or receipt serialnumber.") })
  .strict();
const ZipQuery = z.object({ zip: z.string().min(1).optional().describe("German zipcode (Postleitzahl).") }).strict();
const ZipKeyQuery = ZipQuery.extend({
  key: z.string().min(1).optional().describe("Any valid Stromkonto account (address)."),
}).strict();
const EmailObject = z.object({ email: z.string().min(1).describe("Valid email address.") }).strict();
const Empty = z.object({}).strict();

function tool<TOutput>(
  def: Omit<McpTool<TOutput>, "handler">,
  run: (input: unknown, client: CorrentlyClient) => Promise<TOutput>,
  options: ClientOptions = {}
): McpTool<TOutput> {
  return {
    ...def,
    handler: async (input: unknown): Promise<TOutput> => {
      const parsed = def.inputSchema.parse(input ?? {});
      return run(parsed, new CorrentlyClient(options));
    },
  };
}

export function createCorrentlyTools(options: ClientOptions = {}): McpTool[] {
  return [
    tool<EaseeCharger[]>(
      {
        name: "easee_sessions",
        description: "Returns lastSession info for all easee wallboxes (chargers) a user has access to.",
        method: "GET",
        path: "/alternative/easee/lastSessions",
        operationId: "easeeSessions",
        inputSchema: z
          .object({
            username: z.string().min(1).optional().describe("Username as used on easee.cloud."),
            password: z.string().min(1).optional().describe("Password as used on easee.cloud."),
          })
          .strict(),
      },
      (input, client) => client.easeeSessions(input as { username?: string; password?: string }),
      options
    ),
    tool<EaseeCharger[]>(
      {
        name: "ocpp_sessions",
        description: "Last session info of managed EV charging stations connected to the OCPP cloud backend.",
        method: "GET",
        path: "/alternative/ocpp/lastSessions",
        operationId: "ocppSessions",
        inputSchema: Empty,
      },
      (_input, client) => client.ocppSessions(),
      options
    ),
    tool<OmMeter[]>(
      {
        name: "openmeter_activities",
        description: "Public shared smart meters in the OpenMETER project, exposed for analytics discovery.",
        method: "GET",
        path: "/alternative/openmeter/activities",
        operationId: "omActivities",
        inputSchema: Empty,
      },
      (_input, client) => client.omActivities(),
      options
    ),
    tool<OmMeter[]>(
      {
        name: "openmeter_meters",
        description: "Public shared smart meters available in the OpenMETER project.",
        method: "GET",
        path: "/alternative/openmeter/meters",
        operationId: "omMeters",
        inputSchema: Empty,
      },
      (_input, client) => client.omMeters(),
      options
    ),
    tool<OmMeter[]>(
      {
        name: "openmeter_readings",
        description: "Readings discovery for the public shared smart meters of the OpenMETER project.",
        method: "GET",
        path: "/alternative/openmeter/readings",
        operationId: "omReadings",
        inputSchema: Empty,
      },
      (_input, client) => client.omReadings(),
      options
    ),
    tool<boolean>(
      {
        name: "gsi_best_hour",
        description: "Get the best hour (most regional green energy) in a timeframe; true means switch the device on.",
        method: "GET",
        path: "/gsi/bestHour",
        operationId: "gsiBesthour",
        inputSchema: ZipKeyQuery.extend({
          timeframe: z.number().int().optional().describe("Hours to check, default 24 from now."),
          hours: z.number().int().optional().describe("How many hours in a row the device must run."),
        }).strict(),
      },
      (input, client) =>
        client.gsiBesthour(input as { zip?: string; key?: string; timeframe?: number; hours?: number }),
      options
    ),
    tool<GsiDispatch>(
      {
        name: "gsi_dispatch",
        description: "Dispatch schedule of green energy for a location, with sources and targets of generation.",
        method: "GET",
        path: "/gsi/dispatch",
        operationId: "gsiDispatch",
        inputSchema: ZipKeyQuery,
      },
      (input, client) => client.gsiDispatch(input as { zip?: string; key?: string }),
      options
    ),
    tool<GsiMarketData>(
      {
        name: "gsi_marketdata",
        description: "Marketdata compatible with the awattar interface, sourced from the GreenPowerIndex.",
        method: "GET",
        path: "/gsi/marketdata",
        operationId: "gsiMarketdata",
        inputSchema: ZipQuery,
      },
      (input, client) => client.gsiMarketdata(input as { zip?: string }),
      options
    ),
    tool<GsiPrediction>(
      {
        name: "gsi_prediction",
        description: "GreenPowerIndex prediction with forecast items and device switching recommendations.",
        method: "GET",
        path: "/gsi/prediction",
        operationId: "gsiPrediction",
        inputSchema: ZipKeyQuery,
      },
      (input, client) => client.gsiPrediction(input as { zip?: string; key?: string }),
      options
    ),
    tool<MeterReading>(
      {
        name: "metering_get_reading",
        description: "Retrieves a metered reading using a Stromkonto account.",
        method: "GET",
        path: "/metering/reading",
        operationId: "meteringGet",
        inputSchema: AccountQuery,
      },
      (input, client) => client.meteringGet(input as { account?: string }),
      options
    ),
    tool<MeterReading>(
      {
        name: "metering_post_reading",
        description: "Posts a meter reading and returns it decorated with green (1.8.1) and grey (1.8.2) energy.",
        method: "POST",
        path: "/metering/reading",
        operationId: "meteringPost",
        inputSchema: z
          .object({
            "1.8.0": z.number().int().optional().describe("Meter reading, preferred in Wh."),
            account: z.string().min(1).optional().describe("Stromkonto account associated with this metering."),
            energy: z.number().int().optional().describe("Alias for 1.8.0."),
            secret: z.string().min(1).optional().describe("Private secret chosen on the first update."),
            value: z.number().int().optional().describe("Alias for 1.8.0."),
            zip: z.string().min(1).optional().describe("Zipcode of the metered location."),
          })
          .strict(),
      },
      (input, client) =>
        client.meteringPost(
          input as { "1.8.0"?: number; account?: string; energy?: number; secret?: string; value?: number; zip?: string }
        ),
      options
    ),
    tool<string>(
      {
        name: "quittung_commit",
        description: "Finishes a collection of receipt data and finalizes the receipt, returning its token.",
        method: "POST",
        path: "/quittung/commit",
        operationId: "quittungComit",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungCommit(input as { account?: string }),
      options
    ),
    tool<string>(
      {
        name: "quittung_create",
        description: "Creates a full featured receipt for an energy delivery (Germany only) and returns its token.",
        method: "POST",
        path: "/quittung/create",
        operationId: "quittungCreate",
        inputSchema: EmailObject,
      },
      (input, client) => client.quittungCreate(input as { email: string }),
      options
    ),
    tool<string>(
      {
        name: "quittung_prepare",
        description: "Collects receipt data across several requests; the returned account extends the collection.",
        method: "POST",
        path: "/quittung/prepare",
        operationId: "quittungPrepare",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungPrepare(input as { account?: string }),
      options
    ),
    tool<QuittungTse>(
      {
        name: "quittung_tse",
        description: "Retrieves TSE data (input parameters, public key, signature) for a receipt.",
        method: "POST",
        path: "/quittung/tse",
        operationId: "quittungTSE",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungTSE(input as { account?: string }),
      options
    ),
    tool<unknown>(
      {
        name: "quittung_tsedata",
        description: "Retrieves the TSE raw input string for a signing process of a receipt.",
        method: "POST",
        path: "/quittung/tsedata",
        operationId: "quittungTSEData",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungTSEData(input as { account?: string }),
      options
    ),
    tool<unknown>(
      {
        name: "quittung_tse_signature",
        description: "Retrieves the TSE digital signature for a receipt.",
        method: "POST",
        path: "/quittung/tsesignature",
        operationId: "quittungTSEsignature",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungTSEsignature(input as { account?: string }),
      options
    ),
    tool<unknown>(
      {
        name: "quittung_zugferd",
        description: "Retrieves the Zugferd XML invoice of a receipt.",
        method: "GET",
        path: "/quittung/zugferd",
        operationId: "quittungZugferd",
        inputSchema: AccountQuery,
      },
      (input, client) => client.quittungZugferd(input as { account?: string }),
      options
    ),
    tool<Balance[]>(
      {
        name: "stromkonto_balances",
        description: "Ledger balances and transactions of a Stromkonto account backed by the Energychain.",
        method: "GET",
        path: "/stromkonto/balances",
        operationId: "stromkontoBalances",
        inputSchema: AccountQuery,
      },
      (input, client) => client.stromkontoBalances(input as { account?: string }),
      options
    ),
    tool<Balance[]>(
      {
        name: "stromkonto_choices",
        description: "Signable choices (contract changes) for a customer account alias.",
        method: "GET",
        path: "/stromkonto/choices",
        operationId: "stromkontoChoices",
        inputSchema: AccountQuery,
      },
      (input, client) => client.stromkontoChoices(input as { account?: string }),
      options
    ),
    tool<StromkontoLoginResult>(
      {
        name: "stromkonto_login",
        description: "Sends a mail to the given address to login and returns the registration status.",
        method: "POST",
        path: "/stromkonto/login",
        operationId: "stromkontoLogin",
        inputSchema: EmailObject,
      },
      (input, client) => client.stromkontoLogin(input as { email: string }),
      options
    ),
    tool<unknown>(
      {
        name: "stromkonto_prepare_transaction",
        description: "Prepares and enqueues a ledger transfer between two Stromkonten for signing.",
        method: "POST",
        path: "/stromkonto/prepareTransaction",
        operationId: "prepareTransaction",
        inputSchema: z
          .object({
            account: z.string().min(1).optional().describe("Stromkonto address of the sender."),
            signature: z.string().min(1).optional().describe("Signature per Stromkonto setting."),
            to: z.string().min(1).optional().describe("Stromkonto address of the receiver."),
            value: z.number().int().optional().describe("Amount to transfer (Wh or pcs)."),
            variation: Variation.optional().describe("Sub account the transfer applies to."),
          })
          .strict(),
      },
      (input, client) =>
        client.prepareTransaction(
          input as {
            account?: string;
            signature?: string;
            to?: string;
            value?: number;
            variation?: BalanceVariation;
          }
        ),
      options
    ),
    tool<unknown>(
      {
        name: "stromkonto_register",
        description: "Registers a new Stromkonto for an email address with zeroed balances.",
        method: "POST",
        path: "/stromkonto/register",
        operationId: "stromkontoRegister",
        inputSchema: z
          .object({
            email: z.string().min(1).optional().describe("Email of the new account owner."),
            first_name: z.string().min(1).optional().describe("First name."),
            last_name: z.string().min(1).optional().describe("Last name."),
            zipcode: z.string().min(1).optional().describe("Zipcode / Postleitzahl."),
          })
          .strict(),
      },
      (input, client) =>
        client.stromkontoRegister(input as { email?: string; first_name?: string; last_name?: string; zipcode?: string }),
      options
    ),
    tool<ComponentsH0>(
      {
        name: "tariff_components",
        description: "Energy tariff price components for a private household (SLP H0).",
        method: "GET",
        path: "/tariff/components",
        operationId: "tariffcomponents",
        inputSchema: z
          .object({
            zipcode: z.string().min(1).optional().describe("Zipcode of a city in Germany."),
            email: z.string().min(1).optional().describe("Email address to assign the request to."),
            kwha: z.number().int().optional().describe("Total energy in kWh per year."),
            milliseconds: z.number().int().optional().describe("Scale all results to this timeframe."),
            wh: z.number().int().optional().describe("Cost statement for a particular event."),
          })
          .strict(),
      },
      (input, client) =>
        client.tariffComponents(
          input as { zipcode?: string; email?: string; kwha?: number; milliseconds?: number; wh?: number }
        ),
      options
    ),
    tool<Tariffh0[]>(
      {
        name: "tariff_slp_h0",
        description: "Pricing data for private households with standard load profile H0.",
        method: "GET",
        path: "/tariff/slph0",
        operationId: "tariffSLPH0",
        inputSchema: z.object({ zipcode: z.string().min(1).optional().describe("Zipcode of a city in Germany.") }).strict(),
      },
      (input, client) => client.tariffSLPH0(input as { zipcode?: string }),
      options
    ),
    tool<WimStatus>(
      {
        name: "wim_status",
        description: "Status information of an existing metering change and allocation process (WiM).",
        method: "GET",
        path: "/wim/status",
        operationId: "wimstatus",
        inputSchema: z.object({ vid: z.string().min(1).optional().describe("VID key of the process.") }).strict(),
      },
      (input, client) => client.wimStatus(input as { vid?: string }),
      options
    ),
  ];
}

export const MCP_TOOLS: McpTool[] = createCorrentlyTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
