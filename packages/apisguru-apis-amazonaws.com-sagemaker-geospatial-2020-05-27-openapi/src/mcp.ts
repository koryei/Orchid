/**
 * Semantic MCP server for Amazon SageMaker geospatial capabilities
 * (2020-05-27).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SageMakerGeospatialClient,
  type ExportEarthObservationJobRequest,
  type ExportVectorEnrichmentJobRequest,
  type GetTileParams,
  type JsonObject,
  type ListJobsRequest,
  type SearchRasterDataCollectionRequest,
  type StartEarthObservationJobRequest,
  type StartVectorEnrichmentJobRequest,
  type TagResourceRequest,
} from "./client";

const eoArnSchema = z
  .string()
  .regex(
    /^arn:aws[a-z-]{0,12}:sagemaker-geospatial:[a-z0-9-]{1,25}:[0-9]{12}:earth-observation-job\/[a-z0-9]{12,}$/
  )
  .describe("The Amazon Resource Name (ARN) of the Earth Observation job.");

const vejArnSchema = z
  .string()
  .regex(
    /^arn:aws[a-z-]{0,12}:sagemaker-geospatial:[a-z0-9-]{1,25}:[0-9]{12}:vector-enrichment-job\/[a-z0-9]{12,}$/
  )
  .describe("The Amazon Resource Name (ARN) of the Vector Enrichment job.");

const rdcArnSchema = z
  .string()
  .regex(
    /^arn:aws[a-z-]{0,12}:sagemaker-geospatial:[a-z0-9-]{1,25}:[0-9]{12}:raster-data-collection\/(public|premium|user)\/[a-z0-9]{12,}$/
  )
  .describe("The Amazon Resource Name (ARN) of the raster data collection.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the resource you want to tag.");

const roleArnSchema = z
  .string()
  .regex(/^arn:(aws[a-z-]*):iam::([0-9]{12}):role\/[a-zA-Z0-9+=,.@_/-]+$/)
  .min(20)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the IAM role that you specified for the job.");

const clientTokenSchema = z
  .string()
  .min(36)
  .max(64)
  .describe("A unique token that guarantees that the call to this API is idempotent.");

const kmsKeySchema = z
  .string()
  .max(2048)
  .describe("The Key Management Service key ID for server-side encryption.");

const nameSchema = z
  .string()
  .max(200)
  .describe("The name of the job, at most 200 characters.");

const s3UriSchema = z
  .string()
  .regex(/^s3:\/\/([^/]+)\/?(.*)$/)
  .describe("An Amazon S3 URI, e.g. s3://bucket/prefix.");

const timestampSchema = z.string().datetime().describe("An ISO-8601 timestamp.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .describe("Pagination token returned by a previous truncated response.");

const tagsSchema = z
  .record(z.string())
  .describe("Each tag consists of a key and a value.");

const sortOrderSchema = z
  .enum(["ASCENDING", "DESCENDING"])
  .describe("Whether the results are sorted in ascending or descending order.");

const outputTypeSchema = z
  .enum(["INT32", "FLOAT32", "INT16", "FLOAT64", "UINT16"])
  .describe("The output data type of the operation.");

const positionSchema = z
  .tuple([z.number(), z.number()])
  .describe("A GeoJSON position: [longitude, latitude].");

const linearRingSchema = z
  .array(positionSchema)
  .min(4)
  .describe("A closed linear ring of at least four positions.");

const polygonGeometrySchema = z
  .object({
    Coordinates: z
      .array(linearRingSchema)
      .min(1)
      .describe("Coordinates representing a Polygon as per the GeoJSON spec."),
  })
  .describe("Polygon geometry as per the GeoJSON spec.");

const multiPolygonGeometrySchema = z
  .object({
    Coordinates: z
      .array(z.array(linearRingSchema).min(1))
      .describe("Coordinates representing a MultiPolygon as per the GeoJSON spec."),
  })
  .describe("MultiPolygon geometry as per the GeoJSON spec.");

const areaOfInterestSchema = z
  .object({
    AreaOfInterestGeometry: z
      .object({
        MultiPolygonGeometry: multiPolygonGeometrySchema.optional(),
        PolygonGeometry: polygonGeometrySchema.optional(),
      })
      .describe("A GeoJSON object representing the geographic extent.")
      .optional(),
  })
  .describe("The geographic extent of the query.");

const boundedFilterSchema = z
  .object({
    LowerBound: z.number().describe("The inclusive lower bound."),
    UpperBound: z.number().describe("The inclusive upper bound."),
  })
  .describe("A numeric property filter with a lower and an upper bound.");

const propertySchema = z
  .object({
    EoCloudCover: boundedFilterSchema.optional(),
    LandsatCloudCoverLand: boundedFilterSchema.optional(),
    Platform: z
      .object({
        ComparisonOperator: z.enum(["EQUALS", "NOT_EQUALS", "STARTS_WITH"]).optional(),
        Value: z.string().describe("The value of the platform."),
      })
      .optional(),
    ViewOffNadir: boundedFilterSchema.optional(),
    ViewSunAzimuth: boundedFilterSchema.optional(),
    ViewSunElevation: boundedFilterSchema.optional(),
  })
  .describe("Represents a single searchable property to search on.");

const propertyFiltersSchema = z
  .object({
    LogicalOperator: z.enum(["AND"]).optional(),
    Properties: z
      .array(z.object({ Property: propertySchema }))
      .describe("A list of Property Filters.")
      .optional(),
  })
  .describe("A list of PropertyFilter objects.");

const timeRangeFilterSchema = z
  .object({
    EndTime: timestampSchema.describe("The end time for the time-range filter."),
    StartTime: timestampSchema.describe("The start time for the time-range filter."),
  })
  .describe("The time range used to filter imagery.");

const bandFilterSchema = z
  .array(z.string())
  .min(1)
  .describe("The list of bands to be displayed in the result for each item.");

const rasterDataCollectionQuerySchema = z
  .object({
    AreaOfInterest: areaOfInterestSchema.optional(),
    BandFilter: bandFilterSchema.optional(),
    PropertyFilters: propertyFiltersSchema.optional(),
    TimeRangeFilter: timeRangeFilterSchema,
  })
  .describe("Raster data collection query with area of interest, filters and time range.");

const operationSchema = z
  .object({
    Equation: z.string().describe("Textual representation of the math operation."),
    Name: z.string().describe("The name of the operation."),
    OutputType: outputTypeSchema.optional(),
  })
  .describe("Represents an arithmetic operation to compute a spectral index.");

const userDefinedSchema = z
  .object({
    Unit: z.enum(["METERS"]).describe("The units for output resolution."),
    Value: z.number().describe("The value for output resolution."),
  })
  .describe("The output resolution in target georeferenced units.");

const resamplingAlgorithmSchema = z.enum([
  "NEAR",
  "BILINEAR",
  "CUBIC",
  "CUBICSPLINE",
  "LANCZOS",
  "AVERAGE",
  "RMS",
  "MODE",
  "MAX",
  "MIN",
  "MED",
  "Q1",
  "Q3",
  "SUM",
]);

const jobConfigSchema = z
  .object({
    BandMathConfig: z
      .object({
        CustomIndices: z
          .object({ Operations: z.array(operationSchema).min(1).optional() })
          .optional(),
        PredefinedIndices: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    CloudMaskingConfig: z.object({}).optional(),
    CloudRemovalConfig: z
      .object({
        AlgorithmName: z.enum(["INTERPOLATION"]).optional(),
        InterpolationValue: z.string().optional(),
        TargetBands: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    GeoMosaicConfig: z
      .object({
        AlgorithmName: resamplingAlgorithmSchema.optional(),
        TargetBands: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    LandCoverSegmentationConfig: z.object({}).optional(),
    ResamplingConfig: z
      .object({
        AlgorithmName: resamplingAlgorithmSchema.optional(),
        OutputResolution: z.object({ UserDefined: userDefinedSchema }),
        TargetBands: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    StackConfig: z
      .object({
        OutputResolution: z
          .object({
            Predefined: z.enum(["HIGHEST", "LOWEST", "AVERAGE"]).optional(),
            UserDefined: userDefinedSchema.optional(),
          })
          .optional(),
        TargetBands: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    TemporalStatisticsConfig: z
      .object({
        GroupBy: z.enum(["ALL", "YEARLY"]).optional(),
        Statistics: z.array(z.enum(["MEAN", "MEDIAN", "STANDARD_DEVIATION"])).min(1),
        TargetBands: z.array(z.string()).min(1).optional(),
      })
      .optional(),
    ZonalStatisticsConfig: z
      .object({
        Statistics: z
          .array(z.enum(["MEAN", "MEDIAN", "STANDARD_DEVIATION", "MAX", "MIN", "SUM"]))
          .min(1),
        TargetBands: z.array(z.string()).min(1).optional(),
        ZoneS3Path: s3UriSchema,
        ZoneS3PathKmsKeyId: kmsKeySchema.optional(),
      })
      .optional(),
  })
  .describe("The job configuration of an Earth Observation job.");

const inputConfigSchema = z
  .object({
    PreviousEarthObservationJobArn: eoArnSchema.optional(),
    RasterDataCollectionQuery: z
      .object({
        AreaOfInterest: areaOfInterestSchema.optional(),
        PropertyFilters: propertyFiltersSchema.optional(),
        RasterDataCollectionArn: rdcArnSchema,
        TimeRangeFilter: timeRangeFilterSchema,
      })
      .optional(),
  })
  .describe("Input configuration information for the Earth Observation job.");

const vectorInputConfigSchema = z
  .object({
    DataSourceConfig: z.object({
      S3Data: z
        .object({ KmsKeyId: kmsKeySchema.optional(), S3Uri: s3UriSchema })
        .describe("The Amazon S3 data for the Vector Enrichment job."),
    }),
    DocumentType: z.enum(["CSV"]).describe("The data source file type."),
  })
  .describe("The input configuration of a Vector Enrichment job.");

const vectorJobConfigSchema = z
  .object({
    MapMatchingConfig: z
      .object({
        IdAttributeName: z.string(),
        TimestampAttributeName: z.string(),
        XAttributeName: z.string(),
        YAttributeName: z.string(),
      })
      .optional(),
    ReverseGeocodingConfig: z
      .object({ XAttributeName: z.string(), YAttributeName: z.string() })
      .optional(),
  })
  .describe("Configs such as ReverseGeocodingConfig and MapMatchingConfig.");

const exportS3DataInputSchema = z.object({
  KmsKeyId: kmsKeySchema.optional(),
  S3Uri: s3UriSchema,
});

const listJobsSchema = z
  .object({
    MaxResults: z.number().int().min(1).max(20).optional(),
    NextToken: nextTokenSchema.optional(),
    SortBy: z.string().optional(),
    SortOrder: sortOrderSchema.optional(),
    StatusEquals: z.string().optional(),
  })
  .describe("Filters and pagination for a list-jobs operation.");

const paginationQuerySchema = z
  .object({
    MaxResults: z.string().optional(),
    NextToken: z.string().optional(),
  })
  .describe("Pagination parameters carried in the query string.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SageMakerGeospatialClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SageMakerGeospatialClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SageMakerGeospatialClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SageMakerGeospatialClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SageMakerGeospatialClient {
  if (sharedClient === null) {
    sharedClient = new SageMakerGeospatialClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SageMakerGeospatialClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteEarthObservationJob",
    description: "Use this operation to delete an Earth Observation job.",
    method: "DELETE",
    path: "/earth-observation-jobs/{Arn}",
    inputSchema: z.object({ Arn: eoArnSchema }),
    handler: (input, client) => client.deleteEarthObservationJob(input.Arn),
  }),
  defineTool({
    name: "GetEarthObservationJob",
    description: "Get the details for a previously initiated Earth Observation job.",
    method: "GET",
    path: "/earth-observation-jobs/{Arn}",
    inputSchema: z.object({ Arn: eoArnSchema }),
    handler: (input, client) => client.getEarthObservationJob(input.Arn),
  }),
  defineTool({
    name: "DeleteVectorEnrichmentJob",
    description: "Use this operation to delete a Vector Enrichment job.",
    method: "DELETE",
    path: "/vector-enrichment-jobs/{Arn}",
    inputSchema: z.object({ Arn: vejArnSchema }),
    handler: (input, client) => client.deleteVectorEnrichmentJob(input.Arn),
  }),
  defineTool({
    name: "GetVectorEnrichmentJob",
    description: "Retrieves details of a Vector Enrichment Job for a given job ARN.",
    method: "GET",
    path: "/vector-enrichment-jobs/{Arn}",
    inputSchema: z.object({ Arn: vejArnSchema }),
    handler: (input, client) => client.getVectorEnrichmentJob(input.Arn),
  }),
  defineTool({
    name: "ExportEarthObservationJob",
    description:
      "Exports results of an Earth Observation job and optionally source images to Amazon S3.",
    method: "POST",
    path: "/export-earth-observation-job",
    inputSchema: z.object({
      Arn: eoArnSchema,
      ClientToken: clientTokenSchema.optional(),
      ExecutionRoleArn: roleArnSchema,
      ExportSourceImages: z.boolean().optional(),
      OutputConfig: z.object({ S3Data: exportS3DataInputSchema }),
    }),
    handler: (input, client) =>
      client.exportEarthObservationJob(input as ExportEarthObservationJobRequest),
  }),
  defineTool({
    name: "ExportVectorEnrichmentJob",
    description: "Copies results of a Vector Enrichment job to an Amazon S3 location.",
    method: "POST",
    path: "/export-vector-enrichment-jobs",
    inputSchema: z.object({
      Arn: vejArnSchema,
      ClientToken: clientTokenSchema.optional(),
      ExecutionRoleArn: roleArnSchema,
      OutputConfig: z.object({
        S3Data: z.object({ KmsKeyId: kmsKeySchema.optional(), S3Uri: s3UriSchema }),
      }),
    }),
    handler: (input, client) =>
      client.exportVectorEnrichmentJob(input as ExportVectorEnrichmentJobRequest),
  }),
  defineTool({
    name: "GetRasterDataCollection",
    description: "Use this operation to get details of a specific raster data collection.",
    method: "GET",
    path: "/raster-data-collection/{Arn}",
    inputSchema: z.object({ Arn: rdcArnSchema }),
    handler: (input, client) => client.getRasterDataCollection(input.Arn),
  }),
  defineTool({
    name: "GetTile",
    description: "Gets a web mercator tile for the given Earth Observation job.",
    method: "GET",
    path: "/tile/{z}/{x}/{y}#Arn&ImageAssets&Target",
    inputSchema: z.object({
      z: z.number().int().describe("The z coordinate of the tile input."),
      x: z.number().int().describe("The x coordinate of the tile input."),
      y: z.number().int().describe("The y coordinate of the tile input."),
      Arn: eoArnSchema,
      ExecutionRoleArn: roleArnSchema.optional(),
      ImageAssets: bandFilterSchema,
      ImageMask: z.boolean().optional().describe("Whether to return a valid data mask."),
      OutputDataType: outputTypeSchema.optional(),
      OutputFormat: z.string().optional().describe("The data format of the output tile."),
      PropertyFilters: z.string().optional(),
      Target: z.enum(["INPUT", "OUTPUT"]).describe("The part of the job to tile."),
      TimeRangeFilter: z.string().optional(),
    }),
    handler: (input, client) => client.getTile(input as GetTileParams),
  }),
  defineTool({
    name: "ListEarthObservationJobs",
    description: "Gets a list of the Earth Observation jobs for the calling account.",
    method: "POST",
    path: "/list-earth-observation-jobs",
    inputSchema: z.object({
      body: listJobsSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: (input, client) =>
      client.listEarthObservationJobs(
        (input.body ?? {}) as ListJobsRequest,
        input.query ?? {}
      ),
  }),
  defineTool({
    name: "ListRasterDataCollections",
    description: "Use this operation to get raster data collections.",
    method: "GET",
    path: "/raster-data-collections",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(20).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listRasterDataCollections(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to the resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a resource.",
    method: "PUT",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagsSchema }),
    handler: (input, client) =>
      client.tagResource(input.ResourceArn, { Tags: input.Tags } as TagResourceRequest),
  }),
  defineTool({
    name: "ListVectorEnrichmentJobs",
    description: "Retrieves a list of vector enrichment jobs.",
    method: "POST",
    path: "/list-vector-enrichment-jobs",
    inputSchema: z.object({
      body: listJobsSchema.optional(),
      query: paginationQuerySchema.optional(),
    }),
    handler: (input, client) =>
      client.listVectorEnrichmentJobs((input.body ?? {}) as ListJobsRequest, input.query ?? {}),
  }),
  defineTool({
    name: "SearchRasterDataCollection",
    description:
      "Runs an image query on a raster data collection to list matching satellite imagery.",
    method: "POST",
    path: "/search-raster-data-collection",
    inputSchema: z.object({
      Arn: rdcArnSchema,
      NextToken: nextTokenSchema.optional(),
      RasterDataCollectionQuery: rasterDataCollectionQuerySchema,
    }),
    handler: (input, client) =>
      client.searchRasterDataCollection(
        {
          Arn: input.Arn,
          NextToken: input.NextToken,
          RasterDataCollectionQuery: input.RasterDataCollectionQuery,
        } as SearchRasterDataCollectionRequest,
        { NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "StartEarthObservationJob",
    description: "Use this operation to create an Earth observation job.",
    method: "POST",
    path: "/earth-observation-jobs",
    inputSchema: z.object({
      ClientToken: clientTokenSchema.optional(),
      ExecutionRoleArn: roleArnSchema,
      InputConfig: inputConfigSchema,
      JobConfig: jobConfigSchema,
      KmsKeyId: kmsKeySchema.optional(),
      Name: nameSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) =>
      client.startEarthObservationJob(input as StartEarthObservationJobRequest),
  }),
  defineTool({
    name: "StartVectorEnrichmentJob",
    description:
      "Creates a Vector Enrichment job for the supplied job type (reverse geocoding or map matching).",
    method: "POST",
    path: "/vector-enrichment-jobs",
    inputSchema: z.object({
      ClientToken: clientTokenSchema.optional(),
      ExecutionRoleArn: roleArnSchema,
      InputConfig: vectorInputConfigSchema,
      JobConfig: vectorJobConfigSchema,
      KmsKeyId: kmsKeySchema.optional(),
      Name: nameSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) =>
      client.startVectorEnrichmentJob(input as StartVectorEnrichmentJobRequest),
  }),
  defineTool({
    name: "StopEarthObservationJob",
    description: "Use this operation to stop an existing earth observation job.",
    method: "POST",
    path: "/earth-observation-jobs/stop",
    inputSchema: z.object({ Arn: eoArnSchema }),
    handler: (input, client) => client.stopEarthObservationJob({ Arn: input.Arn }),
  }),
  defineTool({
    name: "StopVectorEnrichmentJob",
    description: "Stops the Vector Enrichment job for a given job ARN.",
    method: "POST",
    path: "/vector-enrichment-jobs/stop",
    inputSchema: z.object({ Arn: vejArnSchema }),
    handler: (input, client) => client.stopVectorEnrichmentJob({ Arn: input.Arn }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string())
        .min(1)
        .max(50)
        .describe("Keys of the tags you want to remove."),
    }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SageMakerGeospatialClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
