import type { CertificateCollection, CertificateContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const CERTIFICATE_ID = "orchid-cert";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const CERTIFICATES_TEMPLATE = `${SERVICE_TEMPLATE}/certificates`;
export const CERTIFICATE_TEMPLATE = `${CERTIFICATES_TEMPLATE}/{certificateId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const CERTIFICATES_PATH = `${SERVICE_PATH}/certificates`;
export const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/${CERTIFICATE_ID}`;

export const CERTIFICATE: CertificateContract = {
  id: `/certificates/${CERTIFICATE_ID}`,
  subject: "CN=orchid.example.com",
  thumbprint: "9F2C1B7A4E5D6C8B0A1F3E2D4C5B6A7988F1E0D",
  expirationDate: "2031-04-05T00:00:00Z",
};

export const CERTIFICATES: CertificateCollection = {
  count: 1,
  value: [CERTIFICATE],
};

export const CERTIFICATE_PAYLOAD = {
  data: "MIIKcQIBAzCCCi8GCSqGSIb3DQEHAaCCCiAEggoc",
  password: "p12-secret",
};
