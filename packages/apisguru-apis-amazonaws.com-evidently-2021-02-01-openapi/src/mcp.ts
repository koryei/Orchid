import { z } from "zod";
import { ApiError, EvidentlyClient, type ClientOptions, type JsonBody, type JsonResponse } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of Amazon CloudWatch Evidently. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-evidently-2021-02-01-openapi";
const SERVER_VERSION = "0.0.1";

const projectRef = z
  .string()
  .min(1)
  .max(2048)
  .describe("The name or ARN of the project, e.g. my-project or arn:aws:evidently:us-east-1:1:project/my-project");
const experimentName = z.string().min(1).max(127).describe("The name of the experiment");
const featureName = z.string().min(1).max(127).describe("The name of the feature");
const launchName = z.string().min(1).max(127).describe("The name of the launch");
const segmentRef = z
  .string()
  .min(1)
  .max(2048)
  .describe("The name or ARN of the audience segment");
const resourceArn = z.string().min(1).max(2048).describe("The ARN of the Evidently resource");
const maxResults = z.number().int().min(1).max(100).optional().describe("Maximum number of results to return");
const nextToken = z
  .string()
  .min(1)
  .max(8192)
  .optional()
  .describe("Pagination token returned by a previous list call");
const statusFilter = z
  .enum(["CREATED", "UPDATING", "RUNNING", "COMPLETED", "CANCELLED"])
  .optional()
  .describe("Restrict results to resources with this status");
const jsonBody = z.record(z.unknown()).describe("JSON request body accepted by the operation");

const listProjectScoped = z
  .object({ project: projectRef, maxResults, nextToken })
  .strict();
const listProjectScopedWithStatus = z
  .object({ project: projectRef, maxResults, nextToken, status: statusFilter })
  .strict();
const listTopLevel = z.object({ maxResults, nextToken }).strict();

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>, client: EvidentlyClient) => Promise<JsonResponse>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function bind<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>, client: EvidentlyClient): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, (parsed) => definition.run(parsed, client)),
  };
}

const definitions: readonly ToolDefinition<z.ZodTypeAny>[] = [
  {
    name: "batch_evaluate_feature",
    description:
      "Assign a feature variation to up to 20 user sessions at once (POST /projects/{project}/evaluations).",
    method: "POST",
    path: "/projects/{project}/evaluations",
    operationId: "BatchEvaluateFeature",
    inputSchema: z
      .object({
        project: projectRef,
        requests: z
          .array(
            z
              .object({
                entityId: z.string().min(1).max(512),
                feature: z.string().min(1).max(127),
                evaluationContext: z.string().max(8192).optional(),
              })
              .strict()
          )
          .min(1)
          .max(20),
      })
      .strict(),
    run: (input: { project: string; requests: readonly unknown[] }, client) =>
      client.batchEvaluateFeature(input.project, { requests: input.requests } as JsonBody),
  },
  {
    name: "create_experiment",
    description:
      "Create an experiment for an existing feature (POST /projects/{project}/experiments).",
    method: "POST",
    path: "/projects/{project}/experiments",
    operationId: "CreateExperiment",
    inputSchema: z
      .object({
        project: projectRef,
        name: experimentName,
        metricGoals: z.array(z.record(z.unknown())).min(1).max(3).describe("Metric goals for the experiment"),
        treatments: z.array(z.record(z.unknown())).min(1).max(5).describe("Treatments to test"),
        description: z.string().max(160).optional(),
        randomizationSalt: z.string().max(127).optional(),
        samplingRate: z.number().int().min(0).max(100000).optional(),
        segment: z.string().max(2048).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    run: (
      input: {
        project: string;
        name: string;
        metricGoals: readonly unknown[];
        treatments: readonly unknown[];
        description?: string;
        randomizationSalt?: string;
        samplingRate?: number;
        segment?: string;
        tags?: Record<string, string>;
      },
      client
    ) => {
      const { project, ...body } = input;
      return client.createExperiment(project, body as JsonBody);
    },
  },
  {
    name: "list_experiments",
    description: "List the experiments in a project (GET /projects/{project}/experiments).",
    method: "GET",
    path: "/projects/{project}/experiments",
    operationId: "ListExperiments",
    inputSchema: listProjectScopedWithStatus,
    run: (input: { project: string; maxResults?: number; nextToken?: string; status?: string }, client) =>
      client.listExperiments(input.project, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        status: input.status,
      }),
  },
  {
    name: "create_feature",
    description: "Create a feature with up to five variations (POST /projects/{project}/features).",
    method: "POST",
    path: "/projects/{project}/features",
    operationId: "CreateFeature",
    inputSchema: z
      .object({
        project: projectRef,
        name: featureName,
        variations: z.array(z.record(z.unknown())).min(1).max(5).describe("Variation configurations"),
        defaultVariation: z.string().min(1).max(127).optional(),
        description: z.string().max(160).optional(),
        entityOverrides: z.record(z.string()).optional(),
        evaluationStrategy: z.enum(["ALL_RULES", "DEFAULT_VARIATION"]).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    run: (
      input: {
        project: string;
        name: string;
        variations: readonly unknown[];
        defaultVariation?: string;
        description?: string;
        entityOverrides?: Record<string, string>;
        evaluationStrategy?: string;
        tags?: Record<string, string>;
      },
      client
    ) => {
      const { project, ...body } = input;
      return client.createFeature(project, body as JsonBody);
    },
  },
  {
    name: "list_features",
    description: "List the features in a project (GET /projects/{project}/features).",
    method: "GET",
    path: "/projects/{project}/features",
    operationId: "ListFeatures",
    inputSchema: listProjectScoped,
    run: (input: { project: string; maxResults?: number; nextToken?: string }, client) =>
      client.listFeatures(input.project, { maxResults: input.maxResults, nextToken: input.nextToken }),
  },
  {
    name: "create_launch",
    description: "Create a launch for an existing feature (POST /projects/{project}/launches).",
    method: "POST",
    path: "/projects/{project}/launches",
    operationId: "CreateLaunch",
    inputSchema: z
      .object({
        project: projectRef,
        name: launchName,
        groups: z.array(z.record(z.unknown())).min(1).max(5).describe("Launch group configurations"),
        description: z.string().max(160).optional(),
        metricMonitors: z.array(z.record(z.unknown())).max(3).optional(),
        randomizationSalt: z.string().max(127).optional(),
        scheduledSplitsConfig: z.record(z.unknown()).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    run: (
      input: {
        project: string;
        name: string;
        groups: readonly unknown[];
        description?: string;
        metricMonitors?: readonly unknown[];
        randomizationSalt?: string;
        scheduledSplitsConfig?: Record<string, unknown>;
        tags?: Record<string, string>;
      },
      client
    ) => {
      const { project, ...body } = input;
      return client.createLaunch(project, body as JsonBody);
    },
  },
  {
    name: "list_launches",
    description: "List the launches in a project (GET /projects/{project}/launches).",
    method: "GET",
    path: "/projects/{project}/launches",
    operationId: "ListLaunches",
    inputSchema: listProjectScopedWithStatus,
    run: (input: { project: string; maxResults?: number; nextToken?: string; status?: string }, client) =>
      client.listLaunches(input.project, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        status: input.status,
      }),
  },
  {
    name: "create_project",
    description: "Create a project grouping features, launches and experiments (POST /projects).",
    method: "POST",
    path: "/projects",
    operationId: "CreateProject",
    inputSchema: z
      .object({
        name: z.string().min(1).max(127).describe("The name for the project"),
        description: z.string().max(160).optional(),
        appConfigResource: z.record(z.unknown()).optional(),
        dataDelivery: z.record(z.unknown()).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    run: (input: Record<string, unknown>, client) => client.createProject(input as JsonBody),
  },
  {
    name: "list_projects",
    description: "List the projects in the current region (GET /projects).",
    method: "GET",
    path: "/projects",
    operationId: "ListProjects",
    inputSchema: listTopLevel,
    run: (input: { maxResults?: number; nextToken?: string }, client) =>
      client.listProjects({ maxResults: input.maxResults, nextToken: input.nextToken }),
  },
  {
    name: "create_segment",
    description: "Define an audience segment (POST /segments).",
    method: "POST",
    path: "/segments",
    operationId: "CreateSegment",
    inputSchema: z
      .object({
        name: z.string().min(1).max(64).describe("A name for the segment"),
        pattern: z.string().min(1).max(1024).describe("The pattern that defines the segment"),
        description: z.string().max(160).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    run: (input: Record<string, unknown>, client) => client.createSegment(input as JsonBody),
  },
  {
    name: "list_segments",
    description: "List the audience segments in the account (GET /segments).",
    method: "GET",
    path: "/segments",
    operationId: "ListSegments",
    inputSchema: listTopLevel,
    run: (input: { maxResults?: number; nextToken?: string }, client) =>
      client.listSegments({ maxResults: input.maxResults, nextToken: input.nextToken }),
  },
  {
    name: "delete_experiment",
    description: "Delete an experiment without deleting its feature (DELETE /projects/{project}/experiments/{experiment}).",
    method: "DELETE",
    path: "/projects/{project}/experiments/{experiment}",
    operationId: "DeleteExperiment",
    inputSchema: z.object({ project: projectRef, experiment: experimentName }).strict(),
    run: (input: { project: string; experiment: string }, client) =>
      client.deleteExperiment(input.project, input.experiment),
  },
  {
    name: "get_experiment",
    description: "Fetch the details of one experiment (GET /projects/{project}/experiments/{experiment}).",
    method: "GET",
    path: "/projects/{project}/experiments/{experiment}",
    operationId: "GetExperiment",
    inputSchema: z.object({ project: projectRef, experiment: experimentName }).strict(),
    run: (input: { project: string; experiment: string }, client) =>
      client.getExperiment(input.project, input.experiment),
  },
  {
    name: "update_experiment",
    description: "Update an experiment (PATCH /projects/{project}/experiments/{experiment}).",
    method: "PATCH",
    path: "/projects/{project}/experiments/{experiment}",
    operationId: "UpdateExperiment",
    inputSchema: z
      .object({
        project: projectRef,
        experiment: experimentName,
        description: z.string().max(160).optional(),
        metricGoals: z.array(z.record(z.unknown())).max(3).optional(),
        onlineAbConfig: z.record(z.unknown()).optional(),
        randomizationSalt: z.string().max(127).optional(),
        removeSegment: z.boolean().optional(),
        samplingRate: z.number().int().min(0).max(100000).optional(),
        segment: z.string().max(2048).optional(),
        treatments: z.array(z.record(z.unknown())).max(5).optional(),
      })
      .strict(),
    run: (input: { project: string; experiment: string } & Record<string, unknown>, client) => {
      const { project, experiment, ...body } = input;
      return client.updateExperiment(project, experiment, body as JsonBody);
    },
  },
  {
    name: "delete_feature",
    description: "Delete a feature (DELETE /projects/{project}/features/{feature}).",
    method: "DELETE",
    path: "/projects/{project}/features/{feature}",
    operationId: "DeleteFeature",
    inputSchema: z.object({ project: projectRef, feature: featureName }).strict(),
    run: (input: { project: string; feature: string }, client) => client.deleteFeature(input.project, input.feature),
  },
  {
    name: "get_feature",
    description: "Fetch the details of one feature (GET /projects/{project}/features/{feature}).",
    method: "GET",
    path: "/projects/{project}/features/{feature}",
    operationId: "GetFeature",
    inputSchema: z.object({ project: projectRef, feature: featureName }).strict(),
    run: (input: { project: string; feature: string }, client) => client.getFeature(input.project, input.feature),
  },
  {
    name: "update_feature",
    description: "Update an existing feature (PATCH /projects/{project}/features/{feature}).",
    method: "PATCH",
    path: "/projects/{project}/features/{feature}",
    operationId: "UpdateFeature",
    inputSchema: z
      .object({
        project: projectRef,
        feature: featureName,
        addOrUpdateVariations: z.array(z.record(z.unknown())).max(5).optional(),
        defaultVariation: z.string().min(1).max(127).optional(),
        description: z.string().max(160).optional(),
        entityOverrides: z.record(z.string()).optional(),
        evaluationStrategy: z.enum(["ALL_RULES", "DEFAULT_VARIATION"]).optional(),
        removeVariations: z.array(z.string().min(1).max(127)).max(5).optional(),
      })
      .strict(),
    run: (input: { project: string; feature: string } & Record<string, unknown>, client) => {
      const { project, feature, ...body } = input;
      return client.updateFeature(project, feature, body as JsonBody);
    },
  },
  {
    name: "delete_launch",
    description: "Delete a launch without deleting its feature (DELETE /projects/{project}/launches/{launch}).",
    method: "DELETE",
    path: "/projects/{project}/launches/{launch}",
    operationId: "DeleteLaunch",
    inputSchema: z.object({ project: projectRef, launch: launchName }).strict(),
    run: (input: { project: string; launch: string }, client) => client.deleteLaunch(input.project, input.launch),
  },
  {
    name: "get_launch",
    description: "Fetch the details of one launch (GET /projects/{project}/launches/{launch}).",
    method: "GET",
    path: "/projects/{project}/launches/{launch}",
    operationId: "GetLaunch",
    inputSchema: z.object({ project: projectRef, launch: launchName }).strict(),
    run: (input: { project: string; launch: string }, client) => client.getLaunch(input.project, input.launch),
  },
  {
    name: "update_launch",
    description: "Update a launch (PATCH /projects/{project}/launches/{launch}).",
    method: "PATCH",
    path: "/projects/{project}/launches/{launch}",
    operationId: "UpdateLaunch",
    inputSchema: z
      .object({
        project: projectRef,
        launch: launchName,
        description: z.string().max(160).optional(),
        groups: z.array(z.record(z.unknown())).max(5).optional(),
        metricMonitors: z.array(z.record(z.unknown())).max(3).optional(),
        randomizationSalt: z.string().max(127).optional(),
        scheduledSplitsConfig: z.record(z.unknown()).optional(),
      })
      .strict(),
    run: (input: { project: string; launch: string } & Record<string, unknown>, client) => {
      const { project, launch, ...body } = input;
      return client.updateLaunch(project, launch, body as JsonBody);
    },
  },
  {
    name: "delete_project",
    description: "Delete a project (DELETE /projects/{project}).",
    method: "DELETE",
    path: "/projects/{project}",
    operationId: "DeleteProject",
    inputSchema: z.object({ project: projectRef }).strict(),
    run: (input: { project: string }, client) => client.deleteProject(input.project),
  },
  {
    name: "get_project",
    description: "Fetch the details of one project (GET /projects/{project}).",
    method: "GET",
    path: "/projects/{project}",
    operationId: "GetProject",
    inputSchema: z.object({ project: projectRef }).strict(),
    run: (input: { project: string }, client) => client.getProject(input.project),
  },
  {
    name: "update_project",
    description: "Update a project description or AppConfig resource (PATCH /projects/{project}).",
    method: "PATCH",
    path: "/projects/{project}",
    operationId: "UpdateProject",
    inputSchema: z
      .object({
        project: projectRef,
        appConfigResource: z.record(z.unknown()).optional(),
        description: z.string().max(160).optional(),
      })
      .strict(),
    run: (input: { project: string; appConfigResource?: Record<string, unknown>; description?: string }, client) => {
      const { project, ...body } = input;
      return client.updateProject(project, body as JsonBody);
    },
  },
  {
    name: "delete_segment",
    description: "Delete an audience segment (DELETE /segments/{segment}).",
    method: "DELETE",
    path: "/segments/{segment}",
    operationId: "DeleteSegment",
    inputSchema: z.object({ segment: segmentRef }).strict(),
    run: (input: { segment: string }, client) => client.deleteSegment(input.segment),
  },
  {
    name: "get_segment",
    description: "Fetch one audience segment by ARN (GET /segments/{segment}).",
    method: "GET",
    path: "/segments/{segment}",
    operationId: "GetSegment",
    inputSchema: z.object({ segment: segmentRef }).strict(),
    run: (input: { segment: string }, client) => client.getSegment(input.segment),
  },
  {
    name: "evaluate_feature",
    description: "Assign a feature variation to one user session (POST /projects/{project}/evaluations/{feature}).",
    method: "POST",
    path: "/projects/{project}/evaluations/{feature}",
    operationId: "EvaluateFeature",
    inputSchema: z
      .object({
        project: projectRef,
        feature: featureName,
        entityId: z.string().min(1).max(512).describe("An internal ID representing a unique user"),
        evaluationContext: z.string().max(8192).optional(),
      })
      .strict(),
    run: (input: { project: string; feature: string; entityId: string; evaluationContext?: string }, client) =>
      client.evaluateFeature(input.project, input.feature, {
        entityId: input.entityId,
        evaluationContext: input.evaluationContext,
      }),
  },
  {
    name: "get_experiment_results",
    description:
      "Retrieve statistical results for an experiment (POST /projects/{project}/experiments/{experiment}/results).",
    method: "POST",
    path: "/projects/{project}/experiments/{experiment}/results",
    operationId: "GetExperimentResults",
    inputSchema: z
      .object({
        project: projectRef,
        experiment: experimentName,
        metricNames: z.array(z.string().min(1).max(255)).min(1).max(1),
        treatmentNames: z.array(z.string().min(1).max(127)).min(1).max(5),
        baseStat: z.enum(["Mean"]).optional(),
        endTime: z.string().datetime().optional(),
        period: z.number().int().min(300).max(90000).optional(),
        reportNames: z.array(z.enum(["BayesianInference"])).max(5).optional(),
        resultStats: z
          .array(z.enum(["BaseStat", "TreatmentEffect", "ConfidenceInterval", "PValue"]))
          .max(5)
          .optional(),
        startTime: z.string().datetime().optional(),
      })
      .strict(),
    run: (input: { project: string; experiment: string } & Record<string, unknown>, client) => {
      const { project, experiment, ...body } = input;
      return client.getExperimentResults(project, experiment, body as JsonBody);
    },
  },
  {
    name: "list_segment_references",
    description:
      "Find the experiments or launches using a segment (GET /segments/{segment}/references#type).",
    method: "GET",
    path: "/segments/{segment}/references#type",
    operationId: "ListSegmentReferences",
    inputSchema: z
      .object({
        segment: segmentRef,
        type: z.enum(["EXPERIMENT", "LAUNCH"]).describe("Whether to list launches or experiments"),
        maxResults,
        nextToken,
      })
      .strict(),
    run: (
      input: { segment: string; type: "EXPERIMENT" | "LAUNCH"; maxResults?: number; nextToken?: string },
      client
    ) =>
      client.listSegmentReferences(input.segment, input.type, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  },
  {
    name: "list_tags_for_resource",
    description: "Display the tags associated with an Evidently resource (GET /tags/{resourceArn}).",
    method: "GET",
    path: "/tags/{resourceArn}",
    operationId: "ListTagsForResource",
    inputSchema: z.object({ resourceArn }).strict(),
    run: (input: { resourceArn: string }, client) => client.listTagsForResource(input.resourceArn),
  },
  {
    name: "tag_resource",
    description: "Assign tags to an Evidently resource (POST /tags/{resourceArn}).",
    method: "POST",
    path: "/tags/{resourceArn}",
    operationId: "TagResource",
    inputSchema: z.object({ resourceArn, tags: z.record(z.string()) }).strict(),
    run: (input: { resourceArn: string; tags: Record<string, string> }, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags }),
  },
  {
    name: "put_project_events",
    description: "Send performance events to Evidently (POST /events/projects/{project}).",
    method: "POST",
    path: "/events/projects/{project}",
    operationId: "PutProjectEvents",
    inputSchema: z
      .object({
        project: projectRef,
        events: z.array(z.record(z.unknown())).max(50).describe("Event structures with data, timestamp and type"),
      })
      .strict(),
    run: (input: { project: string; events: readonly unknown[] }, client) =>
      client.putProjectEvents(input.project, { events: input.events }),
  },
  {
    name: "start_experiment",
    description: "Start an existing experiment (POST /projects/{project}/experiments/{experiment}/start).",
    method: "POST",
    path: "/projects/{project}/experiments/{experiment}/start",
    operationId: "StartExperiment",
    inputSchema: z
      .object({
        project: projectRef,
        experiment: experimentName,
        analysisCompleteTime: z.string().datetime().describe("When the experiment analysis should complete"),
      })
      .strict(),
    run: (input: { project: string; experiment: string; analysisCompleteTime: string }, client) =>
      client.startExperiment(input.project, input.experiment, { analysisCompleteTime: input.analysisCompleteTime }),
  },
  {
    name: "start_launch",
    description: "Start an existing launch (POST /projects/{project}/launches/{launch}/start).",
    method: "POST",
    path: "/projects/{project}/launches/{launch}/start",
    operationId: "StartLaunch",
    inputSchema: z.object({ project: projectRef, launch: launchName }).strict(),
    run: (input: { project: string; launch: string }, client) => client.startLaunch(input.project, input.launch),
  },
  {
    name: "stop_experiment",
    description: "Stop a running experiment (POST /projects/{project}/experiments/{experiment}/cancel).",
    method: "POST",
    path: "/projects/{project}/experiments/{experiment}/cancel",
    operationId: "StopExperiment",
    inputSchema: z
      .object({
        project: projectRef,
        experiment: experimentName,
        desiredState: z.enum(["COMPLETED", "CANCELLED"]).optional(),
        reason: z.string().max(160).optional(),
      })
      .strict(),
    run: (input: { project: string; experiment: string; desiredState?: string; reason?: string }, client) =>
      client.stopExperiment(input.project, input.experiment, {
        desiredState: input.desiredState,
        reason: input.reason,
      }),
  },
  {
    name: "stop_launch",
    description: "Stop a running launch (POST /projects/{project}/launches/{launch}/cancel).",
    method: "POST",
    path: "/projects/{project}/launches/{launch}/cancel",
    operationId: "StopLaunch",
    inputSchema: z
      .object({
        project: projectRef,
        launch: launchName,
        desiredState: z.enum(["COMPLETED", "CANCELLED"]).optional(),
        reason: z.string().max(160).optional(),
      })
      .strict(),
    run: (input: { project: string; launch: string; desiredState?: string; reason?: string }, client) =>
      client.stopLaunch(input.project, input.launch, {
        desiredState: input.desiredState,
        reason: input.reason,
      }),
  },
  {
    name: "test_segment_pattern",
    description: "Test a segment pattern against a sample payload (POST /test-segment-pattern).",
    method: "POST",
    path: "/test-segment-pattern",
    operationId: "TestSegmentPattern",
    inputSchema: z
      .object({
        pattern: z.string().min(1).max(1024).describe("The pattern to test"),
        payload: z.string().describe("A sample evaluationContext JSON block"),
      })
      .strict(),
    run: (input: { pattern: string; payload: string }, client) =>
      client.testSegmentPattern({ pattern: input.pattern, payload: input.payload }),
  },
  {
    name: "untag_resource",
    description: "Remove tags from an Evidently resource (DELETE /tags/{resourceArn}#tagKeys).",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    operationId: "UntagResource",
    inputSchema: z
      .object({
        resourceArn,
        tagKeys: z.array(z.string().min(1).max(128)).max(50).describe("Tag keys to remove"),
      })
      .strict(),
    run: (input: { resourceArn: string; tagKeys: readonly string[] }, client) =>
      client.untagResource(input.resourceArn, input.tagKeys),
  },
  {
    name: "update_project_data_delivery",
    description:
      "Update where evaluation events are stored for a project (PATCH /projects/{project}/data-delivery).",
    method: "PATCH",
    path: "/projects/{project}/data-delivery",
    operationId: "UpdateProjectDataDelivery",
    inputSchema: z
      .object({
        project: projectRef,
        cloudWatchLogs: z.record(z.unknown()).optional(),
        s3Destination: z.record(z.unknown()).optional(),
      })
      .strict(),
    run: (
      input: { project: string; cloudWatchLogs?: Record<string, unknown>; s3Destination?: Record<string, unknown> },
      client
    ) => {
      const { project, ...body } = input;
      return client.updateProjectDataDelivery(project, body as JsonBody);
    },
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EvidentlyClient): readonly McpTool[] {
  return definitions.map((definition) => bind(definition, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EvidentlyClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EvidentlyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EvidentlyClient());

export type { ClientOptions };
