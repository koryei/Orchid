import type { CertificateCollection, CertificateContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const CERTIFICATE_ID = "templateCertkv";

export const CERTIFICATES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/certificates`;
export const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/${CERTIFICATE_ID}`;
export const REFRESH_SECRET_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

export const CERTIFICATE: CertificateContract = {
  id: CERTIFICATE_PATH,
  name: CERTIFICATE_ID,
  type: "Microsoft.ApiManagement/service/certificates",
  properties: {
    expirationDate: "2017-04-23T17:03:41Z",
    subject: "CN=mutual-authcert",
    thumbprint: "EBA************************48594A6",
    keyVault: {
      secretIdentifier: "https://kapimkv.vault.azure.net/secrets/cert1",
      lastStatus: {
        code: "Success",
        message: "Refreshed",
        timeStampUtc: "2023-03-01T10:00:00Z",
      },
    },
  },
};

export const CERTIFICATE_PAGE: CertificateCollection = {
  value: [CERTIFICATE],
};

export const NEXT_PAGE: CertificateCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [{ name: "otherCert", properties: { subject: "CN=other", thumbprint: "ABC" } }],
};

export const CREATE_BODY = {
  properties: {
    data: "MIIKkQIBAzCCCo0GCSqGSIb3DQEHAaCCCn4Eggp6MIIKdjCCBF4GCSqGSIb3DQEH",
    password: "certificate-password",
  },
};
