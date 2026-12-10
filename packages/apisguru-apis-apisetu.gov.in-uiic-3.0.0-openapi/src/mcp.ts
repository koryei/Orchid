import { z } from "zod";
import {
  UiicSdkClient,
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
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  DOB: z.string().min(1).describe("Date of birth of the policy holder in DD-MM-YYYY format."),
  FullName: z.string().min(1).describe("Full name of the policy holder."),
  UDF1: z.string().min(1).describe("Policy number issued by the insurer."),
  UDF2: z.string().min(1).describe("Policy effective date."),
  UDF3: z.string().min(1).describe("Customer id assigned by the insurer."),
  UID: z.string().min(1).describe("Aadhaar number of the policy holder."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const CarPolicyInput = z.object(CertificateInputShape).strict();
export type CarPolicyInput = z.infer<typeof CarPolicyInput>;

export const TwoWheelerPolicyInput = z.object(CertificateInputShape).strict();
export type TwoWheelerPolicyInput = z.infer<typeof TwoWheelerPolicyInput>;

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
  DOB: string;
  FullName: string;
  UDF1: string;
  UDF2: string;
  UDF3: string;
  UID: string;
  consentArtifact?: ConsentArtifact;
}

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      DOB: input.DOB,
      FullName: input.FullName,
      UDF1: input.UDF1,
      UDF2: input.UDF2,
      UDF3: input.UDF3,
      UID: input.UID,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createCarPolicyTool(
  options: ClientOptions = {}
): McpTool<CarPolicyInput> {
  return {
    name: "get_car_insurance_policy",
    description:
      "Verify and fetch a United India Insurance car insurance policy document through DigiLocker.",
    method: "POST",
    path: "/cripc/certificate",
    operationId: "cripc",
    inputSchema: CarPolicyInput,
    handler: async (input: CarPolicyInput): Promise<CertificateResult> => {
      const parsed = CarPolicyInput.parse(input);
      const client = new UiicSdkClient(options);
      return client.getCarInsurancePolicy(toRequest(parsed));
    },
  };
}

export function createTwoWheelerPolicyTool(
  options: ClientOptions = {}
): McpTool<TwoWheelerPolicyInput> {
  return {
    name: "get_two_wheeler_insurance_policy",
    description:
      "Verify and fetch a United India Insurance two wheeler insurance policy document through DigiLocker.",
    method: "POST",
    path: "/twipc/certificate",
    operationId: "twipc",
    inputSchema: TwoWheelerPolicyInput,
    handler: async (input: TwoWheelerPolicyInput): Promise<CertificateResult> => {
      const parsed = TwoWheelerPolicyInput.parse(input);
      const client = new UiicSdkClient(options);
      return client.getTwoWheelerInsurancePolicy(toRequest(parsed));
    },
  };
}

export type UiicMcpTool = McpTool<CarPolicyInput> | McpTool<TwoWheelerPolicyInput>;

export const MCP_TOOLS: readonly UiicMcpTool[] = [
  createCarPolicyTool(),
  createTwoWheelerPolicyTool(),
];

export function findTool(name: string): UiicMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
