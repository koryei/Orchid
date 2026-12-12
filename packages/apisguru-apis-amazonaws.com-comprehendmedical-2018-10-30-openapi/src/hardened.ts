/**
 * Hardened client for the AWS Comprehend Medical API.
 */
export {
  HardenedComprehendMedicalClient,
  assertSafeBaseUrl,
  assertSafePath,
  createHardenedClient,
  guardedFetch,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/hardened";
