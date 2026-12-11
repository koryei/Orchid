/**
 * Zero-dependency TypeScript SDK for Amazon FSx (2018-03-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-fsx-2018-03-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link FsxClient}. */
export interface FsxClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FsxApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FsxApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://fsx.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSSimbaAPIService_v20180301";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Globally unique file system identifier such as `fs-0123456789abcdef0`. */
export type FileSystemId = string;
/** Volume identifier such as `fsvol-0123456789abcdef0`. */
export type VolumeId = string;
/** Backup identifier such as `backup-0123456789abcdef0`. */
export type BackupId = string;
/** Snapshot identifier such as `fsvolsnap-0123456789abcdef0`. */
export type SnapshotId = string;
/** File cache identifier such as `fc-0123456789abcdef0`. */
export type FileCacheId = string;
/** Data repository task identifier. */
export type TaskId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Lifecycle of a backup. */
export type BackupLifecycle =
  | "AVAILABLE"
  | "CREATING"
  | "TRANSFERRING"
  | "DELETED"
  | "FAILED"
  | "PENDING"
  | "COPYING";
/** Lifecycle of a file system. */
export type FileSystemLifecycle =
  | "AVAILABLE"
  | "CREATING"
  | "FAILED"
  | "DELETING"
  | "MISCONFIGURED"
  | "UPDATING"
  | "MISCONFIGURED_UNAVAILABLE";
/** Lifecycle of a volume. */
export type VolumeLifecycle = "CREATING" | "CREATED" | "DELETING" | "FAILED" | "MISCONFIGURED" | "PENDING" | "AVAILABLE";
/** Lifecycle of a snapshot. */
export type SnapshotLifecycle = "PENDING" | "CREATING" | "DELETING" | "AVAILABLE";
/** Lifecycle of a file cache. */
export type FileCacheLifecycle = "AVAILABLE" | "CREATING" | "DELETING" | "UPDATING" | "FAILED";
/** Lifecycle of a data repository task. */
export type DataRepositoryTaskLifecycle =
  | "PENDING"
  | "EXECUTING"
  | "FAILED"
  | "SUCCEEDED"
  | "CANCELED"
  | "CANCELING";

/** A key/value tag attached to an Amazon FSx resource. */
export interface Tag extends JsonObject {
  Key?: string;
  Value?: string;
}

/** A DNS alias associated with a file system. */
export interface Alias extends JsonObject {
  Name?: string;
  Lifecycle?: "AVAILABLE" | "CREATING" | "DELETING" | "CREATE_FAILED" | "DELETE_FAILED";
}

/** An administrative action in progress on a resource. */
export interface AdministrativeAction extends JsonObject {
  AdministrativeActionType?: string;
  ProgressPercent?: number;
  Status?: string;
}

/** A file system backup. */
export interface Backup extends JsonObject {
  BackupId?: BackupId;
  Lifecycle?: BackupLifecycle;
  Type?: "AUTOMATIC" | "USER_INITIATED" | "AWS_BACKUP";
  ProgressPercent?: number;
  CreationTime?: string;
  ResourceARN?: string;
  Tags?: Tag[];
  FileSystem?: FileSystem;
  Volume?: Volume;
}

/** A data repository association between a file system or cache and a repository. */
export interface DataRepositoryAssociation extends JsonObject {
  AssociationId?: string;
  ResourceARN?: string;
  FileSystemId?: FileSystemId;
  FileCacheId?: FileCacheId;
  Lifecycle?: string;
  FileSystemPath?: string;
  DataRepositoryPath?: string;
  BatchImportMetaDataOnCreate?: boolean;
  ImportedFileChunkSize?: number;
  Tags?: Tag[];
}

/** A data repository task. */
export interface DataRepositoryTask extends JsonObject {
  TaskId?: TaskId;
  Lifecycle?: DataRepositoryTaskLifecycle;
  Type?: "EXPORT_TO_REPOSITORY" | "IMPORT_METADATA_FROM_REPOSITORY" | "RELEASE_DATA_FROM_FILESYSTEM" | "AUTO_RELEASE_DATA";
  CreationTime?: string;
  StartTime?: string;
  EndTime?: string;
  ResourceARN?: string;
  FileSystemId?: FileSystemId;
  FileCacheId?: FileCacheId;
  Tags?: Tag[];
  Paths?: string[];
}

/** An Amazon File Cache resource. */
export interface FileCache extends JsonObject {
  FileCacheId?: FileCacheId;
  Lifecycle?: FileCacheLifecycle;
  FileCacheType?: "LUSTRE";
  FileCacheTypeVersion?: string;
  StorageCapacity?: number;
  VpcId?: string;
  SubnetIds?: string[];
  DNSName?: string;
  ResourceARN?: string;
  Tags?: Tag[];
}

/** An Amazon FSx file system. */
export interface FileSystem extends JsonObject {
  FileSystemId?: FileSystemId;
  FileSystemType?: "WINDOWS" | "LUSTRE" | "ONTAP" | "OPENZFS";
  Lifecycle?: FileSystemLifecycle;
  StorageCapacity?: number;
  StorageType?: "SSD" | "HDD";
  VpcId?: string;
  SubnetIds?: string[];
  DNSName?: string;
  ResourceARN?: string;
  Tags?: Tag[];
  AdministrativeActions?: AdministrativeAction[];
}

/** An Amazon FSx for OpenZFS snapshot. */
export interface Snapshot extends JsonObject {
  SnapshotId?: SnapshotId;
  Name?: string;
  VolumeId?: VolumeId;
  Lifecycle?: SnapshotLifecycle;
  CreationTime?: string;
  ResourceARN?: string;
  Tags?: Tag[];
}

/** An Amazon FSx for NetApp ONTAP storage virtual machine. */
export interface StorageVirtualMachine extends JsonObject {
  StorageVirtualMachineId?: string;
  FileSystemId?: FileSystemId;
  Name?: string;
  Lifecycle?: string;
  ResourceARN?: string;
  Tags?: Tag[];
}

/** An Amazon FSx for NetApp ONTAP or OpenZFS volume. */
export interface Volume extends JsonObject {
  VolumeId?: VolumeId;
  FileSystemId?: FileSystemId;
  Name?: string;
  VolumeType?: "ONTAP" | "OPENZFS";
  Lifecycle?: VolumeLifecycle;
  ResourceARN?: string;
  Tags?: Tag[];
  AdministrativeActions?: AdministrativeAction[];
}

/** Response payload shape for every operation. */
export interface FsxResponses {
  AssociateFileSystemAliases: { Aliases?: Alias[] };
  CancelDataRepositoryTask: { Lifecycle?: DataRepositoryTaskLifecycle; TaskId?: TaskId };
  CopyBackup: { Backup?: Backup };
  CreateBackup: { Backup?: Backup };
  CreateDataRepositoryAssociation: { Association?: DataRepositoryAssociation };
  CreateDataRepositoryTask: { DataRepositoryTask?: DataRepositoryTask };
  CreateFileCache: { FileCache?: FileCache };
  CreateFileSystem: { FileSystem?: FileSystem };
  CreateFileSystemFromBackup: { FileSystem?: FileSystem };
  CreateSnapshot: { Snapshot?: Snapshot };
  CreateStorageVirtualMachine: { StorageVirtualMachine?: StorageVirtualMachine };
  CreateVolume: { Volume?: Volume };
  CreateVolumeFromBackup: { Volume?: Volume };
  DeleteBackup: { BackupId?: BackupId; Lifecycle?: BackupLifecycle };
  DeleteDataRepositoryAssociation: { AssociationId?: string; Lifecycle?: string; DeleteDataInFileSystem?: boolean };
  DeleteFileCache: { FileCacheId?: FileCacheId; Lifecycle?: FileCacheLifecycle };
  DeleteFileSystem: { FileSystemId?: FileSystemId; Lifecycle?: FileSystemLifecycle };
  DeleteSnapshot: { SnapshotId?: SnapshotId; Lifecycle?: SnapshotLifecycle };
  DeleteStorageVirtualMachine: { StorageVirtualMachineId?: string; Lifecycle?: string };
  DeleteVolume: { VolumeId?: VolumeId; Lifecycle?: VolumeLifecycle };
  DescribeBackups: { Backups?: Backup[]; NextToken?: NextToken };
  DescribeDataRepositoryAssociations: { Associations?: DataRepositoryAssociation[]; NextToken?: NextToken };
  DescribeDataRepositoryTasks: { DataRepositoryTasks?: DataRepositoryTask[]; NextToken?: NextToken };
  DescribeFileCaches: { FileCaches?: FileCache[]; NextToken?: NextToken };
  DescribeFileSystemAliases: { Aliases?: Alias[]; NextToken?: NextToken };
  DescribeFileSystems: { FileSystems?: FileSystem[]; NextToken?: NextToken };
  DescribeSnapshots: { Snapshots?: Snapshot[]; NextToken?: NextToken };
  DescribeStorageVirtualMachines: { StorageVirtualMachines?: StorageVirtualMachine[]; NextToken?: NextToken };
  DescribeVolumes: { Volumes?: Volume[]; NextToken?: NextToken };
  DisassociateFileSystemAliases: { Aliases?: Alias[] };
  ListTagsForResource: { Tags?: Tag[]; NextToken?: NextToken };
  ReleaseFileSystemNfsV3Locks: { FileSystem?: FileSystem };
  RestoreVolumeFromSnapshot: { VolumeId?: VolumeId; Lifecycle?: VolumeLifecycle };
  TagResource: JsonObject;
  UntagResource: JsonObject;
  UpdateDataRepositoryAssociation: { Association?: DataRepositoryAssociation };
  UpdateFileCache: { FileCache?: FileCache };
  UpdateFileSystem: { FileSystem?: FileSystem };
  UpdateSnapshot: { Snapshot?: Snapshot };
  UpdateStorageVirtualMachine: { StorageVirtualMachine?: StorageVirtualMachine };
  UpdateVolume: { Volume?: Volume };
}

/** Union of every operation identifier. */
export type FsxOperationId = keyof FsxResponses;

/** Typed response for one operation, plus any extra fields the service returns. */
export type FsxResponse<K extends FsxOperationId> = FsxResponses[K] & JsonObject;

/** Request payload accepted by every operation. */
export type FsxRequest = JsonObject;

function endpoint(operationId: FsxOperationId): EndpointSpec {
  return { method: "POST", path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`, operationId };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("AssociateFileSystemAliases"),
  endpoint("CancelDataRepositoryTask"),
  endpoint("CopyBackup"),
  endpoint("CreateBackup"),
  endpoint("CreateDataRepositoryAssociation"),
  endpoint("CreateDataRepositoryTask"),
  endpoint("CreateFileCache"),
  endpoint("CreateFileSystem"),
  endpoint("CreateFileSystemFromBackup"),
  endpoint("CreateSnapshot"),
  endpoint("CreateStorageVirtualMachine"),
  endpoint("CreateVolume"),
  endpoint("CreateVolumeFromBackup"),
  endpoint("DeleteBackup"),
  endpoint("DeleteDataRepositoryAssociation"),
  endpoint("DeleteFileCache"),
  endpoint("DeleteFileSystem"),
  endpoint("DeleteSnapshot"),
  endpoint("DeleteStorageVirtualMachine"),
  endpoint("DeleteVolume"),
  endpoint("DescribeBackups"),
  endpoint("DescribeDataRepositoryAssociations"),
  endpoint("DescribeDataRepositoryTasks"),
  endpoint("DescribeFileCaches"),
  endpoint("DescribeFileSystemAliases"),
  endpoint("DescribeFileSystems"),
  endpoint("DescribeSnapshots"),
  endpoint("DescribeStorageVirtualMachines"),
  endpoint("DescribeVolumes"),
  endpoint("DisassociateFileSystemAliases"),
  endpoint("ListTagsForResource"),
  endpoint("ReleaseFileSystemNfsV3Locks"),
  endpoint("RestoreVolumeFromSnapshot"),
  endpoint("TagResource"),
  endpoint("UntagResource"),
  endpoint("UpdateDataRepositoryAssociation"),
  endpoint("UpdateFileCache"),
  endpoint("UpdateFileSystem"),
  endpoint("UpdateSnapshot"),
  endpoint("UpdateStorageVirtualMachine"),
  endpoint("UpdateVolume"),
];

const ENDPOINT_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((e) => [e.operationId, e]));

const PAGINATED = new Set<string>([
  "DescribeBackups",
  "DescribeDataRepositoryAssociations",
  "DescribeDataRepositoryTasks",
  "DescribeFileCaches",
  "DescribeFileSystemAliases",
  "DescribeFileSystems",
  "DescribeSnapshots",
  "DescribeStorageVirtualMachines",
  "DescribeVolumes",
  "ListTagsForResource",
]);

function asParam(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

/** Appends the MaxResults/NextToken query parameters a paginated operation declares. */
function operationPath(endpointSpec: EndpointSpec, body: FsxRequest): string {
  if (!PAGINATED.has(endpointSpec.operationId)) {
    return endpointSpec.path;
  }
  return appendQuery(endpointSpec.path, {
    MaxResults: asParam(body.MaxResults),
    NextToken: asParam(body.NextToken),
  });
}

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
 * Client for Amazon FSx.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, origin
 * locking) live in one place so each endpoint method stays a thin, typed
 * wrapper around {@link FsxClient.invoke}.
 */
export class FsxClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FsxClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://fsx.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /**
   * Dispatches one OpenAPI operation by id, applying pagination query
   * parameters and the AWS JSON 1.1 `X-Amz-Target` header.
   */
  async invoke<K extends FsxOperationId>(
    operation: K,
    body: FsxRequest = {},
    options?: RequestOptions
  ): Promise<FsxResponse<K>> {
    const endpointSpec = ENDPOINT_BY_ID.get(operation);
    if (endpointSpec === undefined) {
      throw new Error(`Unknown FSx operation: ${operation}`);
    }
    const url = this.buildUrl(operationPath(endpointSpec, body));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operation}`);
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
          return (parsed ?? {}) as FsxResponse<K>;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FsxApiError(`HTTP ${response.status} for ${operation}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof FsxApiError) {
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

  /** Associates one or more DNS aliases with a file system. */
  associateFileSystemAliases(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"AssociateFileSystemAliases">> {
    return this.invoke("AssociateFileSystemAliases", body, options);
  }

  /** Cancels a pending or executing data repository task. */
  cancelDataRepositoryTask(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CancelDataRepositoryTask">> {
    return this.invoke("CancelDataRepositoryTask", body, options);
  }

  /** Copies a backup within or across regions. */
  copyBackup(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CopyBackup">> {
    return this.invoke("CopyBackup", body, options);
  }

  /** Creates a backup of a file system or volume. */
  createBackup(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateBackup">> {
    return this.invoke("CreateBackup", body, options);
  }

  /** Creates a data repository association on a file system. */
  createDataRepositoryAssociation(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateDataRepositoryAssociation">> {
    return this.invoke("CreateDataRepositoryAssociation", body, options);
  }

  /** Creates a data repository task. */
  createDataRepositoryTask(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateDataRepositoryTask">> {
    return this.invoke("CreateDataRepositoryTask", body, options);
  }

  /** Creates an Amazon File Cache resource. */
  createFileCache(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateFileCache">> {
    return this.invoke("CreateFileCache", body, options);
  }

  /** Creates a new, empty Amazon FSx file system. */
  createFileSystem(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateFileSystem">> {
    return this.invoke("CreateFileSystem", body, options);
  }

  /** Creates a file system from an existing backup. */
  createFileSystemFromBackup(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateFileSystemFromBackup">> {
    return this.invoke("CreateFileSystemFromBackup", body, options);
  }

  /** Creates a snapshot of an OpenZFS volume. */
  createSnapshot(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateSnapshot">> {
    return this.invoke("CreateSnapshot", body, options);
  }

  /** Creates a storage virtual machine for an ONTAP file system. */
  createStorageVirtualMachine(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateStorageVirtualMachine">> {
    return this.invoke("CreateStorageVirtualMachine", body, options);
  }

  /** Creates an ONTAP or OpenZFS volume. */
  createVolume(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateVolume">> {
    return this.invoke("CreateVolume", body, options);
  }

  /** Creates an ONTAP volume from an existing volume backup. */
  createVolumeFromBackup(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"CreateVolumeFromBackup">> {
    return this.invoke("CreateVolumeFromBackup", body, options);
  }

  /** Deletes a backup. */
  deleteBackup(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteBackup">> {
    return this.invoke("DeleteBackup", body, options);
  }

  /** Deletes a data repository association. */
  deleteDataRepositoryAssociation(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteDataRepositoryAssociation">> {
    return this.invoke("DeleteDataRepositoryAssociation", body, options);
  }

  /** Deletes an Amazon File Cache resource. */
  deleteFileCache(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteFileCache">> {
    return this.invoke("DeleteFileCache", body, options);
  }

  /** Deletes a file system. */
  deleteFileSystem(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteFileSystem">> {
    return this.invoke("DeleteFileSystem", body, options);
  }

  /** Deletes an OpenZFS snapshot. */
  deleteSnapshot(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteSnapshot">> {
    return this.invoke("DeleteSnapshot", body, options);
  }

  /** Deletes an ONTAP storage virtual machine. */
  deleteStorageVirtualMachine(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteStorageVirtualMachine">> {
    return this.invoke("DeleteStorageVirtualMachine", body, options);
  }

  /** Deletes an ONTAP or OpenZFS volume. */
  deleteVolume(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DeleteVolume">> {
    return this.invoke("DeleteVolume", body, options);
  }

  /** Describes one or more backups. */
  describeBackups(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeBackups">> {
    return this.invoke("DescribeBackups", body, options);
  }

  /** Describes data repository associations. */
  describeDataRepositoryAssociations(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeDataRepositoryAssociations">> {
    return this.invoke("DescribeDataRepositoryAssociations", body, options);
  }

  /** Describes data repository tasks. */
  describeDataRepositoryTasks(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeDataRepositoryTasks">> {
    return this.invoke("DescribeDataRepositoryTasks", body, options);
  }

  /** Describes Amazon File Cache resources. */
  describeFileCaches(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeFileCaches">> {
    return this.invoke("DescribeFileCaches", body, options);
  }

  /** Describes the DNS aliases of a file system. */
  describeFileSystemAliases(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeFileSystemAliases">> {
    return this.invoke("DescribeFileSystemAliases", body, options);
  }

  /** Describes one or more file systems. */
  describeFileSystems(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeFileSystems">> {
    return this.invoke("DescribeFileSystems", body, options);
  }

  /** Describes OpenZFS snapshots. */
  describeSnapshots(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeSnapshots">> {
    return this.invoke("DescribeSnapshots", body, options);
  }

  /** Describes ONTAP storage virtual machines. */
  describeStorageVirtualMachines(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeStorageVirtualMachines">> {
    return this.invoke("DescribeStorageVirtualMachines", body, options);
  }

  /** Describes ONTAP or OpenZFS volumes. */
  describeVolumes(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DescribeVolumes">> {
    return this.invoke("DescribeVolumes", body, options);
  }

  /** Disassociates DNS aliases from a file system. */
  disassociateFileSystemAliases(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"DisassociateFileSystemAliases">> {
    return this.invoke("DisassociateFileSystemAliases", body, options);
  }

  /** Lists the tags of an Amazon FSx resource. */
  listTagsForResource(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"ListTagsForResource">> {
    return this.invoke("ListTagsForResource", body, options);
  }

  /** Releases NFS v3 locks held on an OpenZFS file system. */
  releaseFileSystemNfsV3Locks(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"ReleaseFileSystemNfsV3Locks">> {
    return this.invoke("ReleaseFileSystemNfsV3Locks", body, options);
  }

  /** Restores an OpenZFS volume to the state saved by a snapshot. */
  restoreVolumeFromSnapshot(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"RestoreVolumeFromSnapshot">> {
    return this.invoke("RestoreVolumeFromSnapshot", body, options);
  }

  /** Tags an Amazon FSx resource. */
  tagResource(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"TagResource">> {
    return this.invoke("TagResource", body, options);
  }

  /** Removes tags from an Amazon FSx resource. */
  untagResource(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UntagResource">> {
    return this.invoke("UntagResource", body, options);
  }

  /** Updates a data repository association. */
  updateDataRepositoryAssociation(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateDataRepositoryAssociation">> {
    return this.invoke("UpdateDataRepositoryAssociation", body, options);
  }

  /** Updates an Amazon File Cache resource. */
  updateFileCache(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateFileCache">> {
    return this.invoke("UpdateFileCache", body, options);
  }

  /** Updates the configuration of a file system. */
  updateFileSystem(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateFileSystem">> {
    return this.invoke("UpdateFileSystem", body, options);
  }

  /** Updates the name of an OpenZFS snapshot. */
  updateSnapshot(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateSnapshot">> {
    return this.invoke("UpdateSnapshot", body, options);
  }

  /** Updates an ONTAP storage virtual machine. */
  updateStorageVirtualMachine(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateStorageVirtualMachine">> {
    return this.invoke("UpdateStorageVirtualMachine", body, options);
  }

  /** Updates an ONTAP or OpenZFS volume. */
  updateVolume(body: FsxRequest = {}, options?: RequestOptions): Promise<FsxResponse<"UpdateVolume">> {
    return this.invoke("UpdateVolume", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: FsxClientConfig = {}): FsxClient {
  return new FsxClient(config);
}
