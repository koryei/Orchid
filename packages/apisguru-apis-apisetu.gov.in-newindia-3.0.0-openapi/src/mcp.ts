import { z } from "zod";
import {
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
  NewIndiaSdkClient,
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

export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    UDF1: z.string().min(1).describe("Policy Number."),
    UDF2: z.string().min(1).describe("Customer Id."),
    UDF3: z.string().min(1).describe("Policy Start Date in DD/MM/YYYY format."),
    FullName: z.string().min(1).describe("Full name of the policy holder."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function toRequest(input: CertificateInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      UDF1: input.UDF1,
      UDF2: input.UDF2,
      UDF3: input.UDF3,
      FullName: input.FullName,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

type CertificateCaller = (
  client: NewIndiaSdkClient,
  params: CertificateRequest
) => Promise<CertificateResult>;

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly call: CertificateCaller;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "get_car_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Car from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    call: (client, params) => client.getCarInsuranceCertificate(params),
  },
  {
    name: "get_commercial_vehicle_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/cvipc/certificate",
    operationId: "cvipc",
    call: (client, params) => client.getCommercialVehicleInsuranceCertificate(params),
  },
  {
    name: "get_engineering_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Engineering cover from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/egipc/certificate",
    operationId: "egipc",
    call: (client, params) => client.getEngineeringInsuranceCertificate(params),
  },
  {
    name: "get_health_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Health cover from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/hlipc/certificate",
    operationId: "hlipc",
    call: (client, params) => client.getHealthInsuranceCertificate(params),
  },
  {
    name: "get_miscellaneous_insurance_certificate",
    description:
      "Verify and fetch a Miscellaneous Insurance Policy certificate from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/miipc/certificate",
    operationId: "miipc",
    call: (client, params) => client.getMiscellaneousInsuranceCertificate(params),
  },
  {
    name: "get_travel_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Travel cover from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/tripc/certificate",
    operationId: "tripc",
    call: (client, params) => client.getTravelInsuranceCertificate(params),
  },
  {
    name: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from New India Assurance through DigiLocker.",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    call: (client, params) => client.getTwoWheelerInsuranceCertificate(params),
  },
];

export function createNewIndiaMcpTools(
  options: ClientOptions = {}
): readonly McpTool<CertificateInput>[] {
  return TOOL_DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      return definition.call(new NewIndiaSdkClient(options), toRequest(parsed));
    },
  }));
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = createNewIndiaMcpTools();

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
