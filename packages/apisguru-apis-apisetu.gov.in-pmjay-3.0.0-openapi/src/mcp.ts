import { z } from "zod";
import {
  PmjaySdkClient,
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

export const PmjayCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    UDF1: z.string().min(1).describe("PMJAY ID of the beneficiary, for example PMJAY0000."),
    UDF2: z.string().min(1).describe("State name of the beneficiary."),
    FullName: z.string().min(1).describe("Full name of the beneficiary."),
    DOB: z
      .string()
      .regex(/^\d{2}-\d{2}-\d{4}$/, "DOB must use DD-MM-YYYY format")
      .describe("Date of birth in DD-MM-YYYY format."),
    consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
  })
  .strict();
export type PmjayCertificateInput = z.infer<typeof PmjayCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createPmjayCertificateTool(options: ClientOptions = {}): McpTool<PmjayCertificateInput> {
  return {
    name: "get_pmjay_certificate",
    description:
      "Verify Pradhan Mantri Jan Arogya Yojana (PM-JAY) beneficiary details and fetch the e-card certificate from the National Health Authority through DigiLocker.",
    method: "POST",
    path: "/pmjay/certificate",
    operationId: "pmjay",
    inputSchema: PmjayCertificateInput,
    handler: async (input: PmjayCertificateInput): Promise<CertificateResult> => {
      const parsed = PmjayCertificateInput.parse(input);
      const client = new PmjaySdkClient(options);
      return client.getPmjayCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          UDF1: parsed.UDF1,
          UDF2: parsed.UDF2,
          FullName: parsed.FullName,
          DOB: parsed.DOB,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type PmjayMcpTool = McpTool<PmjayCertificateInput>;

export const MCP_TOOLS: readonly PmjayMcpTool[] = [createPmjayCertificateTool()];

export function findTool(name: string): PmjayMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
