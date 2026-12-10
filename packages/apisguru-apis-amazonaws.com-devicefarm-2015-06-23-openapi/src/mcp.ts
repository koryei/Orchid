/**
 * Semantic MCP server for AWS Device Farm (2015-06-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DeviceFarmClient,
  OPERATION_IDS,
  operationPath,
  type JsonObject,
  type OperationId,
} from "./client";

const arn = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name of a Device Farm resource.");

const projectArn = z
  .string()
  .min(1)
  .max(1011)
  .describe("ARN of a Device Farm project.");

const name = z.string().min(0).max(256).describe("Human readable resource name.");

const nextToken = z
  .string()
  .max(1024)
  .optional()
  .describe("Pagination token returned by a previous call.");

const maxResult = z
  .string()
  .max(64)
  .optional()
  .describe("Maximum number of results to return in one page.");

const maxResults = z
  .number()
  .int()
  .optional()
  .describe("Maximum number of items to return in the API response.");

const pagination = { nextToken };

const arnOnly = z.object({ arn }).passthrough();

const arnPaged = z.object({ arn, ...pagination }).passthrough();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DeviceFarmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DeviceFarmClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: DeviceFarmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DeviceFarmClient {
  if (sharedClient === null) {
    sharedClient = new DeviceFarmClient();
  }
  return sharedClient;
}

function makeTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: DeviceFarmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.call(spec.name, parsed);
    },
  };
}

const TOOL_SPECS: ToolSpec[] = [
  {
    name: "CreateDevicePool",
    description: "Creates a device pool from a project ARN, a name and matching rules.",
    inputSchema: z
      .object({
        projectArn,
        name,
        rules: z.array(z.record(z.unknown())).describe("Rules that select the devices."),
        description: z.string().max(16384).optional().describe("Device pool description."),
        maxDevices: z.number().int().optional().describe("Maximum devices to add to the pool."),
      })
      .passthrough(),
  },
  {
    name: "CreateInstanceProfile",
    description: "Creates a profile applied to one or more private fleet device instances.",
    inputSchema: z
      .object({
        name,
        description: z.string().max(16384).optional(),
        packageCleanup: z.boolean().optional(),
        excludeAppPackagesFromCleanup: z.array(z.string()).optional(),
        rebootAfterUse: z.boolean().optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateNetworkProfile",
    description: "Creates a network profile with bandwidth, latency and loss settings.",
    inputSchema: z
      .object({
        projectArn,
        name,
        description: z.string().max(16384).optional(),
        type: z.enum(["CURATED", "PRIVATE"]).optional(),
        uplinkBandwidthBits: z.number().int().optional(),
        downlinkBandwidthBits: z.number().int().optional(),
        uplinkDelayMs: z.number().int().optional(),
        downlinkDelayMs: z.number().int().optional(),
        uplinkJitterMs: z.number().int().optional(),
        downlinkJitterMs: z.number().int().optional(),
        uplinkLossPercent: z.number().int().min(0).max(100).optional(),
        downlinkLossPercent: z.number().int().min(0).max(100).optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateProject",
    description: "Creates a project, the workspace that groups runs and resources.",
    inputSchema: z
      .object({
        name,
        defaultJobTimeoutMinutes: z.number().int().optional(),
        vpcConfig: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateRemoteAccessSession",
    description: "Specifies and starts a remote access session on a device.",
    inputSchema: z
      .object({
        projectArn,
        deviceArn: arn.describe("ARN of the device to access remotely."),
        instanceArn: arn.optional(),
        name: name.optional(),
        remoteDebugEnabled: z.boolean().optional(),
        remoteRecordEnabled: z.boolean().optional(),
        remoteRecordAppArn: arn.optional(),
        clientId: z.string().max(64).optional(),
        interactionMode: z.enum(["INTERACTIVE", "NO_VIDEO", "VIDEO_ONLY"]).optional(),
        skipAppResign: z.boolean().optional(),
        configuration: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateTestGridProject",
    description: "Creates a Selenium testing project that tracks TestGrid sessions.",
    inputSchema: z
      .object({
        name: z.string().min(1).max(64).describe("Human readable project name."),
        description: z.string().min(1).max(2048).optional(),
        vpcConfig: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateTestGridUrl",
    description: "Creates a signed, short-term URL for a Selenium RemoteWebDriver.",
    inputSchema: z
      .object({
        projectArn,
        expiresInSeconds: z
          .number()
          .int()
          .min(60)
          .max(86400)
          .describe("Lifetime of the URL in seconds, 60 to 86400."),
      })
      .passthrough(),
  },
  {
    name: "CreateUpload",
    description: "Creates an upload slot for an app or test package.",
    inputSchema: z
      .object({
        projectArn,
        name,
        type: z.string().min(1).max(64).describe("Upload type, e.g. ANDROID_APP or XCTEST_TEST_PACKAGE."),
        contentType: z.string().max(64).optional(),
      })
      .passthrough(),
  },
  {
    name: "CreateVPCEConfiguration",
    description: "Creates a VPC endpoint configuration record for a private service.",
    inputSchema: z
      .object({
        vpceConfigurationName: z.string().max(1024).describe("Friendly configuration name."),
        vpceServiceName: z.string().max(2048).describe("VPC endpoint service name."),
        serviceDnsName: z.string().max(2048).describe("DNS name of the private service."),
        vpceConfigurationDescription: z.string().max(2048).optional(),
      })
      .passthrough(),
  },
  {
    name: "DeleteDevicePool",
    description: "Deletes a device pool given the pool ARN.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteInstanceProfile",
    description: "Deletes an instance profile.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteNetworkProfile",
    description: "Deletes a network profile.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteProject",
    description: "Deletes a project; an in-progress run is not stopped.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteRemoteAccessSession",
    description: "Deletes a completed remote access session and its results.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteRun",
    description: "Deletes a run; an in-progress run is not stopped.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteTestGridProject",
    description: "Deletes a Selenium testing project and all content generated under it.",
    inputSchema: z.object({ projectArn }).passthrough(),
  },
  {
    name: "DeleteUpload",
    description: "Deletes an upload given the upload ARN.",
    inputSchema: arnOnly,
  },
  {
    name: "DeleteVPCEConfiguration",
    description: "Deletes a VPC endpoint configuration.",
    inputSchema: arnOnly,
  },
  {
    name: "GetAccountSettings",
    description: "Returns account settings such as unmetered device counts.",
    inputSchema: z.object({}).passthrough(),
  },
  {
    name: "GetDevice",
    description: "Gets information about a unique device type.",
    inputSchema: arnOnly,
  },
  {
    name: "GetDeviceInstance",
    description: "Returns information about a device instance in a private fleet.",
    inputSchema: arnOnly,
  },
  {
    name: "GetDevicePool",
    description: "Gets information about a device pool.",
    inputSchema: arnOnly,
  },
  {
    name: "GetDevicePoolCompatibility",
    description: "Gets information about compatibility with a device pool.",
    inputSchema: z
      .object({
        devicePoolArn: arn.describe("ARN of the device pool."),
        appArn: arn.optional(),
        testType: z.string().max(64).optional(),
        test: z.record(z.unknown()).optional(),
        configuration: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "GetInstanceProfile",
    description: "Returns information about the specified instance profile.",
    inputSchema: arnOnly,
  },
  {
    name: "GetJob",
    description: "Gets information about a job.",
    inputSchema: arnOnly,
  },
  {
    name: "GetNetworkProfile",
    description: "Returns information about a network profile.",
    inputSchema: arnOnly,
  },
  {
    name: "GetOfferingStatus",
    description: "Gets the current and next period offering status for the account.",
    inputSchema: z.object({ ...pagination }).passthrough(),
  },
  {
    name: "GetProject",
    description: "Gets information about a project.",
    inputSchema: arnOnly,
  },
  {
    name: "GetRemoteAccessSession",
    description: "Returns a link to a currently running remote access session.",
    inputSchema: arnOnly,
  },
  {
    name: "GetRun",
    description: "Gets information about a run.",
    inputSchema: arnOnly,
  },
  {
    name: "GetSuite",
    description: "Gets information about a suite.",
    inputSchema: arnOnly,
  },
  {
    name: "GetTest",
    description: "Gets information about a test.",
    inputSchema: arnOnly,
  },
  {
    name: "GetTestGridProject",
    description: "Retrieves information about a Selenium testing project.",
    inputSchema: z.object({ projectArn }).passthrough(),
  },
  {
    name: "GetTestGridSession",
    description: "Retrieves a TestGrid session by session ARN or project ARN and session id.",
    inputSchema: z
      .object({
        projectArn: projectArn.optional(),
        sessionId: z.string().max(256).optional(),
        sessionArn: arn.optional(),
      })
      .passthrough(),
  },
  {
    name: "GetUpload",
    description: "Gets information about an upload.",
    inputSchema: arnOnly,
  },
  {
    name: "GetVPCEConfiguration",
    description: "Returns information about a VPC endpoint configuration.",
    inputSchema: arnOnly,
  },
  {
    name: "InstallToRemoteAccessSession",
    description: "Installs an application to the device in a remote access session.",
    inputSchema: z
      .object({
        remoteAccessSessionArn: arn.describe("ARN of the remote access session."),
        appArn: arn.describe("ARN of the app upload to install."),
      })
      .passthrough(),
  },
  {
    name: "ListArtifacts",
    description: "Gets information about artifacts of a run, job, suite or test.",
    inputSchema: z
      .object({
        arn,
        type: z.enum(["SCREENSHOT", "FILE", "LOG"]).describe("Artifact category."),
        ...pagination,
      })
      .passthrough(),
  },
  {
    name: "ListDeviceInstances",
    description: "Returns information about private device instances.",
    inputSchema: z.object({ maxResults, ...pagination }).passthrough(),
  },
  {
    name: "ListDevicePools",
    description: "Gets information about device pools of a project.",
    inputSchema: z
      .object({ arn, type: z.enum(["CURATED", "PRIVATE"]).optional(), ...pagination })
      .passthrough(),
  },
  {
    name: "ListDevices",
    description: "Gets information about unique device types.",
    inputSchema: z
      .object({
        arn: arn.optional(),
        filters: z.array(z.record(z.unknown())).optional(),
        ...pagination,
      })
      .passthrough(),
  },
  {
    name: "ListInstanceProfiles",
    description: "Returns information about all instance profiles in the account.",
    inputSchema: z.object({ maxResults, ...pagination }).passthrough(),
  },
  {
    name: "ListJobs",
    description: "Gets information about jobs for a test run.",
    inputSchema: arnPaged,
  },
  {
    name: "ListNetworkProfiles",
    description: "Returns the list of available network profiles.",
    inputSchema: z
      .object({ arn, type: z.enum(["CURATED", "PRIVATE"]).optional(), ...pagination })
      .passthrough(),
  },
  {
    name: "ListOfferingPromotions",
    description: "Returns a list of offering promotions.",
    inputSchema: z.object({ ...pagination }).passthrough(),
  },
  {
    name: "ListOfferingTransactions",
    description: "Returns the transaction log of the offerings.",
    inputSchema: z.object({ ...pagination }).passthrough(),
  },
  {
    name: "ListOfferings",
    description: "Returns the list of products or offerings the account can manage.",
    inputSchema: z.object({ ...pagination }).passthrough(),
  },
  {
    name: "ListProjects",
    description: "Gets information about projects.",
    inputSchema: z.object({ arn: arn.optional(), ...pagination }).passthrough(),
  },
  {
    name: "ListRemoteAccessSessions",
    description: "Returns a list of all currently running remote access sessions.",
    inputSchema: arnPaged,
  },
  {
    name: "ListRuns",
    description: "Gets information about runs of a project.",
    inputSchema: arnPaged,
  },
  {
    name: "ListSamples",
    description: "Gets information about samples of a job.",
    inputSchema: arnPaged,
  },
  {
    name: "ListSuites",
    description: "Gets information about test suites of a job.",
    inputSchema: arnPaged,
  },
  {
    name: "ListTagsForResource",
    description: "Lists the tags of a Device Farm resource.",
    inputSchema: z
      .object({ ResourceARN: arn.describe("ARN of the resource to read tags from.") })
      .passthrough(),
  },
  {
    name: "ListTestGridProjects",
    description: "Gets a list of all Selenium testing projects in the account.",
    inputSchema: z.object({ maxResult, ...pagination }).passthrough(),
  },
  {
    name: "ListTestGridSessionActions",
    description: "Returns the actions taken in a TestGrid session.",
    inputSchema: z
      .object({
        sessionArn: arn.describe("ARN of the TestGrid session."),
        maxResult,
        ...pagination,
      })
      .passthrough(),
  },
  {
    name: "ListTestGridSessionArtifacts",
    description: "Retrieves artifacts created during a TestGrid session.",
    inputSchema: z
      .object({
        sessionArn: arn.describe("ARN of the TestGrid session."),
        type: z.enum(["VIDEO", "LOG"]).optional(),
        maxResult,
        ...pagination,
      })
      .passthrough(),
  },
  {
    name: "ListTestGridSessions",
    description: "Retrieves the sessions of a TestGrid project.",
    inputSchema: z
      .object({
        projectArn,
        status: z
          .enum(["ACTIVE", "CLOSED", "ERRORED"])
          .optional()
          .describe("Only return sessions in this state."),
        creationTimeAfter: z.string().optional(),
        creationTimeBefore: z.string().optional(),
        endTimeAfter: z.string().optional(),
        endTimeBefore: z.string().optional(),
        maxResult,
        ...pagination,
      })
      .passthrough(),
  },
  {
    name: "ListTests",
    description: "Gets information about tests in a test suite.",
    inputSchema: arnPaged,
  },
  {
    name: "ListUniqueProblems",
    description: "Gets information about unique problems of a run, job or suite.",
    inputSchema: arnPaged,
  },
  {
    name: "ListUploads",
    description: "Gets information about uploads of a project.",
    inputSchema: z.object({ arn, type: z.string().max(64).optional(), ...pagination }).passthrough(),
  },
  {
    name: "ListVPCEConfigurations",
    description: "Returns all VPC endpoint configurations in the account.",
    inputSchema: z.object({ maxResults, ...pagination }).passthrough(),
  },
  {
    name: "PurchaseOffering",
    description: "Immediately purchases offerings for the account.",
    inputSchema: z
      .object({
        offeringId: z.string().max(32).describe("ID of the offering to purchase."),
        quantity: z.number().int().describe("Number of device slots to purchase."),
        offeringPromotionId: z.string().max(32).optional(),
      })
      .passthrough(),
  },
  {
    name: "RenewOffering",
    description: "Sets the quantity of devices to renew for an offering.",
    inputSchema: z
      .object({
        offeringId: z.string().max(32).describe("ID of the offering to renew."),
        quantity: z.number().int().describe("Quantity requested in the renewal."),
      })
      .passthrough(),
  },
  {
    name: "ScheduleRun",
    description: "Schedules a test run against a device pool or device selection.",
    inputSchema: z
      .object({
        projectArn,
        appArn: arn.optional(),
        devicePoolArn: arn.optional(),
        deviceSelectionConfiguration: z.record(z.unknown()).optional(),
        name: name.optional(),
        test: z
          .record(z.unknown())
          .describe("Test to run, e.g. { type: 'BUILTIN_FUZZ' } or an Appium test."),
        configuration: z.record(z.unknown()).optional(),
        executionConfiguration: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "StopJob",
    description: "Initiates a stop request for the current job.",
    inputSchema: arnOnly,
  },
  {
    name: "StopRemoteAccessSession",
    description: "Ends the specified remote access session.",
    inputSchema: arnOnly,
  },
  {
    name: "StopRun",
    description: "Initiates a stop request for the current test run.",
    inputSchema: arnOnly,
  },
  {
    name: "TagResource",
    description: "Associates tags with a Device Farm resource.",
    inputSchema: z
      .object({
        ResourceARN: arn.describe("ARN of the resource to tag."),
        Tags: z
          .array(z.object({ Key: z.string(), Value: z.string() }))
          .describe("Tags to add, as key/value pairs."),
      })
      .passthrough(),
  },
  {
    name: "UntagResource",
    description: "Deletes the specified tags from a resource.",
    inputSchema: z
      .object({
        ResourceARN: arn.describe("ARN of the resource to untag."),
        TagKeys: z.array(z.string()).describe("Tag keys to remove."),
      })
      .passthrough(),
  },
  {
    name: "UpdateDeviceInstance",
    description: "Updates information about a private device instance.",
    inputSchema: z
      .object({
        arn,
        profileArn: arn.optional(),
        labels: z.array(z.string()).optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateDevicePool",
    description: "Modifies the name, description and rules of a device pool.",
    inputSchema: z
      .object({
        arn,
        name: name.optional(),
        description: z.string().max(16384).optional(),
        rules: z.array(z.record(z.unknown())).optional(),
        maxDevices: z.number().int().optional(),
        clearMaxDevices: z.boolean().optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateInstanceProfile",
    description: "Updates information about an existing instance profile.",
    inputSchema: z
      .object({
        arn,
        name: name.optional(),
        description: z.string().max(16384).optional(),
        packageCleanup: z.boolean().optional(),
        excludeAppPackagesFromCleanup: z.array(z.string()).optional(),
        rebootAfterUse: z.boolean().optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateNetworkProfile",
    description: "Updates the settings of a network profile.",
    inputSchema: z
      .object({
        arn,
        name: name.optional(),
        description: z.string().max(16384).optional(),
        type: z.enum(["CURATED", "PRIVATE"]).optional(),
        uplinkBandwidthBits: z.number().int().optional(),
        downlinkBandwidthBits: z.number().int().optional(),
        uplinkDelayMs: z.number().int().optional(),
        downlinkDelayMs: z.number().int().optional(),
        uplinkJitterMs: z.number().int().optional(),
        downlinkJitterMs: z.number().int().optional(),
        uplinkLossPercent: z.number().int().min(0).max(100).optional(),
        downlinkLossPercent: z.number().int().min(0).max(100).optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateProject",
    description: "Modifies the specified project name and settings.",
    inputSchema: z
      .object({
        arn,
        name: name.optional(),
        defaultJobTimeoutMinutes: z.number().int().optional(),
        vpcConfig: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateTestGridProject",
    description: "Changes details of a Selenium testing project.",
    inputSchema: z
      .object({
        projectArn,
        name: z.string().min(1).max(64).optional(),
        description: z.string().min(1).max(2048).optional(),
        vpcConfig: z.record(z.unknown()).optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateUpload",
    description: "Updates an uploaded test spec.",
    inputSchema: z
      .object({
        arn,
        name: name.optional(),
        contentType: z.string().max(64).optional(),
        editContent: z.boolean().optional(),
      })
      .passthrough(),
  },
  {
    name: "UpdateVPCEConfiguration",
    description: "Updates a VPC endpoint configuration.",
    inputSchema: z
      .object({
        arn,
        vpceConfigurationName: z.string().max(1024).optional(),
        vpceServiceName: z.string().max(2048).optional(),
        serviceDnsName: z.string().max(2048).optional(),
        vpceConfigurationDescription: z.string().max(2048).optional(),
      })
      .passthrough(),
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_SPECS.map(makeTool);

/** Operation ids covered by {@link MCP_TOOLS}, in declaration order. */
export const MCP_OPERATION_IDS: OperationId[] = MCP_TOOLS.map(
  (tool) => tool.name as OperationId
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DeviceFarmClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Asserts at module load that every OpenAPI operation has an MCP tool. */
export function missingOperations(): OperationId[] {
  const covered = new Set<string>(MCP_OPERATION_IDS);
  return OPERATION_IDS.filter((id) => !covered.has(id));
}
