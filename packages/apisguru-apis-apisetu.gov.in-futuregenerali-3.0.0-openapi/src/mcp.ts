import { z } from "zod";
import {
  FutureGeneraliSdkClient,
  type CertificateKind,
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

export const CertificateQueryInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    policyno: z.string().min(1).describe("Policy number issued by Future Generali."),
    FullName: z.string().min(1).describe("Full name of the policy holder."),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "DigiLocker consent artifact authorising the pull."
    ),
  })
  .strict();

export type CertificateQueryInput = z.infer<typeof CertificateQueryInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly kind: CertificateKind;
  readonly inputSchema: z.ZodType<CertificateQueryInput>;
  readonly handler: (input: CertificateQueryInput) => Promise<CertificateResult>;
}

interface ToolDefinition {
  readonly kind: CertificateKind;
  readonly name: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    kind: "car",
    name: "get_car_insurance_certificate",
    path: "/cripc/certificate",
    operationId: "cripc",
    description:
      "Verify and fetch an Insurance Policy certificate for a Car from Future Generali through DigiLocker.",
  },
  {
    kind: "commercialVehicle",
    name: "get_commercial_vehicle_insurance_certificate",
    path: "/cvipc/certificate",
    operationId: "cvipc",
    description:
      "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle from Future Generali through DigiLocker.",
  },
  {
    kind: "home",
    name: "get_home_insurance_certificate",
    path: "/hmipc/certificate",
    operationId: "hmipc",
    description:
      "Verify and fetch an Insurance Policy certificate for a Home from Future Generali through DigiLocker.",
  },
  {
    kind: "travel",
    name: "get_travel_insurance_certificate",
    path: "/tripc/certificate",
    operationId: "tripc",
    description:
      "Verify and fetch an Insurance Policy certificate for Travel from Future Generali through DigiLocker.",
  },
  {
    kind: "twoWheeler",
    name: "get_two_wheeler_insurance_certificate",
    path: "/twipc/certificate",
    operationId: "twipc",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler from Future Generali through DigiLocker.",
  },
];

export function createCertificateTool(
  definition: ToolDefinition,
  options: ClientOptions = {}
): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operationId,
    kind: definition.kind,
    inputSchema: CertificateQueryInput,
    handler: async (input: CertificateQueryInput): Promise<CertificateResult> => {
      const parsed = CertificateQueryInput.parse(input);
      const client = new FutureGeneraliSdkClient(options);
      return client.getCertificate(definition.kind, {
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: { policyno: parsed.policyno, FullName: parsed.FullName },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => createCertificateTool(definition, options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
