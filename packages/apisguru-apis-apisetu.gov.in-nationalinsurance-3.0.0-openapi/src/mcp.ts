import { z } from "zod";
import {
  API_KEY_HEADER,
  CLIENT_ID_HEADER,
  NationalInsuranceSdkClient,
  POLICY_PRODUCTS,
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

/** Strict input schema shared by every certificate tool. */
export const CertificateInput = z
  .object({
    apiKey: z
      .string()
      .min(1)
      .describe(`API key forwarded as the ${API_KEY_HEADER} header.`),
    clientId: z
      .string()
      .min(1)
      .describe(`Client id forwarded as the ${CLIENT_ID_HEADER} header.`),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z
      .literal("pdf")
      .describe("Response format of the certificate; the publisher only supports pdf."),
    customer_Id: z.string().min(1).describe("Customer number."),
    policy_Number: z.string().min(1).describe("Policy number."),
    policy_StartDate: z.string().min(1).describe("Policy start date, for example 06/03/2020."),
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

function toolName(code: string): string {
  return `get_${code}_insurance_certificate`;
}

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      customer_Id: input.customer_Id,
      policy_Number: input.policy_Number,
      policy_StartDate: input.policy_StartDate,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCertificateTool(
  code: string,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  const product = POLICY_PRODUCTS.find((entry) => entry.code === code);
  if (!product) throw new Error(`Unknown policy product: ${code}`);
  return {
    name: toolName(product.code),
    description: `Verify and fetch the ${product.title} certificate from National Insurance Company Ltd. through DigiLocker.`,
    method: "POST",
    path: `/${product.code}/certificate`,
    operationId: product.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new NationalInsuranceSdkClient(options);
      return client.fetchCertificate(product.code, toRequest(parsed));
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = POLICY_PRODUCTS.map((product) =>
  createCertificateTool(product.code)
);

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
