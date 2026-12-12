/**
 * Zero-dependency TypeScript SDK for the AWS Comprehend Medical API
 * (2018-10-30).
 *
 * Every operation is an HTTP POST to the service root whose selector travels
 * in the `X-Amz-Target` header, so the client installs one typed method per
 * operation id from a table instead of hand-writing 26 wrappers. Transport
 * concerns (origin locking, bounded payloads, timeouts, abort signals, retry
 * with backoff and SigV4 signing) come from `@factory/core`.
 */
import { AwsJsonSignedClient, AwsSignedApiError, type JsonRecord } from "../../aws-json-signed";
import { signAwsRequest, type AwsCredentials } from "../../aws-sigv4";
import {
  appendQueryParams,
  encodePathParam,
  fillPathTemplate,
  resolveOriginLocked,
  splitTemplate,
  type HttpQueryParams,
  type HttpQueryValue,
  type TemplateParts,
} from "../../origin-lock";
import {
  OPERATION_IDS,
  SDK_ENDPOINTS as ENDPOINT_TABLE,
  SERVICE_TARGET_PREFIX,
  methodNameOf,
  operationPath,
} from "./endpoints";
import type {
  ComprehendMedicalClientConfig,
  DescribeJobRequest,
  DescribeJobResponse,
  DetectEntitiesRequest,
  DetectEntitiesResponse,
  DetectEntitiesV2Request,
  DetectEntitiesV2Response,
  DetectPHIRequest,
  DetectPHIResponse,
  EndpointSpec,
  InferICD10CMRequest,
  InferICD10CMResponse,
  InferRxNormRequest,
  InferRxNormResponse,
  InferSNOMEDCTRequest,
  InferSNOMEDCTResponse,
  JsonObject,
  ListJobsRequest,
  ListJobsResponse,
  RequestOptions,
  StartJobRequest,
  StartJobResponse,
  StopJobRequest,
  StopJobResponse,
} from "./types";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://comprehendmedical.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "comprehendmedical";

export { SERVICE_TARGET_PREFIX };
export type {
  AwsCredentials,
  ComprehendMedicalClientConfig,
  EndpointSpec,
  JsonObject,
  RequestOptions,
  TemplateParts,
};
export type QueryValue = HttpQueryValue;
export type QueryParams = HttpQueryParams;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE;

/** Error thrown for every non-2xx response. */
export class ComprehendMedicalApiError extends AwsSignedApiError {
  constructor(message: string, status: number, body: unknown) {
    super(message, status, body);
    this.name = "ComprehendMedicalApiError";
  }
}

/** Substitutes path placeholders, rejecting traversal and control characters. */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return fillPathTemplate(path, params);
}

/** Appends query parameters, dropping empty values and expanding arrays. */
export function appendQuery(path: string, params: QueryParams): string {
  return appendQueryParams(path, params);
}

/** Resolves `path` against `baseUrl`, refusing foreign origins. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  return resolveOriginLocked(baseUrl, path);
}

export { encodePathParam, splitTemplate };

/** Signs a request with SigV4 for the Comprehend Medical service. */
export async function signRequest(options: {
  method: string;
  url: string;
  region: string;
  service?: string;
  target?: string;
  body?: string;
  credentials: AwsCredentials;
  now?: Date;
}): Promise<Record<string, string>> {
  return signAwsRequest({ ...options, service: options.service ?? SERVICE_NAME });
}

/** Typed method surface installed on {@link ComprehendMedicalClient}. */
export interface ComprehendMedicalOperations {
  describeEntitiesDetectionV2Job(input: DescribeJobRequest, options?: RequestOptions): Promise<DescribeJobResponse>;
  describeICD10CMInferenceJob(input: DescribeJobRequest, options?: RequestOptions): Promise<DescribeJobResponse>;
  describePHIDetectionJob(input: DescribeJobRequest, options?: RequestOptions): Promise<DescribeJobResponse>;
  describeRxNormInferenceJob(input: DescribeJobRequest, options?: RequestOptions): Promise<DescribeJobResponse>;
  describeSNOMEDCTInferenceJob(input: DescribeJobRequest, options?: RequestOptions): Promise<DescribeJobResponse>;
  detectEntities(input: DetectEntitiesRequest, options?: RequestOptions): Promise<DetectEntitiesResponse>;
  detectEntitiesV2(input: DetectEntitiesV2Request, options?: RequestOptions): Promise<DetectEntitiesV2Response>;
  detectPHI(input: DetectPHIRequest, options?: RequestOptions): Promise<DetectPHIResponse>;
  inferICD10CM(input: InferICD10CMRequest, options?: RequestOptions): Promise<InferICD10CMResponse>;
  inferRxNorm(input: InferRxNormRequest, options?: RequestOptions): Promise<InferRxNormResponse>;
  inferSNOMEDCT(input: InferSNOMEDCTRequest, options?: RequestOptions): Promise<InferSNOMEDCTResponse>;
  listEntitiesDetectionV2Jobs(input?: ListJobsRequest, options?: RequestOptions): Promise<ListJobsResponse>;
  listICD10CMInferenceJobs(input?: ListJobsRequest, options?: RequestOptions): Promise<ListJobsResponse>;
  listPHIDetectionJobs(input?: ListJobsRequest, options?: RequestOptions): Promise<ListJobsResponse>;
  listRxNormInferenceJobs(input?: ListJobsRequest, options?: RequestOptions): Promise<ListJobsResponse>;
  listSNOMEDCTInferenceJobs(input?: ListJobsRequest, options?: RequestOptions): Promise<ListJobsResponse>;
  startEntitiesDetectionV2Job(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse>;
  startICD10CMInferenceJob(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse>;
  startPHIDetectionJob(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse>;
  startRxNormInferenceJob(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse>;
  startSNOMEDCTInferenceJob(input: StartJobRequest, options?: RequestOptions): Promise<StartJobResponse>;
  stopEntitiesDetectionV2Job(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse>;
  stopICD10CMInferenceJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse>;
  stopPHIDetectionJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse>;
  stopRxNormInferenceJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse>;
  stopSNOMEDCTInferenceJob(input: StopJobRequest, options?: RequestOptions): Promise<StopJobResponse>;
}

/**
 * Client for the AWS Comprehend Medical API.
 *
 * One method per operation id is installed from the endpoint table, so the
 * class itself only carries configuration; the typed surface is merged in by
 * {@link ComprehendMedicalOperations}.
 */
export class ComprehendMedicalClient extends AwsJsonSignedClient {
  constructor(config: ComprehendMedicalClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    super({
      baseUrl: config.baseUrl ?? `https://comprehendmedical.${region}.amazonaws.com`,
      region,
      service: SERVICE_NAME,
      target: SERVICE_TARGET_PREFIX,
      headers: config.headers,
      fetch: config.fetch,
      timeoutMs: config.timeoutMs,
      maxRetries: config.maxRetries,
      signal: config.signal,
      credentials: config.credentials,
    });
  }

  /** Path of one operation including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return operationPath(operationId);
  }

  /** Creates the package error type for a non-2xx response. */
  protected override makeError(message: string, status: number, body: unknown): Error {
    return new ComprehendMedicalApiError(message, status, body);
  }

  /** Sends one operation and returns its parsed response. */
  async invoke<T>(operationId: string, body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>(operationId, body as JsonRecord, options);
  }
}

/** Merges the typed operation surface into the client class. */
export interface ComprehendMedicalClient extends ComprehendMedicalOperations {}

type InvokeMethod = (
  this: ComprehendMedicalClient,
  body?: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

for (const operationId of OPERATION_IDS) {
  const target = ComprehendMedicalClient.prototype as unknown as Record<string, InvokeMethod>;
  target[methodNameOf(operationId)] = function (
    this: ComprehendMedicalClient,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<unknown> {
    return this.invoke(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: ComprehendMedicalClientConfig = {}): ComprehendMedicalClient {
  return new ComprehendMedicalClient(config);
}
