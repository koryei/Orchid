import { z } from "zod";
import {
  ChennaiCorpClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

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

const AuthFields = {
  apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
  clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
  txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("The format of the certificate in the response."),
  consentArtifact: ConsentArtifactSchema.optional().describe(
    "Consent artifact authorising the data fetch."
  ),
};

export const BirthCertificateInput = z
  .object({
    ...AuthFields,
    certificateParameters: z
      .object({
        DATEOFBIRTH: z.string().min(1).describe("Date of birth in DD/MM/YYYY format."),
        REGNO: z.string().min(1).describe("Registration number of the birth record."),
      })
      .strict()
      .optional()
      .describe("Birth record parameters identifying the certificate."),
  })
  .strict();

export type BirthCertificateInput = z.infer<typeof BirthCertificateInput>;

export const DeathCertificateInput = z
  .object({
    ...AuthFields,
    certificateParameters: z
      .object({
        DATEOFDEATH: z.string().min(1).describe("Date of death in DD/MM/YYYY format."),
        REGNO: z.string().min(1).describe("Registration number of the death record."),
      })
      .strict()
      .optional()
      .describe("Death record parameters identifying the certificate."),
  })
  .strict();

export type DeathCertificateInput = z.infer<typeof DeathCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

export function createBirthCertificateTool(
  options: ClientOptions = {}
): McpTool<BirthCertificateInput> {
  return {
    name: "get_birth_certificate",
    description:
      "Download the Greater Chennai Corporation birth certificate (PDF) for a citizen by registration number and date of birth.",
    method: "POST",
    path: "/btcer/certificate",
    operationId: "btcer",
    inputSchema: BirthCertificateInput,
    handler: async (input: BirthCertificateInput): Promise<CertificateResponse> => {
      const parsed = BirthCertificateInput.parse(input);
      const client = new ChennaiCorpClient(options);
      return client.fetchBirthCertificate(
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

export function createDeathCertificateTool(
  options: ClientOptions = {}
): McpTool<DeathCertificateInput> {
  return {
    name: "get_death_certificate",
    description:
      "Download the Greater Chennai Corporation death certificate (PDF) for a citizen by registration number and date of death.",
    method: "POST",
    path: "/dtcer/certificate",
    operationId: "dtcer",
    inputSchema: DeathCertificateInput,
    handler: async (input: DeathCertificateInput): Promise<CertificateResponse> => {
      const parsed = DeathCertificateInput.parse(input);
      const client = new ChennaiCorpClient(options);
      return client.fetchDeathCertificate(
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

export const MCP_TOOLS: readonly [
  McpTool<BirthCertificateInput>,
  McpTool<DeathCertificateInput>,
] = [createBirthCertificateTool(), createDeathCertificateTool()];

export function findTool(name: string): McpTool<BirthCertificateInput | DeathCertificateInput> | undefined {
  for (const tool of MCP_TOOLS as ReadonlyArray<
    McpTool<BirthCertificateInput | DeathCertificateInput>
  >) {
    if (tool.name === name) return tool;
  }
  return undefined;
}
