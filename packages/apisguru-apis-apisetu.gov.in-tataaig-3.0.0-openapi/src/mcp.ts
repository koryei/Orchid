import { z } from "zod";
import {
  TataAigClient,
  type CertificateResponse,
  type ClientOptions,
  type OperationId,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    PolicyNumber: z.string().min(1).describe("Policy number of the insurance policy."),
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

/** Input shared by every Tata AIG certificate tool. */
export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Policy number and holder name identifying the insurance policy."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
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
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

interface ToolSpec {
  readonly operation: OperationId;
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    operation: "podoc",
    name: "get_policy_document",
    title: "Policy Document",
    description:
      "Fetch the Tata AIG General Insurance policy document certificate (PDF) for a policy holder by policy number and full name.",
    path: "/podoc/certificate",
    operationId: "podoc",
  },
];

export function createCertificateTool(
  spec: ToolSpec,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: spec.name,
    description: `${spec.description} (operationId: ${spec.operationId})`,
    method: "POST",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = CertificateInput.parse(input);
      const client = new TataAigClient(options);
      return client.call(
        spec.operation,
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

/** Tool metadata for every operation, in OpenAPI declaration order. */
export const MCP_TOOL_SPECS: readonly Omit<ToolSpec, "operation">[] = TOOL_SPECS.map((spec) => ({
  name: spec.name,
  title: spec.title,
  description: spec.description,
  path: spec.path,
  operationId: spec.operationId,
}));

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = TOOL_SPECS.map((spec) =>
  createCertificateTool(spec)
);

export function createMcpTools(options: ClientOptions = {}): McpTool<CertificateInput>[] {
  return TOOL_SPECS.map((spec) => createCertificateTool(spec, options));
}

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
