/**
 * Response models of the Azure Migrate V2 API, part two: download URLs,
 * collectors, machines and assessment options.
 */

/** Download URL for assessment report. */
export interface DownloadUrl {
  readonly assessmentReportUrl?: string;
  readonly expirationTime?: string;
}

/** Service principal details used by a collector agent. */
export interface CollectorBodyAgentSpnProperties {
  readonly applicationId?: string;
  readonly audience?: string;
  readonly authority?: string;
  readonly objectId?: string;
  readonly tenantId?: string;
}

/** Agent properties of a collector. */
export interface CollectorAgentProperties {
  readonly id?: string;
  readonly lastHeartbeatUtc?: string | null;
  readonly spnDetails?: CollectorBodyAgentSpnProperties;
  readonly version?: string;
}

/** Properties shared by Hyper-V and VMware collectors. */
export interface CollectorProperties {
  readonly agentProperties?: CollectorAgentProperties;
  readonly createdTimestamp?: string;
  readonly discoverySiteId?: string;
  readonly updatedTimestamp?: string;
}

/** A Hyper-V collector. */
export interface HyperVCollector {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CollectorProperties;
  readonly type?: string;
}

/** List of Hyper-V collectors. */
export interface HyperVCollectorList {
  readonly value?: readonly HyperVCollector[];
}

/** A VMware collector. */
export interface VMwareCollector {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CollectorProperties;
  readonly type?: string;
}

/** List of VMware collectors. */
export interface VMwareCollectorList {
  readonly value?: readonly VMwareCollector[];
}

/** A disk discovered on a machine. */
export interface Disk {
  readonly displayName?: string;
  readonly gigabytesAllocated?: number;
}

/** A network adapter discovered on a machine. */
export interface NetworkAdapter {
  readonly displayName?: string;
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
}

/** Properties of a machine. */
export interface MachineProperties {
  readonly bootType?: string;
  readonly createdTimestamp?: string;
  readonly datacenterManagementServerArmId?: string;
  readonly datacenterManagementServerName?: string;
  readonly description?: string;
  readonly discoveryMachineArmId?: string;
  readonly disks?: Record<string, Disk>;
  readonly displayName?: string;
  readonly groups?: readonly string[];
  readonly megabytesOfMemory?: number;
  readonly networkAdapters?: Record<string, NetworkAdapter>;
  readonly numberOfCores?: number;
  readonly operatingSystemName?: string;
  readonly operatingSystemType?: string;
  readonly operatingSystemVersion?: string;
  readonly updatedTimestamp?: string;
}

/** A machine in a migration project. */
export interface Machine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: MachineProperties;
  readonly type?: string;
}

/** List of machines. */
export interface MachineResultList {
  readonly nextLink?: string;
  readonly value?: readonly Machine[];
}

/** VM family name, targeted Azure locations and category of the family. */
export interface VmFamily {
  readonly category?: readonly string[];
  readonly familyName?: string;
  readonly targetLocations?: readonly string[];
}

/** Assessment options properties. */
export interface AssessmentOptionsProperties {
  readonly reservedInstanceSupportedCurrencies?: readonly string[];
  readonly reservedInstanceSupportedLocations?: readonly string[];
  readonly reservedInstanceSupportedOffers?: readonly string[];
  readonly reservedInstanceVmFamilies?: readonly string[];
  readonly vmFamilies?: readonly VmFamily[];
}

/** Assessment options. */
export interface AssessmentOptions {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessmentOptionsProperties;
}

/** List of assessment options. */
export interface AssessmentOptionsResultList {
  readonly value?: readonly AssessmentOptions[];
}
