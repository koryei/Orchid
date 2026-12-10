import { z } from "zod";
import {
  PareekshabhavankerSdkClient,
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
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  regno: z.string().min(1).describe("Register number of the candidate."),
  year: z.string().min(1).describe("Year of the examination, for example 2018, 2019 or 2020."),
  UID: z.string().min(1).describe("Aadhaar number of the candidate."),
  FullName: z.string().min(1).describe("Full name of the candidate."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const SslcSchoolLeavingCertificateInput = z.object(CertificateInputShape).strict();
export type SslcSchoolLeavingCertificateInput = z.infer<typeof SslcSchoolLeavingCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: SslcSchoolLeavingCertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      regno: input.regno,
      year: input.year,
      UID: input.UID,
      FullName: input.FullName,
      DOB: input.DOB,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createSslcSchoolLeavingCertificateTool(
  options: ClientOptions = {}
): McpTool<SslcSchoolLeavingCertificateInput> {
  return {
    name: "get_sslc_school_leaving_certificate",
    description:
      "Verify and fetch the Class X (SSLC) School Leaving Certificate issued by the Kerala State Board of Public Examinations through DigiLocker.",
    method: "POST",
    path: "/sslcr/certificate",
    operationId: "sslcr",
    inputSchema: SslcSchoolLeavingCertificateInput,
    handler: async (input: SslcSchoolLeavingCertificateInput): Promise<CertificateResult> => {
      const parsed = SslcSchoolLeavingCertificateInput.parse(input);
      const client = new PareekshabhavankerSdkClient(options);
      return client.getSslcSchoolLeavingCertificate(toRequest(parsed));
    },
  };
}

export type PareekshabhavankerMcpTool = McpTool<SslcSchoolLeavingCertificateInput>;

export const MCP_TOOLS: readonly PareekshabhavankerMcpTool[] = [
  createSslcSchoolLeavingCertificateTool(),
];

export function findTool(name: string): PareekshabhavankerMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
