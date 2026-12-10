import { z } from "zod";
import {
  ENLISTMENT_CERTIFICATE_PATH,
  ID_CARD_PATH,
  PhedHaryanaSdkClient,
  SANCTION_CERTIFICATE_PATH,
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

const authFields = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const EnlistmentCertificateInput = z
  .object({
    ...authFields,
    _unique_code: z.string().min(1).describe("Unique code identifying the enlistment certificate."),
  })
  .strict();
export type EnlistmentCertificateInput = z.infer<typeof EnlistmentCertificateInput>;

export const IdCardInput = z
  .object({
    ...authFields,
    _uniqueid: z.string().min(1).describe("Unique id identifying the ID card holder."),
  })
  .strict();
export type IdCardInput = z.infer<typeof IdCardInput>;

export const SanctionCertificateInput = z
  .object({
    ...authFields,
    _name: z.string().min(1).describe("Name of the certificate holder."),
    consumer_id: z.string().min(1).describe("Consumer id of the water/sewerage connection."),
  })
  .strict();
export type SanctionCertificateInput = z.infer<typeof SanctionCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function auth<T extends { apiKey: string; clientId: string; txnId: string; consentArtifact?: ConsentArtifact }>(
  input: T
) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: "pdf" as const,
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createEnlistmentCertificateTool(
  options: ClientOptions = {}
): McpTool<EnlistmentCertificateInput> {
  return {
    name: "get_enlistment_certificate",
    description:
      "Verify and fetch an Enlistment Certificate issued by the Public Health Engineering Department, Haryana through DigiLocker.",
    method: "POST",
    path: ENLISTMENT_CERTIFICATE_PATH,
    operationId: "etcer",
    inputSchema: EnlistmentCertificateInput,
    handler: async (input: EnlistmentCertificateInput): Promise<CertificateResult> => {
      const parsed = EnlistmentCertificateInput.parse(input);
      return new PhedHaryanaSdkClient(options).getEnlistmentCertificate({
        ...auth(parsed),
        certificateParameters: { _unique_code: parsed._unique_code },
      });
    },
  };
}

export function createIdCardTool(options: ClientOptions = {}): McpTool<IdCardInput> {
  return {
    name: "get_id_card",
    description:
      "Verify and fetch an ID Card issued by the Public Health Engineering Department, Haryana through DigiLocker.",
    method: "POST",
    path: ID_CARD_PATH,
    operationId: "govid",
    inputSchema: IdCardInput,
    handler: async (input: IdCardInput): Promise<CertificateResult> => {
      const parsed = IdCardInput.parse(input);
      return new PhedHaryanaSdkClient(options).getIdCard({
        ...auth(parsed),
        certificateParameters: { _uniqueid: parsed._uniqueid },
      });
    },
  };
}

export function createSanctionCertificateTool(
  options: ClientOptions = {}
): McpTool<SanctionCertificateInput> {
  return {
    name: "get_sanction_certificate",
    description:
      "Verify and fetch a Sanction Letter / Certificate issued by the Public Health Engineering Department, Haryana through DigiLocker.",
    method: "POST",
    path: SANCTION_CERTIFICATE_PATH,
    operationId: "sicer",
    inputSchema: SanctionCertificateInput,
    handler: async (input: SanctionCertificateInput): Promise<CertificateResult> => {
      const parsed = SanctionCertificateInput.parse(input);
      return new PhedHaryanaSdkClient(options).getSanctionCertificate({
        ...auth(parsed),
        certificateParameters: { _name: parsed._name, consumer_id: parsed.consumer_id },
      });
    },
  };
}

export type PhedHaryanaMcpTool =
  | McpTool<EnlistmentCertificateInput>
  | McpTool<IdCardInput>
  | McpTool<SanctionCertificateInput>;

export interface AnyMcpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<CertificateResult>;
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createEnlistmentCertificateTool() as AnyMcpTool,
  createIdCardTool() as AnyMcpTool,
  createSanctionCertificateTool() as AnyMcpTool,
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
