import { z } from "zod";
import {
  BhartiAxaClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    PolicyNumber: z.string().min(1).describe("Insurance policy number."),
    FullName: z.string().min(1).describe("Full name of the policy holder."),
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

export const CertificateRequestInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Policy parameters identifying the insurance certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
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
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

type CertificateMethod = (
  client: BhartiAxaClient,
  params: {
    txnId: string;
    format: "pdf";
    certificateParameters?: z.infer<typeof CertificateParametersSchema>;
    consentArtifact?: z.infer<typeof ConsentArtifactSchema>;
  },
  auth: { apiKey: string; clientId: string }
) => Promise<CertificateResponse>;

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly call: CertificateMethod;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "get_car_insurance_policy",
    description:
      "Verify and fetch the Bharti AXA car insurance policy certificate (PDF) for a policy number and holder name.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    call: (client, params, auth) => client.fetchCarInsurancePolicy(params, auth),
  },
  {
    name: "get_commercial_vehicle_insurance_policy",
    description:
      "Verify and fetch the Bharti AXA commercial vehicle insurance policy certificate (PDF).",
    method: "POST",
    path: "/cvipc/certificate",
    operationId: "cvipc",
    call: (client, params, auth) => client.fetchCommercialVehicleInsurancePolicy(params, auth),
  },
  {
    name: "get_health_insurance_policy",
    description:
      "Verify and fetch the Bharti AXA health insurance policy certificate (PDF).",
    method: "POST",
    path: "/hlipc/certificate",
    operationId: "hlipc",
    call: (client, params, auth) => client.fetchHealthInsurancePolicy(params, auth),
  },
  {
    name: "get_travel_insurance_policy",
    description:
      "Verify and fetch the Bharti AXA travel insurance policy certificate (PDF).",
    method: "POST",
    path: "/tripc/certificate",
    operationId: "tripc",
    call: (client, params, auth) => client.fetchTravelInsurancePolicy(params, auth),
  },
  {
    name: "get_two_wheeler_insurance_policy",
    description:
      "Verify and fetch the Bharti AXA two wheeler insurance policy certificate (PDF).",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    call: (client, params, auth) => client.fetchTwoWheelerInsurancePolicy(params, auth),
  },
];

function createTool(spec: ToolSpec, options: ClientOptions = {}): McpTool<CertificateRequestInput> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: CertificateRequestInput,
    handler: async (input: CertificateRequestInput): Promise<CertificateResponse> => {
      const parsed = CertificateRequestInput.parse(input);
      const client = new BhartiAxaClient(options);
      return spec.call(
        client,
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

export function createCarInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  const spec = TOOL_SPECS[0];
  if (!spec) {
    throw new Error("Car insurance tool spec missing");
  }
  return createTool(spec, options);
}

export function createCommercialVehicleInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  const spec = TOOL_SPECS[1];
  if (!spec) {
    throw new Error("Commercial vehicle insurance tool spec missing");
  }
  return createTool(spec, options);
}

export function createHealthInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  const spec = TOOL_SPECS[2];
  if (!spec) {
    throw new Error("Health insurance tool spec missing");
  }
  return createTool(spec, options);
}

export function createTravelInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  const spec = TOOL_SPECS[3];
  if (!spec) {
    throw new Error("Travel insurance tool spec missing");
  }
  return createTool(spec, options);
}

export function createTwoWheelerInsurancePolicyTool(
  options: ClientOptions = {}
): McpTool<CertificateRequestInput> {
  const spec = TOOL_SPECS[4];
  if (!spec) {
    throw new Error("Two wheeler insurance tool spec missing");
  }
  return createTool(spec, options);
}

export const MCP_TOOLS: readonly McpTool<CertificateRequestInput>[] = TOOL_SPECS.map((spec) =>
  createTool(spec)
);

export function findTool(name: string): McpTool<CertificateRequestInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
