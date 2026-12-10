/**
 * Zero-dependency TypeScript SDK for Amazon SageMaker Edge Manager
 * (2020-09-23, dataplane).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-sagemaker-edge-2020-09-23-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SageMakerEdgeClient}. */
export interface SageMakerEdgeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SageMakerEdgeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SageMakerEdgeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://edge.sagemaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Unique device identifier, 1-63 chars. */
export type DeviceName = string;
/** Name of the device fleet, 1-63 chars. */
export type DeviceFleetName = string;
/** Agent version string, 1-64 chars. */
export type Version = string;
/** Name of a model, 4-255 chars. */
export type ModelName = string;
/** Generic entity name, 1-63 chars. */
export type EntityName = string;
/** Generic string value. */
export type StringValue = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Numeric metric value. */
export type Value = number;
/** Metric name, 4-100 chars. */
export type Metric = string;
/** Metric dimension, 1-1000 chars. */
export type Dimension = string;
/** Model state as desired or reported by the agent. */
export type ModelState = "DEPLOY" | "UNDEPLOY";
/** Deployment status of an individual model. */
export type DeploymentStatus = "SUCCESS" | "FAIL";
/** Type of a deployment. */
export type DeploymentType = "Model";
/** Policy applied when a deployment fails. */
export type FailureHandlingPolicy = "ROLLBACK_ON_FAILURE" | "DO_NOTHING";
/** Checksum algorithm of a model artifact. */
export type ChecksumType = "SHA1";
/** S3 URI of a model artifact. */
export type S3Uri = string;
/** Registration status payload cached on the device. */
export type DeviceRegistration = string;
/** Cache TTL in seconds, serialized as a string. */
export type CacheTTLSeconds = string;

/** Information required for edge device metrics. */
export interface EdgeMetric {
  Dimension?: Dimension;
  MetricName?: Metric;
  Value?: Value;
  Timestamp?: Timestamp;
}

/** Information about a model deployed on an edge device. */
export interface Model {
  ModelName?: ModelName;
  ModelVersion?: Version;
  LatestSampleTime?: Timestamp;
  LatestInference?: Timestamp;
  ModelMetrics?: EdgeMetric[];
}

/** Information about the checksum of a model deployed on a device. */
export interface Checksum {
  Type?: ChecksumType;
  Sum?: string;
}

/** A model definition to deploy on an edge device. */
export interface Definition {
  ModelHandle?: EntityName;
  S3Url?: S3Uri;
  Checksum?: Checksum;
  State?: ModelState;
}

/** A model that is part of a deployment. */
export interface DeploymentModel {
  ModelHandle?: EntityName;
  ModelName?: ModelName;
  ModelVersion?: Version;
  DesiredState?: ModelState;
  State?: ModelState;
  Status?: DeploymentStatus;
  StatusReason?: StringValue;
  RollbackFailureReason?: StringValue;
}

/** Result of a deployment reported by the agent. */
export interface DeploymentResult {
  DeploymentName?: EntityName;
  DeploymentStatus?: EntityName;
  DeploymentStatusMessage?: StringValue;
  DeploymentStartTime?: Timestamp;
  DeploymentEndTime?: Timestamp;
  DeploymentModels?: DeploymentModel[];
}

/** Information about a deployment on an edge device. */
export interface EdgeDeployment {
  DeploymentName?: EntityName;
  Type?: DeploymentType;
  FailureHandlingPolicy?: FailureHandlingPolicy;
  Definitions?: Definition[];
}

export interface GetDeploymentsRequest extends JsonObject {
  DeviceName: DeviceName;
  DeviceFleetName: DeviceFleetName;
}

export interface GetDeploymentsResponse extends JsonObject {
  Deployments?: EdgeDeployment[];
}

export interface GetDeviceRegistrationRequest extends JsonObject {
  DeviceName: DeviceName;
  DeviceFleetName: DeviceFleetName;
}

export interface GetDeviceRegistrationResponse extends JsonObject {
  DeviceRegistration?: DeviceRegistration;
  CacheTTL?: CacheTTLSeconds;
}

export interface SendHeartbeatRequest extends JsonObject {
  AgentMetrics?: EdgeMetric[];
  Models?: Model[];
  AgentVersion: Version;
  DeviceName: DeviceName;
  DeviceFleetName: DeviceFleetName;
  DeploymentResult?: DeploymentResult;
}

export type SendHeartbeatResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/GetDeployments", operationId: "GetDeployments" },
  { method: "POST", path: "/GetDeviceRegistration", operationId: "GetDeviceRegistration" },
  { method: "POST", path: "/SendHeartbeat", operationId: "SendHeartbeat" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon SageMaker Edge Manager dataplane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SageMakerEdgeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SageMakerEdgeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://edge.sagemaker.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `SageMakerEdgeManager.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SageMakerEdgeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SageMakerEdgeApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new SageMakerEdgeApiError(`Retries exhausted for ${operationId}`, 0, undefined);
  }

  /** Use to get the active deployments from a device. */
  getDeployments(
    body: GetDeploymentsRequest,
    options?: RequestOptions
  ): Promise<GetDeploymentsResponse> {
    return this.request<GetDeploymentsResponse>(
      "GetDeployments",
      "/GetDeployments",
      body,
      options
    );
  }

  /** Use to check if a device is registered with SageMaker Edge Manager. */
  getDeviceRegistration(
    body: GetDeviceRegistrationRequest,
    options?: RequestOptions
  ): Promise<GetDeviceRegistrationResponse> {
    return this.request<GetDeviceRegistrationResponse>(
      "GetDeviceRegistration",
      "/GetDeviceRegistration",
      body,
      options
    );
  }

  /** Use to get the current status of devices registered on SageMaker Edge Manager. */
  sendHeartbeat(
    body: SendHeartbeatRequest,
    options?: RequestOptions
  ): Promise<SendHeartbeatResponse> {
    return this.request<SendHeartbeatResponse>("SendHeartbeat", "/SendHeartbeat", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SageMakerEdgeClientConfig = {}): SageMakerEdgeClient {
  return new SageMakerEdgeClient(config);
}
