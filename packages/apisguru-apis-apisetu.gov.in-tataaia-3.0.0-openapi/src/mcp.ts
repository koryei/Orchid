import { z } from "zod";
import {
  TataaiaSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type LifeInsurancePolicyParameters,
  type PremiumReceiptParameters,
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

const CommonInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const LifeInsurancePolicyInput = z
  .object({
    ...CommonInputShape,
    FullName: z.string().min(1).describe("Full name of the policy holder."),
    UDF1: z.string().min(1).describe("Policy number, for example C000000013."),
    UDF2: z.string().min(1).describe("Insured date of birth, for example 21-11-2006."),
  })
  .strict();
export type LifeInsurancePolicyInput = z.infer<typeof LifeInsurancePolicyInput>;

export const PremiumReceiptInput = z
  .object({
    ...CommonInputShape,
    FullName: z.string().min(1).describe("Full name of the policy holder."),
    PI_POLICYNBR: z.string().min(1).describe("Policy number, for example C000000217."),
    PI_DOB: z.string().min(1).describe("Date of birth, for example 28-01-2016."),
    PI_FIN_YEAR: z
      .string()
      .min(1)
      .describe("Financial year, for example Previous Year or Current Year."),
  })
  .strict();
export type PremiumReceiptInput = z.infer<typeof PremiumReceiptInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toLifeParameters(input: LifeInsurancePolicyInput): LifeInsurancePolicyParameters {
  return { FullName: input.FullName, UDF1: input.UDF1, UDF2: input.UDF2 };
}

function toPremiumParameters(input: PremiumReceiptInput): PremiumReceiptParameters {
  return {
    FullName: input.FullName,
    PI_POLICYNBR: input.PI_POLICYNBR,
    PI_DOB: input.PI_DOB,
    PI_FIN_YEAR: input.PI_FIN_YEAR,
  };
}

export function createLifeInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<LifeInsurancePolicyInput> {
  return {
    name: "get_life_insurance_policy_certificate",
    description:
      "Verify and fetch an Insurance Policy - Life certificate from Tata AIA Life Insurance through DigiLocker.",
    method: "POST",
    path: "/licer/certificate",
    operationId: "licer",
    inputSchema: LifeInsurancePolicyInput,
    handler: async (input: LifeInsurancePolicyInput): Promise<CertificateResult> => {
      const parsed = LifeInsurancePolicyInput.parse(input);
      const client = new TataaiaSdkClient(options);
      return client.getLifeInsurancePolicyCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: toLifeParameters(parsed),
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export function createPremiumReceiptTool(options: ClientOptions = {}): McpTool<PremiumReceiptInput> {
  return {
    name: "get_premium_receipt_certificate",
    description:
      "Verify and fetch a Premium Receipt certificate from Tata AIA Life Insurance through DigiLocker.",
    method: "POST",
    path: "/prcpt/certificate",
    operationId: "prcpt",
    inputSchema: PremiumReceiptInput,
    handler: async (input: PremiumReceiptInput): Promise<CertificateResult> => {
      const parsed = PremiumReceiptInput.parse(input);
      const client = new TataaiaSdkClient(options);
      return client.getPremiumReceiptCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: toPremiumParameters(parsed),
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type TataaiaMcpTool =
  | McpTool<LifeInsurancePolicyInput>
  | McpTool<PremiumReceiptInput>;

export const MCP_TOOLS: readonly TataaiaMcpTool[] = [
  createLifeInsurancePolicyTool(),
  createPremiumReceiptTool(),
];

export function findTool(name: string): TataaiaMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
