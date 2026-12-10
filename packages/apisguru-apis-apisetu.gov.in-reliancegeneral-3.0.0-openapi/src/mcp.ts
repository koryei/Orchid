import { z } from "zod";
import {
  RelianceGeneralSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  type OperationId,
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
  PolicyType: z
    .string()
    .min(1)
    .describe('Policy type, for example "Policy Copy" or "Endorsement Copy".'),
  PolicyNo: z.string().min(1).describe("Policy number."),
  FullName: z.string().min(1).describe("Full name of the policy holder."),
  DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  GENDER: z.string().min(1).describe("Gender - M for male, F for female and O for other."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const CarInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CarInsuranceCertificateInput = z.infer<typeof CarInsuranceCertificateInput>;

export const CommercialVehicleInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CommercialVehicleInsuranceCertificateInput = z.infer<
  typeof CommercialVehicleInsuranceCertificateInput
>;

export const HealthInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type HealthInsuranceCertificateInput = z.infer<typeof HealthInsuranceCertificateInput>;

export const MiscellaneousInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type MiscellaneousInsuranceCertificateInput = z.infer<
  typeof MiscellaneousInsuranceCertificateInput
>;

export const TravelInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type TravelInsuranceCertificateInput = z.infer<typeof TravelInsuranceCertificateInput>;

export const TwoWheelerInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type TwoWheelerInsuranceCertificateInput = z.infer<
  typeof TwoWheelerInsuranceCertificateInput
>;

export type CertificateInput = CarInsuranceCertificateInput;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResult>;
}

export interface ToolDefinition {
  readonly operation: OperationId;
  readonly name: string;
  readonly description: string;
  readonly path: string;
}

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      PolicyType: input.PolicyType,
      PolicyNo: input.PolicyNo,
      FullName: input.FullName,
      DOB: input.DOB,
      GENDER: input.GENDER,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    operation: "cripc",
    name: "get_car_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Car from Reliance General Insurance through DigiLocker.",
    path: "/cripc/certificate",
  },
  {
    operation: "cvipc",
    name: "get_commercial_vehicle_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle from Reliance General Insurance through DigiLocker.",
    path: "/cvipc/certificate",
  },
  {
    operation: "hlipc",
    name: "get_health_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Health cover from Reliance General Insurance through DigiLocker.",
    path: "/hlipc/certificate",
  },
  {
    operation: "miipc",
    name: "get_miscellaneous_insurance_certificate",
    description:
      "Verify and fetch a Miscellaneous Insurance Policy certificate from Reliance General Insurance through DigiLocker.",
    path: "/miipc/certificate",
  },
  {
    operation: "tripc",
    name: "get_travel_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Travel from Reliance General Insurance through DigiLocker.",
    path: "/tripc/certificate",
  },
  {
    operation: "twipc",
    name: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from Reliance General Insurance through DigiLocker.",
    path: "/twipc/certificate",
  },
];

function invoke(
  client: RelianceGeneralSdkClient,
  operation: OperationId,
  input: CertificateInput
): Promise<CertificateResult> {
  const request = toRequest(input);
  switch (operation) {
    case "cripc":
      return client.getCarInsuranceCertificate(request);
    case "cvipc":
      return client.getCommercialVehicleInsuranceCertificate(request);
    case "hlipc":
      return client.getHealthInsuranceCertificate(request);
    case "miipc":
      return client.getMiscellaneousInsuranceCertificate(request);
    case "tripc":
      return client.getTravelInsuranceCertificate(request);
    case "twipc":
      return client.getTwoWheelerInsuranceCertificate(request);
  }
}

export function createTool(definition: ToolDefinition, options: ClientOptions = {}): McpTool {
  const client = new RelianceGeneralSdkClient(options);
  return {
    name: definition.name,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operation,
    inputSchema: CarInsuranceCertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CarInsuranceCertificateInput.parse(input);
      return invoke(client, definition.operation, parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = TOOL_DEFINITIONS.map((definition) =>
  createTool(definition)
);

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
