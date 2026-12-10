/**
 * Semantic MCP server for AWS HealthImaging (medical-imaging, 2023-07-19).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import { MedicalImagingClient, type JsonObject } from "./client";

const datastoreIdSchema = z
  .string()
  .regex(/^[0-9a-z]{32}$/)
  .describe("The data store identifier (32 lowercase alphanumeric characters).");

const imageSetIdSchema = z
  .string()
  .regex(/^[0-9a-z]{32}$/)
  .describe("The image set identifier (32 lowercase alphanumeric characters).");

const jobIdSchema = z
  .string()
  .regex(/^[0-9a-z]+$/)
  .min(1)
  .max(32)
  .describe("The import job identifier.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws(-us-gov|-iso|-iso-b|-cn)?:medical-imaging:[a-z0-9-]+:[0-9]{12}:datastore\/[0-9a-z]{32}(\/imageset\/[0-9a-z]{32})?$/)
  .describe(
    "ARN of a medical imaging resource, e.g. arn:aws:medical-imaging:us-east-1:123456789012:datastore/0123456789abcdef0123456789abcdef."
  );

const versionIdSchema = z.string().regex(/^\d+$/).describe("The image set version identifier.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(8192)
  .describe("Pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of results to return, between 1 and 50.");

const tagKeySchema = z
  .string()
  .regex(/^(?!aws:)[a-zA-Z+-=._:/]+$/)
  .min(1)
  .max(128)
  .describe("A tag key (1-128 chars, may not start with the reserved aws: prefix).");

const tagMapSchema = z
  .record(z.string().max(256))
  .describe("User-specified key/value tag pairs; values are at most 256 characters.");

const datastoreStatusSchema = z
  .enum(["CREATING", "CREATE_FAILED", "ACTIVE", "DELETING", "DELETED"])
  .describe("Status of the data store.");

const jobStatusSchema = z
  .enum(["SUBMITTED", "IN_PROGRESS", "COMPLETED", "FAILED"])
  .describe("Status of the import job.");

const imageSetStateSchema = z
  .enum(["ACTIVE", "LOCKED", "DELETED"])
  .describe("State of the image set.");

const imageSetWorkflowStatusSchema = z
  .enum([
    "CREATED",
    "COPIED",
    "COPYING",
    "COPYING_WITH_READ_ONLY_ACCESS",
    "COPY_FAILED",
    "UPDATING",
    "UPDATED",
    "UPDATE_FAILED",
    "DELETING",
    "DELETED",
  ])
  .describe("Workflow status of the image set.");

const imageFrameIdSchema = z
  .string()
  .regex(/^[0-9a-z]{32}$/)
  .describe("The image frame (pixel data) identifier.");

const clientTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9._-]+$/)
  .min(1)
  .max(64)
  .describe("A unique identifier for API idempotency.");

const roleArnSchema = z
  .string()
  .regex(/^arn:aws(-[^:]+)?:iam::[0-9]{12}:role\/.+$/)
  .min(20)
  .max(2048)
  .describe("ARN of the IAM role that grants access to medical imaging resources.");

const s3UriSchema = z
  .string()
  .regex(/^s3:\/\/[a-z0-9][.\-a-z0-9]{1,61}[a-z0-9](\/.*)?$/)
  .min(1)
  .max(1024)
  .describe("S3 URI, e.g. s3://my-bucket/prefix/.");

const jobNameSchema = z
  .string()
  .regex(/^[A-Za-z0-9._/#-]+$/)
  .min(1)
  .max(64)
  .describe("The import job name.");

const dicomAttributeSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Serialized DICOM attribute payload.");

const dicomUpdatesSchema = z
  .object({
    removableAttributes: dicomAttributeSchema.optional(),
    updatableAttributes: dicomAttributeSchema.optional(),
  })
  .strict()
  .describe("DICOM tags to remove from and/or update in the image set metadata.");

const metadataUpdatesSchema = z
  .object({
    DICOMUpdates: dicomUpdatesSchema.optional(),
  })
  .strict()
  .describe("Contains DICOMUpdates.");

const copySourceImageSetInformationSchema = z
  .object({
    latestVersionId: versionIdSchema.describe("The latest version identifier for the source image set."),
  })
  .strict()
  .describe("Copy source image set information.");

const copyDestinationImageSetSchema = z
  .object({
    imageSetId: imageSetIdSchema.describe("The image set identifier for the destination image set."),
    latestVersionId: versionIdSchema.describe(
      "The latest version identifier for the destination image set."
    ),
  })
  .strict()
  .describe("Copy the destination image set.");

const copyImageSetInformationSchema = z
  .object({
    sourceImageSet: copySourceImageSetInformationSchema,
    destinationImageSet: copyDestinationImageSetSchema.optional(),
  })
  .strict()
  .describe("Copy image set information.");

const searchByAttributeValueSchema = z
  .object({
    DICOMPatientId: z.string().max(64).optional(),
    DICOMAccessionNumber: z.string().max(16).optional(),
    DICOMStudyId: z.string().max(16).optional(),
    DICOMStudyInstanceUID: z
      .string()
      .regex(/^(?:[1-9][0-9]*|0)(\.(?:[1-9][0-9]*|0))*$/)
      .max(64)
      .optional(),
    createdAt: z.string().datetime({ offset: true }).optional(),
    DICOMStudyDateAndTime: z
      .object({
        DICOMStudyDate: z.string().max(18),
        DICOMStudyTime: z.string().max(28).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The search input attribute value.");

const searchFilterSchema = z
  .object({
    values: z.array(searchByAttributeValueSchema).min(1).max(2),
    operator: z.enum(["EQUAL", "BETWEEN"]).describe("The search filter operator."),
  })
  .strict()
  .describe("The search filter.");

const searchCriteriaSchema = z
  .object({
    filters: z.array(searchFilterSchema).min(1).max(2).optional(),
  })
  .strict()
  .describe("The search criteria.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MedicalImagingClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MedicalImagingClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: MedicalImagingClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MedicalImagingClient {
  if (sharedClient === null) {
    sharedClient = new MedicalImagingClient();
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
    handler: (input: unknown, client?: MedicalImagingClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CopyImageSet",
    description: "Copy an image set into another image set within the same data store.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{sourceImageSetId}/copyImageSet",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        sourceImageSetId: imageSetIdSchema.describe("The source image set identifier."),
        copyImageSetInformation: copyImageSetInformationSchema,
      })
      .strict(),
    handler: (input, { client }) =>
      client.copyImageSet(
        { datastoreId: input.datastoreId, sourceImageSetId: input.sourceImageSetId },
        { copyImageSetInformation: input.copyImageSetInformation }
      ),
  }),
  defineTool({
    name: "CreateDatastore",
    description: "Create a data store that will hold medical imaging data sets.",
    method: "POST",
    path: "/datastore",
    inputSchema: z
      .object({
        clientToken: clientTokenSchema,
        datastoreName: z
          .string()
          .regex(/^[A-Za-z0-9._/#-]+$/)
          .min(1)
          .max(256)
          .optional()
          .describe("The data store name."),
        tags: tagMapSchema.optional(),
        kmsKeyArn: z
          .string()
          .regex(/^arn:aws[a-zA-Z-]{0,16}:kms:[a-z]{2}(-[a-z]{1,16}){1,3}-\d{1}:\d{12}:.*$/)
          .min(1)
          .max(512)
          .optional()
          .describe("ARN of the KMS key used to encrypt the data store."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.createDatastore({
        clientToken: input.clientToken,
        datastoreName: input.datastoreName,
        tags: input.tags,
        kmsKeyArn: input.kmsKeyArn,
      }),
  }),
  defineTool({
    name: "ListDatastores",
    description: "List the data stores created by this AWS account, optionally filtered by status.",
    method: "GET",
    path: "/datastore",
    inputSchema: z
      .object({
        datastoreStatus: datastoreStatusSchema.optional(),
        nextToken: nextTokenSchema.optional(),
        maxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.listDatastores({
        datastoreStatus: input.datastoreStatus,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "DeleteDatastore",
    description: "Delete a data store. All image sets inside it must be deleted first.",
    method: "DELETE",
    path: "/datastore/{datastoreId}",
    inputSchema: z.object({ datastoreId: datastoreIdSchema }).strict(),
    handler: (input, { client }) => client.deleteDatastore({ datastoreId: input.datastoreId }),
  }),
  defineTool({
    name: "GetDatastore",
    description: "Get the properties of a data store.",
    method: "GET",
    path: "/datastore/{datastoreId}",
    inputSchema: z.object({ datastoreId: datastoreIdSchema }).strict(),
    handler: (input, { client }) => client.getDatastore({ datastoreId: input.datastoreId }),
  }),
  defineTool({
    name: "DeleteImageSet",
    description: "Delete an image set from a data store.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/deleteImageSet",
    inputSchema: z
      .object({ datastoreId: datastoreIdSchema, imageSetId: imageSetIdSchema })
      .strict(),
    handler: (input, { client }) =>
      client.deleteImageSet({ datastoreId: input.datastoreId, imageSetId: input.imageSetId }),
  }),
  defineTool({
    name: "GetDICOMImportJob",
    description: "Get the import job properties to learn more about the job or job progress.",
    method: "GET",
    path: "/getDICOMImportJob/datastore/{datastoreId}/job/{jobId}",
    inputSchema: z.object({ datastoreId: datastoreIdSchema, jobId: jobIdSchema }).strict(),
    handler: (input, { client }) =>
      client.getDicomImportJob({ datastoreId: input.datastoreId, jobId: input.jobId }),
  }),
  defineTool({
    name: "GetImageFrame",
    description: "Get an image frame (pixel data) for an image set.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageFrame",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        imageSetId: imageSetIdSchema,
        imageFrameInformation: z
          .object({ imageFrameId: imageFrameIdSchema })
          .strict()
          .describe("Information about the image frame (pixel data) identifier."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.getImageFrame(
        { datastoreId: input.datastoreId, imageSetId: input.imageSetId },
        { imageFrameInformation: input.imageFrameInformation }
      ),
  }),
  defineTool({
    name: "GetImageSet",
    description: "Get the properties of an image set, optionally at a specific version.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSet",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        imageSetId: imageSetIdSchema,
        version: versionIdSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.getImageSet({
        datastoreId: input.datastoreId,
        imageSetId: input.imageSetId,
        version: input.version,
      }),
  }),
  defineTool({
    name: "GetImageSetMetadata",
    description: "Get the metadata attributes for an image set.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/getImageSetMetadata",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        imageSetId: imageSetIdSchema,
        version: versionIdSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.getImageSetMetadata({
        datastoreId: input.datastoreId,
        imageSetId: input.imageSetId,
        version: input.version,
      }),
  }),
  defineTool({
    name: "ListDICOMImportJobs",
    description: "List the import jobs created by this AWS account for a specific data store.",
    method: "GET",
    path: "/listDICOMImportJobs/datastore/{datastoreId}",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        jobStatus: jobStatusSchema.optional(),
        nextToken: nextTokenSchema.optional(),
        maxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.listDicomImportJobs({
        datastoreId: input.datastoreId,
        jobStatus: input.jobStatus,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListImageSetVersions",
    description: "List every version of an image set.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/listImageSetVersions",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        imageSetId: imageSetIdSchema,
        nextToken: nextTokenSchema.optional(),
        maxResults: maxResultsSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.listImageSetVersions({
        datastoreId: input.datastoreId,
        imageSetId: input.imageSetId,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List all tags associated with a medical imaging resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }).strict(),
    handler: (input, { client }) =>
      client.listTagsForResource({ resourceArn: input.resourceArn }),
  }),
  defineTool({
    name: "TagResource",
    description: "Add user-specified key/value tags to a medical imaging resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z
      .object({ resourceArn: resourceArnSchema, tags: tagMapSchema })
      .strict(),
    handler: (input, { client }) =>
      client.tagResource({ resourceArn: input.resourceArn }, { tags: input.tags }),
  }),
  defineTool({
    name: "SearchImageSets",
    description: "Search the image sets of a data store using DICOM attribute filters.",
    method: "POST",
    path: "/datastore/{datastoreId}/searchImageSets",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema.describe(
          "The identifier of the data store where the image sets reside."
        ),
        maxResults: maxResultsSchema.optional(),
        nextToken: nextTokenSchema.optional(),
        searchCriteria: searchCriteriaSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.searchImageSets(
        {
          datastoreId: input.datastoreId,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
        },
        { searchCriteria: input.searchCriteria }
      ),
  }),
  defineTool({
    name: "StartDICOMImportJob",
    description:
      "Start importing DICOM P10 files from an S3 prefix into an ACTIVE data store, writing results to another S3 prefix.",
    method: "POST",
    path: "/startDICOMImportJob/datastore/{datastoreId}",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        dataAccessRoleArn: roleArnSchema,
        clientToken: clientTokenSchema,
        inputS3Uri: s3UriSchema.describe("The S3 prefix holding the DICOM files to import."),
        outputS3Uri: s3UriSchema.describe("The S3 prefix that receives the import results."),
        jobName: jobNameSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.startDicomImportJob(
        { datastoreId: input.datastoreId },
        {
          dataAccessRoleArn: input.dataAccessRoleArn,
          clientToken: input.clientToken,
          inputS3Uri: input.inputS3Uri,
          outputS3Uri: input.outputS3Uri,
          jobName: input.jobName,
        }
      ),
  }),
  defineTool({
    name: "UntagResource",
    description: "Remove tags from a medical imaging resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z
      .object({
        resourceArn: resourceArnSchema,
        tagKeys: z.array(tagKeySchema).min(0).max(200).describe("The tag keys to remove."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.untagResource({ resourceArn: input.resourceArn, tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "UpdateImageSetMetadata",
    description: "Update the DICOM metadata attributes of the latest version of an image set.",
    method: "POST",
    path: "/datastore/{datastoreId}/imageSet/{imageSetId}/updateImageSetMetadata#latestVersion",
    inputSchema: z
      .object({
        datastoreId: datastoreIdSchema,
        imageSetId: imageSetIdSchema,
        latestVersion: versionIdSchema.describe("The latest image set version identifier."),
        updateImageSetMetadataUpdates: metadataUpdatesSchema,
      })
      .strict(),
    handler: (input, { client }) =>
      client.updateImageSetMetadata(
        {
          datastoreId: input.datastoreId,
          imageSetId: input.imageSetId,
          latestVersion: input.latestVersion,
        },
        { updateImageSetMetadataUpdates: input.updateImageSetMetadataUpdates }
      ),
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
  client?: MedicalImagingClient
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

/** Re-exported Zod schema of the image set state enum for consumers. */
export { imageSetStateSchema, imageSetWorkflowStatusSchema };
