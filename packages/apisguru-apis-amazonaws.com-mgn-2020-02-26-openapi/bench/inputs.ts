/**
 * Representative, schema-valid input for every MCP tool.
 *
 * Shared by `bench/bench.ts` (which dispatches each tool once per cycle) and
 * `test/bench-inputs.test.ts` (which proves every entry passes its tool's Zod
 * schema), so the benchmark can never silently drift out of sync with the
 * tool surface.
 */
import type { JsonObject } from "../src/client";

const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const APPLICATION_ID = "app-1234567890abcdef0";
const WAVE_ID = "wave-1234567890abcdef0";
const JOB_ID = "mgnjob-1234567890abcdef0";
const LAUNCH_TEMPLATE_ID = "lct-1234567890abcdef0";
const REPLICATION_TEMPLATE_ID = "rct-1234567890abcdef0";
const VCENTER_CLIENT_ID = "vcc-1234567890abcdef0";
const EXPORT_ID = "export-1234567890abcdef0";
const IMPORT_ID = "import-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:mgn:us-east-1:123456789012:source-server/s-1234567890abcdef0";

/** Returns a schema-valid input payload for the named MCP tool. */
export function dispatchInput(toolName: string): JsonObject {
  switch (toolName) {
    case "ArchiveApplication":
    case "UnarchiveApplication":
    case "DeleteApplication":
    case "UpdateApplication":
      return { applicationID: APPLICATION_ID };
    case "ArchiveWave":
    case "UnarchiveWave":
    case "DeleteWave":
    case "UpdateWave":
      return { waveID: WAVE_ID };
    case "AssociateApplications":
    case "DisassociateApplications":
      return { applicationIDs: [APPLICATION_ID], waveID: WAVE_ID };
    case "AssociateSourceServers":
    case "DisassociateSourceServers":
      return { applicationID: APPLICATION_ID, sourceServerIDs: [SOURCE_SERVER_ID] };
    case "ChangeServerLifeCycleState":
      return { sourceServerID: SOURCE_SERVER_ID, lifeCycle: { state: "READY_FOR_TEST" } };
    case "CreateApplication":
    case "CreateWave":
      return { name: "bench" };
    case "CreateReplicationConfigurationTemplate":
      return {
        associateDefaultSecurityGroup: false,
        bandwidthThrottling: 0,
        createPublicIP: false,
        dataPlaneRouting: "PRIVATE_IP",
        defaultLargeStagingDiskType: "GP3",
        ebsEncryption: "DEFAULT",
        replicationServerInstanceType: "t3.small",
        replicationServersSecurityGroupsIDs: ["sg-12345678"],
        stagingAreaSubnetId: "subnet-12345678",
        stagingAreaTags: { env: "bench" },
        useDedicatedReplicationServer: false,
      };
    case "DescribeJobLogItems":
      return { jobID: JOB_ID, maxResults: 10 };
    case "DeleteJob":
      return { jobID: JOB_ID };
    case "DeleteLaunchConfigurationTemplate":
    case "UpdateLaunchConfigurationTemplate":
      return { launchConfigurationTemplateID: LAUNCH_TEMPLATE_ID };
    case "DeleteReplicationConfigurationTemplate":
    case "UpdateReplicationConfigurationTemplate":
      return { replicationConfigurationTemplateID: REPLICATION_TEMPLATE_ID };
    case "DeleteVcenterClient":
      return { vcenterClientID: VCENTER_CLIENT_ID };
    case "ListExportErrors":
      return { exportID: EXPORT_ID };
    case "ListImportErrors":
      return { importID: IMPORT_ID };
    case "ListSourceServerActions":
      return { sourceServerID: SOURCE_SERVER_ID };
    case "ListTemplateActions":
      return { launchConfigurationTemplateID: LAUNCH_TEMPLATE_ID };
    case "ListTagsForResource":
      return { resourceArn: RESOURCE_ARN };
    case "TagResource":
      return { resourceArn: RESOURCE_ARN, tags: { env: "bench" } };
    case "UntagResource":
      return { resourceArn: RESOURCE_ARN, tagKeys: ["env"] };
    case "PutSourceServerAction":
      return {
        sourceServerID: SOURCE_SERVER_ID,
        actionID: "action-1",
        actionName: "bench",
        documentIdentifier: "AWS-RunShellScript",
        order: 1001,
      };
    case "PutTemplateAction":
      return {
        launchConfigurationTemplateID: LAUNCH_TEMPLATE_ID,
        actionID: "action-1",
        actionName: "bench",
        documentIdentifier: "AWS-RunShellScript",
        order: 1001,
      };
    case "RemoveSourceServerAction":
      return { sourceServerID: SOURCE_SERVER_ID, actionID: "action-1" };
    case "RemoveTemplateAction":
      return { launchConfigurationTemplateID: LAUNCH_TEMPLATE_ID, actionID: "action-1" };
    case "StartCutover":
    case "StartTest":
    case "TerminateTargetInstances":
      return { sourceServerIDs: [SOURCE_SERVER_ID] };
    case "StartExport":
      return { s3Bucket: "bench-bucket", s3Key: "export.csv" };
    case "StartImport":
      return { s3BucketSource: { s3Bucket: "bench-bucket", s3Key: "import.csv" } };
    case "UpdateSourceServerReplicationType":
      return { sourceServerID: SOURCE_SERVER_ID, replicationType: "AGENT_BASED" };
    case "InitializeService":
      return {};
    default:
      return { sourceServerID: SOURCE_SERVER_ID };
  }
}
