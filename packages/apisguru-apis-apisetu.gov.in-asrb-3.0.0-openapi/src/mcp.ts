import { z } from "zod";
import { AsrbClient, type CertificateResponse, type ClientOptions } from "./client.js";

const MeritCertificateParametersSchema = z
  .object({
    RROLL: z.string().min(1).describe("Roll No."),
    CERT_TYPE: z
      .string()
      .min(1)
      .describe("Type of certificate, for example NET-I_2018, NET-II_2018 or NET_2019."),
    FullName: z.string().min(1).describe("Full name of the candidate."),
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

export const MeritCertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: MeritCertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the merit certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type MeritCertificateInput = z.infer<typeof MeritCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createMeritCertificateTool(
  options: ClientOptions = {}
): McpTool<MeritCertificateInput> {
  return {
    name: "get_merit_certificate",
    description:
      "Fetch the ASRB merit certificate (PDF) for a National Eligibility Test candidate using their roll number, certificate type and full name.",
    method: "POST",
    path: "/mrcer/certificate",
    operationId: "mrcer",
    inputSchema: MeritCertificateInput,
    handler: async (input: MeritCertificateInput): Promise<CertificateResponse> => {
      const parsed = MeritCertificateInput.parse(input);
      const client = new AsrbClient(options);
      return client.fetchMeritCertificate(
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

export const MCP_TOOLS: readonly McpTool<MeritCertificateInput>[] = [
  createMeritCertificateTool(),
];

export function findTool(name: string): McpTool<MeritCertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
