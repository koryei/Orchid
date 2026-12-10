import { z } from "zod";
import { TrainingClient, type ClientOptions } from "./client.js";

const Uuid = z.string().min(1).describe("GUID identifier.");

const QuotaSchema = z
  .object({
    TimeUntilReset: z.string().optional(),
    Total: z.number().int().optional(),
    Used: z.number().int().optional(),
  })
  .strict();

const KeyPairSchema = z
  .object({
    PrimaryKey: z.string().optional(),
    SecondaryKey: z.string().optional(),
  })
  .strict();

const ApiKeysSchema = z
  .object({
    PredictionKeys: KeyPairSchema.optional(),
    TrainingKeys: KeyPairSchema.optional(),
  })
  .strict();

const PerProjectQuotaSchema = z
  .object({
    Images: QuotaSchema.optional(),
    Iterations: QuotaSchema.optional(),
    ProjectId: Uuid.optional(),
    Tags: QuotaSchema.optional(),
  })
  .strict();

const AccountQuotaSchema = z
  .object({
    PerProject: z.array(PerProjectQuotaSchema).optional(),
    Predictions: QuotaSchema.optional(),
    Projects: QuotaSchema.optional(),
    Tier: z.string().optional(),
  })
  .strict();

export const AccountSchema = z
  .object({
    Email: z.string().optional(),
    Keys: ApiKeysSchema.optional(),
    Quotas: AccountQuotaSchema.optional(),
    UserName: z.string().optional(),
  })
  .strict();

export const DomainSchema = z
  .object({
    Exportable: z.boolean().optional(),
    Id: Uuid.optional(),
    Name: z.string().optional(),
  })
  .strict();

const ProjectSettingsSchema = z.object({ DomainId: Uuid.optional() }).strict();

export const ProjectSchema = z
  .object({
    Created: z.string().optional(),
    CurrentIterationId: Uuid.optional(),
    Description: z.string().optional(),
    Id: Uuid.optional(),
    LastModified: z.string().optional(),
    Name: z.string().optional(),
    Settings: ProjectSettingsSchema.optional(),
    ThumbnailUri: z.string().optional(),
  })
  .strict();

export const IterationSchema = z
  .object({
    Created: z.string().optional(),
    DomainId: Uuid.optional(),
    Exportable: z.boolean().optional(),
    Id: Uuid.optional(),
    IsDefault: z.boolean().optional(),
    LastModified: z.string().optional(),
    Name: z.string().optional(),
    ProjectId: Uuid.optional(),
    Status: z.string().optional(),
    TrainedAt: z.string().optional(),
  })
  .strict();

export const TagSchema = z
  .object({
    Description: z.string().optional(),
    Id: Uuid.optional(),
    ImageCount: z.number().int().optional(),
    Name: z.string().optional(),
  })
  .strict();

export const ImageFileCreateBatchSchema = z
  .object({
    Images: z
      .array(
        z
          .object({
            Contents: z.string().optional(),
            Name: z.string().optional(),
            TagIds: z.array(Uuid).optional(),
          })
          .strict()
      )
      .optional(),
    TagIds: z.array(Uuid).optional(),
  })
  .strict();

export const ImageIdCreateBatchSchema = z
  .object({
    Images: z
      .array(
        z
          .object({
            Id: Uuid.optional(),
            TagIds: z.array(Uuid).optional(),
          })
          .strict()
      )
      .optional(),
    TagIds: z.array(Uuid).optional(),
  })
  .strict();

export const ImageUrlCreateBatchSchema = z
  .object({
    Images: z
      .array(
        z
          .object({
            TagIds: z.array(Uuid).optional(),
            Url: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    TagIds: z.array(Uuid).optional(),
  })
  .strict();

export const ImageTagCreateBatchSchema = z
  .object({
    Tags: z
      .array(
        z
          .object({
            ImageId: Uuid.optional(),
            TagId: Uuid.optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

export const PredictionQueryTagSchema = z
  .object({
    Id: Uuid.optional(),
    MaxThreshold: z.number().optional(),
    MinThreshold: z.number().optional(),
  })
  .strict();

export const PredictionQueryTokenSchema = z
  .object({
    Application: z.string().optional(),
    Continuation: z.string().optional(),
    EndTime: z.string().optional(),
    IterationId: Uuid.optional(),
    MaxCount: z.number().int().optional(),
    OrderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
    Session: z.string().optional(),
    StartTime: z.string().optional(),
    Tags: z.array(PredictionQueryTagSchema).optional(),
  })
  .strict();

export const ImageUrlSchema = z.object({ Url: z.string().optional() }).strict();

const ImageOrderBySchema = z.enum(["Newest", "Oldest"]);

const ProjectIdInput = z.object({ projectId: Uuid.describe("The project id.") }).strict();

const IterationPairInput = z.object({ projectId: Uuid, iterationId: Uuid }).strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodType<unknown>> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: TrainingClient) => Promise<unknown>;
}

function defineTool<S extends z.ZodType<unknown>>(spec: ToolSpec<S>, options: ClientOptions): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const client = new TrainingClient(options);
      return spec.run(parsed, client);
    },
  };
}

function base64ToBlob(data: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: "application/octet-stream" });
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return [
    defineTool(
      {
        name: "get_account_info",
        description: "Get basic information about your Custom Vision account, including keys and quotas.",
        method: "GET",
        path: "/account",
        operationId: "GetAccountInfo",
        inputSchema: z.object({}).strict(),
        run: (_input, client) => client.getAccountInfo(),
      },
      options
    ),
    defineTool(
      {
        name: "get_domains",
        description: "Get a list of the available domains that can be used for a project.",
        method: "GET",
        path: "/domains",
        operationId: "GetDomains",
        inputSchema: z.object({}).strict(),
        run: (_input, client) => client.getDomains(),
      },
      options
    ),
    defineTool(
      {
        name: "get_domain",
        description: "Get information about a specific domain.",
        method: "GET",
        path: "/domains/{domainId}",
        operationId: "GetDomain",
        inputSchema: z
          .object({ domainId: Uuid.describe("The id of the domain to get information about.") })
          .strict(),
        run: (input, client) => client.getDomain(input.domainId),
      },
      options
    ),
    defineTool(
      {
        name: "get_projects",
        description: "Get your projects.",
        method: "GET",
        path: "/projects",
        operationId: "GetProjects",
        inputSchema: z.object({}).strict(),
        run: (_input, client) => client.getProjects(),
      },
      options
    ),
    defineTool(
      {
        name: "create_project",
        description: "Create a project.",
        method: "POST",
        path: "/projects",
        operationId: "CreateProject",
        inputSchema: z
          .object({
            name: z.string().min(1).describe("Name of the project."),
            description: z.string().optional().describe("The description of the project."),
            domainId: Uuid.optional().describe(
              "The id of the domain to use for this project. Defaults to General."
            ),
          })
          .strict(),
        run: (input, client) => client.createProject(input),
      },
      options
    ),
    defineTool(
      {
        name: "delete_project",
        description: "Delete a specific project.",
        method: "DELETE",
        path: "/projects/{projectId}",
        operationId: "DeleteProject",
        inputSchema: ProjectIdInput,
        run: (input, client) => client.deleteProject(input.projectId),
      },
      options
    ),
    defineTool(
      {
        name: "get_project",
        description: "Get a specific project.",
        method: "GET",
        path: "/projects/{projectId}",
        operationId: "GetProject",
        inputSchema: ProjectIdInput,
        run: (input, client) => client.getProject(input.projectId),
      },
      options
    ),
    defineTool(
      {
        name: "update_project",
        description: "Update a specific project.",
        method: "PATCH",
        path: "/projects/{projectId}",
        operationId: "UpdateProject",
        inputSchema: z.object({ projectId: Uuid, project: ProjectSchema }).strict(),
        run: (input, client) => client.updateProject(input.projectId, input.project),
      },
      options
    ),
    defineTool(
      {
        name: "delete_images",
        description: "Delete images from the set of training images. Limited to 256 images per batch.",
        method: "DELETE",
        path: "/projects/{projectId}/images",
        operationId: "DeleteImages",
        inputSchema: z.object({ projectId: Uuid, imageIds: z.array(z.string()).min(1) }).strict(),
        run: (input, client) => client.deleteImages(input),
      },
      options
    ),
    defineTool(
      {
        name: "create_images_from_data",
        description:
          "Add the provided images to the set of training images. Sent as multipart/form-data, maximum of 64 files.",
        method: "POST",
        path: "/projects/{projectId}/images",
        operationId: "CreateImagesFromData",
        inputSchema: z
          .object({
            projectId: Uuid,
            tagIds: z
              .array(z.string())
              .optional()
              .describe("The tags ids with which to tag each image. Limited to 20."),
            imageData: z.string().min(1).describe("Base64 encoded image bytes."),
          })
          .strict(),
        run: (input, client) =>
          client.createImagesFromData({
            projectId: input.projectId,
            tagIds: input.tagIds,
            imageData: base64ToBlob(input.imageData),
          }),
      },
      options
    ),
    defineTool(
      {
        name: "create_images_from_files",
        description:
          "Add the provided batch of images to the set of training images. Limited to 64 images and 20 tags per batch.",
        method: "POST",
        path: "/projects/{projectId}/images/files",
        operationId: "CreateImagesFromFiles",
        inputSchema: z.object({ projectId: Uuid, batch: ImageFileCreateBatchSchema }).strict(),
        run: (input, client) => client.createImagesFromFiles(input.projectId, input.batch),
      },
      options
    ),
    defineTool(
      {
        name: "create_images_from_predictions",
        description: "Add the specified predicted images to the set of training images.",
        method: "POST",
        path: "/projects/{projectId}/images/predictions",
        operationId: "CreateImagesFromPredictions",
        inputSchema: z.object({ projectId: Uuid, batch: ImageIdCreateBatchSchema }).strict(),
        run: (input, client) => client.createImagesFromPredictions(input.projectId, input.batch),
      },
      options
    ),
    defineTool(
      {
        name: "get_tagged_images",
        description: "Get tagged images for a given project iteration, with optional tag filtering and paging.",
        method: "GET",
        path: "/projects/{projectId}/images/tagged",
        operationId: "GetTaggedImages",
        inputSchema: z
          .object({
            projectId: Uuid,
            iterationId: Uuid.optional(),
            tagIds: z.array(z.string()).optional(),
            orderBy: ImageOrderBySchema.optional(),
            take: z.number().int().min(1).max(256).optional(),
            skip: z.number().int().min(0).optional(),
          })
          .strict(),
        run: (input, client) => client.getTaggedImages(input),
      },
      options
    ),
    defineTool(
      {
        name: "delete_image_tags",
        description: "Remove a set of tags from a set of images. Limited to 64 images and 20 tags.",
        method: "DELETE",
        path: "/projects/{projectId}/images/tags",
        operationId: "DeleteImageTags",
        inputSchema: z
          .object({
            projectId: Uuid,
            imageIds: z.array(z.string()).min(1),
            tagIds: z.array(z.string()).min(1),
          })
          .strict(),
        run: (input, client) => client.deleteImageTags(input),
      },
      options
    ),
    defineTool(
      {
        name: "post_image_tags",
        description: "Associate a set of images with a set of tags. Limited to 128 tags per batch.",
        method: "POST",
        path: "/projects/{projectId}/images/tags",
        operationId: "PostImageTags",
        inputSchema: z.object({ projectId: Uuid, batch: ImageTagCreateBatchSchema }).strict(),
        run: (input, client) => client.postImageTags(input.projectId, input.batch),
      },
      options
    ),
    defineTool(
      {
        name: "get_untagged_images",
        description: "Get untagged images for a given project iteration with optional paging.",
        method: "GET",
        path: "/projects/{projectId}/images/untagged",
        operationId: "GetUntaggedImages",
        inputSchema: z
          .object({
            projectId: Uuid,
            iterationId: Uuid.optional(),
            orderBy: ImageOrderBySchema.optional(),
            take: z.number().int().min(1).max(256).optional(),
            skip: z.number().int().min(0).optional(),
          })
          .strict(),
        run: (input, client) => client.getUntaggedImages(input),
      },
      options
    ),
    defineTool(
      {
        name: "create_images_from_urls",
        description:
          "Add the provided image urls to the set of training images. Limited to 64 images and 20 tags per batch.",
        method: "POST",
        path: "/projects/{projectId}/images/urls",
        operationId: "CreateImagesFromUrls",
        inputSchema: z.object({ projectId: Uuid, batch: ImageUrlCreateBatchSchema }).strict(),
        run: (input, client) => client.createImagesFromUrls(input.projectId, input.batch),
      },
      options
    ),
    defineTool(
      {
        name: "get_iterations",
        description: "Get iterations for the project.",
        method: "GET",
        path: "/projects/{projectId}/iterations",
        operationId: "GetIterations",
        inputSchema: ProjectIdInput,
        run: (input, client) => client.getIterations(input.projectId),
      },
      options
    ),
    defineTool(
      {
        name: "delete_iteration",
        description: "Delete a specific iteration of a project.",
        method: "DELETE",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "DeleteIteration",
        inputSchema: IterationPairInput,
        run: (input, client) => client.deleteIteration(input.projectId, input.iterationId),
      },
      options
    ),
    defineTool(
      {
        name: "get_iteration",
        description: "Get a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "GetIteration",
        inputSchema: IterationPairInput,
        run: (input, client) => client.getIteration(input.projectId, input.iterationId),
      },
      options
    ),
    defineTool(
      {
        name: "update_iteration",
        description: "Update a specific iteration.",
        method: "PATCH",
        path: "/projects/{projectId}/iterations/{iterationId}",
        operationId: "UpdateIteration",
        inputSchema: z.object({ projectId: Uuid, iterationId: Uuid, iteration: IterationSchema }).strict(),
        run: (input, client) => client.updateIteration(input.projectId, input.iterationId, input.iteration),
      },
      options
    ),
    defineTool(
      {
        name: "get_exports",
        description: "Get the list of exports for a specific iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "GetExports",
        inputSchema: IterationPairInput,
        run: (input, client) => client.getExports(input.projectId, input.iterationId),
      },
      options
    ),
    defineTool(
      {
        name: "export_iteration",
        description: "Export a trained iteration to a target platform.",
        method: "POST",
        path: "/projects/{projectId}/iterations/{iterationId}/export",
        operationId: "ExportIteration",
        inputSchema: z
          .object({
            projectId: Uuid,
            iterationId: Uuid,
            platform: z.string().min(1).describe("The target platform (coreml or tensorflow)."),
          })
          .strict(),
        run: (input, client) => client.exportIteration(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_iteration_performance",
        description: "Get detailed performance information about a trained iteration.",
        method: "GET",
        path: "/projects/{projectId}/iterations/{iterationId}/performance",
        operationId: "GetIterationPerformance",
        inputSchema: z
          .object({
            projectId: Uuid,
            iterationId: Uuid,
            threshold: z.number().min(0).max(1).describe("The 0 to 1 threshold to determine positive prediction."),
          })
          .strict(),
        run: (input, client) => client.getIterationPerformance(input),
      },
      options
    ),
    defineTool(
      {
        name: "delete_prediction",
        description: "Delete a set of predicted images and their associated prediction results. Limited to 64.",
        method: "DELETE",
        path: "/projects/{projectId}/predictions",
        operationId: "DeletePrediction",
        inputSchema: z.object({ projectId: Uuid, ids: z.array(z.string()).min(1) }).strict(),
        run: (input, client) => client.deletePrediction(input),
      },
      options
    ),
    defineTool(
      {
        name: "query_prediction_results",
        description: "Get images that were sent to your prediction endpoint, filtered by a query token.",
        method: "POST",
        path: "/projects/{projectId}/predictions/query",
        operationId: "QueryPredictionResults",
        inputSchema: z.object({ projectId: Uuid, token: PredictionQueryTokenSchema }).strict(),
        run: (input, client) => client.queryPredictionResults(input.projectId, input.token),
      },
      options
    ),
    defineTool(
      {
        name: "quick_test_image",
        description: "Quick test an image against a trained iteration.",
        method: "POST",
        path: "/projects/{projectId}/quicktest/image",
        operationId: "QuickTestImage",
        inputSchema: z
          .object({
            projectId: Uuid,
            iterationId: Uuid.optional(),
            imageData: z.string().min(1).describe("Base64 encoded image bytes."),
          })
          .strict(),
        run: (input, client) =>
          client.quickTestImage({
            projectId: input.projectId,
            iterationId: input.iterationId,
            imageData: base64ToBlob(input.imageData),
          }),
      },
      options
    ),
    defineTool(
      {
        name: "quick_test_image_url",
        description: "Quick test an image url against a trained iteration.",
        method: "POST",
        path: "/projects/{projectId}/quicktest/url",
        operationId: "QuickTestImageUrl",
        inputSchema: z.object({ projectId: Uuid, iterationId: Uuid.optional(), imageUrl: ImageUrlSchema }).strict(),
        run: (input, client) => client.quickTestImageUrl(input),
      },
      options
    ),
    defineTool(
      {
        name: "get_tags",
        description: "Get the tags for a given project and iteration.",
        method: "GET",
        path: "/projects/{projectId}/tags",
        operationId: "GetTags",
        inputSchema: z.object({ projectId: Uuid, iterationId: Uuid.optional() }).strict(),
        run: (input, client) => client.getTags(input.projectId, input.iterationId),
      },
      options
    ),
    defineTool(
      {
        name: "create_tag",
        description: "Create a tag for the project.",
        method: "POST",
        path: "/projects/{projectId}/tags",
        operationId: "CreateTag",
        inputSchema: z
          .object({
            projectId: Uuid,
            name: z.string().min(1).describe("The tag name."),
            description: z.string().optional().describe("Optional description for the tag."),
          })
          .strict(),
        run: (input, client) => client.createTag(input),
      },
      options
    ),
    defineTool(
      {
        name: "delete_tag",
        description: "Delete a tag from the project.",
        method: "DELETE",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "DeleteTag",
        inputSchema: z.object({ projectId: Uuid, tagId: Uuid }).strict(),
        run: (input, client) => client.deleteTag(input.projectId, input.tagId),
      },
      options
    ),
    defineTool(
      {
        name: "get_tag",
        description: "Get information about a specific tag.",
        method: "GET",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "GetTag",
        inputSchema: z.object({ projectId: Uuid, tagId: Uuid, iterationId: Uuid.optional() }).strict(),
        run: (input, client) => client.getTag(input),
      },
      options
    ),
    defineTool(
      {
        name: "update_tag",
        description: "Update a tag.",
        method: "PATCH",
        path: "/projects/{projectId}/tags/{tagId}",
        operationId: "UpdateTag",
        inputSchema: z.object({ projectId: Uuid, tagId: Uuid, tag: TagSchema }).strict(),
        run: (input, client) => client.updateTag(input.projectId, input.tagId, input.tag),
      },
      options
    ),
    defineTool(
      {
        name: "train_project",
        description: "Queues project for training.",
        method: "POST",
        path: "/projects/{projectId}/train",
        operationId: "TrainProject",
        inputSchema: ProjectIdInput,
        run: (input, client) => client.trainProject(input.projectId),
      },
      options
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
