/**
 * Zero-dependency TypeScript SDK for the AWS Ground Station API (2019-05-23).
 *
 * The whole surface is described by one compact route table: each row is
 * `METHOD /path operationId`, optionally with a `#query` suffix for parameters
 * the OpenAPI document documents as a fragment. Method names, SDK_ENDPOINTS and
 * request paths are all derived from those rows, so one operation costs one
 * short string instead of a method body. Interfaces are type-only and vanish
 * from the emitted bundle.
 *
 * Transport uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. URL hardening lives in ./url, input hardening in ./guard and
 * single-flight token refresh in ./auth.
 */
import { TokenProvider } from "./auth";
import { assertBodySize, assertPlainJson, assertSafeHeader, dropPollutionKeys } from "./guard";
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link GroundStationClient}. */
export interface GroundStationClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Bearer token source; concurrent requests share one single-flight refresh. */
  authorization?: TokenProvider;
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://groundstation.${DEFAULT_REGION}.amazonaws.com`;

/** Service endpoint for `region`. */
function endpoint(region: string): string {
  return `https://groundstation.${region}.amazonaws.com`;
}

/** UUID identifying a contact, config, satellite, agent, ephemeris or task. */
export type Uuid = string;
/** ARN of a resource. */
export type Arn = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;

/** Kind of a `Config` resource. */
export type ConfigCapabilityType =
  | "antenna-downlink"
  | "antenna-downlink-demod-decode"
  | "antenna-uplink"
  | "dataflow-endpoint"
  | "tracking"
  | "uplink-echo"
  | "s3-recording";

/** Reservation status of a contact. */
export type ContactStatus =
  | "AVAILABLE"
  | "AWS_CANCELLED"
  | "AWS_FAILED"
  | "CANCELLED"
  | "CANCELLING"
  | "COMPLETED"
  | "FAILED"
  | "FAILED_TO_SCHEDULE"
  | "PASS"
  | "POSTPASS"
  | "PREPASS"
  | "SCHEDULED"
  | "SCHEDULING";

/** Lifecycle status of an ephemeris. */
export type EphemerisStatus = "VALIDATING" | "INVALID" | "ERROR" | "ENABLED" | "DISABLED" | "EXPIRED";

/** Status of an agent or one of its components. */
export type AgentStatus = "SUCCESS" | "FAILED" | "ACTIVE" | "INACTIVE";

/** Health of a capability or dataflow endpoint. */
export type CapabilityHealth = "UNHEALTHY" | "HEALTHY";

/** Reason a capability is in its current health state. */
export type CapabilityHealthReason =
  | "NO_REGISTERED_AGENT"
  | "INVALID_IP_OWNERSHIP"
  | "NOT_AUTHORIZED_TO_CREATE_SLR"
  | "UNVERIFIED_IP_OWNERSHIP"
  | "INITIALIZING_DATAPLANE"
  | "DATAPLANE_FAILURE"
  | "HEALTHY";

/** Tracking criticality of a config inside a mission profile. */
export type Criticality = "PREFERRED" | "REMOVED" | "REQUIRED";

/** Polarization of an antenna. */
export type Polarization = "LEFT_HAND" | "NONE" | "RIGHT_HAND";

/** Unit of a frequency value. */
export type FrequencyUnits = "GHz" | "MHz" | "kHz";
/** Unit of a bandwidth value. */
export type BandwidthUnits = "GHz" | "MHz" | "kHz";
/** Unit of an elevation angle. */
export type AngleUnits = "DEGREE_ANGLE" | "RADIAN";
/** Unit of an EIRP value. */
export type EirpUnits = "dBW";

/** Object that describes a frequency. */
export interface Frequency {
  units: FrequencyUnits;
  value: number;
}

/** Object that describes a frequency bandwidth. */
export interface FrequencyBandwidth {
  units: BandwidthUnits;
  value: number;
}

/** Object that represents EIRP. */
export interface Eirp {
  units: EirpUnits;
  value: number;
}

/** Elevation angle of a satellite during a contact. */
export interface Elevation {
  unit: AngleUnits;
  value: number;
}

/** Object that describes a spectral `Config`. */
export interface SpectrumConfig {
  bandwidth: FrequencyBandwidth;
  centerFrequency: Frequency;
  polarization?: Polarization;
}

/** Information about the uplink spectral `Config`. */
export interface UplinkSpectrumConfig {
  centerFrequency: Frequency;
  polarization?: Polarization;
}

/** Information about the decode `Config`. */
export interface DecodeConfig {
  unvalidatedJSON: string;
}

/** Information about the demodulation `Config`. */
export interface DemodulationConfig {
  unvalidatedJSON: string;
}

/** S3 object holding ephemeris data. */
export interface S3Object {
  bucket?: string;
  key?: string;
  version?: string;
}

/** Two-line element set (TLE) data. */
export interface TLEData {
  tleLine1: string;
  tleLine2: string;
  validTimeRange: { startTime: Timestamp; endTime: Timestamp };
}

/** Ephemeris data in Orbit Ephemeris Message (OEM) format. */
export interface OEMEphemeris {
  oemData?: string;
  s3Object?: S3Object;
}

/** Two-line element set (TLE) ephemeris. */
export interface TLEEphemeris {
  s3Object?: S3Object;
  tleData?: TLEData[];
}

/** Ephemeris data. */
export interface EphemerisData {
  oem?: OEMEphemeris;
  tle?: TLEEphemeris;
}

/** Information about the socket address. */
export interface SocketAddress {
  name: string;
  port: number;
}

/** A socket address with a port range. */
export interface RangedSocketAddress {
  name: string;
  portRange: { minimum: number; maximum: number };
}

/** Egress address of an agent endpoint with an optional MTU. */
export interface ConnectionDetails {
  mtu?: number;
  socketAddress: SocketAddress;
}

/** Ingress address of an agent endpoint with a port range and optional MTU. */
export interface RangedConnectionDetails {
  mtu?: number;
  socketAddress: RangedSocketAddress;
}

/** Information about a dataflow endpoint. */
export interface DataflowEndpoint {
  address?: SocketAddress;
  mtu?: number;
  name?: string;
  status?: "created" | "creating" | "deleted" | "deleting" | "failed";
}

/** Information about an agent endpoint. */
export interface AwsGroundStationAgentEndpoint {
  agentStatus?: AgentStatus;
  auditResults?: "HEALTHY" | "UNHEALTHY";
  egressAddress: ConnectionDetails;
  ingressAddress: RangedConnectionDetails;
  name: string;
}

/** Endpoint security details. */
export interface SecurityDetails {
  roleArn: string;
  securityGroupIds: string[];
  subnetIds: string[];
}

/** Information about one endpoint of a dataflow endpoint group. */
export interface EndpointDetails {
  awsGroundStationAgentEndpoint?: AwsGroundStationAgentEndpoint;
  endpoint?: DataflowEndpoint;
  healthReasons?: CapabilityHealthReason[];
  healthStatus?: CapabilityHealth;
  securityDetails?: SecurityDetails;
}

/** Details for certain `Config` object types in a contact. */
export interface ConfigDetails {
  antennaDemodDecodeDetails?: { outputNode?: string };
  endpointDetails?: EndpointDetails;
  s3RecordingDetails?: { bucketArn?: string; keyTemplate?: string };
}

/** Dataflow details for the source side. */
export interface Source {
  configDetails?: ConfigDetails;
  configId?: string;
  configType?: ConfigCapabilityType;
  dataflowSourceRegion?: string;
}

/** Dataflow details for the destination side. */
export interface Destination {
  configDetails?: ConfigDetails;
  configId?: Uuid;
  configType?: ConfigCapabilityType;
  dataflowDestinationRegion?: string;
}

/** Information about a dataflow edge used in a contact. */
export interface DataflowDetail {
  destination?: Destination;
  errorMessage?: string;
  source?: Source;
}

/** Metadata describing a particular ephemeris. */
export interface EphemerisMetaData {
  ephemerisId?: Uuid;
  epoch?: Timestamp;
  name?: string;
  source: "CUSTOMER_PROVIDED" | "SPACE_TRACK";
}

/** Information about how AWS Ground Station should configure an antenna for downlink. */
export interface AntennaDownlinkConfig {
  spectrumConfig: SpectrumConfig;
}

/** Information about a downlink demod decode antenna config. */
export interface AntennaDownlinkDemodDecodeConfig {
  decodeConfig: DecodeConfig;
  demodulationConfig: DemodulationConfig;
  spectrumConfig: SpectrumConfig;
}

/** Information about the uplink config of an antenna. */
export interface AntennaUplinkConfig {
  spectrumConfig: UplinkSpectrumConfig;
  targetEirp: Eirp;
  transmitDisabled?: boolean;
}

/** Information about the dataflow endpoint config. */
export interface DataflowEndpointConfig {
  dataflowEndpointName: string;
  dataflowEndpointRegion?: string;
}

/** Information about an S3 recording config. */
export interface S3RecordingConfig {
  bucketArn: string;
  prefix?: string;
  roleArn: string;
}

/** Object that determines whether tracking is used during a contact. */
export interface TrackingConfig {
  autotrack: Criticality;
}

/** Information about an uplink echo config. */
export interface UplinkEchoConfig {
  antennaUplinkConfigArn: string;
  enabled: boolean;
}

/** Object containing the parameters of a `Config`. */
export interface ConfigTypeData {
  antennaDownlinkConfig?: AntennaDownlinkConfig;
  antennaDownlinkDemodDecodeConfig?: AntennaDownlinkDemodDecodeConfig;
  antennaUplinkConfig?: AntennaUplinkConfig;
  dataflowEndpointConfig?: DataflowEndpointConfig;
  s3RecordingConfig?: S3RecordingConfig;
  trackingConfig?: TrackingConfig;
  uplinkEchoConfig?: UplinkEchoConfig;
}

/** AWS KMS key used to encrypt streams. */
export interface KmsKey {
  kmsAliasArn?: string;
  kmsKeyArn?: string;
}

/** Version information for one agent component. */
export interface ComponentVersion {
  componentType: string;
  versions: string[];
}

/** Data on the status of one agent component. */
export interface ComponentStatusData {
  bytesReceived?: number;
  bytesSent?: number;
  capabilityArn: string;
  componentType: string;
  dataflowId: Uuid;
  packetsDropped?: number;
  status: AgentStatus;
}

/** Aggregate status of agent components. */
export interface AggregateStatus {
  signatureMap?: Record<string, boolean>;
  status: AgentStatus;
}

/** Detailed information about an agent. */
export interface AgentDetails {
  agentCpuCores?: number[];
  agentVersion: string;
  componentVersions: ComponentVersion[];
  instanceId: string;
  instanceType: string;
  reservedCpuCores?: number[];
}

/** Data for agent discovery. */
export interface DiscoveryData {
  capabilityArns: string[];
  privateIpAddresses: string[];
  publicIpAddresses: string[];
}

/** One resolved row of the route table. */
interface Route {
  readonly m: string;
  readonly p: string;
  readonly id: string;
  readonly f: readonly string[];
  readonly q: readonly string[];
}

/**
 * The route table: `METHOD /path operationId`.
 *
 * Parameter classification: a key named by the path template is a path
 * parameter, a fragment key or a documented query key travels in the query
 * string, everything else is a JSON body field.
 */
const ROUTE_ROWS: readonly string[] = [
  "DELETE /contact/{contactId} CancelContact",
  "GET /contact/{contactId} DescribeContact",
  "POST /config CreateConfig",
  "GET /config ListConfigs",
  "POST /dataflowEndpointGroup CreateDataflowEndpointGroup",
  "GET /dataflowEndpointGroup ListDataflowEndpointGroups",
  "POST /ephemeris CreateEphemeris",
  "POST /missionprofile CreateMissionProfile",
  "GET /missionprofile ListMissionProfiles",
  "DELETE /config/{configType}/{configId} DeleteConfig",
  "GET /config/{configType}/{configId} GetConfig",
  "PUT /config/{configType}/{configId} UpdateConfig",
  "DELETE /dataflowEndpointGroup/{dataflowEndpointGroupId} DeleteDataflowEndpointGroup",
  "GET /dataflowEndpointGroup/{dataflowEndpointGroupId} GetDataflowEndpointGroup",
  "DELETE /ephemeris/{ephemerisId} DeleteEphemeris",
  "GET /ephemeris/{ephemerisId} DescribeEphemeris",
  "PUT /ephemeris/{ephemerisId} UpdateEphemeris",
  "DELETE /missionprofile/{missionProfileId} DeleteMissionProfile",
  "GET /missionprofile/{missionProfileId} GetMissionProfile",
  "PUT /missionprofile/{missionProfileId} UpdateMissionProfile",
  "GET /agent/{agentId}/configuration GetAgentConfiguration",
  "POST /minute-usage GetMinuteUsage",
  "GET /satellite/{satelliteId} GetSatellite",
  "POST /contacts ListContacts",
  "POST /ephemerides ListEphemerides",
  "GET /groundstation ListGroundStations",
  "GET /satellite ListSatellites",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "POST /agent RegisterAgent",
  "POST /contact ReserveContact",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
  "PUT /agent/{agentId} UpdateAgentStatus",
];

/** Query-string parameters documented for individual operations. */
const QUERY_BY_OP: Readonly<Record<string, readonly string[]>> = {
  ListConfigs: ["maxResults", "nextToken"],
  ListDataflowEndpointGroups: ["maxResults", "nextToken"],
  ListMissionProfiles: ["maxResults", "nextToken"],
  ListContacts: ["maxResults", "nextToken"],
  ListEphemerides: ["maxResults", "nextToken"],
  ListGroundStations: ["maxResults", "nextToken", "satelliteId"],
  ListSatellites: ["maxResults", "nextToken"],
};

const ROUTE_LIST: readonly Route[] = ROUTE_ROWS.map((row) => {
  const first = row.indexOf(" ");
  const last = row.lastIndexOf(" ");
  const raw = row.slice(first + 1, last);
  const id = row.slice(last + 1);
  return {
    m: row.slice(0, first),
    p: raw,
    id,
    f: splitTemplate(raw).fragmentKeys,
    q: QUERY_BY_OP[id] ?? [],
  };
});

const BY_ID = new Map<string, Route>(ROUTE_LIST.map((route) => [route.id, route]));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_LIST.map((route) => ({
  method: route.m,
  path: route.p,
  operationId: route.id,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * One call described by an operation id plus its parameters.
 *
 * Parameters are untyped at this level because one shape has to carry every
 * operation: the typed methods on {@link GroundStationClient} provide the
 * per-operation checking, and `call` splits the keys into path, query and body
 * using the route table.
 */
export interface Call {
  readonly op: string;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly [param: string]: unknown;
}

export interface CancelContactInput {
  contactId: Uuid;
}
export interface DescribeContactInput {
  contactId: Uuid;
}
export interface CreateConfigInput {
  configData: ConfigTypeData;
  name: string;
  tags?: TagsMap;
}
export interface ListConfigsInput {
  maxResults?: number;
  nextToken?: PaginationToken;
}
export interface CreateDataflowEndpointGroupInput {
  contactPostPassDurationSeconds?: number;
  contactPrePassDurationSeconds?: number;
  endpointDetails: EndpointDetails[];
  tags?: TagsMap;
}
export interface ListDataflowEndpointGroupsInput {
  maxResults?: number;
  nextToken?: PaginationToken;
}
export interface CreateEphemerisInput {
  enabled?: boolean;
  ephemeris?: EphemerisData;
  expirationTime?: Timestamp;
  kmsKeyArn?: string;
  name: string;
  priority?: number;
  satelliteId: Uuid;
  tags?: TagsMap;
}
export interface CreateMissionProfileInput {
  contactPostPassDurationSeconds?: number;
  contactPrePassDurationSeconds?: number;
  dataflowEdges: string[][];
  minimumViableContactDurationSeconds: number;
  name: string;
  streamsKmsKey?: KmsKey;
  streamsKmsRole?: string;
  tags?: TagsMap;
  trackingConfigArn: string;
}
export interface ListMissionProfilesInput {
  maxResults?: number;
  nextToken?: PaginationToken;
}
export interface DeleteConfigInput {
  configId: Uuid;
  configType: ConfigCapabilityType;
}
export interface GetConfigInput {
  configId: Uuid;
  configType: ConfigCapabilityType;
}
export interface UpdateConfigInput {
  configId: Uuid;
  configType: ConfigCapabilityType;
  configData: ConfigTypeData;
  name: string;
}
export interface DeleteDataflowEndpointGroupInput {
  dataflowEndpointGroupId: Uuid;
}
export interface GetDataflowEndpointGroupInput {
  dataflowEndpointGroupId: Uuid;
}
export interface DeleteEphemerisInput {
  ephemerisId: Uuid;
}
export interface DescribeEphemerisInput {
  ephemerisId: Uuid;
}
export interface UpdateEphemerisInput {
  ephemerisId: Uuid;
  enabled: boolean;
  name?: string;
  priority?: number;
}
export interface DeleteMissionProfileInput {
  missionProfileId: Uuid;
}
export interface GetMissionProfileInput {
  missionProfileId: Uuid;
}
export interface UpdateMissionProfileInput {
  missionProfileId: Uuid;
  contactPostPassDurationSeconds?: number;
  contactPrePassDurationSeconds?: number;
  dataflowEdges?: string[][];
  minimumViableContactDurationSeconds?: number;
  name?: string;
  streamsKmsKey?: KmsKey;
  streamsKmsRole?: string;
  trackingConfigArn?: string;
}
export interface GetAgentConfigurationInput {
  agentId: Uuid;
}
export interface GetMinuteUsageInput {
  month: number;
  year: number;
}
export interface GetSatelliteInput {
  satelliteId: Uuid;
}
export interface ListContactsInput {
  endTime: Timestamp;
  groundStation?: string;
  maxResults?: number;
  missionProfileArn?: string;
  nextToken?: PaginationToken;
  satelliteArn?: string;
  startTime: Timestamp;
  statusList: ContactStatus[];
}
export interface ListEphemeridesInput {
  endTime: Timestamp;
  satelliteId: Uuid;
  startTime: Timestamp;
  statusList?: EphemerisStatus[];
  maxResults?: number;
  nextToken?: PaginationToken;
}
export interface ListGroundStationsInput {
  maxResults?: number;
  nextToken?: PaginationToken;
  satelliteId?: Uuid;
}
export interface ListSatellitesInput {
  maxResults?: number;
  nextToken?: PaginationToken;
}
export interface ListTagsForResourceInput {
  resourceArn: Arn;
}
export interface TagResourceInput {
  resourceArn: Arn;
  tags: TagsMap;
}
export interface RegisterAgentInput {
  agentDetails: AgentDetails;
  discoveryData: DiscoveryData;
}
export interface ReserveContactInput {
  endTime: Timestamp;
  groundStation: string;
  missionProfileArn: string;
  satelliteArn: string;
  startTime: Timestamp;
  tags?: TagsMap;
}
export interface UntagResourceInput {
  resourceArn: Arn;
  tagKeys: string[];
}
export interface UpdateAgentStatusInput {
  agentId: Uuid;
  aggregateStatus: AggregateStatus;
  componentStatuses: ComponentStatusData[];
  taskId: Uuid;
}

/** Result types of the operations that return a document. */
export interface ContactIdOutput {
  contactId?: Uuid;
}
export interface ConfigIdOutput {
  configArn?: Arn;
  configId?: string;
  configType?: ConfigCapabilityType;
}
export interface DataflowEndpointGroupIdOutput {
  dataflowEndpointGroupId?: Uuid;
}
export interface EphemerisIdOutput {
  ephemerisId?: Uuid;
}
export interface MissionProfileIdOutput {
  missionProfileId?: Uuid;
}
export interface ContactData {
  contactId?: Uuid;
  contactStatus?: ContactStatus;
  endTime?: Timestamp;
  errorMessage?: string;
  groundStation?: string;
  maximumElevation?: Elevation;
  missionProfileArn?: string;
  postPassEndTime?: Timestamp;
  prePassStartTime?: Timestamp;
  region?: string;
  satelliteArn?: string;
  startTime?: Timestamp;
  tags?: TagsMap;
}
export interface DescribedContactOutput extends ContactData {
  dataflowList?: DataflowDetail[];
}
export interface DescribedEphemerisOutput {
  creationTime?: Timestamp;
  enabled?: boolean;
  ephemerisId?: Uuid;
  invalidReason?: string;
  name?: string;
  priority?: number;
  satelliteId?: Uuid;
  status?: EphemerisStatus;
  suppliedData?: JsonObject;
  tags?: TagsMap;
}
export interface AgentConfigurationOutput {
  agentId?: Uuid;
  taskingDocument?: string;
}
export interface MinuteUsageOutput {
  estimatedMinutesRemaining?: number;
  isReservedMinutesCustomer?: boolean;
  totalReservedMinuteAllocation?: number;
  totalScheduledMinutes?: number;
  upcomingMinutesScheduled?: number;
}
export interface SatelliteOutput {
  currentEphemeris?: EphemerisMetaData;
  groundStations?: string[];
  noradSatelliteID?: number;
  satelliteArn?: string;
  satelliteId?: Uuid;
}
export interface ConfigOutput {
  configArn: Arn;
  configData: ConfigTypeData;
  configId: string;
  configType?: ConfigCapabilityType;
  name: string;
  tags?: TagsMap;
}
export interface DataflowEndpointGroupOutput {
  contactPostPassDurationSeconds?: number;
  contactPrePassDurationSeconds?: number;
  dataflowEndpointGroupArn?: Arn;
  dataflowEndpointGroupId?: Uuid;
  endpointsDetails?: EndpointDetails[];
  tags?: TagsMap;
}
export interface MissionProfileOutput {
  contactPostPassDurationSeconds?: number;
  contactPrePassDurationSeconds?: number;
  dataflowEdges?: string[][];
  minimumViableContactDurationSeconds?: number;
  missionProfileArn?: string;
  missionProfileId?: Uuid;
  name?: string;
  region?: string;
  streamsKmsKey?: KmsKey;
  streamsKmsRole?: string;
  tags?: TagsMap;
  trackingConfigArn?: string;
}
export interface ConfigListItem {
  configArn?: Arn;
  configId?: string;
  configType?: ConfigCapabilityType;
  name?: string;
}
export interface ConfigListOutput {
  configList?: ConfigListItem[];
  nextToken?: PaginationToken;
}
export interface ContactsOutput {
  contactList?: ContactData[];
  nextToken?: PaginationToken;
}
export interface DataflowEndpointGroupListOutput {
  dataflowEndpointGroupList?: Array<{
    dataflowEndpointGroupArn?: Arn;
    dataflowEndpointGroupId?: Uuid;
  }>;
  nextToken?: PaginationToken;
}
export interface EphemerisItem {
  creationTime?: Timestamp;
  enabled?: boolean;
  ephemerisId?: Uuid;
  name?: string;
  priority?: number;
  sourceS3Object?: S3Object;
  status?: EphemerisStatus;
}
export interface EphemeridesOutput {
  ephemerides?: EphemerisItem[];
  nextToken?: PaginationToken;
}
export interface GroundStationData {
  groundStationId?: string;
  groundStationName?: string;
  region?: string;
}
export interface GroundStationsOutput {
  groundStationList?: GroundStationData[];
  nextToken?: PaginationToken;
}
export interface MissionProfileListItem {
  missionProfileArn?: string;
  missionProfileId?: Uuid;
  name?: string;
  region?: string;
}
export interface MissionProfileListOutput {
  missionProfileList?: MissionProfileListItem[];
  nextToken?: PaginationToken;
}
export interface SatellitesOutput {
  nextToken?: PaginationToken;
  satellites?: SatelliteOutput[];
}
export interface TagsOutput {
  tags?: TagsMap;
}
export interface EmptyOutput {
  [key: string]: unknown;
}
export interface RegisteredAgentOutput {
  agentId?: Uuid;
}
export interface UpdatedAgentOutput {
  agentId: Uuid;
}

/** Typed method surface of {@link GroundStationClient}. */
export interface GroundStationSdk {
  cancelContact(i: CancelContactInput, o?: RequestOptions): Promise<EmptyOutput>;
  describeContact(i: DescribeContactInput, o?: RequestOptions): Promise<DescribedContactOutput>;
  createConfig(i: CreateConfigInput, o?: RequestOptions): Promise<ConfigIdOutput>;
  listConfigs(i?: ListConfigsInput, o?: RequestOptions): Promise<ConfigListOutput>;
  createDataflowEndpointGroup(
    i: CreateDataflowEndpointGroupInput,
    o?: RequestOptions
  ): Promise<DataflowEndpointGroupIdOutput>;
  listDataflowEndpointGroups(
    i?: ListDataflowEndpointGroupsInput,
    o?: RequestOptions
  ): Promise<DataflowEndpointGroupListOutput>;
  createEphemeris(i: CreateEphemerisInput, o?: RequestOptions): Promise<EphemerisIdOutput>;
  createMissionProfile(
    i: CreateMissionProfileInput,
    o?: RequestOptions
  ): Promise<MissionProfileIdOutput>;
  listMissionProfiles(
    i?: ListMissionProfilesInput,
    o?: RequestOptions
  ): Promise<MissionProfileListOutput>;
  deleteConfig(i: DeleteConfigInput, o?: RequestOptions): Promise<ConfigIdOutput>;
  getConfig(i: GetConfigInput, o?: RequestOptions): Promise<ConfigOutput>;
  updateConfig(i: UpdateConfigInput, o?: RequestOptions): Promise<ConfigIdOutput>;
  deleteDataflowEndpointGroup(
    i: DeleteDataflowEndpointGroupInput,
    o?: RequestOptions
  ): Promise<DataflowEndpointGroupIdOutput>;
  getDataflowEndpointGroup(
    i: GetDataflowEndpointGroupInput,
    o?: RequestOptions
  ): Promise<DataflowEndpointGroupOutput>;
  deleteEphemeris(i: DeleteEphemerisInput, o?: RequestOptions): Promise<EphemerisIdOutput>;
  describeEphemeris(i: DescribeEphemerisInput, o?: RequestOptions): Promise<DescribedEphemerisOutput>;
  updateEphemeris(i: UpdateEphemerisInput, o?: RequestOptions): Promise<EphemerisIdOutput>;
  deleteMissionProfile(
    i: DeleteMissionProfileInput,
    o?: RequestOptions
  ): Promise<MissionProfileIdOutput>;
  getMissionProfile(i: GetMissionProfileInput, o?: RequestOptions): Promise<MissionProfileOutput>;
  updateMissionProfile(
    i: UpdateMissionProfileInput,
    o?: RequestOptions
  ): Promise<MissionProfileIdOutput>;
  getAgentConfiguration(
    i: GetAgentConfigurationInput,
    o?: RequestOptions
  ): Promise<AgentConfigurationOutput>;
  getMinuteUsage(i: GetMinuteUsageInput, o?: RequestOptions): Promise<MinuteUsageOutput>;
  getSatellite(i: GetSatelliteInput, o?: RequestOptions): Promise<SatelliteOutput>;
  listContacts(i: ListContactsInput, o?: RequestOptions): Promise<ContactsOutput>;
  listEphemerides(i: ListEphemeridesInput, o?: RequestOptions): Promise<EphemeridesOutput>;
  listGroundStations(i?: ListGroundStationsInput, o?: RequestOptions): Promise<GroundStationsOutput>;
  listSatellites(i?: ListSatellitesInput, o?: RequestOptions): Promise<SatellitesOutput>;
  listTagsForResource(i: ListTagsForResourceInput, o?: RequestOptions): Promise<TagsOutput>;
  tagResource(i: TagResourceInput, o?: RequestOptions): Promise<EmptyOutput>;
  registerAgent(i: RegisterAgentInput, o?: RequestOptions): Promise<RegisteredAgentOutput>;
  reserveContact(i: ReserveContactInput, o?: RequestOptions): Promise<ContactIdOutput>;
  untagResource(i: UntagResourceInput, o?: RequestOptions): Promise<EmptyOutput>;
  updateAgentStatus(i: UpdateAgentStatusInput, o?: RequestOptions): Promise<UpdatedAgentOutput>;
}

/** Status codes retried with backoff. */
const RETRYABLE = [429, 500, 502, 503, 504];

/** Error thrown for every non-2xx response. */
export class GroundStationApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GroundStationApiError";
    this.status = status;
    this.body = body;
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    dropPollutionKeys(parsed);
    return parsed;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

interface SplitCall {
  readonly route: Route;
  readonly pathParams: Record<string, string | number | boolean>;
  readonly query: QueryParams;
  readonly body: JsonObject | undefined;
}

/** Splits the flat parameters of `call` into path, query and body values. */
function splitCall(call: Call): SplitCall {
  const route = BY_ID.get(call.op);
  if (route === undefined) {
    throw new Error(`Unknown operation: ${call.op}`);
  }
  const pathNames = new Set([...route.p.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? ""));
  const pathParams: Record<string, string | number | boolean> = {};
  const query: QueryParams = {};
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(call)) {
    if (key === "op" || key === "headers" || key === "signal" || value === undefined) {
      continue;
    }
    if (pathNames.has(key)) {
      pathParams[key] = value as string | number | boolean;
    } else if (route.f.includes(key) || route.q.includes(key)) {
      query[key] = value as QueryParams[string];
    } else {
      body[key] = value;
    }
  }
  return { route, pathParams, query, body: Object.keys(body).length === 0 ? undefined : body };
}

/**
 * Client for the AWS Ground Station API.
 *
 * Every operation goes through {@link call}, which resolves the route table
 * row, splits path/query/body parameters and applies the shared transport
 * (origin locking, header and body sanitising, timeouts, abort signals, retry
 * with backoff, single-flight token refresh). The typed methods are installed
 * from the route table in the constructor.
 */
export interface GroundStationClient extends GroundStationSdk {}

export class GroundStationClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly authorization: TokenProvider | undefined;

  constructor(config: GroundStationClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? endpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.authorization = config.authorization;
    const self = this;
    const methods: Record<string, (input?: unknown, options?: RequestOptions) => Promise<unknown>> =
      {};
    for (const route of ROUTE_LIST) {
      const name = route.id.charAt(0).toLowerCase() + route.id.slice(1);
      methods[name] = (input, options) =>
        self.call({
          op: route.id,
          ...(input as Record<string, unknown> | undefined),
          ...options,
        });
    }
    Object.assign(self, methods);
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Executes one operation described by `call`. */
  async call<T = unknown>(call: Call): Promise<T> {
    const { route, pathParams, query, body } = splitCall(call);
    const parts = splitTemplate(route.p);
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, pathParams), query);
    if (body !== undefined) {
      assertPlainJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertBodySize(payload);
    }
    const external = call.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.authorization !== undefined) {
          const token = await this.authorization.getToken();
          assertSafeHeader("Authorization", token);
          headers.set("Authorization", `Bearer ${token}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: route.m,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new GroundStationApiError(
          `HTTP ${response.status} for ${route.id}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GroundStationApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
}

/** Creates a client with the given configuration. */
export function createClient(config: GroundStationClientConfig = {}): GroundStationClient {
  return new GroundStationClient(config);
}
