import { z } from "zod";
import { MediaPackageVodClient } from "./client";
import { errorResult, textResult, type McpServer, type McpTool, type McpToolResult } from "./mcp-tail";

const SERVER_NAME = "apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi";
const SERVER_VERSION = "2018-11-07";

const tagsSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .describe("Map of tag keys to tag values")
  .refine((value) => Object.keys(value).length <= 50, "at most 50 tags are allowed");

const egressAccessLogsSchema = z
  .object({
    LogGroupName: z
      .string()
      .min(1)
      .max(512)
      .regex(/^[.\-_/#A-Za-z0-9]+$/)
      .describe("Custom CloudWatch log group name")
      .optional(),
  })
  .strict()
  .describe("Egress access logging configuration");

const authorizationSchema = z
  .object({
    CdnIdentifierSecret: z
      .string()
      .min(1)
      .max(2048)
      .describe("ARN of the Secrets Manager secret used for CDN authorization"),
    SecretsRoleArn: z
      .string()
      .min(1)
      .max(2048)
      .describe("ARN of the IAM role MediaPackage uses to read the secret"),
  })
  .strict()
  .describe("CDN authorization credentials");

const streamSelectionSchema = z
  .object({
    MaxVideoBitsPerSecond: z.number().int().min(0).optional(),
    MinVideoBitsPerSecond: z.number().int().min(0).optional(),
    StreamOrder: z
      .enum(["ORIGINAL", "VIDEO_BITRATE_ASCENDING", "VIDEO_BITRATE_DESCENDING"])
      .optional(),
  })
  .strict()
  .describe("Stream selection for a manifest");

const hlsManifestSchema = z
  .object({
    AdMarkers: z.enum(["NONE", "SCTE35_ENHANCED", "PASSTHROUGH"]).optional(),
    IncludeIframeOnlyStream: z.boolean().optional(),
    ManifestName: z.string().max(256).optional(),
    ProgramDateTimeIntervalSeconds: z.number().int().min(0).optional(),
    RepeatExtXKey: z.boolean().optional(),
    StreamSelection: streamSelectionSchema.optional(),
  })
  .strict()
  .describe("HLS manifest configuration");

const dashManifestSchema = z
  .object({
    ManifestLayout: z.enum(["FULL", "COMPACT"]).optional(),
    ManifestName: z.string().max(256).optional(),
    MinBufferTimeSeconds: z.number().int().min(0).optional(),
    Profile: z.enum(["NONE", "HBBTV_1_5"]).optional(),
    ScteMarkersSource: z.enum(["SEGMENTS", "MANIFEST"]).optional(),
    StreamSelection: streamSelectionSchema.optional(),
  })
  .strict()
  .describe("DASH manifest configuration");

const mssManifestSchema = z
  .object({
    ManifestName: z.string().max(256).optional(),
    StreamSelection: streamSelectionSchema.optional(),
  })
  .strict()
  .describe("MSS manifest configuration");

const encryptionContractConfigurationSchema = z
  .object({
    PresetSpeke20Audio: z.enum([
      "PRESET-AUDIO-1",
      "PRESET-AUDIO-2",
      "PRESET-AUDIO-3",
      "SHARED",
      "UNENCRYPTED",
    ]),
    PresetSpeke20Video: z.enum([
      "PRESET-VIDEO-1",
      "PRESET-VIDEO-2",
      "PRESET-VIDEO-3",
      "PRESET-VIDEO-4",
      "PRESET-VIDEO-5",
      "PRESET-VIDEO-6",
      "PRESET-VIDEO-7",
      "PRESET-VIDEO-8",
      "SHARED",
      "UNENCRYPTED",
    ]),
  })
  .strict()
  .describe("SPEKE 2.0 content key contract");

const spekeKeyProviderSchema = z
  .object({
    RoleArn: z.string().min(1).max(2048).describe("IAM role assumed when calling the key service"),
    SystemIds: z.array(z.string().min(1).max(128)).describe("System IDs to include in key requests"),
    Url: z.string().min(1).max(2048).describe("URL of the external key provider service"),
    EncryptionContractConfiguration: encryptionContractConfigurationSchema.optional(),
  })
  .strict();

const hlsPackageSchema = z
  .object({
    HlsManifests: z.array(hlsManifestSchema),
    Encryption: z
      .object({
        SpekeKeyProvider: spekeKeyProviderSchema,
        ConstantInitializationVector: z.string().max(128).optional(),
        EncryptionMethod: z.enum(["AES_128", "SAMPLE_AES"]).optional(),
      })
      .strict()
      .optional(),
    IncludeDvbSubtitles: z.boolean().optional(),
    SegmentDurationSeconds: z.number().int().min(0).optional(),
    UseAudioRenditionGroup: z.boolean().optional(),
  })
  .strict()
  .describe("HTTP Live Streaming packaging configuration");

const dashPackageSchema = z
  .object({
    DashManifests: z.array(dashManifestSchema),
    Encryption: z.object({ SpekeKeyProvider: spekeKeyProviderSchema }).strict().optional(),
    IncludeEncoderConfigurationInSegments: z.boolean().optional(),
    IncludeIframeOnlyStream: z.boolean().optional(),
    PeriodTriggers: z.array(z.enum(["ADS"])).optional(),
    SegmentDurationSeconds: z.number().int().min(0).optional(),
    SegmentTemplateFormat: z
      .enum(["NUMBER_WITH_TIMELINE", "TIME_WITH_TIMELINE", "NUMBER_WITH_DURATION"])
      .optional(),
  })
  .strict()
  .describe("Dynamic Adaptive Streaming over HTTP packaging configuration");

const cmafPackageSchema = z
  .object({
    HlsManifests: z.array(hlsManifestSchema),
    Encryption: z
      .object({
        SpekeKeyProvider: spekeKeyProviderSchema,
        ConstantInitializationVector: z.string().max(128).optional(),
      })
      .strict()
      .optional(),
    IncludeEncoderConfigurationInSegments: z.boolean().optional(),
    SegmentDurationSeconds: z.number().int().min(0).optional(),
  })
  .strict()
  .describe("CMAF packaging configuration");

const mssPackageSchema = z
  .object({
    MssManifests: z.array(mssManifestSchema),
    Encryption: z.object({ SpekeKeyProvider: spekeKeyProviderSchema }).strict().optional(),
    SegmentDurationSeconds: z.number().int().min(0).optional(),
  })
  .strict()
  .describe("Microsoft Smooth Streaming packaging configuration");

const paginationShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Upper bound on the number of records to return"),
  nextToken: z.string().max(2048).optional().describe("Token from a previous response"),
  MaxResults: z.string().max(64).optional().describe("Pagination limit (header style)"),
  NextToken: z.string().max(2048).optional().describe("Pagination token (header style)"),
};

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9_.-]+$/)
  .describe("Resource ID (URL-encoded when placed in the path)");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:aws[a-z-]*:[a-z0-9-]+:[a-z0-9-]*:[0-9]*:[A-Za-z0-9_./-]+$/)
  .describe("ARN of the target resource");

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(
            parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
          )
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MediaPackageVodClient): readonly McpTool[] {
  return [
    define({
      name: "create_asset",
      description: "Create a MediaPackage VOD Asset from an S3 object.",
      method: "POST",
      path: "/assets",
      operationId: "CreateAsset",
      schema: z
        .object({
          id: idSchema,
          packagingGroupId: idSchema,
          sourceArn: z.string().min(1).max(2048).describe("ARN of the source object in S3"),
          sourceRoleArn: z.string().min(1).max(2048).describe("IAM role ARN used to read the source bucket"),
          resourceId: z.string().max(256).optional(),
          tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createAsset(p),
    }),
    define({
      name: "list_assets",
      description: "List MediaPackage VOD Asset resources, optionally filtered by packaging group.",
      method: "GET",
      path: "/assets",
      operationId: "ListAssets",
      schema: z
        .object({
          ...paginationShape,
          packagingGroupId: idSchema.optional(),
        })
        .strict(),
      execute: (p) => client.listAssets(p),
    }),
    define({
      name: "delete_asset",
      description: "Delete an existing MediaPackage VOD Asset.",
      method: "DELETE",
      path: "/assets/{id}",
      operationId: "DeleteAsset",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.deleteAsset(p),
    }),
    define({
      name: "describe_asset",
      description: "Return a description of a MediaPackage VOD Asset.",
      method: "GET",
      path: "/assets/{id}",
      operationId: "DescribeAsset",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.describeAsset(p),
    }),
    define({
      name: "create_packaging_configuration",
      description: "Create a MediaPackage VOD PackagingConfiguration for CMAF, DASH, HLS or MSS.",
      method: "POST",
      path: "/packaging_configurations",
      operationId: "CreatePackagingConfiguration",
      schema: z
        .object({
          id: idSchema,
          packagingGroupId: idSchema,
          cmafPackage: cmafPackageSchema.optional(),
          dashPackage: dashPackageSchema.optional(),
          hlsPackage: hlsPackageSchema.optional(),
          mssPackage: mssPackageSchema.optional(),
          tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createPackagingConfiguration(p),
    }),
    define({
      name: "list_packaging_configurations",
      description: "List MediaPackage VOD PackagingConfiguration resources.",
      method: "GET",
      path: "/packaging_configurations",
      operationId: "ListPackagingConfigurations",
      schema: z
        .object({
          ...paginationShape,
          packagingGroupId: idSchema.optional(),
        })
        .strict(),
      execute: (p) => client.listPackagingConfigurations(p),
    }),
    define({
      name: "delete_packaging_configuration",
      description: "Delete a MediaPackage VOD PackagingConfiguration.",
      method: "DELETE",
      path: "/packaging_configurations/{id}",
      operationId: "DeletePackagingConfiguration",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.deletePackagingConfiguration(p),
    }),
    define({
      name: "describe_packaging_configuration",
      description: "Return a description of a MediaPackage VOD PackagingConfiguration.",
      method: "GET",
      path: "/packaging_configurations/{id}",
      operationId: "DescribePackagingConfiguration",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.describePackagingConfiguration(p),
    }),
    define({
      name: "create_packaging_group",
      description: "Create a MediaPackage VOD PackagingGroup.",
      method: "POST",
      path: "/packaging_groups",
      operationId: "CreatePackagingGroup",
      schema: z
        .object({
          id: idSchema,
          authorization: authorizationSchema.optional(),
          egressAccessLogs: egressAccessLogsSchema.optional(),
          tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createPackagingGroup(p),
    }),
    define({
      name: "list_packaging_groups",
      description: "List MediaPackage VOD PackagingGroup resources.",
      method: "GET",
      path: "/packaging_groups",
      operationId: "ListPackagingGroups",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listPackagingGroups(p),
    }),
    define({
      name: "delete_packaging_group",
      description: "Delete a MediaPackage VOD PackagingGroup.",
      method: "DELETE",
      path: "/packaging_groups/{id}",
      operationId: "DeletePackagingGroup",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.deletePackagingGroup(p),
    }),
    define({
      name: "describe_packaging_group",
      description: "Return a description of a MediaPackage VOD PackagingGroup.",
      method: "GET",
      path: "/packaging_groups/{id}",
      operationId: "DescribePackagingGroup",
      schema: z.object({ id: idSchema }).strict(),
      execute: (p) => client.describePackagingGroup(p),
    }),
    define({
      name: "update_packaging_group",
      description: "Update a packaging group's CDN authorization credentials.",
      method: "PUT",
      path: "/packaging_groups/{id}",
      operationId: "UpdatePackagingGroup",
      schema: z
        .object({
          id: idSchema,
          authorization: authorizationSchema.optional(),
        })
        .strict(),
      execute: (p) => client.updatePackagingGroup(p),
    }),
    define({
      name: "configure_logs",
      description: "Change a packaging group's properties to configure log subscription.",
      method: "PUT",
      path: "/packaging_groups/{id}/configure_logs",
      operationId: "ConfigureLogs",
      schema: z
        .object({
          id: idSchema,
          egressAccessLogs: egressAccessLogsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.configureLogs(p),
    }),
    define({
      name: "list_tags_for_resource",
      description: "List the tags assigned to the specified resource.",
      method: "GET",
      path: "/tags/{resource-arn}",
      operationId: "ListTagsForResource",
      schema: z.object({ resourceArn: resourceArnSchema }).strict(),
      execute: (p) => client.listTagsForResource({ "resource-arn": p.resourceArn }),
    }),
    define({
      name: "tag_resource",
      description: "Add one or more tags to the specified resource.",
      method: "POST",
      path: "/tags/{resource-arn}",
      operationId: "TagResource",
      schema: z.object({ resourceArn: resourceArnSchema, tags: tagsSchema }).strict(),
      execute: (p) => client.tagResource({ "resource-arn": p.resourceArn, tags: p.tags }),
    }),
    define({
      name: "untag_resource",
      description: "Remove one or more tags from the specified resource.",
      method: "DELETE",
      path: "/tags/{resource-arn}#tagKeys",
      operationId: "UntagResource",
      schema: z
        .object({
          resourceArn: resourceArnSchema,
          tagKeys: z
            .array(z.string().min(1).max(128))
            .min(1)
            .max(50)
            .describe("Tag keys to remove"),
        })
        .strict(),
      execute: (p) => client.untagResource({ "resource-arn": p.resourceArn, tagKeys: p.tagKeys }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediaPackageVodClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediaPackageVodClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediaPackageVodClient());

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp-tail";
