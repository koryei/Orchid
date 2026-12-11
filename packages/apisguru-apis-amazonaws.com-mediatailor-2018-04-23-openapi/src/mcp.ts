import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonBody } from "./client";
import { MAX_JSON_BYTES, MAX_PARAM_LENGTH, assertSafeJsonValue, redactSecrets } from "./security";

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

/** Summary of a tool as returned by `listTools`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of AWS MediaTailor. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-mediatailor-2018-04-23-openapi";
const SERVER_VERSION = "0.0.1";

const CONTROL_CHARS = /[\r\n\0]/;

/**
 * Hardened resource-name schema.
 *
 * Bounded length plus explicit rejection of CRLF (header splitting), NUL, and
 * traversal sequences keeps every path/query value safe before it reaches the
 * SDK. No backtracking-prone regular expression is used, so the schema is
 * ReDoS-free by construction.
 */
export const nameSchema = z
  .string()
  .min(1)
  .max(MAX_PARAM_LENGTH)
  .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" })
  .refine((value) => !value.includes("..") && !value.includes("\\"), {
    message: "must not contain path traversal sequences",
  })
  .describe("Resource name");

/**
 * Hardened JSON request body schema.
 *
 * Validates the value with {@link assertSafeJsonValue} before anything is
 * merged or serialized: `__proto__` / `constructor` / `prototype` keys, deep
 * nesting, cycles and oversized payloads are refused with a Zod issue.
 */
export const bodySchema = z.unknown().superRefine((value, ctx) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
    return;
  }
  try {
    assertSafeJsonValue(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "unsafe JSON body",
    });
    return;
  }
  if (JSON.stringify(value).length > MAX_JSON_BYTES) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body exceeds maximum size" });
  }
});

/** Optional variant of {@link bodySchema}. */
export const optionalBodySchema = bodySchema.optional();

/** Bounded list of tag keys (rejects unbounded arrays and huge strings). */
export const tagKeysSchema = z.array(z.string().min(1).max(256)).min(1).max(100);

const paginationShape = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Upper bound on number of records to return"),
  nextToken: z.string().max(MAX_PARAM_LENGTH).optional().describe("Token used to resume pagination"),
  MaxResults: z.string().max(32).optional().describe("Pagination limit"),
  NextToken: z.string().max(MAX_PARAM_LENGTH).optional().describe("Pagination token"),
};

const resourceArnSchema = z.object({ ResourceArn: nameSchema.describe("ARN of the resource") }).strict();

const sourceAndLiveSchema = z
  .object({
    SourceLocationName: nameSchema.describe("The name of the source location"),
    LiveSourceName: nameSchema.describe("The name of the live source"),
  })
  .strict();

const sourceAndVodSchema = z
  .object({
    SourceLocationName: nameSchema.describe("The name of the source location"),
    VodSourceName: nameSchema.describe("The name of the VOD source"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

/**
 * Build an error result with every credential-looking substring redacted, so a
 * provider token can never leak through a tool response or a log line.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const message = redactSecrets(raw);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Channel, program and policy tools. */
function channelTools(client: OrchidClient): readonly McpTool[] {
  const channelNameOnly = z.object({ ChannelName: nameSchema.describe("The name of the channel") }).strict();
  const channelAndBody = z
    .object({ ChannelName: nameSchema.describe("The name of the channel"), body: bodySchema })
    .strict();
  const programSchema = z
    .object({
      ChannelName: nameSchema.describe("The name of the channel"),
      ProgramName: nameSchema.describe("The name of the program"),
    })
    .strict();

  return [
    {
      name: "configure_logs_for_channel",
      description: "Configures Amazon CloudWatch log settings for a channel (PUT /configureLogs/channel).",
      method: "PUT",
      path: "/configureLogs/channel",
      operationId: "ConfigureLogsForChannel",
      inputSchema: z.object({ body: bodySchema }).strict(),
      handler: (input) =>
        run(z.object({ body: bodySchema }).strict(), input, (parsed) =>
          client.configureLogsForChannel(parsed.body as JsonBody)
        ),
    },
    {
      name: "configure_logs_for_playback_configuration",
      description:
        "Configures Amazon CloudWatch log settings for a playback configuration (PUT /configureLogs/playbackConfiguration).",
      method: "PUT",
      path: "/configureLogs/playbackConfiguration",
      operationId: "ConfigureLogsForPlaybackConfiguration",
      inputSchema: z.object({ body: bodySchema }).strict(),
      handler: (input) =>
        run(z.object({ body: bodySchema }).strict(), input, (parsed) =>
          client.configureLogsForPlaybackConfiguration(parsed.body as JsonBody)
        ),
    },
    {
      name: "create_channel",
      description: "Creates a channel (POST /channel/{ChannelName}).",
      method: "POST",
      path: "/channel/{ChannelName}",
      operationId: "CreateChannel",
      inputSchema: channelAndBody,
      handler: (input) =>
        run(channelAndBody, input, (parsed) => client.createChannel(parsed.ChannelName, parsed.body as JsonBody)),
    },
    {
      name: "delete_channel",
      description: "Deletes a channel (DELETE /channel/{ChannelName}).",
      method: "DELETE",
      path: "/channel/{ChannelName}",
      operationId: "DeleteChannel",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.deleteChannel(parsed.ChannelName)),
    },
    {
      name: "describe_channel",
      description: "Describes a channel (GET /channel/{ChannelName}).",
      method: "GET",
      path: "/channel/{ChannelName}",
      operationId: "DescribeChannel",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.describeChannel(parsed.ChannelName)),
    },
    {
      name: "update_channel",
      description: "Updates a channel (PUT /channel/{ChannelName}).",
      method: "PUT",
      path: "/channel/{ChannelName}",
      operationId: "UpdateChannel",
      inputSchema: channelAndBody,
      handler: (input) =>
        run(channelAndBody, input, (parsed) => client.updateChannel(parsed.ChannelName, parsed.body as JsonBody)),
    },
    {
      name: "create_program",
      description: "Creates a program within a channel (POST /channel/{ChannelName}/program/{ProgramName}).",
      method: "POST",
      path: "/channel/{ChannelName}/program/{ProgramName}",
      operationId: "CreateProgram",
      inputSchema: programSchema.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(programSchema.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.createProgram(parsed.ChannelName, parsed.ProgramName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_program",
      description: "Deletes a program within a channel (DELETE /channel/{ChannelName}/program/{ProgramName}).",
      method: "DELETE",
      path: "/channel/{ChannelName}/program/{ProgramName}",
      operationId: "DeleteProgram",
      inputSchema: programSchema,
      handler: (input) =>
        run(programSchema, input, (parsed) => client.deleteProgram(parsed.ChannelName, parsed.ProgramName)),
    },
    {
      name: "describe_program",
      description: "Describes a program within a channel (GET /channel/{ChannelName}/program/{ProgramName}).",
      method: "GET",
      path: "/channel/{ChannelName}/program/{ProgramName}",
      operationId: "DescribeProgram",
      inputSchema: programSchema,
      handler: (input) =>
        run(programSchema, input, (parsed) => client.describeProgram(parsed.ChannelName, parsed.ProgramName)),
    },
    {
      name: "update_program",
      description: "Updates a program within a channel (PUT /channel/{ChannelName}/program/{ProgramName}).",
      method: "PUT",
      path: "/channel/{ChannelName}/program/{ProgramName}",
      operationId: "UpdateProgram",
      inputSchema: programSchema.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(programSchema.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.updateProgram(parsed.ChannelName, parsed.ProgramName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_channel_policy",
      description: "Deletes a channel's IAM policy (DELETE /channel/{ChannelName}/policy).",
      method: "DELETE",
      path: "/channel/{ChannelName}/policy",
      operationId: "DeleteChannelPolicy",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.deleteChannelPolicy(parsed.ChannelName)),
    },
    {
      name: "get_channel_policy",
      description: "Returns the channel's IAM policy (GET /channel/{ChannelName}/policy).",
      method: "GET",
      path: "/channel/{ChannelName}/policy",
      operationId: "GetChannelPolicy",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.getChannelPolicy(parsed.ChannelName)),
    },
    {
      name: "put_channel_policy",
      description: "Creates an IAM policy for the channel (PUT /channel/{ChannelName}/policy).",
      method: "PUT",
      path: "/channel/{ChannelName}/policy",
      operationId: "PutChannelPolicy",
      inputSchema: channelAndBody,
      handler: (input) =>
        run(channelAndBody, input, (parsed) => client.putChannelPolicy(parsed.ChannelName, parsed.body as JsonBody)),
    },
    {
      name: "start_channel",
      description: "Starts a channel (PUT /channel/{ChannelName}/start).",
      method: "PUT",
      path: "/channel/{ChannelName}/start",
      operationId: "StartChannel",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.startChannel(parsed.ChannelName)),
    },
    {
      name: "stop_channel",
      description: "Stops a channel (PUT /channel/{ChannelName}/stop).",
      method: "PUT",
      path: "/channel/{ChannelName}/stop",
      operationId: "StopChannel",
      inputSchema: channelNameOnly,
      handler: (input) => run(channelNameOnly, input, (parsed) => client.stopChannel(parsed.ChannelName)),
    },
    {
      name: "get_channel_schedule",
      description: "Retrieves information about a channel's schedule (GET /channel/{ChannelName}/schedule).",
      method: "GET",
      path: "/channel/{ChannelName}/schedule",
      operationId: "GetChannelSchedule",
      inputSchema: z
        .object({
          ChannelName: nameSchema.describe("The name of the channel"),
          durationMinutes: z.string().max(32).optional().describe("The duration in minutes of the channel schedule"),
          ...paginationShape,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ChannelName: nameSchema,
              durationMinutes: z.string().max(32).optional(),
              ...paginationShape,
            })
            .strict(),
          input,
          (parsed) =>
            client.getChannelSchedule(parsed.ChannelName, {
              durationMinutes: parsed.durationMinutes,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              MaxResults: parsed.MaxResults,
              NextToken: parsed.NextToken,
            })
        ),
    },
  ];
}

/** Source location, live/VOD source, prefetch and playback tools. */
function sourceTools(client: OrchidClient): readonly McpTool[] {
  const sourceLocationOnly = z
    .object({ SourceLocationName: nameSchema.describe("The name of the source location") })
    .strict();
  const prefetchScheduleSchema = z
    .object({
      PlaybackConfigurationName: nameSchema.describe("The name of the playback configuration"),
      Name: nameSchema.describe("The name of the prefetch schedule"),
    })
    .strict();
  const playbackConfigurationSchema = z
    .object({ Name: nameSchema.describe("The name of the playback configuration") })
    .strict();
  const shortPaginationShape = {
    MaxResults: z.number().int().min(1).max(100).optional().describe("Pagination limit"),
    NextToken: z.string().max(MAX_PARAM_LENGTH).optional().describe("Pagination token"),
  };
  const liveBodySchema = sourceAndLiveSchema.merge(z.object({ body: bodySchema }));
  const vodBodySchema = sourceAndVodSchema.merge(z.object({ body: bodySchema }));

  return [
    {
      name: "create_live_source",
      description: "Creates a live source (POST /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}).",
      method: "POST",
      path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}",
      operationId: "CreateLiveSource",
      inputSchema: liveBodySchema,
      handler: (input) =>
        run(liveBodySchema, input, (parsed) =>
          client.createLiveSource(parsed.SourceLocationName, parsed.LiveSourceName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_live_source",
      description: "Deletes a live source (DELETE /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}).",
      method: "DELETE",
      path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}",
      operationId: "DeleteLiveSource",
      inputSchema: sourceAndLiveSchema,
      handler: (input) =>
        run(sourceAndLiveSchema, input, (parsed) =>
          client.deleteLiveSource(parsed.SourceLocationName, parsed.LiveSourceName)
        ),
    },
    {
      name: "describe_live_source",
      description: "Describes a live source (GET /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}).",
      method: "GET",
      path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}",
      operationId: "DescribeLiveSource",
      inputSchema: sourceAndLiveSchema,
      handler: (input) =>
        run(sourceAndLiveSchema, input, (parsed) =>
          client.describeLiveSource(parsed.SourceLocationName, parsed.LiveSourceName)
        ),
    },
    {
      name: "update_live_source",
      description:
        "Updates a live source's configuration (PUT /sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}).",
      method: "PUT",
      path: "/sourceLocation/{SourceLocationName}/liveSource/{LiveSourceName}",
      operationId: "UpdateLiveSource",
      inputSchema: liveBodySchema,
      handler: (input) =>
        run(liveBodySchema, input, (parsed) =>
          client.updateLiveSource(parsed.SourceLocationName, parsed.LiveSourceName, parsed.body as JsonBody)
        ),
    },
    {
      name: "create_prefetch_schedule",
      description:
        "Creates a prefetch schedule for a playback configuration (POST /prefetchSchedule/{PlaybackConfigurationName}/{Name}).",
      method: "POST",
      path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}",
      operationId: "CreatePrefetchSchedule",
      inputSchema: prefetchScheduleSchema.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(prefetchScheduleSchema.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.createPrefetchSchedule(parsed.PlaybackConfigurationName, parsed.Name, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_prefetch_schedule",
      description:
        "Deletes a prefetch schedule for a playback configuration (DELETE /prefetchSchedule/{PlaybackConfigurationName}/{Name}).",
      method: "DELETE",
      path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}",
      operationId: "DeletePrefetchSchedule",
      inputSchema: prefetchScheduleSchema,
      handler: (input) =>
        run(prefetchScheduleSchema, input, (parsed) =>
          client.deletePrefetchSchedule(parsed.PlaybackConfigurationName, parsed.Name)
        ),
    },
    {
      name: "get_prefetch_schedule",
      description:
        "Retrieves a prefetch schedule for a playback configuration (GET /prefetchSchedule/{PlaybackConfigurationName}/{Name}).",
      method: "GET",
      path: "/prefetchSchedule/{PlaybackConfigurationName}/{Name}",
      operationId: "GetPrefetchSchedule",
      inputSchema: prefetchScheduleSchema,
      handler: (input) =>
        run(prefetchScheduleSchema, input, (parsed) =>
          client.getPrefetchSchedule(parsed.PlaybackConfigurationName, parsed.Name)
        ),
    },
    {
      name: "create_source_location",
      description: "Creates a source location (POST /sourceLocation/{SourceLocationName}).",
      method: "POST",
      path: "/sourceLocation/{SourceLocationName}",
      operationId: "CreateSourceLocation",
      inputSchema: sourceLocationOnly.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(sourceLocationOnly.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.createSourceLocation(parsed.SourceLocationName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_source_location",
      description: "Deletes a source location (DELETE /sourceLocation/{SourceLocationName}).",
      method: "DELETE",
      path: "/sourceLocation/{SourceLocationName}",
      operationId: "DeleteSourceLocation",
      inputSchema: sourceLocationOnly,
      handler: (input) =>
        run(sourceLocationOnly, input, (parsed) => client.deleteSourceLocation(parsed.SourceLocationName)),
    },
    {
      name: "describe_source_location",
      description: "Describes a source location (GET /sourceLocation/{SourceLocationName}).",
      method: "GET",
      path: "/sourceLocation/{SourceLocationName}",
      operationId: "DescribeSourceLocation",
      inputSchema: sourceLocationOnly,
      handler: (input) =>
        run(sourceLocationOnly, input, (parsed) => client.describeSourceLocation(parsed.SourceLocationName)),
    },
    {
      name: "update_source_location",
      description: "Updates a source location (PUT /sourceLocation/{SourceLocationName}).",
      method: "PUT",
      path: "/sourceLocation/{SourceLocationName}",
      operationId: "UpdateSourceLocation",
      inputSchema: sourceLocationOnly.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(sourceLocationOnly.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.updateSourceLocation(parsed.SourceLocationName, parsed.body as JsonBody)
        ),
    },
    {
      name: "create_vod_source",
      description: "Creates a VOD source (POST /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}).",
      method: "POST",
      path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}",
      operationId: "CreateVodSource",
      inputSchema: vodBodySchema,
      handler: (input) =>
        run(vodBodySchema, input, (parsed) =>
          client.createVodSource(parsed.SourceLocationName, parsed.VodSourceName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_vod_source",
      description: "Deletes a VOD source (DELETE /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}).",
      method: "DELETE",
      path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}",
      operationId: "DeleteVodSource",
      inputSchema: sourceAndVodSchema,
      handler: (input) =>
        run(sourceAndVodSchema, input, (parsed) =>
          client.deleteVodSource(parsed.SourceLocationName, parsed.VodSourceName)
        ),
    },
    {
      name: "describe_vod_source",
      description: "Describes a VOD source (GET /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}).",
      method: "GET",
      path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}",
      operationId: "DescribeVodSource",
      inputSchema: sourceAndVodSchema,
      handler: (input) =>
        run(sourceAndVodSchema, input, (parsed) =>
          client.describeVodSource(parsed.SourceLocationName, parsed.VodSourceName)
        ),
    },
    {
      name: "update_vod_source",
      description: "Updates a VOD source's configuration (PUT /sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}).",
      method: "PUT",
      path: "/sourceLocation/{SourceLocationName}/vodSource/{VodSourceName}",
      operationId: "UpdateVodSource",
      inputSchema: vodBodySchema,
      handler: (input) =>
        run(vodBodySchema, input, (parsed) =>
          client.updateVodSource(parsed.SourceLocationName, parsed.VodSourceName, parsed.body as JsonBody)
        ),
    },
    {
      name: "delete_playback_configuration",
      description: "Deletes a playback configuration (DELETE /playbackConfiguration/{Name}).",
      method: "DELETE",
      path: "/playbackConfiguration/{Name}",
      operationId: "DeletePlaybackConfiguration",
      inputSchema: playbackConfigurationSchema,
      handler: (input) =>
        run(playbackConfigurationSchema, input, (parsed) => client.deletePlaybackConfiguration(parsed.Name)),
    },
    {
      name: "get_playback_configuration",
      description: "Retrieves a playback configuration (GET /playbackConfiguration/{Name}).",
      method: "GET",
      path: "/playbackConfiguration/{Name}",
      operationId: "GetPlaybackConfiguration",
      inputSchema: playbackConfigurationSchema,
      handler: (input) =>
        run(playbackConfigurationSchema, input, (parsed) => client.getPlaybackConfiguration(parsed.Name)),
    },
    {
      name: "list_prefetch_schedules",
      description:
        "Lists the prefetch schedules for a playback configuration (POST /prefetchSchedule/{PlaybackConfigurationName}).",
      method: "POST",
      path: "/prefetchSchedule/{PlaybackConfigurationName}",
      operationId: "ListPrefetchSchedules",
      inputSchema: z
        .object({
          PlaybackConfigurationName: nameSchema.describe("The name of the playback configuration"),
          body: optionalBodySchema,
          ...shortPaginationShape,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              PlaybackConfigurationName: nameSchema,
              body: optionalBodySchema,
              ...shortPaginationShape,
            })
            .strict(),
          input,
          (parsed) =>
            client.listPrefetchSchedules(
              parsed.PlaybackConfigurationName,
              (parsed.body ?? {}) as JsonBody,
              {
                MaxResults: parsed.MaxResults === undefined ? undefined : String(parsed.MaxResults),
                NextToken: parsed.NextToken,
              }
            )
        ),
    },
    {
      name: "put_playback_configuration",
      description: "Creates or updates a playback configuration (PUT /playbackConfiguration).",
      method: "PUT",
      path: "/playbackConfiguration",
      operationId: "PutPlaybackConfiguration",
      inputSchema: z.object({ body: bodySchema }).strict(),
      handler: (input) =>
        run(z.object({ body: bodySchema }).strict(), input, (parsed) =>
          client.putPlaybackConfiguration(parsed.body as JsonBody)
        ),
    },
  ];
}

/** Read-only listing, tagging and alert tools. */
function listingTools(client: OrchidClient): readonly McpTool[] {
  const shortPaginationShape = {
    MaxResults: z.number().int().min(1).max(100).optional().describe("Pagination limit"),
    NextToken: z.string().max(MAX_PARAM_LENGTH).optional().describe("Pagination token"),
  };
  const sourceParamSchema = z
    .object({ SourceLocationName: nameSchema.describe("The name of the source location"), ...paginationShape })
    .strict();
  const alertSchema = z
    .object({ resourceArn: nameSchema.describe("The ARN of the resource"), ...paginationShape })
    .strict();

  return [
    {
      name: "list_alerts",
      description: "Lists the alerts associated with a MediaTailor channel assembly resource (GET /alerts#resourceArn).",
      method: "GET",
      path: "/alerts#resourceArn",
      operationId: "ListAlerts",
      inputSchema: alertSchema,
      handler: (input) => run(alertSchema, input, (parsed) => client.listAlerts(parsed)),
    },
    {
      name: "list_channels",
      description: "Retrieves information about the channels in the current AWS account (GET /channels).",
      method: "GET",
      path: "/channels",
      operationId: "ListChannels",
      inputSchema: z.object(paginationShape).strict(),
      handler: (input) => run(z.object(paginationShape).strict(), input, (parsed) => client.listChannels(parsed)),
    },
    {
      name: "list_live_sources",
      description:
        "Lists the live sources contained in a source location (GET /sourceLocation/{SourceLocationName}/liveSources).",
      method: "GET",
      path: "/sourceLocation/{SourceLocationName}/liveSources",
      operationId: "ListLiveSources",
      inputSchema: sourceParamSchema,
      handler: (input) =>
        run(sourceParamSchema, input, (parsed) => client.listLiveSources(parsed.SourceLocationName, parsed)),
    },
    {
      name: "list_playback_configurations",
      description: "Retrieves existing playback configurations (GET /playbackConfigurations).",
      method: "GET",
      path: "/playbackConfigurations",
      operationId: "ListPlaybackConfigurations",
      inputSchema: z.object(shortPaginationShape).strict(),
      handler: (input) =>
        run(z.object(shortPaginationShape).strict(), input, (parsed) =>
          client.listPlaybackConfigurations({
            MaxResults: parsed.MaxResults === undefined ? undefined : String(parsed.MaxResults),
            NextToken: parsed.NextToken,
          })
        ),
    },
    {
      name: "list_source_locations",
      description: "Lists the source locations for a channel (GET /sourceLocations).",
      method: "GET",
      path: "/sourceLocations",
      operationId: "ListSourceLocations",
      inputSchema: z.object(paginationShape).strict(),
      handler: (input) =>
        run(z.object(paginationShape).strict(), input, (parsed) => client.listSourceLocations(parsed)),
    },
    {
      name: "list_tags_for_resource",
      description: "Lists the tags associated with a resource (GET /tags/{ResourceArn}).",
      method: "GET",
      path: "/tags/{ResourceArn}",
      operationId: "ListTagsForResource",
      inputSchema: resourceArnSchema,
      handler: (input) => run(resourceArnSchema, input, (parsed) => client.listTagsForResource(parsed.ResourceArn)),
    },
    {
      name: "tag_resource",
      description: "Tags a resource (POST /tags/{ResourceArn}).",
      method: "POST",
      path: "/tags/{ResourceArn}",
      operationId: "TagResource",
      inputSchema: resourceArnSchema.merge(z.object({ body: bodySchema })),
      handler: (input) =>
        run(resourceArnSchema.merge(z.object({ body: bodySchema })), input, (parsed) =>
          client.tagResource(parsed.ResourceArn, parsed.body as JsonBody)
        ),
    },
    {
      name: "list_vod_sources",
      description:
        "Lists the VOD sources contained in a source location (GET /sourceLocation/{SourceLocationName}/vodSources).",
      method: "GET",
      path: "/sourceLocation/{SourceLocationName}/vodSources",
      operationId: "ListVodSources",
      inputSchema: sourceParamSchema,
      handler: (input) =>
        run(sourceParamSchema, input, (parsed) => client.listVodSources(parsed.SourceLocationName, parsed)),
    },
    {
      name: "untag_resource",
      description: "Removes the given tag keys from a resource (DELETE /tags/{ResourceArn}#tagKeys).",
      method: "DELETE",
      path: "/tags/{ResourceArn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: z
        .object({
          ResourceArn: nameSchema.describe("ARN of the resource"),
          tagKeys: tagKeysSchema.describe("The tag keys to remove"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ResourceArn: nameSchema, tagKeys: tagKeysSchema }).strict(),
          input,
          (parsed) => client.untagResource(parsed.ResourceArn, parsed.tagKeys)
        ),
    },
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...channelTools(client), ...sourceTools(client), ...listingTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: (): readonly McpToolSummary[] =>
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
