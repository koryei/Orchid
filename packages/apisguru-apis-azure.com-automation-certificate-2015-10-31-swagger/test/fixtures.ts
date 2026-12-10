import type {
  Certificate,
  CertificateListResult,
  CertificateUpdateParameters,
} from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg";
export const ACCOUNT_NAME = "myAutomationAccount33";
export const CERT_NAME = "testCert";

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT_NAME}`;
export const CERTIFICATE_PATH = `${ACCOUNT_PATH}/certificates/${CERT_NAME}`;

export const CERTIFICATE: Certificate = {
  id: CERTIFICATE_PATH,
  name: CERT_NAME,
  properties: {
    creationTime: "2017-03-29T17:26:43.337+00:00",
    description: "Sample Cert",
    expiryTime: "2018-03-29T17:25:45+00:00",
    isExportable: false,
    lastModifiedTime: "2017-03-29T17:28:55.01+00:00",
    thumbprint: "thumbprint of cert",
  },
};

export const CERTIFICATE_LIST: CertificateListResult = {
  value: [CERTIFICATE],
};

export const UPDATE_PARAMETERS: CertificateUpdateParameters = {
  name: CERT_NAME,
  properties: { description: "sample certificate. Description updated" },
};
