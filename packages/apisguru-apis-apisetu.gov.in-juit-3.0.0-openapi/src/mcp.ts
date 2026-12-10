import { z } from "zod";
import {
  JuitSdkClient,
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
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  RROLL: z.string().min(1).describe("Roll number of the candidate."),
  REGNO: z.string().min(1).describe("Registration number of the candidate."),
  CNAME: z.string().min(1).describe("Candidate name as printed on the certificate."),
  YEAR: z.string().min(1).describe("Year of the certificate."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const DegreeCertificateInput = z.object(CertificateInputShape).strict();
export type DegreeCertificateInput = z.infer<typeof DegreeCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: DegreeCertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      RROLL: input.RROLL,
      REGNO: input.REGNO,
      CNAME: input.CNAME,
      YEAR: input.YEAR,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createDegreeCertificateTool(
  options: ClientOptions = {}
): McpTool<DegreeCertificateInput> {
  return {
    name: "get_degree_certificate",
    description:
      "Verify and fetch a Degree/Diploma certificate issued by Jaypee University of Information Technology through DigiLocker.",
    method: "POST",
    path: "/dgcer/certificate",
    operationId: "dgcer",
    inputSchema: DegreeCertificateInput,
    handler: async (input: DegreeCertificateInput): Promise<CertificateResult> => {
      const parsed = DegreeCertificateInput.parse(input);
      const client = new JuitSdkClient(options);
      return client.getDegreeCertificate(toRequest(parsed));
    },
  };
}

export type JuitMcpTool = McpTool<DegreeCertificateInput>;

export const MCP_TOOLS: readonly JuitMcpTool[] = [createDegreeCertificateTool()];

export function findTool(name: string): JuitMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
