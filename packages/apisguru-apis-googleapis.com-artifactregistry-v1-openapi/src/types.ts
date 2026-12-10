/**
 * TypeScript surface for the Google Artifact Registry API v1.
 *
 * Every interface mirrors a `components.schemas` entry of
 * `specs/valid/apisguru-apis-googleapis.com-artifactregistry-v1-openapi.json`.
 * OpenAPI `additionalProperties` maps become `Record` types, `int64`/`byte`
 * fields become `string` (JSON wire encoding) and every field is optional
 * because the API omits unset fields.
 */

/** Arbitrary JSON object used for free-form `additionalProperties` maps. */
export type JsonObject = Record<string, unknown>;

/** A detailed representation of an Apt artifact. */
export interface AptArtifact {
  architecture?: string;
  component?: string;
  controlFile?: string;
  name?: string;
  packageName?: string;
  packageType?: string;
}

/** Publicly available Apt repositories constructed from a base and a path. */
export interface GoogleDevtoolsArtifactregistryV1RemoteRepositoryConfigAptRepositoryPublicRepository {
  repositoryBase?: string;
  repositoryPath?: string;
}

/** Publicly available Yum repositories constructed from a base and a path. */
export interface GoogleDevtoolsArtifactregistryV1RemoteRepositoryConfigYumRepositoryPublicRepository {
  repositoryBase?: string;
  repositoryPath?: string;
}

/** Configuration for an Apt remote repository. */
export interface AptRepository {
  publicRepository?: GoogleDevtoolsArtifactregistryV1RemoteRepositoryConfigAptRepositoryPublicRepository;
}

/** The metadata of a long-running operation that deletes multiple versions. */
export interface BatchDeleteVersionsMetadata {
  failedVersions?: string[];
}

/** The request to delete multiple versions across a repository. */
export interface BatchDeleteVersionsRequest {
  names?: string[];
  validateOnly?: boolean;
}

/** Represents a textual expression in the Common Expression Language. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates `members`, or principals, with a `role`. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** A set of conditions attached to a cleanup policy. */
export interface CleanupPolicyCondition {
  newerThan?: string;
  olderThan?: string;
  packageNamePrefixes?: string[];
  tagPrefixes?: string[];
  tagState?: string;
  versionNamePrefixes?: string[];
}

/** Alternate cleanup policy condition retaining a minimum number of versions. */
export interface CleanupPolicyMostRecentVersions {
  keepCount?: number;
  packageNamePrefixes?: string[];
}

/** Artifact policy configuration for repository cleanup policies. */
export interface CleanupPolicy {
  action?: string;
  condition?: CleanupPolicyCondition;
  id?: string;
  mostRecentVersions?: CleanupPolicyMostRecentVersions;
}

/** DockerImage represents a docker artifact. */
export interface DockerImage {
  buildTime?: string;
  imageSizeBytes?: string;
  mediaType?: string;
  name?: string;
  tags?: string[];
  updateTime?: string;
  uploadTime?: string;
  uri?: string;
}

/** Configuration for a Docker remote repository. */
export interface DockerRepository {
  publicRepository?: string;
}

/** Docker related repository details. */
export interface DockerRepositoryConfig {
  immutableTags?: boolean;
}

/** A generic empty message. */
export interface Empty {
  [key: string]: never;
}

/** GoModule represents a Go module. */
export interface GoModule {
  createTime?: string;
  name?: string;
  updateTime?: string;
  version?: string;
}

/** A detailed representation of a GooGet artifact. */
export interface GoogetArtifact {
  architecture?: string;
  name?: string;
  packageName?: string;
}

/** A hash of file content. */
export interface Hash {
  type?: string;
  value?: string;
}

/** Files store content that is potentially associated with Packages or Versions. */
export interface GoogleDevtoolsArtifactregistryV1File {
  createTime?: string;
  fetchTime?: string;
  hashes?: Hash[];
  name?: string;
  owner?: string;
  sizeBytes?: string;
  updateTime?: string;
}

/** Error information explaining why a package was not imported. */
export interface ImportAptArtifactsErrorInfo {
  error?: Status;
  gcsSource?: ImportAptArtifactsGcsSource;
}

/** Google Cloud Storage location where the artifacts currently reside. */
export interface ImportAptArtifactsGcsSource {
  uris?: string[];
  useWildcards?: boolean;
}

/** The operation metadata for importing Apt artifacts. */
export interface ImportAptArtifactsMetadata {
  [key: string]: never;
}

/** The request to import new Apt artifacts. */
export interface ImportAptArtifactsRequest {
  gcsSource?: ImportAptArtifactsGcsSource;
}

/** The response message from importing Apt artifacts. */
export interface ImportAptArtifactsResponse {
  aptArtifacts?: AptArtifact[];
  errors?: ImportAptArtifactsErrorInfo[];
}

/** Error information explaining why a GooGet package was not imported. */
export interface ImportGoogetArtifactsErrorInfo {
  error?: Status;
  gcsSource?: ImportGoogetArtifactsGcsSource;
}

/** Google Cloud Storage location where the GooGet artifacts reside. */
export interface ImportGoogetArtifactsGcsSource {
  uris?: string[];
  useWildcards?: boolean;
}

/** The operation metadata for importing GooGet artifacts. */
export interface ImportGoogetArtifactsMetadata {
  [key: string]: never;
}

/** The request to import new GooGet artifacts. */
export interface ImportGoogetArtifactsRequest {
  gcsSource?: ImportGoogetArtifactsGcsSource;
}

/** The response message from importing GooGet artifacts. */
export interface ImportGoogetArtifactsResponse {
  errors?: ImportGoogetArtifactsErrorInfo[];
  googetArtifacts?: GoogetArtifact[];
}

/** Error information explaining why a Yum package was not imported. */
export interface ImportYumArtifactsErrorInfo {
  error?: Status;
  gcsSource?: ImportYumArtifactsGcsSource;
}

/** Google Cloud Storage location where the Yum artifacts reside. */
export interface ImportYumArtifactsGcsSource {
  uris?: string[];
  useWildcards?: boolean;
}

/** The operation metadata for importing Yum artifacts. */
export interface ImportYumArtifactsMetadata {
  [key: string]: never;
}

/** The request to import new Yum artifacts. */
export interface ImportYumArtifactsRequest {
  gcsSource?: ImportYumArtifactsGcsSource;
}

/** The response message from importing Yum artifacts. */
export interface ImportYumArtifactsResponse {
  errors?: ImportYumArtifactsErrorInfo[];
  yumArtifacts?: YumArtifact[];
}

/** A detailed representation of a KFP artifact. */
export interface KfpArtifact {
  name?: string;
  version?: string;
}

/** The response from listing docker images. */
export interface ListDockerImagesResponse {
  dockerImages?: DockerImage[];
  nextPageToken?: string;
}

/** The response from listing files. */
export interface ListFilesResponse {
  files?: GoogleDevtoolsArtifactregistryV1File[];
  nextPageToken?: string;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: JsonObject;
  name?: string;
}

/** The response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** MavenArtifact represents a maven artifact. */
export interface MavenArtifact {
  artifactId?: string;
  createTime?: string;
  groupId?: string;
  name?: string;
  pomUri?: string;
  updateTime?: string;
  version?: string;
}

/** The response from listing maven artifacts. */
export interface ListMavenArtifactsResponse {
  mavenArtifacts?: MavenArtifact[];
  nextPageToken?: string;
}

/** NpmPackage represents an npm artifact. */
export interface NpmPackage {
  createTime?: string;
  name?: string;
  packageName?: string;
  tags?: string[];
  updateTime?: string;
  version?: string;
}

/** The response from listing npm packages. */
export interface ListNpmPackagesResponse {
  nextPageToken?: string;
  npmPackages?: NpmPackage[];
}

/** Packages are named collections of versions. */
export interface Package {
  createTime?: string;
  displayName?: string;
  name?: string;
  updateTime?: string;
}

/** The response from listing packages. */
export interface ListPackagesResponse {
  nextPageToken?: string;
  packages?: Package[];
}

/** PythonPackage represents a python artifact. */
export interface PythonPackage {
  createTime?: string;
  name?: string;
  packageName?: string;
  updateTime?: string;
  uri?: string;
  version?: string;
}

/** The response from listing python packages. */
export interface ListPythonPackagesResponse {
  nextPageToken?: string;
  pythonPackages?: PythonPackage[];
}

/** The `Status` type defines a logical error model. */
export interface Status {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** This resource represents a long-running operation. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: JsonObject;
  name?: string;
  response?: JsonObject;
}

/** Metadata type for long-running operations, currently empty. */
export interface OperationMetadata {
  [key: string]: never;
}

/** MavenRepositoryConfig is maven related repository details. */
export interface MavenRepositoryConfig {
  allowSnapshotOverwrites?: boolean;
  versionPolicy?: string;
}

/** Configuration for a Maven remote repository. */
export interface MavenRepository {
  publicRepository?: string;
}

/** Configuration for an Npm remote repository. */
export interface NpmRepository {
  publicRepository?: string;
}

/** Configuration for a Python remote repository. */
export interface PythonRepository {
  publicRepository?: string;
}

/** Username and password credentials. */
export interface UsernamePasswordCredentials {
  passwordSecretVersion?: string;
  username?: string;
}

/** The credentials to access the remote repository. */
export interface UpstreamCredentials {
  usernamePasswordCredentials?: UsernamePasswordCredentials;
}

/** Configuration for a Yum remote repository. */
export interface YumRepository {
  publicRepository?: GoogleDevtoolsArtifactregistryV1RemoteRepositoryConfigYumRepositoryPublicRepository;
}

/** Remote repository configuration. */
export interface RemoteRepositoryConfig {
  aptRepository?: AptRepository;
  description?: string;
  dockerRepository?: DockerRepository;
  mavenRepository?: MavenRepository;
  npmRepository?: NpmRepository;
  pythonRepository?: PythonRepository;
  upstreamCredentials?: UpstreamCredentials;
  yumRepository?: YumRepository;
}

/** Artifact policy configuration for the repository contents. */
export interface UpstreamPolicy {
  id?: string;
  priority?: number;
  repository?: string;
}

/** Virtual repository configuration. */
export interface VirtualRepositoryConfig {
  upstreamPolicies?: UpstreamPolicy[];
}

/** A Repository for storing artifacts with a specific format. */
export interface Repository {
  cleanupPolicies?: Record<string, CleanupPolicy>;
  cleanupPolicyDryRun?: boolean;
  createTime?: string;
  description?: string;
  disallowUnspecifiedMode?: boolean;
  dockerConfig?: DockerRepositoryConfig;
  format?: string;
  kmsKeyName?: string;
  labels?: Record<string, string>;
  mavenConfig?: MavenRepositoryConfig;
  mode?: string;
  name?: string;
  remoteRepositoryConfig?: RemoteRepositoryConfig;
  satisfiesPzs?: boolean;
  sizeBytes?: string;
  updateTime?: string;
  virtualRepositoryConfig?: VirtualRepositoryConfig;
}

/** The response from listing repositories. */
export interface ListRepositoriesResponse {
  nextPageToken?: string;
  repositories?: Repository[];
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** The Artifact Registry settings that apply to a Project. */
export interface ProjectSettings {
  legacyRedirectionState?: string;
  name?: string;
}

/** Tags point to a version and represent an alternative name. */
export interface Tag {
  name?: string;
  version?: string;
}

/** The response from listing tags. */
export interface ListTagsResponse {
  nextPageToken?: string;
  tags?: Tag[];
}

/** The body of a version resource. */
export interface Version {
  createTime?: string;
  description?: string;
  metadata?: JsonObject;
  name?: string;
  relatedTags?: Tag[];
  updateTime?: string;
}

/** The response from listing versions. */
export interface ListVersionsResponse {
  nextPageToken?: string;
  versions?: Version[];
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** The response to upload an Apt artifact. */
export interface UploadAptArtifactMediaResponse {
  operation?: Operation;
}

/** The operation metadata for uploading Apt artifacts. */
export interface UploadAptArtifactMetadata {
  [key: string]: never;
}

/** The request to upload an Apt artifact. */
export interface UploadAptArtifactRequest {
  [key: string]: never;
}

/** The response of the completed Apt artifact upload operation. */
export interface UploadAptArtifactResponse {
  aptArtifacts?: AptArtifact[];
}

/** The response to upload a Go module. */
export interface UploadGoModuleMediaResponse {
  operation?: Operation;
}

/** The operation metadata for uploading Go modules. */
export interface UploadGoModuleMetadata {
  [key: string]: never;
}

/** The request to upload a Go module. */
export interface UploadGoModuleRequest {
  [key: string]: never;
}

/** The response to upload a GooGet artifact. */
export interface UploadGoogetArtifactMediaResponse {
  operation?: Operation;
}

/** The operation metadata for uploading GooGet artifacts. */
export interface UploadGoogetArtifactMetadata {
  [key: string]: never;
}

/** The request to upload a GooGet artifact. */
export interface UploadGoogetArtifactRequest {
  [key: string]: never;
}

/** The response of the completed GooGet artifact upload operation. */
export interface UploadGoogetArtifactResponse {
  googetArtifacts?: GoogetArtifact[];
}

/** The response to upload a KFP artifact. */
export interface UploadKfpArtifactMediaResponse {
  operation?: Operation;
}

/** The operation metadata for uploading KFP artifacts. */
export interface UploadKfpArtifactMetadata {
  [key: string]: never;
}

/** The request to upload a KFP artifact. */
export interface UploadKfpArtifactRequest {
  description?: string;
  tags?: string[];
}

/** The response to upload a Yum artifact. */
export interface UploadYumArtifactMediaResponse {
  operation?: Operation;
}

/** The operation metadata for uploading Yum artifacts. */
export interface UploadYumArtifactMetadata {
  [key: string]: never;
}

/** The request to upload a Yum artifact. */
export interface UploadYumArtifactRequest {
  [key: string]: never;
}

/** The response of the completed Yum artifact upload operation. */
export interface UploadYumArtifactResponse {
  yumArtifacts?: YumArtifact[];
}

/** The Artifact Registry VPC SC config that applies to a Project. */
export interface VPCSCConfig {
  name?: string;
  vpcscPolicy?: string;
}

/** A detailed representation of a Yum artifact. */
export interface YumArtifact {
  architecture?: string;
  name?: string;
  packageName?: string;
  packageType?: string;
}
