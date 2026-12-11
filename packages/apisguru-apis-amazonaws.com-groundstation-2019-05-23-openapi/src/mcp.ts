/**
 * Semantic MCP server for the AWS Ground Station API (2019-05-23).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client. Tools are built by looping over `SDK_ENDPOINTS`, so the tool list can
 * never drift from the SDK surface; only the per-operation schema shape and
 * description are written out by hand.
 *
 * Schemas are bounded (string lengths, array sizes, record keys) and inputs
 * with prototype-mutating keys are rejected before schema parsing, so hostile
 * payloads cannot cause unbounded validation work. Validation failures never
 * echo the submitted value.
 */
import { z } from "zod";
import { structuralProblem } from "./guard";
import {
  GroundStationClient,
  SDK_ENDPOINTS,
  type Arn,
  type ConfigCapabilityType,
  type ConfigTypeData,
  type EndpointDetails,
  type EphemerisData,
  type JsonObject,
  type KmsKey,
  type TagsMap,
} from "./client";

/** Maximum nesting depth accepted for an MCP tool input. */
const MAX_INPUT_DEPTH = 12;
/** Maximum number of values accepted for an MCP tool input. */
const MAX_INPUT_NODES = 5000;

const uuidSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("UUID identifier, e.g. 11111111-2222-3333-4444-555555555555.");

const arnSchema = z
  .string()
  .min(5)
  .max(1024)
  .regex(/^arn:aws:[\s\S]{0,1024}$/)
  .describe("ARN of a resource, e.g. arn:aws:groundstation:us-east-1:123456789012:config/a1.");

const safeNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[ a-zA-Z0-9_:-]{1,256}$/)
  .describe("Human-readable name; letters, digits, space, underscore, colon and dash only.");

const groundStationNameSchema = z
  .string()
  .min(4)
  .max(500)
  .regex(/^[ a-zA-Z0-9-._:=]{4,256}$/)
  .describe("Name of a ground station, e.g. us-east-1 or Capetown.");

const tokenSchema = z
  .string()
  .min(3)
  .max(1000)
  .regex(/^[A-Za-z0-9-/+_.=]+$/)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results to return in the response.");

const timestampSchema = z
  .string()
  .max(64)
  .describe("UTC timestamp in ISO-8601 form, e.g. 2024-05-01T12:00:00Z.");

const tagsSchema = z
  .record(z.string().min(1).max(256), z.string().max(256))
  .describe("Map of tag key to tag value.");

const configTypeSchema = z
  .enum([
    "antenna-downlink",
    "antenna-downlink-demod-decode",
    "antenna-uplink",
    "dataflow-endpoint",
    "tracking",
    "uplink-echo",
    "s3-recording",
  ])
  .describe("Type of a Config resource.");

const contactStatusSchema = z
  .enum([
    "AVAILABLE",
    "AWS_CANCELLED",
    "AWS_FAILED",
    "CANCELLED",
    "CANCELLING",
    "COMPLETED",
    "FAILED",
    "FAILED_TO_SCHEDULE",
    "PASS",
    "POSTPASS",
    "PREPASS",
    "SCHEDULED",
    "SCHEDULING",
  ])
  .describe("Reservation status of a contact.");

const ephemerisStatusSchema = z
  .enum(["VALIDATING", "INVALID", "ERROR", "ENABLED", "DISABLED", "EXPIRED"])
  .describe("Lifecycle status of an ephemeris.");

const agentStatusSchema = z
  .enum(["SUCCESS", "FAILED", "ACTIVE", "INACTIVE"])
  .describe("Status of an agent or one of its components.");

const frequencySchema = z
  .object({
    units: z.enum(["GHz", "MHz", "kHz"]).describe("Frequency units."),
    value: z.number().describe("Frequency value in the given units."),
  })
  .describe("Object that describes a frequency.");

const bandwidthSchema = z
  .object({
    units: z.enum(["GHz", "MHz", "kHz"]).describe("Frequency bandwidth units."),
    value: z.number().describe("Frequency bandwidth value in the given units."),
  })
  .describe("Object that describes the frequency bandwidth.");

const spectrumConfigSchema = z
  .object({
    bandwidth: bandwidthSchema,
    centerFrequency: frequencySchema,
    polarization: z
      .enum(["LEFT_HAND", "NONE", "RIGHT_HAND"])
      .optional()
      .describe("Polarization of a spectral Config."),
  })
  .describe("Object that describes a spectral Config.");

const uplinkSpectrumConfigSchema = z
  .object({
    centerFrequency: frequencySchema,
    polarization: z
      .enum(["LEFT_HAND", "NONE", "RIGHT_HAND"])
      .optional()
      .describe("Polarization of an uplink spectral Config."),
  })
  .describe("Information about the uplink spectral Config.");

const configDataSchema: z.ZodType<ConfigTypeData> = z
  .object({
    antennaDownlinkConfig: z
      .object({ spectrumConfig: spectrumConfigSchema })
      .describe("Information about how Ground Station configures an antenna for downlink.")
      .optional(),
    antennaDownlinkDemodDecodeConfig: z
      .object({
        decodeConfig: z.object({ unvalidatedJSON: z.string().max(8192) }),
        demodulationConfig: z.object({ unvalidatedJSON: z.string().max(8192) }),
        spectrumConfig: spectrumConfigSchema,
      })
      .optional(),
    antennaUplinkConfig: z
      .object({
        spectrumConfig: uplinkSpectrumConfigSchema,
        targetEirp: z.object({
          units: z.enum(["dBW"]),
          value: z.number(),
        }),
        transmitDisabled: z.boolean().optional(),
      })
      .optional(),
    dataflowEndpointConfig: z
      .object({
        dataflowEndpointName: z.string().min(1).max(256),
        dataflowEndpointRegion: z.string().max(64).optional(),
      })
      .optional(),
    s3RecordingConfig: z
      .object({
        bucketArn: z.string().max(1024),
        prefix: z.string().max(900).optional(),
        roleArn: z.string().max(1024),
      })
      .optional(),
    trackingConfig: z
      .object({ autotrack: z.enum(["PREFERRED", "REMOVED", "REQUIRED"]) })
      .optional(),
    uplinkEchoConfig: z
      .object({ antennaUplinkConfigArn: z.string().max(1024), enabled: z.boolean() })
      .optional(),
  })
  .describe("Object containing the parameters of exactly one Config subtype.");

const socketAddressSchema = z
  .object({
    name: z.string().min(1).max(500),
    port: z.number().int().min(0).max(65535),
  })
  .describe("Information about the socket address.");

const endpointDetailsSchema: z.ZodType<EndpointDetails> = z
  .object({
    awsGroundStationAgentEndpoint: z
      .object({
        agentStatus: agentStatusSchema.optional(),
        auditResults: z.enum(["HEALTHY", "UNHEALTHY"]).optional(),
        egressAddress: z.object({
          mtu: z.number().int().min(1400).max(1500).optional(),
          socketAddress: socketAddressSchema,
        }),
        ingressAddress: z.object({
          mtu: z.number().int().min(1400).max(1500).optional(),
          socketAddress: z.object({
            name: z.string().min(7).max(16),
            portRange: z.object({ minimum: z.number().int(), maximum: z.number().int() }),
          }),
        }),
        name: safeNameSchema,
      })
      .optional(),
    endpoint: z
      .object({
        address: socketAddressSchema.optional(),
        mtu: z.number().int().min(1400).max(1500).optional(),
        name: safeNameSchema.optional(),
        status: z
          .enum(["created", "creating", "deleted", "deleting", "failed"])
          .optional(),
      })
      .optional(),
    healthReasons: z
      .array(
        z.enum([
          "NO_REGISTERED_AGENT",
          "INVALID_IP_OWNERSHIP",
          "NOT_AUTHORIZED_TO_CREATE_SLR",
          "UNVERIFIED_IP_OWNERSHIP",
          "INITIALIZING_DATAPLANE",
          "DATAPLANE_FAILURE",
          "HEALTHY",
        ])
      )
      .max(500)
      .optional(),
    healthStatus: z.enum(["UNHEALTHY", "HEALTHY"]).optional(),
    securityDetails: z
      .object({
        roleArn: z.string().max(1024),
        securityGroupIds: z.array(z.string().max(256)).max(20),
        subnetIds: z.array(z.string().max(256)).max(20),
      })
      .optional(),
  })
  .describe("Information about one endpoint of a dataflow endpoint group.");

const s3ObjectSchema = z
  .object({
    bucket: z.string().min(3).max(63).optional(),
    key: z.string().min(1).max(1024).optional(),
    version: z.string().min(1).max(1024).optional(),
  })
  .describe("Object stored in S3 containing ephemeris data.");

const tleDataSchema = z
  .object({
    tleLine1: z.string().min(69).max(69),
    tleLine2: z.string().min(69).max(69),
    validTimeRange: z.object({ startTime: timestampSchema, endTime: timestampSchema }),
  })
  .describe("Two-line element set (TLE) data.");

const ephemerisDataSchema: z.ZodType<EphemerisData> = z
  .object({
    oem: z
      .object({ oemData: z.string().min(1).max(100000).optional(), s3Object: s3ObjectSchema.optional() })
      .optional(),
    tle: z
      .object({
        s3Object: s3ObjectSchema.optional(),
        tleData: z.array(tleDataSchema).min(1).max(500).optional(),
      })
      .optional(),
  })
  .describe("Ephemeris data, in OEM or TLE form.");

const kmsKeySchema: z.ZodType<KmsKey> = z
  .object({
    kmsAliasArn: z.string().max(512).optional(),
    kmsKeyArn: z.string().max(1024).optional(),
  })
  .describe("AWS Key Management Service key used to encrypt streams.");

const componentVersionSchema = z
  .object({
    componentType: z.string().min(1).max(64),
    versions: z.array(z.string().min(1).max(64)).min(1).max(20),
  })
  .describe("Version information for one agent component.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GroundStationClient) => Promise<unknown>;
}

/** Per-operation description and input shape, keyed by operation id. */
interface ToolSpec {
  readonly description: string;
  readonly shape: z.ZodRawShape;
}

const TOOL_SPECS: Record<string, ToolSpec> = {
  CancelContact: {
    description: "Cancels a contact with a specified contact ID.",
    shape: { contactId: uuidSchema.describe("UUID of the contact to cancel.") },
  },
  DescribeContact: {
    description: "Describes an existing contact, including its dataflow and elevation.",
    shape: { contactId: uuidSchema.describe("UUID of the contact to describe.") },
  },
  CreateConfig: {
    description:
      "Creates a Config with the specified configData parameters. Only one type of configData can be specified.",
    shape: {
      configData: configDataSchema,
      name: safeNameSchema.describe("Name of the Config."),
      tags: tagsSchema.optional(),
    },
  },
  ListConfigs: {
    description: "Returns a list of Config objects.",
    shape: {
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    },
  },
  CreateDataflowEndpointGroup: {
    description:
      "Creates a DataflowEndpoint group containing the specified list of DataflowEndpoint objects.",
    shape: {
      contactPostPassDurationSeconds: z.number().int().min(120).max(480).optional(),
      contactPrePassDurationSeconds: z.number().int().min(120).max(480).optional(),
      endpointDetails: z.array(endpointDetailsSchema).min(0).max(500),
      tags: tagsSchema.optional(),
    },
  },
  ListDataflowEndpointGroups: {
    description: "Returns a list of DataflowEndpoint groups.",
    shape: {
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    },
  },
  CreateEphemeris: {
    description: "Creates an Ephemeris with the specified EphemerisData.",
    shape: {
      enabled: z.boolean().optional().describe("Whether to enable the ephemeris after validation."),
      ephemeris: ephemerisDataSchema.optional(),
      expirationTime: timestampSchema.optional(),
      kmsKeyArn: z.string().max(1024).optional(),
      name: safeNameSchema.describe("Human-readable name of the ephemeris."),
      priority: z.number().int().min(1).max(99999).optional(),
      satelliteId: uuidSchema.describe("Satellite ID the ephemeris belongs to."),
      tags: tagsSchema.optional(),
    },
  },
  CreateMissionProfile: {
    description:
      "Creates a mission profile. dataflowEdges is a list of lists of two ARNs: a from ARN and a to ARN.",
    shape: {
      contactPostPassDurationSeconds: z.number().int().min(0).max(21600).optional(),
      contactPrePassDurationSeconds: z.number().int().min(0).max(21600).optional(),
      dataflowEdges: z.array(z.array(z.string().max(1024)).length(2)).min(0).max(500),
      minimumViableContactDurationSeconds: z.number().int().min(1).max(21600),
      name: safeNameSchema.describe("Name of the mission profile."),
      streamsKmsKey: kmsKeySchema.optional(),
      streamsKmsRole: z.string().max(1024).optional(),
      tags: tagsSchema.optional(),
      trackingConfigArn: z.string().max(1024).describe("ARN of a tracking Config."),
    },
  },
  ListMissionProfiles: {
    description: "Returns a list of mission profiles.",
    shape: {
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    },
  },
  DeleteConfig: {
    description: "Deletes a Config. This cannot be undone.",
    shape: {
      configId: uuidSchema.describe("UUID of the Config."),
      configType: configTypeSchema,
    },
  },
  GetConfig: {
    description: "Returns Config information. Only one Config response can be returned.",
    shape: {
      configId: uuidSchema.describe("UUID of the Config."),
      configType: configTypeSchema,
    },
  },
  UpdateConfig: {
    description:
      "Updates the Config used when scheduling contacts. Existing future contacts keep their execution parameters.",
    shape: {
      configId: uuidSchema.describe("UUID of the Config."),
      configType: configTypeSchema,
      configData: configDataSchema,
      name: safeNameSchema.describe("Name of the Config."),
    },
  },
  DeleteDataflowEndpointGroup: {
    description: "Deletes a dataflow endpoint group.",
    shape: { dataflowEndpointGroupId: uuidSchema.describe("UUID of the dataflow endpoint group.") },
  },
  GetDataflowEndpointGroup: {
    description: "Returns the dataflow endpoint group.",
    shape: { dataflowEndpointGroupId: uuidSchema.describe("UUID of the dataflow endpoint group.") },
  },
  DeleteEphemeris: {
    description: "Deletes an ephemeris.",
    shape: { ephemerisId: uuidSchema.describe("AWS Ground Station ephemeris ID.") },
  },
  DescribeEphemeris: {
    description: "Describes an existing ephemeris.",
    shape: { ephemerisId: uuidSchema.describe("AWS Ground Station ephemeris ID.") },
  },
  UpdateEphemeris: {
    description:
      "Updates an existing ephemeris. Changing enabled does not require the ephemeris to be re-validated.",
    shape: {
      ephemerisId: uuidSchema.describe("AWS Ground Station ephemeris ID."),
      enabled: z.boolean().describe("Whether the ephemeris is enabled."),
      name: safeNameSchema.optional(),
      priority: z.number().int().min(0).max(99999).optional(),
    },
  },
  DeleteMissionProfile: {
    description: "Deletes a mission profile.",
    shape: { missionProfileId: uuidSchema.describe("UUID of the mission profile.") },
  },
  GetMissionProfile: {
    description: "Returns a mission profile.",
    shape: { missionProfileId: uuidSchema.describe("UUID of the mission profile.") },
  },
  UpdateMissionProfile: {
    description:
      "Updates a mission profile. Existing future contacts keep their execution parameters.",
    shape: {
      missionProfileId: uuidSchema.describe("UUID of the mission profile."),
      contactPostPassDurationSeconds: z.number().int().min(0).max(21600).optional(),
      contactPrePassDurationSeconds: z.number().int().min(0).max(21600).optional(),
      dataflowEdges: z.array(z.array(z.string().max(1024)).length(2)).min(0).max(500).optional(),
      minimumViableContactDurationSeconds: z.number().int().min(1).max(21600).optional(),
      name: safeNameSchema.optional(),
      streamsKmsKey: kmsKeySchema.optional(),
      streamsKmsRole: z.string().max(1024).optional(),
      trackingConfigArn: z.string().max(1024).optional(),
    },
  },
  GetAgentConfiguration: {
    description:
      "Gets the latest configuration information for a registered agent. For use by the Ground Station Agent.",
    shape: { agentId: uuidSchema.describe("UUID of the agent.") },
  },
  GetMinuteUsage: {
    description: "Returns the number of reserved minutes used by the account.",
    shape: {
      month: z.number().int().min(1).max(12).describe("The month being requested, 1-12."),
      year: z.number().int().min(2018).max(3000).describe("The year being requested, YYYY."),
    },
  },
  GetSatellite: {
    description: "Returns a satellite.",
    shape: { satelliteId: uuidSchema.describe("UUID of the satellite.") },
  },
  ListContacts: {
    description:
      "Returns a list of contacts. If statusList contains AVAILABLE, the request must include groundStation, missionProfileArn and satelliteArn.",
    shape: {
      endTime: timestampSchema.describe("End time of the contact window in UTC."),
      groundStation: groundStationNameSchema.optional(),
      maxResults: maxResultsSchema.optional(),
      missionProfileArn: z.string().max(1024).optional(),
      nextToken: tokenSchema.optional(),
      satelliteArn: z.string().max(1024).optional(),
      startTime: timestampSchema.describe("Start time of the contact window in UTC."),
      statusList: z.array(contactStatusSchema).min(0).max(500),
    },
  },
  ListEphemerides: {
    description:
      "Lists existing ephemerides whose expiration time falls inside the requested window.",
    shape: {
      endTime: timestampSchema.describe("End of the UTC window."),
      satelliteId: uuidSchema.describe("Satellite to list ephemerides for."),
      startTime: timestampSchema.describe("Start of the UTC window."),
      statusList: z.array(ephemerisStatusSchema).min(0).max(500).optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    },
  },
  ListGroundStations: {
    description: "Returns a list of ground stations.",
    shape: {
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
      satelliteId: uuidSchema.optional().describe("Satellite ID to retrieve on-boarded ground stations."),
    },
  },
  ListSatellites: {
    description: "Returns a list of satellites.",
    shape: {
      maxResults: maxResultsSchema.optional(),
      nextToken: tokenSchema.optional(),
    },
  },
  ListTagsForResource: {
    description: "Returns a list of tags for a specified resource.",
    shape: { resourceArn: arnSchema },
  },
  TagResource: {
    description: "Assigns a tag to a resource.",
    shape: { resourceArn: arnSchema, tags: tagsSchema },
  },
  RegisterAgent: {
    description: "Registers a new agent with AWS Ground Station. For use by the Ground Station Agent.",
    shape: {
      agentDetails: z.object({
        agentCpuCores: z.array(z.number().int()).min(0).max(256).optional(),
        agentVersion: z.string().min(1).max(64),
        componentVersions: z.array(componentVersionSchema).min(1).max(20),
        instanceId: z.string().min(10).max(64),
        instanceType: z.string().min(1).max(64),
        reservedCpuCores: z.array(z.number().int()).min(0).max(256).optional(),
      }),
      discoveryData: z.object({
        capabilityArns: z.array(z.string().max(1024)).min(1).max(20),
        privateIpAddresses: z
          .array(z.string().max(16).regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/))
          .min(1)
          .max(20),
        publicIpAddresses: z
          .array(z.string().max(16).regex(/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/))
          .min(1)
          .max(20),
      }),
    },
  },
  ReserveContact: {
    description: "Reserves a contact using specified parameters.",
    shape: {
      endTime: timestampSchema.describe("End time of a contact in UTC."),
      groundStation: groundStationNameSchema,
      missionProfileArn: z.string().max(1024),
      satelliteArn: z.string().max(1024),
      startTime: timestampSchema.describe("Start time of a contact in UTC."),
      tags: tagsSchema.optional(),
    },
  },
  UntagResource: {
    description: "Deassigns a resource tag.",
    shape: {
      resourceArn: arnSchema,
      tagKeys: z
        .array(z.string().min(1).max(256))
        .min(0)
        .max(500)
        .describe("Keys of the tags to remove."),
    },
  },
  UpdateAgentStatus: {
    description: "Updates the status of the agent. For use by the Ground Station Agent.",
    shape: {
      agentId: uuidSchema.describe("UUID of the agent to update."),
      aggregateStatus: z.object({
        signatureMap: z.record(z.string().max(128), z.boolean()).optional(),
        status: agentStatusSchema,
      }),
      componentStatuses: z
        .array(
          z.object({
            bytesReceived: z.number().int().optional(),
            bytesSent: z.number().int().optional(),
            capabilityArn: z.string().max(1024),
            componentType: z.string().min(1).max(64),
            dataflowId: uuidSchema,
            packetsDropped: z.number().int().optional(),
            status: agentStatusSchema,
          })
        )
        .min(0)
        .max(20),
      taskId: uuidSchema.describe("GUID of the agent task."),
    },
  },
};

let sharedClient: GroundStationClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GroundStationClient {
  if (sharedClient === null) {
    sharedClient = new GroundStationClient();
  }
  return sharedClient;
}

/** Looks up the hand-written schema and description of one endpoint. */
function specFor(operationId: string): ToolSpec {
  const spec = TOOL_SPECS[operationId];
  if (spec === undefined) {
    throw new Error(`No MCP tool spec for operation: ${operationId}`);
  }
  return spec;
}

function buildTool(endpoint: { method: string; path: string; operationId: string }): McpTool {
  const spec = specFor(endpoint.operationId);
  const schema = z.object(spec.shape);
  return {
    name: endpoint.operationId,
    description: spec.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: GroundStationClient): Promise<unknown> => {
      const problem = structuralProblem(input, MAX_INPUT_DEPTH, MAX_INPUT_NODES);
      if (problem !== null) {
        return Promise.reject(new Error(problem));
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return Promise.reject(new Error(`Invalid input for MCP tool: ${endpoint.operationId}`));
      }
      return (client ?? getSharedClient()).call({
        op: endpoint.operationId,
        ...(parsed.data as Record<string, unknown>),
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: GroundStationClient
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

/** ARN type re-exported for tool consumers. */
export type GroundStationArn = Arn;
/** Config capability type re-exported for tool consumers. */
export type GroundStationConfigType = ConfigCapabilityType;
/** Tag map shape re-exported for tool consumers. */
export type GroundStationTags = TagsMap;
