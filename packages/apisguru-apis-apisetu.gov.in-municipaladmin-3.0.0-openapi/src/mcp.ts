import { z } from "zod";
import {
  MunicipalAdminSdkClient,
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

export const CertificateRequestInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Certificate response format; the publisher only supports pdf."),
    DocumentNumber: z.string().min(1).describe("Document number of the municipal record."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the certificate pull."
    ),
  })
  .strict();
export type CertificateRequestInput = z.infer<typeof CertificateRequestInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function createCertificateTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  invoke: (client: MunicipalAdminSdkClient, input: CertificateRequestInput) => Promise<CertificateResult>,
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: CertificateRequestInput,
    handler: async (input: CertificateRequestInput): Promise<CertificateResult> => {
      const parsed = CertificateRequestInput.parse(input);
      const client = new MunicipalAdminSdkClient(options);
      return invoke(client, parsed);
    },
  };
}

export function createKecerTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  return createCertificateTool(
    "get_khatha_extract_certificate",
    "Verify and fetch a Khatha Extract / Certificate from the Directorate of Municipal Administration, Karnataka through DigiLocker.",
    "/kecer/certificate",
    "kecer",
    (client, input) => client.kecer(toRequest(input)),
    options
  );
}

export function createTapcnTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  return createCertificateTool(
    "get_new_tap_connection_certificate",
    "Verify and fetch a New Tap Connection certificate from the Directorate of Municipal Administration, Karnataka through DigiLocker.",
    "/tapcn/certificate",
    "tapcn",
    (client, input) => client.tapcn(toRequest(input)),
    options
  );
}

export function createTdlcsTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  return createCertificateTool(
    "get_trade_license_certificate",
    "Verify and fetch a Trade License / Certificate from the Directorate of Municipal Administration, Karnataka through DigiLocker.",
    "/tdlcs/certificate",
    "tdlcs",
    (client, input) => client.tdlcs(toRequest(input)),
    options
  );
}

export function createUgdcnTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  return createCertificateTool(
    "get_new_ugd_connection_certificate",
    "Verify and fetch a Jalanidhi New UGD Connection certificate from the Directorate of Municipal Administration, Karnataka through DigiLocker.",
    "/ugdcn/certificate",
    "ugdcn",
    (client, input) => client.ugdcn(toRequest(input)),
    options
  );
}

function toRequest(input: CertificateRequestInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { DocumentNumber: input.DocumentNumber },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export type MunicipalAdminMcpTool = McpTool<CertificateRequestInput>;

export const MCP_TOOLS: Array<MunicipalAdminMcpTool> = [
  createKecerTool(),
  createTapcnTool(),
  createTdlcsTool(),
  createUgdcnTool(),
];

export function findTool(name: string): MunicipalAdminMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
