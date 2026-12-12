/**
 * Compact route table for the Twilio Serverless API: one row per OpenAPI
 * operation, `<METHOD> <path below /v1/Services> <operationId>`.
 */
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/mcp-kit";

const PREFIX = "/v1/Services";

const ROWS = [
  "GET  ListService",
  "POST  CreateService",
  "GET /{ServiceSid}/Assets ListAsset",
  "POST /{ServiceSid}/Assets CreateAsset",
  "GET /{ServiceSid}/Assets/{AssetSid}/Versions ListAssetVersion",
  "GET /{ServiceSid}/Assets/{AssetSid}/Versions/{Sid} FetchAssetVersion",
  "DELETE /{ServiceSid}/Assets/{Sid} DeleteAsset",
  "GET /{ServiceSid}/Assets/{Sid} FetchAsset",
  "POST /{ServiceSid}/Assets/{Sid} UpdateAsset",
  "GET /{ServiceSid}/Builds ListBuild",
  "POST /{ServiceSid}/Builds CreateBuild",
  "DELETE /{ServiceSid}/Builds/{Sid} DeleteBuild",
  "GET /{ServiceSid}/Builds/{Sid} FetchBuild",
  "GET /{ServiceSid}/Builds/{Sid}/Status FetchBuildStatus",
  "GET /{ServiceSid}/Environments ListEnvironment",
  "POST /{ServiceSid}/Environments CreateEnvironment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Deployments ListDeployment",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Deployments CreateDeployment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid} FetchDeployment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Logs ListLog",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid} FetchLog",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Variables ListVariable",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Variables CreateVariable",
  "DELETE /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} DeleteVariable",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} FetchVariable",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} UpdateVariable",
  "DELETE /{ServiceSid}/Environments/{Sid} DeleteEnvironment",
  "GET /{ServiceSid}/Environments/{Sid} FetchEnvironment",
  "GET /{ServiceSid}/Functions ListFunction",
  "POST /{ServiceSid}/Functions CreateFunction",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions ListFunctionVersion",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid} FetchFunctionVersion",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content FetchFunctionVersionContent",
  "DELETE /{ServiceSid}/Functions/{Sid} DeleteFunction",
  "GET /{ServiceSid}/Functions/{Sid} FetchFunction",
  "POST /{ServiceSid}/Functions/{Sid} UpdateFunction",
  "DELETE /{Sid} DeleteService",
  "GET /{Sid} FetchService",
  "POST /{Sid} UpdateService",
] as const;

type Row = (typeof ROWS)[number];
type OpIdOf<S> = S extends `${string} ${string} ${infer O}` ? O : never;

/** Literal union of every operation id in the table. */
export type OperationId = OpIdOf<Row>;

function row(value: string): EndpointSpec {
  const [method, path, operationId] = value.split(" ");
  return { method: method ?? "", path: `${PREFIX}${path ?? ""}`, operationId: operationId ?? "" };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(row);
