import { z } from "zod";
import {
  EdistrictHpSdkClient,
  OPERATIONS,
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
  UDF1: z
    .string()
    .min(1)
    .describe("Application number issued by eDistrict Himachal Pradesh, for example I991C0L16978."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const CertificateInput = z.object(CertificateInputShape).strict();
export type CertificateInput = z.infer<typeof CertificateInput>;

function makeCertificateInputSchema(summary: string): z.ZodType<CertificateInput> {
  return z.object(CertificateInputShape).strict().describe(summary);
}

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { UDF1: input.UDF1 },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCertificateTool(
  operationId: string,
  summary: string,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  const inputSchema = makeCertificateInputSchema(summary);
  return {
    name: `${operationId}_certificate`,
    description: `${summary} Issued by eDistrict Himachal Pradesh and fetched through DigiLocker.`,
    method: "POST",
    path: `/${operationId}/certificate`,
    operationId,
    inputSchema,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = inputSchema.parse(input);
      const client = new EdistrictHpSdkClient(options);
      return client.certificate(operationId, toRequest(parsed));
    },
  };
}

export type EdistrictHpMcpTool = McpTool<CertificateInput>;

export const MCP_TOOLS: readonly EdistrictHpMcpTool[] = OPERATIONS.map(([operationId, summary]) =>
  createCertificateTool(operationId, summary)
);

export function findTool(name: string): EdistrictHpMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
