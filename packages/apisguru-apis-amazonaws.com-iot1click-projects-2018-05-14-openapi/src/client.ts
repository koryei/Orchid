/**
 * Zero-dependency TypeScript SDK for the AWS IoT 1-Click Projects API
 * (2018-05-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iot1click-projects-2018-05-14-openapi.json`.
 */
import { appendQuery, expandPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link Iot1ClickProjectsClient}. */
export interface Iot1ClickProjectsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Iot1ClickProjectsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Iot1ClickProjectsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://projects.iot1click.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a project; matches `^[0-9A-Za-z_-]+$`. */
export type ProjectName = string;
/** Name of a placement; matches `^[a-zA-Z0-9_-]+$`. */
export type PlacementName = string;
/** Name of a device template; matches `^[a-zA-Z0-9_-]+$`. */
export type DeviceTemplateName = string;
/** Identifier of a physical device, at most 32 characters. */
export type DeviceId = string;
/** Map of user-defined attribute names to values (values at most 800 chars). */
export type AttributeMap = Record<string, string>;
/** Map of tag keys to tag values (values at most 256 chars). */
export type TagMap = Record<string, string>;
/** ISO-8601 timestamp string. */
export type Time = string;

/** Template applied to every placement created inside a project. */
export interface DeviceTemplate {
  deviceType?: string;
  callbackOverrides?: Record<string, string>;
}

/** An object defining the template for a placement. */
export interface PlacementTemplate {
  defaultAttributes?: AttributeMap;
  deviceTemplates?: Record<string, DeviceTemplate>;
}

/** Summary information for a particular placement. */
export interface PlacementSummary {
  projectName: ProjectName;
  placementName: PlacementName;
  createdDate: Time;
  updatedDate: Time;
}

/** Detailed information about a placement. */
export interface PlacementDescription extends PlacementSummary {
  attributes: AttributeMap;
}

/** Summary information for a particular project. */
export interface ProjectSummary {
  arn?: string;
  projectName: ProjectName;
  createdDate: Time;
  updatedDate: Time;
  tags?: TagMap;
}

/** Detailed information about a project. */
export interface ProjectDescription extends ProjectSummary {
  description?: string;
  placementTemplate?: PlacementTemplate;
}

export interface AssociateDeviceWithPlacementRequest {
  projectName: ProjectName;
  placementName: PlacementName;
  deviceTemplateName: DeviceTemplateName;
  deviceId: DeviceId;
}

export interface DisassociateDeviceFromPlacementRequest {
  projectName: ProjectName;
  placementName: PlacementName;
  deviceTemplateName: DeviceTemplateName;
}

export interface CreatePlacementRequest {
  projectName: ProjectName;
  placementName: PlacementName;
  attributes?: AttributeMap;
}

export interface ListPlacementsRequest {
  projectName: ProjectName;
  nextToken?: string;
  maxResults?: number;
}

export interface CreateProjectRequest {
  projectName: ProjectName;
  description?: string;
  placementTemplate?: PlacementTemplate;
  tags?: TagMap;
}

export interface ListProjectsRequest {
  nextToken?: string;
  maxResults?: number;
}

export interface PlacementTargetRequest {
  projectName: ProjectName;
  placementName: PlacementName;
}

export interface UpdatePlacementRequest extends PlacementTargetRequest {
  attributes?: AttributeMap;
}

export interface ProjectTargetRequest {
  projectName: ProjectName;
}

export interface UpdateProjectRequest extends ProjectTargetRequest {
  description?: string;
  placementTemplate?: PlacementTemplate;
}

export interface DevicesInPlacementRequest extends PlacementTargetRequest {}

export interface ResourceArnRequest {
  resourceArn: string;
}

export interface TagResourceRequest extends ResourceArnRequest {
  tags: TagMap;
}

export interface UntagResourceRequest extends ResourceArnRequest {
  tagKeys: string[];
}

export interface ListProjectsResponse extends JsonObject {
  projects?: ProjectSummary[];
  nextToken?: string;
}

export interface ListPlacementsResponse extends JsonObject {
  placements?: PlacementSummary[];
  nextToken?: string;
}

export interface DescribeProjectResponse extends JsonObject {
  project?: ProjectDescription;
}

export interface DescribePlacementResponse extends JsonObject {
  placement?: PlacementDescription;
}

export interface GetDevicesInPlacementResponse extends JsonObject {
  devices?: Record<string, DeviceId>;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "PUT",
    path: "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
    operationId: "AssociateDeviceWithPlacement",
  },
  {
    method: "DELETE",
    path: "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
    operationId: "DisassociateDeviceFromPlacement",
  },
  {
    method: "POST",
    path: "/projects/{projectName}/placements",
    operationId: "CreatePlacement",
  },
  {
    method: "GET",
    path: "/projects/{projectName}/placements",
    operationId: "ListPlacements",
  },
  { method: "POST", path: "/projects", operationId: "CreateProject" },
  { method: "GET", path: "/projects", operationId: "ListProjects" },
  {
    method: "DELETE",
    path: "/projects/{projectName}/placements/{placementName}",
    operationId: "DeletePlacement",
  },
  {
    method: "GET",
    path: "/projects/{projectName}/placements/{placementName}",
    operationId: "DescribePlacement",
  },
  {
    method: "PUT",
    path: "/projects/{projectName}/placements/{placementName}",
    operationId: "UpdatePlacement",
  },
  { method: "DELETE", path: "/projects/{projectName}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectName}", operationId: "DescribeProject" },
  { method: "PUT", path: "/projects/{projectName}", operationId: "UpdateProject" },
  {
    method: "GET",
    path: "/projects/{projectName}/placements/{placementName}/devices",
    operationId: "GetDevicesInPlacement",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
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
 * Client for the AWS IoT 1-Click Projects API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class Iot1ClickProjectsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Iot1ClickProjectsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://projects.iot1click.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new Iot1ClickProjectsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Iot1ClickProjectsApiError) {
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
    throw lastError;
  }

  /** Associates a physical device with a placement. */
  associateDeviceWithPlacement(
    input: AssociateDeviceWithPlacementRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath(
      "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
      {
        projectName: input.projectName,
        placementName: input.placementName,
        deviceTemplateName: input.deviceTemplateName,
      }
    );
    return this.request<JsonObject>(
      "AssociateDeviceWithPlacement",
      "PUT",
      path,
      { deviceId: input.deviceId },
      options
    );
  }

  /** Removes a physical device from a placement. */
  disassociateDeviceFromPlacement(
    input: DisassociateDeviceFromPlacementRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath(
      "/projects/{projectName}/placements/{placementName}/devices/{deviceTemplateName}",
      {
        projectName: input.projectName,
        placementName: input.placementName,
        deviceTemplateName: input.deviceTemplateName,
      }
    );
    return this.request<JsonObject>(
      "DisassociateDeviceFromPlacement",
      "DELETE",
      path,
      undefined,
      options
    );
  }

  /** Creates an empty placement inside a project. */
  createPlacement(input: CreatePlacementRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/projects/{projectName}/placements", {
      projectName: input.projectName,
    });
    const body: JsonObject = { placementName: input.placementName };
    if (input.attributes !== undefined) {
      body.attributes = input.attributes;
    }
    return this.request<JsonObject>("CreatePlacement", "POST", path, body, options);
  }

  /** Lists the placement(s) of a project. */
  listPlacements(
    input: ListPlacementsRequest,
    options?: RequestOptions
  ): Promise<ListPlacementsResponse> {
    const path = appendQuery(
      expandPath("/projects/{projectName}/placements", { projectName: input.projectName }),
      { nextToken: input.nextToken, maxResults: input.maxResults }
    );
    return this.request<ListPlacementsResponse>("ListPlacements", "GET", path, undefined, options);
  }

  /** Creates an empty project with a placement template. */
  createProject(input: CreateProjectRequest, options?: RequestOptions): Promise<JsonObject> {
    const body: JsonObject = { projectName: input.projectName };
    if (input.description !== undefined) {
      body.description = input.description;
    }
    if (input.placementTemplate !== undefined) {
      body.placementTemplate = input.placementTemplate;
    }
    if (input.tags !== undefined) {
      body.tags = input.tags;
    }
    return this.request<JsonObject>("CreateProject", "POST", "/projects", body, options);
  }

  /** Lists the project(s) associated with your account and region. */
  listProjects(input: ListProjectsRequest = {}, options?: RequestOptions): Promise<ListProjectsResponse> {
    const path = appendQuery("/projects", {
      nextToken: input.nextToken,
      maxResults: input.maxResults,
    });
    return this.request<ListProjectsResponse>("ListProjects", "GET", path, undefined, options);
  }

  /** Deletes a placement that has no devices associated with it. */
  deletePlacement(input: PlacementTargetRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/projects/{projectName}/placements/{placementName}", {
      projectName: input.projectName,
      placementName: input.placementName,
    });
    return this.request<JsonObject>("DeletePlacement", "DELETE", path, undefined, options);
  }

  /** Describes a placement in a project. */
  describePlacement(
    input: PlacementTargetRequest,
    options?: RequestOptions
  ): Promise<DescribePlacementResponse> {
    const path = expandPath("/projects/{projectName}/placements/{placementName}", {
      projectName: input.projectName,
      placementName: input.placementName,
    });
    return this.request<DescribePlacementResponse>(
      "DescribePlacement",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Updates a placement with the given attributes. */
  updatePlacement(input: UpdatePlacementRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/projects/{projectName}/placements/{placementName}", {
      projectName: input.projectName,
      placementName: input.placementName,
    });
    const body: JsonObject = {};
    if (input.attributes !== undefined) {
      body.attributes = input.attributes;
    }
    return this.request<JsonObject>("UpdatePlacement", "PUT", path, body, options);
  }

  /** Deletes a project that has no placements associated with it. */
  deleteProject(input: ProjectTargetRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/projects/{projectName}", { projectName: input.projectName });
    return this.request<JsonObject>("DeleteProject", "DELETE", path, undefined, options);
  }

  /** Returns an object describing a project. */
  describeProject(
    input: ProjectTargetRequest,
    options?: RequestOptions
  ): Promise<DescribeProjectResponse> {
    const path = expandPath("/projects/{projectName}", { projectName: input.projectName });
    return this.request<DescribeProjectResponse>("DescribeProject", "GET", path, undefined, options);
  }

  /** Updates a project; only the values you pass are changed. */
  updateProject(input: UpdateProjectRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/projects/{projectName}", { projectName: input.projectName });
    const body: JsonObject = {};
    if (input.description !== undefined) {
      body.description = input.description;
    }
    if (input.placementTemplate !== undefined) {
      body.placementTemplate = input.placementTemplate;
    }
    return this.request<JsonObject>("UpdateProject", "PUT", path, body, options);
  }

  /** Returns an object enumerating the devices in a placement. */
  getDevicesInPlacement(
    input: DevicesInPlacementRequest,
    options?: RequestOptions
  ): Promise<GetDevicesInPlacementResponse> {
    const path = expandPath("/projects/{projectName}/placements/{placementName}/devices", {
      projectName: input.projectName,
      placementName: input.placementName,
    });
    return this.request<GetDevicesInPlacementResponse>(
      "GetDevicesInPlacement",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Lists the tags assigned to a resource. */
  listTagsForResource(
    input: ResourceArnRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const path = expandPath("/tags/{resourceArn}", { resourceArn: input.resourceArn });
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      path,
      undefined,
      options
    );
  }

  /** Creates or modifies tags for a resource. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = expandPath("/tags/{resourceArn}", { resourceArn: input.resourceArn });
    return this.request<JsonObject>("TagResource", "POST", path, { tags: input.tags }, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(expandPath("/tags/{resourceArn}", { resourceArn: input.resourceArn }), {
      tagKeys: input.tagKeys,
    });
    return this.request<JsonObject>("UntagResource", "DELETE", path, undefined, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: Iot1ClickProjectsClientConfig = {}
): Iot1ClickProjectsClient {
  return new Iot1ClickProjectsClient(config);
}
