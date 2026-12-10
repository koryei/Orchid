import { z } from "zod";
import {
  EnibandhanSdkClient,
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

const CommonShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const RegisteredDeedInput = z
  .object({
    ...CommonShape,
    final_doc_reg_no: z
      .string()
      .min(1)
      .describe("Registration number, for example 2019/RANR/1234/BK1/1234."),
    UID: z.string().min(1).describe("Aadhaar number of the certificate holder."),
    FullName: z.string().min(1).describe("Full name of the certificate holder."),
  })
  .strict();
export type RegisteredDeedInput = z.infer<typeof RegisteredDeedInput>;

export const RegistryRecordInput = z
  .object({
    ...CommonShape,
    sro_id: z.string().min(1).describe("Sub-registrar office name, for example Barhi or Bokaro."),
    yr: z.string().min(1).describe("Registration year of the deed."),
    regno: z.string().min(1).describe("Registration number."),
    FullName: z.string().min(1).describe("Full name of the certificate holder."),
  })
  .strict();
export type RegistryRecordInput = z.infer<typeof RegistryRecordInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

interface ToolConfig<TInput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  run: (client: EnibandhanSdkClient, input: TInput) => Promise<CertificateResult>;
}

function makeTool<TInput>(config: ToolConfig<TInput>, options: ClientOptions): McpTool<TInput> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: TInput): Promise<CertificateResult> => {
      const parsed = config.inputSchema.parse(input);
      return config.run(new EnibandhanSdkClient(options), parsed);
    },
  };
}

interface ConsentCarrier {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: "pdf";
  consentArtifact?: ConsentArtifact | undefined;
}

function envelope<TParams>(
  input: ConsentCarrier,
  certificateParameters: TParams
): {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: "pdf";
  certificateParameters: TParams;
  consentArtifact?: ConsentArtifact;
} {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters,
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createRegisteredDeedTool(
  options: ClientOptions = {}
): McpTool<RegisteredDeedInput> {
  return makeTool<RegisteredDeedInput>(
    {
      name: "get_registered_deed_certificate",
      description:
        "Fetch a Copy of Registered Deed certificate issued by the Jharkhand Revenue, Registration & Land Reforms Department through DigiLocker.",
      method: "POST",
      path: "/rdcer/certificate",
      operationId: "rdcer",
      inputSchema: RegisteredDeedInput,
      run: (client, input) =>
        client.getRegisteredDeedCertificate(
          envelope(input, {
            final_doc_reg_no: input.final_doc_reg_no,
            UID: input.UID,
            FullName: input.FullName,
          })
        ),
    },
    options
  );
}

export function createRorRegisterTwoTool(
  options: ClientOptions = {}
): McpTool<RegistryRecordInput> {
  return makeTool<RegistryRecordInput>(
    {
      name: "get_ror_register_two_certificate",
      description:
        "Fetch the ROR Register 2 record issued by the Jharkhand Revenue, Registration & Land Reforms Department through DigiLocker.",
      method: "POST",
      path: "/regrii/certificate",
      operationId: "regrii",
      inputSchema: RegistryRecordInput,
      run: (client, input) =>
        client.getRorRegisterTwoCertificate(
          envelope(input, {
            sro_id: input.sro_id,
            yr: input.yr,
            regno: input.regno,
            FullName: input.FullName,
          })
        ),
    },
    options
  );
}

export function createMarriageCertificateTool(
  options: ClientOptions = {}
): McpTool<RegistryRecordInput> {
  return makeTool<RegistryRecordInput>(
    {
      name: "get_marriage_certificate",
      description:
        "Fetch a Marriage Certificate issued by the Jharkhand Revenue, Registration & Land Reforms Department through DigiLocker.",
      method: "POST",
      path: "/rmcer/certificate",
      operationId: "rmcer",
      inputSchema: RegistryRecordInput,
      run: (client, input) =>
        client.getMarriageCertificate(
          envelope(input, {
            sro_id: input.sro_id,
            yr: input.yr,
            regno: input.regno,
            FullName: input.FullName,
          })
        ),
    },
    options
  );
}

export type AnyMcpTool = McpTool<RegisteredDeedInput> | McpTool<RegistryRecordInput>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createRegisteredDeedTool(),
  createRorRegisterTwoTool(),
  createMarriageCertificateTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
