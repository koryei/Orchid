/**
 * Semantic MCP server for the Amazon Kinesis Video Streams Archived Media API
 * (2017-09-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ArchivedMediaClient,
  type ImageFormat,
  type ImageSelectorType,
  type JsonObject,
} from "./client";

const streamNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/[a-zA-Z0-9_.-]+/)
  .describe("The name of the stream. Specify either StreamName or StreamARN.");

const streamArnSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of the stream. Specify either StreamName or StreamARN.");

const timestampSchema = z
  .string()
  .describe("An ISO-8601 timestamp, for example 2024-01-01T00:00:00.000Z.");

const fragmentSelectorTypeSchema = z
  .enum(["PRODUCER_TIMESTAMP", "SERVER_TIMESTAMP"])
  .describe("The origin of the timestamps to use (server or producer clock).");

const playbackModeSchema = z
  .enum(["LIVE", "LIVE_REPLAY", "ON_DEMAND"])
  .describe("Whether to retrieve live, live replay or archived on-demand data.");

const displayOptionSchema = z
  .enum(["ALWAYS", "NEVER"])
  .describe("Whether the attribute is always rendered in the manifest or playlist.");

const timestampRangeSchema = z
  .object({
    StartTimestamp: timestampSchema.describe("The inclusive start of the timestamp range."),
    EndTimestamp: timestampSchema.describe("The inclusive end of the timestamp range."),
  })
  .describe("Inclusive range of timestamps.");

const optionalTimestampRangeSchema = z
  .object({
    StartTimestamp: timestampSchema
      .optional()
      .describe("The inclusive start of the timestamp range."),
    EndTimestamp: timestampSchema
      .optional()
      .describe("The inclusive end of the timestamp range."),
  })
  .describe("Timestamp range for a session selector.");

const clipFragmentSelectorSchema = z
  .object({
    FragmentSelectorType: fragmentSelectorTypeSchema.optional(),
    TimestampRange: timestampRangeSchema.optional(),
  })
  .describe("The time range of the requested clip and the source of the timestamps.");

const dashFragmentSelectorSchema = z
  .object({
    FragmentSelectorType: fragmentSelectorTypeSchema.optional(),
    TimestampRange: optionalTimestampRangeSchema.optional(),
  })
  .describe("The time range of the requested fragment and the source of the timestamps.");

const hlsFragmentSelectorSchema = z
  .object({
    FragmentSelectorType: fragmentSelectorTypeSchema.optional(),
    TimestampRange: optionalTimestampRangeSchema.optional(),
  })
  .describe("The time range of the requested fragment and the source of the timestamps.");

const fragmentSelectorSchema = z
  .object({
    FragmentSelectorType: fragmentSelectorTypeSchema.optional(),
    TimestampRange: timestampRangeSchema.optional(),
  })
  .describe("Describes the timestamp range and timestamp origin of a range of fragments.");

const expiresSchema = z
  .number()
  .int()
  .min(300)
  .max(43200)
  .describe("Seconds until the session expires; between 300 and 43200.");

const maxManifestResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(5000)
  .describe("Maximum number of fragments returned in the MPEG-DASH manifest.");

const maxMediaPlaylistResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(5000)
  .describe("Maximum number of fragments returned in the HLS media playlists.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Pagination token from a previously truncated response.");

const formatConfigSchema = z
  .record(z.string())
  .describe("Extra image generation parameters, for example { JPEGQuality: \"80\" }.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ArchivedMediaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ArchivedMediaClient) => Promise<unknown>;
}

let sharedClient: ArchivedMediaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ArchivedMediaClient {
  if (sharedClient === null) {
    sharedClient = new ArchivedMediaClient();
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
    handler: (input: unknown, client?: ArchivedMediaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetClip",
    description:
      "Downloads an MP4 clip containing archived on-demand media from a stream over a specified time range.",
    method: "POST",
    path: "/getClip",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      ClipFragmentSelector: clipFragmentSelectorSchema,
    }),
    handler: (input, client) =>
      client.getClip({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        ClipFragmentSelector: input.ClipFragmentSelector,
      }),
  }),
  defineTool({
    name: "GetDASHStreamingSessionURL",
    description:
      "Retrieves an MPEG-DASH manifest URL for a streaming session over archived or live media.",
    method: "POST",
    path: "/getDASHStreamingSessionURL",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      PlaybackMode: playbackModeSchema.optional(),
      DisplayFragmentTimestamp: displayOptionSchema.optional(),
      DisplayFragmentNumber: displayOptionSchema.optional(),
      DASHFragmentSelector: dashFragmentSelectorSchema.optional(),
      Expires: expiresSchema.optional(),
      MaxManifestFragmentResults: maxManifestResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getDASHStreamingSessionURL({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        PlaybackMode: input.PlaybackMode,
        DisplayFragmentTimestamp: input.DisplayFragmentTimestamp,
        DisplayFragmentNumber: input.DisplayFragmentNumber,
        DASHFragmentSelector: input.DASHFragmentSelector,
        Expires: input.Expires,
        MaxManifestFragmentResults: input.MaxManifestFragmentResults,
      }),
  }),
  defineTool({
    name: "GetHLSStreamingSessionURL",
    description:
      "Retrieves an HLS master playlist URL for a streaming session over archived or live media.",
    method: "POST",
    path: "/getHLSStreamingSessionURL",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      PlaybackMode: playbackModeSchema.optional(),
      HLSFragmentSelector: hlsFragmentSelectorSchema.optional(),
      ContainerFormat: z
        .enum(["FRAGMENTED_MP4", "MPEG_TS"])
        .optional()
        .describe("Packaging format for the HLS media."),
      DiscontinuityMode: z
        .enum(["ALWAYS", "NEVER", "ON_DISCONTINUITY"])
        .optional()
        .describe("When discontinuity markers are added between fragments."),
      DisplayFragmentTimestamp: displayOptionSchema.optional(),
      Expires: expiresSchema.optional(),
      MaxMediaPlaylistFragmentResults: maxMediaPlaylistResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getHLSStreamingSessionURL({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        PlaybackMode: input.PlaybackMode,
        HLSFragmentSelector: input.HLSFragmentSelector,
        ContainerFormat: input.ContainerFormat,
        DiscontinuityMode: input.DiscontinuityMode,
        DisplayFragmentTimestamp: input.DisplayFragmentTimestamp,
        Expires: input.Expires,
        MaxMediaPlaylistFragmentResults: input.MaxMediaPlaylistFragmentResults,
      }),
  }),
  defineTool({
    name: "GetImages",
    description:
      "Retrieves a list of images corresponding to each timestamp for a given time range, sampling interval and image format.",
    method: "POST",
    path: "/getImages",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      ImageSelectorType: z
        .enum(["PRODUCER_TIMESTAMP", "SERVER_TIMESTAMP"])
        .describe("The origin of the timestamps to use to generate the images."),
      StartTimestamp: timestampSchema.describe("The starting point from which images are generated."),
      EndTimestamp: timestampSchema.describe(
        "The end timestamp for the range of images to be generated."
      ),
      SamplingInterval: z
        .number()
        .int()
        .min(200)
        .optional()
        .describe("Interval in milliseconds at which images are generated; minimum 200."),
      Format: z.enum(["JPEG", "PNG"]).describe("The format used to encode the image."),
      FormatConfig: formatConfigSchema.optional(),
      WidthPixels: z
        .number()
        .int()
        .min(1)
        .max(3840)
        .optional()
        .describe("Width of the output image, paired with HeightPixels."),
      HeightPixels: z
        .number()
        .int()
        .min(1)
        .max(2160)
        .optional()
        .describe("Height of the output image, paired with WidthPixels."),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of images to return per page."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.getImages(
        {
          StreamName: input.StreamName,
          StreamARN: input.StreamARN,
          ImageSelectorType: input.ImageSelectorType as ImageSelectorType,
          StartTimestamp: input.StartTimestamp,
          EndTimestamp: input.EndTimestamp,
          SamplingInterval: input.SamplingInterval,
          Format: input.Format as ImageFormat,
          FormatConfig: input.FormatConfig,
          WidthPixels: input.WidthPixels,
          HeightPixels: input.HeightPixels,
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
        },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "GetMediaForFragmentList",
    description: "Gets media for a list of fragments from the archived data in a stream.",
    method: "POST",
    path: "/getMediaForFragmentList",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      Fragments: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(1000)
        .describe("Fragment numbers to retrieve; obtained from ListFragments."),
    }),
    handler: (input, client) =>
      client.getMediaForFragmentList({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        Fragments: input.Fragments,
      }),
  }),
  defineTool({
    name: "ListFragments",
    description: "Returns a list of Fragment objects from a stream and timestamp range.",
    method: "POST",
    path: "/listFragments",
    inputSchema: z.object({
      StreamName: streamNameSchema.optional(),
      StreamARN: streamArnSchema.optional(),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(1000)
        .optional()
        .describe("Total number of fragments to return."),
      NextToken: nextTokenSchema.optional(),
      FragmentSelector: fragmentSelectorSchema.optional(),
    }),
    handler: (input, client) =>
      client.listFragments(
        {
          StreamName: input.StreamName,
          StreamARN: input.StreamARN,
          MaxResults: input.MaxResults,
          NextToken: input.NextToken,
          FragmentSelector: input.FragmentSelector,
        },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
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
  client?: ArchivedMediaClient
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
