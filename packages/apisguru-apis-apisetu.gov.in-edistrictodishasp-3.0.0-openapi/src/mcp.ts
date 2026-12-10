import { z } from "zod";
import {
  EDistrictOdishaSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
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

const CertificateInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; only pdf is supported."),
  RefNo: z.string().min(1).describe("Reference number, for example E-RES/2019/12345."),
  TokenNo: z.string().min(1).describe("Token number, for example 0B9AB69C."),
  UID: z.string().min(1).describe("Aadhaar number of the applicant."),
  FullName: z.string().min(1).describe("Full name of the applicant."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const EBCGeneralCasteInput = z.object(CertificateInputShape).strict();
export type EBCGeneralCasteInput = z.infer<typeof EBCGeneralCasteInput>;

export const EWSInput = z.object(CertificateInputShape).strict();
export type EWSInput = z.infer<typeof EWSInput>;

export const IncomeInput = z.object(CertificateInputShape).strict();
export type IncomeInput = z.infer<typeof IncomeInput>;

export const LegalHeirInput = z.object(CertificateInputShape).strict();
export type LegalHeirInput = z.infer<typeof LegalHeirInput>;

export const OBCInput = z.object(CertificateInputShape).strict();
export type OBCInput = z.infer<typeof OBCInput>;

export const ResidenceInput = z.object(CertificateInputShape).strict();
export type ResidenceInput = z.infer<typeof ResidenceInput>;

export const SCSTInput = z.object(CertificateInputShape).strict();
export type SCSTInput = z.infer<typeof SCSTInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

type CertificateInput = z.infer<z.ZodObject<typeof CertificateInputShape>>;

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      RefNo: input.RefNo,
      TokenNo: input.TokenNo,
      UID: input.UID,
      FullName: input.FullName,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createEBCGeneralCasteTool(
  options: ClientOptions = {}
): McpTool<EBCGeneralCasteInput> {
  return {
    name: "get_ebc_general_caste_certificate",
    description:
      "Verify and fetch an Economically Backward In General Caste Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/egcer/certificate",
    operationId: "egcer",
    inputSchema: EBCGeneralCasteInput,
    handler: async (input: EBCGeneralCasteInput): Promise<CertificateResult> => {
      const parsed = EBCGeneralCasteInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getEBCGeneralCasteCertificate(toRequest(parsed));
    },
  };
}

export function createEWSTool(options: ClientOptions = {}): McpTool<EWSInput> {
  return {
    name: "get_ews_certificate",
    description:
      "Verify and fetch an Economically Weaker Section Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/ewcer/certificate",
    operationId: "ewcer",
    inputSchema: EWSInput,
    handler: async (input: EWSInput): Promise<CertificateResult> => {
      const parsed = EWSInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getEWSCertificate(toRequest(parsed));
    },
  };
}

export function createIncomeTool(options: ClientOptions = {}): McpTool<IncomeInput> {
  return {
    name: "get_income_certificate",
    description: "Verify and fetch an Income Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/incer/certificate",
    operationId: "incer",
    inputSchema: IncomeInput,
    handler: async (input: IncomeInput): Promise<CertificateResult> => {
      const parsed = IncomeInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getIncomeCertificate(toRequest(parsed));
    },
  };
}

export function createLegalHeirTool(options: ClientOptions = {}): McpTool<LegalHeirInput> {
  return {
    name: "get_legal_heir_certificate",
    description:
      "Verify and fetch a Legal Heir Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/lhcer/certificate",
    operationId: "lhcer",
    inputSchema: LegalHeirInput,
    handler: async (input: LegalHeirInput): Promise<CertificateResult> => {
      const parsed = LegalHeirInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getLegalHeirCertificate(toRequest(parsed));
    },
  };
}

export function createOBCTool(options: ClientOptions = {}): McpTool<OBCInput> {
  return {
    name: "get_obc_certificate",
    description: "Verify and fetch an OBC Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/obcer/certificate",
    operationId: "obcer",
    inputSchema: OBCInput,
    handler: async (input: OBCInput): Promise<CertificateResult> => {
      const parsed = OBCInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getOBCCertificate(toRequest(parsed));
    },
  };
}

export function createResidenceTool(options: ClientOptions = {}): McpTool<ResidenceInput> {
  return {
    name: "get_residence_certificate",
    description:
      "Verify and fetch a Residence Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/rscer/certificate",
    operationId: "rscer",
    inputSchema: ResidenceInput,
    handler: async (input: ResidenceInput): Promise<CertificateResult> => {
      const parsed = ResidenceInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getResidenceCertificate(toRequest(parsed));
    },
  };
}

export function createSCSTTool(options: ClientOptions = {}): McpTool<SCSTInput> {
  return {
    name: "get_sc_st_certificate",
    description: "Verify and fetch an SC/ST Certificate from eDistrict Odisha through DigiLocker.",
    method: "POST",
    path: "/shcer/certificate",
    operationId: "shcer",
    inputSchema: SCSTInput,
    handler: async (input: SCSTInput): Promise<CertificateResult> => {
      const parsed = SCSTInput.parse(input);
      return new EDistrictOdishaSdkClient(options).getSCSTCertificate(toRequest(parsed));
    },
  };
}

export type EDistrictOdishaMcpTool =
  | McpTool<EBCGeneralCasteInput>
  | McpTool<EWSInput>
  | McpTool<IncomeInput>
  | McpTool<LegalHeirInput>
  | McpTool<OBCInput>
  | McpTool<ResidenceInput>
  | McpTool<SCSTInput>;

export const MCP_TOOLS: readonly EDistrictOdishaMcpTool[] = [
  createEBCGeneralCasteTool(),
  createEWSTool(),
  createIncomeTool(),
  createLegalHeirTool(),
  createOBCTool(),
  createResidenceTool(),
  createSCSTTool(),
];

export function findTool(name: string): EDistrictOdishaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
