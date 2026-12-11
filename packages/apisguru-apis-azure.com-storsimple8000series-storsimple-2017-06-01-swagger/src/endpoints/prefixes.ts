/**
 * Shared path prefixes of the StorSimple 8000 series ARM API.
 *
 * Every OpenAPI path of this service is a suffix of one of these resource
 * chains, so the endpoint table stays tiny and the bundle stays small.
 */

export const SUB = "/subscriptions/{subscriptionId}";

export const MANAGERS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorSimple/managers`;

export const MANAGER = `${MANAGERS}/{managerName}`;

export const DEVICES = `${MANAGER}/devices`;

export const DEVICE = `${DEVICES}/{deviceName}`;

export const SOURCE_DEVICE = `${DEVICES}/{sourceDeviceName}`;

export const ACCESS_CONTROL_RECORDS = `${MANAGER}/accessControlRecords`;

export const ACCESS_CONTROL_RECORD = `${ACCESS_CONTROL_RECORDS}/{accessControlRecordName}`;

export const BANDWIDTH_SETTINGS = `${MANAGER}/bandwidthSettings`;

export const BANDWIDTH_SETTING = `${BANDWIDTH_SETTINGS}/{bandwidthSettingName}`;

export const BACKUP_POLICIES = `${DEVICE}/backupPolicies`;

export const BACKUP_POLICY = `${BACKUP_POLICIES}/{backupPolicyName}`;

export const SCHEDULES = `${BACKUP_POLICY}/schedules`;

export const SCHEDULE = `${SCHEDULES}/{backupScheduleName}`;

export const BACKUPS = `${DEVICE}/backups`;

export const BACKUP = `${BACKUPS}/{backupName}`;

export const JOBS = `${DEVICE}/jobs`;

export const JOB = `${JOBS}/{jobName}`;

export const HARDWARE_GROUPS = `${DEVICE}/hardwareComponentGroups`;

export const HARDWARE_GROUP = `${HARDWARE_GROUPS}/{hardwareComponentGroupName}`;

export const VOLUME_CONTAINERS = `${DEVICE}/volumeContainers`;

export const VOLUME_CONTAINER = `${VOLUME_CONTAINERS}/{volumeContainerName}`;

export const VOLUMES = `${VOLUME_CONTAINER}/volumes`;

export const VOLUME = `${VOLUMES}/{volumeName}`;

export const STORAGE_CREDENTIALS = `${MANAGER}/storageAccountCredentials`;

export const STORAGE_CREDENTIAL = `${STORAGE_CREDENTIALS}/{storageAccountCredentialName}`;

export const EXTENDED_INFO = `${MANAGER}/extendedInformation/vaultExtendedInfo`;
