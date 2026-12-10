import { z } from "zod";
import {
  GadbihSdkClient,
  type CertificateRequest,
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

const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    RefNo: z.string().min(1).describe("Application reference number, for example EWSXX/2019/XXXXX."),
    TokenNo: z.string().min(1).describe("Token number issued with the application, for example D5251412."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResult>;
}

export const CasteCertificateInput = CertificateInput;
export const EwsCertificateInput = CertificateInput;
export const IncomeCertificateInput = CertificateInput;
export const ResidenceCertificateInput = CertificateInput;

function toRequest(input: CertificateInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { RefNo: input.RefNo, TokenNo: input.TokenNo },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

type CertificateOperation =
  | "getCasteCertificate"
  | "getEwsCertificate"
  | "getIncomeCertificate"
  | "getResidenceCertificate";

function createTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  operation: CertificateOperation,
  options: ClientOptions
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new GadbihSdkClient(options);
      return client[operation](toRequest(parsed));
    },
  };
}

export function createCasteCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_caste_certificate",
    "Verify and fetch a Caste Certificate from the General Administration Department, Bihar through DigiLocker.",
    "/ctcer/certificate",
    "ctcer",
    "getCasteCertificate",
    options
  );
}

export function createEwsCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_ews_certificate",
    "Verify and fetch an Economically Weaker Section Certificate from the General Administration Department, Bihar through DigiLocker.",
    "/ewcer/certificate",
    "ewcer",
    "getEwsCertificate",
    options
  );
}

export function createIncomeCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_income_certificate",
    "Verify and fetch an Income Certificate from the General Administration Department, Bihar through DigiLocker.",
    "/incer/certificate",
    "incer",
    "getIncomeCertificate",
    options
  );
}

export function createResidenceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_residence_certificate",
    "Verify and fetch a Residence Certificate from the General Administration Department, Bihar through DigiLocker.",
    "/rscer/certificate",
    "rscer",
    "getResidenceCertificate",
    options
  );
}

export const MCP_TOOLS: readonly McpTool[] = [
  createCasteCertificateTool(),
  createEwsCertificateTool(),
  createIncomeCertificateTool(),
  createResidenceCertificateTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
