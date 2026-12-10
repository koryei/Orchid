import { z } from "zod";
import {
  EpfindiaSdkClient,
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

const BaseShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const SchemeCertificateInput = z
  .object({
    ...BaseShape,
    SCNO: z.string().min(1).describe("Scheme certificate number (SC_NO)."),
    FullName: z.string().min(1).describe("Full name of the member as recorded by EPFO."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();
export type SchemeCertificateInput = z.infer<typeof SchemeCertificateInput>;

export const PensionCertificateInput = z
  .object({
    ...BaseShape,
    PPONO: z.string().min(1).describe("Pension payment order number (PPO NO)."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();
export type PensionCertificateInput = z.infer<typeof PensionCertificateInput>;

export const UanCardInput = z
  .object({
    ...BaseShape,
    UAN: z.string().min(1).describe("Universal account number (UAN NUMBER)."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();
export type UanCardInput = z.infer<typeof UanCardInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function baseRequest(input: SchemeCertificateInput | PensionCertificateInput | UanCardInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createSchemeCertificateTool(
  options: ClientOptions = {}
): McpTool<SchemeCertificateInput> {
  return {
    name: "get_scheme_certificate",
    description:
      "Verify and fetch an EPFO Scheme Certificate through DigiLocker using the scheme certificate number, full name and date of birth.",
    method: "POST",
    path: "/epfsc/certificate",
    operationId: "epfsc",
    inputSchema: SchemeCertificateInput,
    handler: async (input: SchemeCertificateInput): Promise<CertificateResult> => {
      const parsed = SchemeCertificateInput.parse(input);
      const client = new EpfindiaSdkClient(options);
      return client.getSchemeCertificate({
        ...baseRequest(parsed),
        certificateParameters: { SCNO: parsed.SCNO, FullName: parsed.FullName, DOB: parsed.DOB },
      });
    },
  };
}

export function createPensionCertificateTool(
  options: ClientOptions = {}
): McpTool<PensionCertificateInput> {
  return {
    name: "get_pension_certificate",
    description:
      "Verify and fetch an EPFO Pension Certificate through DigiLocker using the pension payment order number and date of birth.",
    method: "POST",
    path: "/pecer/certificate",
    operationId: "pecer",
    inputSchema: PensionCertificateInput,
    handler: async (input: PensionCertificateInput): Promise<CertificateResult> => {
      const parsed = PensionCertificateInput.parse(input);
      const client = new EpfindiaSdkClient(options);
      return client.getPensionCertificate({
        ...baseRequest(parsed),
        certificateParameters: { PPONO: parsed.PPONO, DOB: parsed.DOB },
      });
    },
  };
}

export function createUanCardTool(options: ClientOptions = {}): McpTool<UanCardInput> {
  return {
    name: "get_uan_card",
    description:
      "Verify and fetch an EPFO UAN Card through DigiLocker using the universal account number and date of birth.",
    method: "POST",
    path: "/uncrd/certificate",
    operationId: "uncrd",
    inputSchema: UanCardInput,
    handler: async (input: UanCardInput): Promise<CertificateResult> => {
      const parsed = UanCardInput.parse(input);
      const client = new EpfindiaSdkClient(options);
      return client.getUanCard({
        ...baseRequest(parsed),
        certificateParameters: { UAN: parsed.UAN, DOB: parsed.DOB },
      });
    },
  };
}

export type EpfindiaMcpTool =
  | McpTool<SchemeCertificateInput>
  | McpTool<PensionCertificateInput>
  | McpTool<UanCardInput>;

export const MCP_TOOLS: readonly EpfindiaMcpTool[] = [
  createSchemeCertificateTool(),
  createPensionCertificateTool(),
  createUanCardTool(),
];

export function findTool(name: string): EpfindiaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
