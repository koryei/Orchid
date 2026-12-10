import { z } from "zod";
import {
  RevenueOdishaSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type RecordsOfRightsRequest,
  type RegisteredDeedRequest,
  type RevenueOperationId,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().min(1),
    timestamp: z.string().min(1),
    dataConsumer: z.object({ id: z.string().min(1) }),
    dataProvider: z.object({ id: z.string().min(1) }),
    purpose: z.object({ description: z.string().min(1) }),
    user: z.object({
      idType: z.string().min(1),
      idNumber: z.string().min(1),
      mobile: z.string().min(1),
      email: z.string().min(1),
    }),
    data: z.object({ id: z.string().min(1) }),
    permission: z.object({
      access: z.string().min(1),
      dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }),
      frequency: z.object({ unit: z.string().min(1), value: z.number(), repeats: z.number() }),
    }),
  }),
  signature: z.object({ signature: z.string() }),
});

const CommonInput = z.object({
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
});

export const RegisteredDeedInput = CommonInput.extend({
  REGDNO: z.string().min(1).describe("Registration number, for example 110818XXXX9."),
  UID: z.string().min(1).describe("Aadhaar number of the applicant."),
  FullName: z.string().min(1).describe("Full name of the applicant."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
}).strict();

export const RecordsOfRightsInput = CommonInput.extend({
  level1: z.string().min(1).describe("District name."),
  level2: z.string().min(1).describe("Tahasil name."),
  level3: z.string().min(1).describe("Village name."),
  khatano: z.string().min(1).describe("Khata number."),
}).strict();

export type RegisteredDeedInputData = z.infer<typeof RegisteredDeedInput>;
export type RecordsOfRightsInputData = z.infer<typeof RecordsOfRightsInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: RevenueOperationId;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRegisteredDeedRequest(input: RegisteredDeedInputData): RegisteredDeedRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      REGDNO: input.REGDNO,
      UID: input.UID,
      FullName: input.FullName,
      DOB: input.DOB,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

function toRecordsOfRightsRequest(input: RecordsOfRightsInputData): RecordsOfRightsRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      level1: input.level1,
      level2: input.level2,
      level3: input.level3,
      khatano: input.khatano,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export const registeredDeedTool: McpTool<RegisteredDeedInputData> = {
  name: "verify_registered_deed_copy",
  description:
    "Fetch a Copy of Registered Deed (Sale, Gift) of year 2010 onward from the Revenue Department, Odisha.",
  method: "POST",
  path: "/rdcer/certificate",
  operationId: "rdcer",
  inputSchema: RegisteredDeedInput,
  handler: async (input: RegisteredDeedInputData): Promise<CertificateResult> => {
    const parsed = RegisteredDeedInput.parse(input);
    const client = new RevenueOdishaSdkClient();
    return client.getRegisteredDeedCopy(toRegisteredDeedRequest(parsed));
  },
};

export const recordsOfRightsTool: McpTool<RecordsOfRightsInputData> = {
  name: "verify_records_of_rights",
  description: "Fetch a Copy of Record of Rights (RoR) from the Revenue Department, Odisha.",
  method: "POST",
  path: "/ror1b/certificate",
  operationId: "ror1b",
  inputSchema: RecordsOfRightsInput,
  handler: async (input: RecordsOfRightsInputData): Promise<CertificateResult> => {
    const parsed = RecordsOfRightsInput.parse(input);
    const client = new RevenueOdishaSdkClient();
    return client.getRecordsOfRights(toRecordsOfRightsRequest(parsed));
  },
};

export type RevenueMcpTool = McpTool<RegisteredDeedInputData> | McpTool<RecordsOfRightsInputData>;

export const MCP_TOOLS: readonly RevenueMcpTool[] = [registeredDeedTool, recordsOfRightsTool];

export function findTool(name: string): RevenueMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export function createRegisteredDeedTool(
  options: ClientOptions = {}
): McpTool<RegisteredDeedInputData> {
  return {
    ...registeredDeedTool,
    handler: async (input: RegisteredDeedInputData): Promise<CertificateResult> => {
      const parsed = RegisteredDeedInput.parse(input);
      const client = new RevenueOdishaSdkClient(options);
      return client.getRegisteredDeedCopy(toRegisteredDeedRequest(parsed));
    },
  };
}

export function createRecordsOfRightsTool(
  options: ClientOptions = {}
): McpTool<RecordsOfRightsInputData> {
  return {
    ...recordsOfRightsTool,
    handler: async (input: RecordsOfRightsInputData): Promise<CertificateResult> => {
      const parsed = RecordsOfRightsInput.parse(input);
      const client = new RevenueOdishaSdkClient(options);
      return client.getRecordsOfRights(toRecordsOfRightsRequest(parsed));
    },
  };
}
