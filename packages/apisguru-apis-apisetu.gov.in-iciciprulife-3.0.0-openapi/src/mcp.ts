import { z } from "zod";
import {
  IciciPrudentialLifeSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().uuid(),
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

export const LifeInsuranceCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    policynumber: z.string().min(1).describe("Life insurance policy number, for example 123456."),
    DOB: z
      .string()
      .regex(/^\d{2}-\d{2}-\d{4}$/, "DOB must be DD-MM-YYYY")
      .describe("Date of birth in DD-MM-YYYY format."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();
export type LifeInsuranceCertificateInput = z.infer<typeof LifeInsuranceCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createLifeInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<LifeInsuranceCertificateInput> {
  return {
    name: "get_life_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Life policy from ICICI Prudential Life Insurance through DigiLocker.",
    method: "POST",
    path: "/licer/certificate",
    operationId: "licer",
    inputSchema: LifeInsuranceCertificateInput,
    handler: async (input: LifeInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = LifeInsuranceCertificateInput.parse(input);
      const client = new IciciPrudentialLifeSdkClient(options);
      return client.getLifeInsuranceCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { policynumber: parsed.policynumber, DOB: parsed.DOB },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type IciciPrudentialLifeMcpTool = McpTool<LifeInsuranceCertificateInput>;

export const MCP_TOOLS: readonly IciciPrudentialLifeMcpTool[] = [
  createLifeInsuranceCertificateTool(),
];

export function findTool(name: string): IciciPrudentialLifeMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
