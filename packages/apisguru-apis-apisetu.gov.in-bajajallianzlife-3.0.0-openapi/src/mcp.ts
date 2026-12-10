import { z } from "zod";
import {
  BajajAllianzLifeClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    PolicyNumber: z
      .string()
      .min(1)
      .describe("10 digit policy number, e.g. 0355555111."),
    FullName: z.string().min(1).describe("Full name of the policy holder."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();

const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("Consent timestamp in UTC ISO-8601 format."),
        dataConsumer: z.object({ id: z.string().min(1) }).strict(),
        dataProvider: z.object({ id: z.string().min(1) }).strict(),
        purpose: z.object({ description: z.string().min(1) }).strict(),
        user: z
          .object({
            idType: z.string().min(1),
            idNumber: z.string().min(1),
            mobile: z.string().min(1),
            email: z.string().min(1),
          })
          .strict(),
        data: z.object({ id: z.string().min(1) }).strict(),
        permission: z
          .object({
            access: z.string().min(1),
            dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
            frequency: z
              .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export const LifeInsurancePolicyInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Policy holder parameters identifying the insurance policy document."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type LifeInsurancePolicyInput = z.infer<typeof LifeInsurancePolicyInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createLifeInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<LifeInsurancePolicyInput> {
  return {
    name: "get_life_insurance_policy_certificate",
    description:
      "Fetch the Bajaj Allianz Life Insurance policy document (PDF) for a policy holder using their policy number, full name and date of birth.",
    method: "POST",
    path: "/licer/certificate",
    operationId: "licer",
    inputSchema: LifeInsurancePolicyInput,
    handler: async (input: LifeInsurancePolicyInput): Promise<CertificateResponse> => {
      const parsed = LifeInsurancePolicyInput.parse(input);
      const client = new BajajAllianzLifeClient(options);
      return client.fetchCertificate(
        {
          txnId: parsed.txnId,
          format: parsed.format,
          certificateParameters: parsed.certificateParameters,
          consentArtifact: parsed.consentArtifact,
        },
        { apiKey: parsed.apiKey, clientId: parsed.clientId }
      );
    },
  };
}

export const MCP_TOOLS: readonly McpTool<LifeInsurancePolicyInput>[] = [
  createLifeInsurancePolicyTool(),
];

export function findTool(name: string): McpTool<LifeInsurancePolicyInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
