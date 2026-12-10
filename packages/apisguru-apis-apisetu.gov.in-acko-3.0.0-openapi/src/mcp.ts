import { z } from "zod";
import {
  AckoSdkClient,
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
  policyno: z.string().min(1).describe("Policy number, for example DXXXXXXXXXXXXX/XX."),
  phoneno: z.string().min(1).describe("10 digit phone number without any prefix."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const CarInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CarInsuranceCertificateInput = z.infer<typeof CarInsuranceCertificateInput>;

export const HealthInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type HealthInsuranceCertificateInput = z.infer<typeof HealthInsuranceCertificateInput>;

export const TwoWheelerInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type TwoWheelerInsuranceCertificateInput = z.infer<typeof TwoWheelerInsuranceCertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: CarInsuranceCertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { policyno: input.policyno, phoneno: input.phoneno },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCarInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<CarInsuranceCertificateInput> {
  return {
    name: "get_car_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Car from Acko General Insurance through DigiLocker.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    inputSchema: CarInsuranceCertificateInput,
    handler: async (input: CarInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = CarInsuranceCertificateInput.parse(input);
      const client = new AckoSdkClient(options);
      return client.getCarInsuranceCertificate(toRequest(parsed));
    },
  };
}

export function createHealthInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<HealthInsuranceCertificateInput> {
  return {
    name: "get_health_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Health cover from Acko General Insurance through DigiLocker.",
    method: "POST",
    path: "/hlipc/certificate",
    operationId: "hlipc",
    inputSchema: HealthInsuranceCertificateInput,
    handler: async (input: HealthInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = HealthInsuranceCertificateInput.parse(input);
      const client = new AckoSdkClient(options);
      return client.getHealthInsuranceCertificate(toRequest(parsed));
    },
  };
}

export function createTwoWheelerInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<TwoWheelerInsuranceCertificateInput> {
  return {
    name: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from Acko General Insurance through DigiLocker.",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    inputSchema: TwoWheelerInsuranceCertificateInput,
    handler: async (input: TwoWheelerInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = TwoWheelerInsuranceCertificateInput.parse(input);
      const client = new AckoSdkClient(options);
      return client.getTwoWheelerInsuranceCertificate(toRequest(parsed));
    },
  };
}

export type AckoMcpTool =
  | McpTool<CarInsuranceCertificateInput>
  | McpTool<HealthInsuranceCertificateInput>
  | McpTool<TwoWheelerInsuranceCertificateInput>;

export const MCP_TOOLS: readonly AckoMcpTool[] = [
  createCarInsuranceCertificateTool(),
  createHealthInsuranceCertificateTool(),
  createTwoWheelerInsuranceCertificateTool(),
];

export function findTool(name: string): AckoMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
