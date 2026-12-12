/**
 * Response and request models of the Azure Migrate V2 API, part one: provider
 * operations, projects, groups and assessments.
 */

/** Displayable properties of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A REST API operation supported by the provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of API operations. */
export interface OperationResultList {
  readonly value?: readonly Operation[];
}

/** An error response from the Azure Migrate service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Azure Migrate service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Properties of a project. */
export interface ProjectProperties {
  readonly assessmentSolutionId?: string;
  readonly createdTimestamp?: string;
  readonly customerWorkspaceId?: string;
  readonly customerWorkspaceLocation?: string;
  readonly lastAssessmentTimestamp?: string | null;
  readonly numberOfAssessments?: number;
  readonly numberOfGroups?: number;
  readonly numberOfMachines?: number;
  readonly projectStatus?: "Active" | "Inactive";
  readonly provisioningState?: "Accepted" | "Creating" | "Deleting" | "Failed" | "Moving" | "Succeeded";
  readonly serviceEndpoint?: string;
  readonly updatedTimestamp?: string;
}

/** Azure Migrate Project. */
export interface Project {
  readonly eTag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ProjectProperties;
  readonly tags?: Record<string, unknown>;
  readonly type?: string;
}

/** List of projects. */
export interface ProjectResultList {
  readonly value?: readonly Project[];
}

/** Properties of group resource. */
export interface GroupProperties {
  readonly areAssessmentsRunning?: boolean;
  readonly assessments?: readonly string[];
  readonly createdTimestamp?: string;
  readonly groupStatus?: "Created" | "Updated" | "Running" | "Completed" | "Invalid";
  readonly machineCount?: number;
  readonly updatedTimestamp?: string;
}

/** A group created in a Migration project. */
export interface Group {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: GroupProperties;
  readonly type?: string;
}

/** List of groups. */
export interface GroupResultList {
  readonly value?: readonly Group[];
}

/** Body properties of group update. */
export interface GroupBodyProperties {
  readonly machines?: readonly string[];
  readonly operationType?: "Add" | "Remove";
}

/** Properties of group update. */
export interface UpdateGroupBody {
  readonly eTag?: string;
  readonly properties?: GroupBodyProperties;
}

/** Uptime settings of a virtual machine. */
export interface VmUptime {
  readonly daysPerMonth?: number;
  readonly hoursPerDay?: number;
}

/** Properties of an assessment. */
export interface AssessmentProperties {
  readonly azureDiskType?: string;
  readonly azureHybridUseBenefit?: string;
  readonly azureLocation?: string;
  readonly azureOfferCode?: string;
  readonly azurePricingTier?: string;
  readonly azureStorageRedundancy?: string;
  readonly azureVmFamilies?: readonly string[];
  readonly confidenceRatingInPercentage?: number | null;
  readonly createdTimestamp?: string;
  readonly currency?: string;
  readonly discountPercentage?: number;
  readonly eaSubscriptionId?: string;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCost?: number;
  readonly monthlyPremiumStorageCost?: number;
  readonly monthlyStandardSSDStorageCost?: number;
  readonly monthlyStorageCost?: number;
  readonly numberOfMachines?: number;
  readonly percentile?: string;
  readonly perfDataEndTime?: string;
  readonly perfDataStartTime?: string;
  readonly pricesTimestamp?: string;
  readonly reservedInstance?: string;
  readonly scalingFactor?: number;
  readonly sizingCriterion?: string;
  readonly stage?: string;
  readonly status?: string;
  readonly timeRange?: string;
  readonly updatedTimestamp?: string;
  readonly vmUptime?: VmUptime;
}

/** An assessment created for a group in the Migration project. */
export interface Assessment {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessmentProperties;
  readonly type?: string;
}

/** List of assessments. */
export interface AssessmentResultList {
  readonly value?: readonly Assessment[];
}

/** A disk assessed for an assessment. */
export interface AssessedDisk {
  readonly displayName?: string;
  readonly gigabytesForRecommendedDiskSize?: number;
  readonly gigabytesProvisioned?: number;
  readonly megabytesPerSecondOfRead?: number;
  readonly megabytesPerSecondOfWrite?: number;
  readonly monthlyStorageCost?: number;
  readonly name?: string;
  readonly numberOfReadOperationsPerSecond?: number;
  readonly numberOfWriteOperationsPerSecond?: number;
  readonly recommendedDiskSize?: string;
  readonly recommendedDiskType?: string;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
}

/** A network adapter assessed for an assessment. */
export interface AssessedNetworkAdapter {
  readonly displayName?: string;
  readonly ipAddresses?: readonly string[];
  readonly macAddress?: string;
  readonly megabytesPerSecondReceived?: number;
  readonly megabytesPerSecondTransmitted?: number;
  readonly monthlyBandwidthCosts?: number;
  readonly netGigabytesTransmittedPerMonth?: number;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
}

/** Properties of an assessed machine. */
export interface AssessedMachineProperties {
  readonly bootType?: string;
  readonly confidenceRatingInPercentage?: number | null;
  readonly createdTimestamp?: string;
  readonly datacenterMachineArmId?: string;
  readonly datacenterManagementServerArmId?: string;
  readonly datacenterManagementServerName?: string;
  readonly description?: string;
  readonly disks?: Record<string, AssessedDisk>;
  readonly displayName?: string;
  readonly megabytesOfMemory?: number;
  readonly megabytesOfMemoryForRecommendedSize?: number;
  readonly monthlyBandwidthCost?: number;
  readonly monthlyComputeCostForRecommendedSize?: number;
  readonly monthlyPremiumStorageCost?: number;
  readonly monthlyStandardSSDStorageCost?: number;
  readonly monthlyStorageCost?: number;
  readonly networkAdapters?: Record<string, AssessedNetworkAdapter>;
  readonly numberOfCores?: number;
  readonly numberOfCoresForRecommendedSize?: number;
  readonly operatingSystemName?: string;
  readonly operatingSystemType?: string;
  readonly operatingSystemVersion?: string;
  readonly percentageCoresUtilization?: number;
  readonly percentageMemoryUtilization?: number;
  readonly recommendedSize?: string;
  readonly suitability?: string;
  readonly suitabilityDetail?: string;
  readonly suitabilityExplanation?: string;
  readonly updatedTimestamp?: string;
}

/** A machine evaluated as part of an assessment. */
export interface AssessedMachine {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AssessedMachineProperties;
  readonly type?: string;
}

/** List of assessed machines. */
export interface AssessedMachineResultList {
  readonly nextLink?: string;
  readonly value?: readonly AssessedMachine[];
}
