import { z } from "zod";
import {
  IcicilombardSdkClient,
  type CertificateKind,
  type CertificateRequest,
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
  PolicyNo: z.string().min(1).describe("Policy number, for example 3001/51962270/00/000."),
  InsuredDob: z.string().min(1).describe("Insured date of birth formatted DD/MM/YYYY."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

export const CarInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CarInsuranceCertificateInput = z.infer<typeof CarInsuranceCertificateInput>;

export const CommercialVehicleInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type CommercialVehicleInsuranceCertificateInput = z.infer<
  typeof CommercialVehicleInsuranceCertificateInput
>;

export const HealthInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type HealthInsuranceCertificateInput = z.infer<typeof HealthInsuranceCertificateInput>;

export const HomeInsuranceCertificateInput = z.object(CertificateInputShape).strict();
export type HomeInsuranceCertificateInput = z.infer<typeof HomeInsuranceCertificateInput>;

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

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

interface CertificateInput {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: "pdf";
  PolicyNo: string;
  InsuredDob: string;
  consentArtifact?: ConsentArtifact;
}

function toRequest(input: CertificateInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { PolicyNo: input.PolicyNo, InsuredDob: input.InsuredDob },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

function createCertificateTool<TSchema extends z.ZodType<CertificateInput>>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  kind: CertificateKind;
  schema: TSchema;
  options: ClientOptions;
}): McpTool<z.infer<TSchema>> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: z.infer<TSchema>): Promise<CertificateResult> => {
      const parsed = config.schema.parse(input);
      const client = new IcicilombardSdkClient(config.options);
      return client.getCertificate(config.kind, toRequest(parsed));
    },
  };
}

export function createCarInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<CarInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_car_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for a Car from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    kind: "car",
    schema: CarInsuranceCertificateInput,
    options,
  });
}

export function createCommercialVehicleInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<CommercialVehicleInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_commercial_vehicle_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/cvipc/certificate",
    operationId: "cvipc",
    kind: "commercialVehicle",
    schema: CommercialVehicleInsuranceCertificateInput,
    options,
  });
}

export function createHealthInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<HealthInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_health_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for Health cover from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/hlipc/certificate",
    operationId: "hlipc",
    kind: "health",
    schema: HealthInsuranceCertificateInput,
    options,
  });
}

export function createHomeInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<HomeInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_home_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for a Home from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/hmipc/certificate",
    operationId: "hmipc",
    kind: "home",
    schema: HomeInsuranceCertificateInput,
    options,
  });
}

export function createMiscellaneousInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<MiscellaneousInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_miscellaneous_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Miscellaneous cover from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/miipc/certificate",
    operationId: "miipc",
    kind: "miscellaneous",
    schema: MiscellaneousInsuranceCertificateInput,
    options,
  });
}

export function createTravelInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<TravelInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_travel_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for Travel from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/tripc/certificate",
    operationId: "tripc",
    kind: "travel",
    schema: TravelInsuranceCertificateInput,
    options,
  });
}

export function createTwoWheelerInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<TwoWheelerInsuranceCertificateInput> {
  return createCertificateTool({
    name: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from ICICI Lombard through DigiLocker.",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    kind: "twoWheeler",
    schema: TwoWheelerInsuranceCertificateInput,
    options,
  });
}

export type IcicilombardMcpTool =
  | McpTool<CarInsuranceCertificateInput>
  | McpTool<CommercialVehicleInsuranceCertificateInput>
  | McpTool<HealthInsuranceCertificateInput>
  | McpTool<HomeInsuranceCertificateInput>
  | McpTool<MiscellaneousInsuranceCertificateInput>
  | McpTool<TravelInsuranceCertificateInput>
  | McpTool<TwoWheelerInsuranceCertificateInput>;

export const MCP_TOOLS: readonly IcicilombardMcpTool[] = [
  createCarInsuranceCertificateTool(),
  createCommercialVehicleInsuranceCertificateTool(),
  createHealthInsuranceCertificateTool(),
  createHomeInsuranceCertificateTool(),
  createMiscellaneousInsuranceCertificateTool(),
  createTravelInsuranceCertificateTool(),
  createTwoWheelerInsuranceCertificateTool(),
];

export function findTool(name: string): IcicilombardMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
