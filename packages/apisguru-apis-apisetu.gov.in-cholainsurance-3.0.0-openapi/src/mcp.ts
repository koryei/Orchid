import { z } from "zod";
import {
  CholaInsuranceSdkClient,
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
  polno: z.string().min(1).describe("Policy number issued by the insurer."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const CarInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CarInsuranceCertificateInput = z.infer<typeof CarInsuranceCertificateInput>;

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
    certificateParameters: { polno: input.polno, DOB: input.DOB },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCarInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<CarInsuranceCertificateInput> {
  return {
    name: "get_car_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Car from Cholamandalam MS General Insurance through DigiLocker.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    inputSchema: CarInsuranceCertificateInput,
    handler: async (input: CarInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = CarInsuranceCertificateInput.parse(input);
      const client = new CholaInsuranceSdkClient(options);
      return client.getCarInsuranceCertificate(toRequest(parsed));
    },
  };
}

export function createTwoWheelerInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<TwoWheelerInsuranceCertificateInput> {
  return {
    name: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from Cholamandalam MS General Insurance through DigiLocker.",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    inputSchema: TwoWheelerInsuranceCertificateInput,
    handler: async (input: TwoWheelerInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = TwoWheelerInsuranceCertificateInput.parse(input);
      const client = new CholaInsuranceSdkClient(options);
      return client.getTwoWheelerInsuranceCertificate(toRequest(parsed));
    },
  };
}

export type CholaInsuranceMcpTool =
  | McpTool<CarInsuranceCertificateInput>
  | McpTool<TwoWheelerInsuranceCertificateInput>;

export const MCP_TOOLS: readonly CholaInsuranceMcpTool[] = [
  createCarInsuranceCertificateTool(),
  createTwoWheelerInsuranceCertificateTool(),
];

export function findTool(name: string): CholaInsuranceMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
