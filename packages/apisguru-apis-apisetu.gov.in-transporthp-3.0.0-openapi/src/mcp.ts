import { z } from "zod";
import {
  TransportHpSdkClient,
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

const CommonInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .enum(["xml", "pdf"])
    .describe("Response format of the certificate: xml or pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const DrivingLicenseInput = z
  .object({
    ...CommonInputShape,
    dlno: z.string().min(1).describe("Driving License number, for example DL01/2009/236543."),
    UID: z.string().min(1).describe("Aadhaar number of the license holder."),
    FullName: z.string().min(1).describe("Full name of the license holder."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();
export type DrivingLicenseInput = z.infer<typeof DrivingLicenseInput>;

export const VehicleRegistrationInput = z
  .object({
    ...CommonInputShape,
    reg_no: z.string().min(1).describe("Vehicle Registration No."),
    chasis_no: z.string().min(1).describe("Chassis No."),
    UID: z.string().min(1).describe("Aadhaar number of the vehicle owner."),
    FullName: z.string().min(1).describe("Full name of the vehicle owner."),
  })
  .strict();
export type VehicleRegistrationInput = z.infer<typeof VehicleRegistrationInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export function createDrivingLicenseTool(
  options: ClientOptions = {}
): McpTool<DrivingLicenseInput> {
  return {
    name: "get_driving_license_certificate",
    description:
      "Verify and fetch a Driving License (DL) certificate issued by the Transport Department, Himachal Pradesh through DigiLocker.",
    method: "POST",
    path: "/drvlc/certificate",
    operationId: "drvlc",
    inputSchema: DrivingLicenseInput,
    handler: async (input: DrivingLicenseInput): Promise<CertificateResult> => {
      const parsed = DrivingLicenseInput.parse(input);
      const client = new TransportHpSdkClient(options);
      return client.getDrivingLicenseCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          dlno: parsed.dlno,
          UID: parsed.UID,
          FullName: parsed.FullName,
          DOB: parsed.DOB,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export function createVehicleRegistrationTool(
  options: ClientOptions = {}
): McpTool<VehicleRegistrationInput> {
  return {
    name: "get_vehicle_registration_certificate",
    description:
      "Verify and fetch a Vehicle Registration Certificate (RC) issued by the Transport Department, Himachal Pradesh through DigiLocker.",
    method: "POST",
    path: "/rvcer/certificate",
    operationId: "rvcer",
    inputSchema: VehicleRegistrationInput,
    handler: async (input: VehicleRegistrationInput): Promise<CertificateResult> => {
      const parsed = VehicleRegistrationInput.parse(input);
      const client = new TransportHpSdkClient(options);
      return client.getVehicleRegistrationCertificate({
        apiKey: parsed.apiKey,
        clientId: parsed.clientId,
        txnId: parsed.txnId,
        format: parsed.format,
        certificateParameters: {
          reg_no: parsed.reg_no,
          chasis_no: parsed.chasis_no,
          UID: parsed.UID,
          FullName: parsed.FullName,
        },
        ...(parsed.consentArtifact === undefined ? {} : { consentArtifact: parsed.consentArtifact }),
      });
    },
  };
}

export type TransportHpMcpTool =
  | McpTool<DrivingLicenseInput>
  | McpTool<VehicleRegistrationInput>;

export const MCP_TOOLS: readonly TransportHpMcpTool[] = [
  createDrivingLicenseTool(),
  createVehicleRegistrationTool(),
];

export function findTool(name: string): TransportHpMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
