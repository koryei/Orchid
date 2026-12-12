/**
 * Endpoint table of the AWS Comprehend Medical API (2018-10-30).
 *
 * Every operation of this service is an HTTP POST to the service root whose
 * selector travels in the `X-Amz-Target` header, so one row is just the
 * operation id and the table is expanded mechanically.
 */
import type { EndpointSpec } from "./types";

/** Prefix of every `X-Amz-Target` selector of this service. */
export const SERVICE_TARGET_PREFIX = "ComprehendMedical_20181030";

/** Operation ids of the OpenAPI document, in Paths object order. */
export const OPERATION_IDS: readonly string[] = [
  "DescribeEntitiesDetectionV2Job",
  "DescribeICD10CMInferenceJob",
  "DescribePHIDetectionJob",
  "DescribeRxNormInferenceJob",
  "DescribeSNOMEDCTInferenceJob",
  "DetectEntities",
  "DetectEntitiesV2",
  "DetectPHI",
  "InferICD10CM",
  "InferRxNorm",
  "InferSNOMEDCT",
  "ListEntitiesDetectionV2Jobs",
  "ListICD10CMInferenceJobs",
  "ListPHIDetectionJobs",
  "ListRxNormInferenceJobs",
  "ListSNOMEDCTInferenceJobs",
  "StartEntitiesDetectionV2Job",
  "StartICD10CMInferenceJob",
  "StartPHIDetectionJob",
  "StartRxNormInferenceJob",
  "StartSNOMEDCTInferenceJob",
  "StopEntitiesDetectionV2Job",
  "StopICD10CMInferenceJob",
  "StopPHIDetectionJob",
  "StopRxNormInferenceJob",
  "StopSNOMEDCTInferenceJob",
];

/** Path template of one operation: the root plus its target selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** Kind of payload one operation group speaks. */
export type OperationKind = "describe" | "stop" | "start" | "list" | "text";

const TEXT_OPERATIONS: ReadonlySet<string> = new Set([
  "DetectEntities",
  "DetectEntitiesV2",
  "DetectPHI",
  "InferICD10CM",
  "InferRxNorm",
  "InferSNOMEDCT",
]);

/** Classifies one operation id by the shape of its request body. */
export function operationKind(operationId: string): OperationKind {
  if (TEXT_OPERATIONS.has(operationId)) {
    return "text";
  }
  if (operationId.startsWith("Describe")) {
    return "describe";
  }
  if (operationId.startsWith("Stop")) {
    return "stop";
  }
  if (operationId.startsWith("Start")) {
    return "start";
  }
  return "list";
}

/** SDK method name of one operation: `DetectPHI` becomes `detectPHI`. */
export function methodNameOf(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Short human description used by the MCP tool catalogue. */
export function describeOperation(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const kind = operationKind(operationId);
  const subject = spaced
    .replace(/^(Describe|Start|Stop|List|Detect|Infer)\s/, "")
    .replace(/\sJob$/, " job");
  const verb = spaced.split(" ")[0] ?? spaced;
  return `${verb} ${subject.charAt(0).toLowerCase()}${subject.slice(1)} (${kind} operation).`;
}
