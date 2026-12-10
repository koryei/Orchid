import { z } from "zod";
import {
  TransportSdkClient,
  type CertificateFormat,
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

const AuthShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

const uid = z.string().min(1).describe("Aadhaar number.");
const fullName = z.string().min(1).describe("Full name.");
const regNo = z.string().min(1).describe("Vehicle registration number.");
const chassisNo = z.string().min(1).describe("Chassis number of the vehicle.");
const swdName = z.string().min(1).describe("Son / Wife / Daughter of.");
const xmlOrPdf = z.enum(["xml", "pdf"]).describe("Response format of the certificate.");
const pdfOnly = z.literal("pdf").describe("Response format of the certificate; only pdf is supported.");

export const DrivingLicenseCertificateInput = z
  .object({
    ...AuthShape,
    format: xmlOrPdf,
    dlno: z.string().min(1).describe("Driving License number as printed on the license."),
    UID: uid,
    FullName: fullName,
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();
export type DrivingLicenseCertificateInput = z.infer<typeof DrivingLicenseCertificateInput>;

export const FitnessCertificateInput = z
  .object({
    ...AuthShape,
    format: xmlOrPdf,
    reg_no: regNo,
    swd_name: swdName,
    chasis_no: chassisNo,
    UID: uid,
    FullName: fullName,
  })
  .strict();
export type FitnessCertificateInput = z.infer<typeof FitnessCertificateInput>;

export const VehicleRegistrationCertificateInput = z
  .object({
    ...AuthShape,
    format: xmlOrPdf,
    reg_no: regNo,
    chasis_no: chassisNo,
    UID: uid,
    FullName: fullName,
  })
  .strict();
export type VehicleRegistrationCertificateInput = z.infer<typeof VehicleRegistrationCertificateInput>;

export const VehicleInsuranceCertificateInput = z
  .object({
    ...AuthShape,
    format: pdfOnly,
    reg_no: regNo,
    swd_name: swdName,
    chasis_no: chassisNo,
    UID: uid,
    FullName: fullName,
  })
  .strict();
export type VehicleInsuranceCertificateInput = z.infer<typeof VehicleInsuranceCertificateInput>;

export const VehicleTaxReceiptInput = z
  .object({
    ...AuthShape,
    format: pdfOnly,
    reg_no: regNo,
    swd_name: swdName,
    chasis_no: chassisNo,
    UID: uid,
    FullName: fullName,
  })
  .strict();
export type VehicleTaxReceiptInput = z.infer<typeof VehicleTaxReceiptInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

interface AuthFields {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: CertificateFormat;
  consentArtifact?: ConsentArtifact;
}

function auth(input: AuthFields) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

export function createDrivingLicenseCertificateTool(
  options: ClientOptions = {}
): McpTool<DrivingLicenseCertificateInput> {
  return {
    name: "get_driving_license_certificate",
    description:
      "Verify and fetch a Driving License certificate from the Ministry of Road Transport and Highways (SARATHI) through DigiLocker.",
    method: "POST",
    path: "/drvlc/certificate",
    operationId: "drvlc",
    inputSchema: DrivingLicenseCertificateInput,
    handler: async (input: DrivingLicenseCertificateInput): Promise<CertificateResult> => {
      const parsed = DrivingLicenseCertificateInput.parse(input);
      return new TransportSdkClient(options).getDrivingLicenseCertificate({
        ...auth(parsed),
        certificateParameters: {
          dlno: parsed.dlno,
          UID: parsed.UID,
          FullName: parsed.FullName,
          DOB: parsed.DOB,
        },
      });
    },
  };
}

export function createFitnessCertificateTool(
  options: ClientOptions = {}
): McpTool<FitnessCertificateInput> {
  return {
    name: "get_fitness_certificate",
    description:
      "Verify and fetch a vehicle Fitness Certificate from the Ministry of Road Transport and Highways (VAHAN) through DigiLocker.",
    method: "POST",
    path: "/fitcer/certificate",
    operationId: "fitcer",
    inputSchema: FitnessCertificateInput,
    handler: async (input: FitnessCertificateInput): Promise<CertificateResult> => {
      const parsed = FitnessCertificateInput.parse(input);
      return new TransportSdkClient(options).getFitnessCertificate({
        ...auth(parsed),
        certificateParameters: {
          reg_no: parsed.reg_no,
          swd_name: parsed.swd_name,
          chasis_no: parsed.chasis_no,
          UID: parsed.UID,
          FullName: parsed.FullName,
        },
      });
    },
  };
}

export function createVehicleRegistrationCertificateTool(
  options: ClientOptions = {}
): McpTool<VehicleRegistrationCertificateInput> {
  return {
    name: "get_vehicle_registration_certificate",
    description:
      "Verify and fetch a Vehicle Registration Certificate (RC) from the Ministry of Road Transport and Highways (VAHAN) through DigiLocker.",
    method: "POST",
    path: "/rvcer/certificate",
    operationId: "rvcer",
    inputSchema: VehicleRegistrationCertificateInput,
    handler: async (input: VehicleRegistrationCertificateInput): Promise<CertificateResult> => {
      const parsed = VehicleRegistrationCertificateInput.parse(input);
      return new TransportSdkClient(options).getVehicleRegistrationCertificate({
        ...auth(parsed),
        certificateParameters: {
          reg_no: parsed.reg_no,
          chasis_no: parsed.chasis_no,
          UID: parsed.UID,
          FullName: parsed.FullName,
        },
      });
    },
  };
}

export function createVehicleInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool<VehicleInsuranceCertificateInput> {
  return {
    name: "get_vehicle_insurance_certificate",
    description:
      "Verify and fetch a Vehicle Insurance Certificate from the Ministry of Road Transport and Highways (VAHAN) through DigiLocker.",
    method: "POST",
    path: "/vhinsc/certificate",
    operationId: "vhinsc",
    inputSchema: VehicleInsuranceCertificateInput,
    handler: async (input: VehicleInsuranceCertificateInput): Promise<CertificateResult> => {
      const parsed = VehicleInsuranceCertificateInput.parse(input);
      return new TransportSdkClient(options).getVehicleInsuranceCertificate({
        ...auth(parsed),
        certificateParameters: {
          reg_no: parsed.reg_no,
          swd_name: parsed.swd_name,
          chasis_no: parsed.chasis_no,
          UID: parsed.UID,
          FullName: parsed.FullName,
        },
      });
    },
  };
}

export function createVehicleTaxReceiptTool(
  options: ClientOptions = {}
): McpTool<VehicleTaxReceiptInput> {
  return {
    name: "get_vehicle_tax_receipt",
    description:
      "Verify and fetch a Vehicle Tax Receipt from the Ministry of Road Transport and Highways (VAHAN) through DigiLocker.",
    method: "POST",
    path: "/vhtax/certificate",
    operationId: "vhtax",
    inputSchema: VehicleTaxReceiptInput,
    handler: async (input: VehicleTaxReceiptInput): Promise<CertificateResult> => {
      const parsed = VehicleTaxReceiptInput.parse(input);
      return new TransportSdkClient(options).getVehicleTaxReceipt({
        ...auth(parsed),
        certificateParameters: {
          reg_no: parsed.reg_no,
          swd_name: parsed.swd_name,
          chasis_no: parsed.chasis_no,
          UID: parsed.UID,
          FullName: parsed.FullName,
        },
      });
    },
  };
}

export type TransportMcpTool =
  | McpTool<DrivingLicenseCertificateInput>
  | McpTool<FitnessCertificateInput>
  | McpTool<VehicleRegistrationCertificateInput>
  | McpTool<VehicleInsuranceCertificateInput>
  | McpTool<VehicleTaxReceiptInput>;

export const MCP_TOOLS: readonly TransportMcpTool[] = [
  createDrivingLicenseCertificateTool(),
  createFitnessCertificateTool(),
  createVehicleRegistrationCertificateTool(),
  createVehicleInsuranceCertificateTool(),
  createVehicleTaxReceiptTool(),
];

export function findTool(name: string): TransportMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
