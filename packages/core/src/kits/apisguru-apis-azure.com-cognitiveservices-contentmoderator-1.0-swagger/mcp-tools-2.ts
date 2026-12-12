/**
 * Content Moderator MCP tool catalogue, part 2: text moderation and the
 * review / job / frame / transcript operations.
 */
import { z } from "zod";
import type { OrchidClient } from "./client";
import { PATHS } from "./routes";
import {
  MAX_INPUT_ARRAY,
  bytesSource,
  correlationId,
  makeTool,
  safeSegment,
  safeText,
  tagPair,
  toBlobLike,
  type McpTool,
} from "./mcp-kit";
import { detectLanguageSchema, jobParams, reviewParams, screenTextSchema } from "./mcp-schemas";
import type { TextParams } from "./params";

const teamName = safeSegment.describe("Your Content Moderator team name");
const reviewId = safeSegment.describe("Id of the review");
const subTeam = safeText.optional().describe("SubTeam you want to assign the created review to");

/** Body of the create-review operation. */
const reviewBody = z
  .array(
    z
      .object({
        Content: safeText.min(1),
        ContentId: safeSegment,
        Type: z.enum(["Image", "Text"]),
        CallbackEndpoint: safeText.optional(),
        Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
      })
      .strict()
  )
  .max(MAX_INPUT_ARRAY);

/** Body of the create-video-review operation. */
const videoReviewBody = z
  .array(
    z
      .object({
        Content: safeText.min(1),
        ContentId: safeSegment,
        Type: z.literal("Video"),
        Status: z.enum(["Complete", "Unpublished", "Pending"]),
        CallbackEndpoint: safeText.optional(),
        Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
        Timescale: z.number().int().optional(),
        VideoFrames: z
          .array(
            z
              .object({
                Id: safeSegment,
                Timestamp: z.number().int(),
                FrameImage: safeText.min(1),
                Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                ReviewerResultTags: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
              })
              .strict()
          )
          .max(MAX_INPUT_ARRAY)
          .optional(),
      })
      .strict()
  )
  .max(MAX_INPUT_ARRAY);

/** Body of the frame operations. */
const frameBody = z
  .array(
    z
      .object({
        Timestamp: safeText.min(1),
        FrameImage: safeText.min(1),
        Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
        ReviewerResultTags: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
      })
      .strict()
  )
  .max(MAX_INPUT_ARRAY);

/** Text moderation and review tools. */
export function createReviewTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "text_moderation_detect_language",
        description: "Detects the language of the given input content and returns its ISO 639-3 code.",
        method: "POST",
        path: PATHS.detectLanguage,
        operationId: "TextModeration_DetectLanguage",
      },
      detectLanguageSchema,
      (parsed) =>
        client.textModerationDetectLanguage(parsed.text, {
          correlationId: parsed.correlationId,
          contentType: parsed.contentType,
        })
    ),
    makeTool(
      {
        name: "text_moderation_screen_text",
        description: "Detects profanity in more than 100 languages and matches custom and shared blacklists.",
        method: "POST",
        path: PATHS.screen,
        operationId: "TextModeration_ScreenText",
      },
      screenTextSchema,
      (parsed) =>
        client.textModerationScreenText(parsed as TextParams, parsed.text, {
          correlationId: parsed.correlationId,
          contentType: parsed.contentType,
        })
    ),
    makeTool(
      {
        name: "reviews_create_job",
        description: "Creates a review job for the content posted on this endpoint.",
        method: "POST",
        path: PATHS.jobs,
        operationId: "Reviews_CreateJob",
      },
      z
        .object({
          teamName,
          ContentType: z.enum(["Image", "Text", "Video"]).describe("Image, Text or Video"),
          ContentId: safeSegment.describe("Id/Name to identify the content submitted"),
          WorkflowName: safeSegment.describe("Workflow Name that you want to invoke"),
          CallBackEndpoint: safeText.optional().describe("Callback endpoint for posting the create job result"),
          body: z.object({ ContentValue: safeText.describe("Content to evaluate for a job") }).strict(),
          correlationId,
        })
        .strict(),
      (parsed) => client.reviewsCreateJob(parsed, parsed.body, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_get_job_details",
        description: "Get the Job Details for a Job Id.",
        method: "GET",
        path: PATHS.job,
        operationId: "Reviews_GetJobDetails",
      },
      jobParams,
      (parsed) => client.reviewsGetJobDetails(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_create_reviews",
        description: "Creates image or text reviews that show up for Reviewers on your team.",
        method: "POST",
        path: PATHS.reviews,
        operationId: "Reviews_CreateReviews",
      },
      z.object({ teamName, subTeam, body: reviewBody, correlationId }).strict(),
      (parsed) => client.reviewsCreateReviews(parsed, parsed.body, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_create_video_reviews",
        description: "Creates video reviews that show up for Reviewers on your team.",
        method: "POST",
        path: `${PATHS.reviews}?overload=video`,
        operationId: "Reviews_CreateVideoReviews",
      },
      z.object({ teamName, subTeam, body: videoReviewBody, correlationId }).strict(),
      (parsed) => client.reviewsCreateVideoReviews(parsed, parsed.body, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_get_review",
        description: "Returns review details for the review Id passed.",
        method: "GET",
        path: PATHS.review,
        operationId: "Reviews_GetReview",
      },
      reviewParams,
      (parsed) => client.reviewsGetReview(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_get_video_frames",
        description: "Returns the frames of a video review.",
        method: "GET",
        path: PATHS.frames,
        operationId: "Reviews_GetVideoFrames",
      },
      z
        .object({
          teamName,
          reviewId,
          startSeed: z.number().int().optional().describe("Timestamp of the frame to start fetching from"),
          noOfRecords: z.number().int().min(0).max(1000).optional().describe("Number of frames to fetch"),
          filter: safeText.optional().describe("Get frames filtered by tags"),
          correlationId,
        })
        .strict(),
      (parsed) => client.reviewsGetVideoFrames(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame",
        description: "Adds a frame to a video review.",
        method: "POST",
        path: PATHS.frames,
        operationId: "Reviews_AddVideoFrame",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          frames: frameBody.optional(),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoFrame(parsed, { correlationId: parsed.correlationId, body: parsed.frames })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame_stream",
        description: "Adds frames for a video review by uploading a zip of frame images.",
        method: "POST",
        path: `${PATHS.frames}?overload=stream`,
        operationId: "Reviews_AddVideoFrameStream",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          frameImageZip: bytesSource.describe("Zip file containing frame images"),
          frameMetadata: safeText.describe("Metadata of the frame"),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoFrameStream(parsed, toBlobLike(parsed.frameImageZip), parsed.frameMetadata, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame_url",
        description: "Adds frames for a video review using frame image urls.",
        method: "POST",
        path: `${PATHS.frames}?overload=url`,
        operationId: "Reviews_AddVideoFrameUrl",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          body: frameBody,
          correlationId,
        })
        .strict(),
      (parsed) => client.reviewsAddVideoFrameUrl(parsed, parsed.body, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_publish_video_review",
        description: "Publish video review to make it available for review.",
        method: "POST",
        path: PATHS.publish,
        operationId: "Reviews_PublishVideoReview",
      },
      reviewParams,
      (parsed) => client.reviewsPublishVideoReview(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_add_video_transcript",
        description: "Adds a WebVTT transcript file to a video review.",
        method: "PUT",
        path: PATHS.transcript,
        operationId: "Reviews_AddVideoTranscript",
      },
      z
        .object({
          teamName,
          reviewId,
          transcript: safeText.describe("WebVTT transcript of the video"),
          correlationId,
        })
        .strict(),
      (parsed) => client.reviewsAddVideoTranscript(parsed, parsed.transcript, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_add_video_transcript_moderation_result",
        description: "Adds a transcript screen text result file for a video review.",
        method: "PUT",
        path: PATHS.transcriptResult,
        operationId: "Reviews_AddVideoTranscriptModerationResult",
      },
      z
        .object({
          teamName,
          reviewId,
          body: z
            .array(
              z
                .object({
                  Timestamp: safeText.min(1),
                  Terms: z
                    .array(
                      z
                        .object({
                          Index: z.number().int().describe("Index of the word"),
                          Term: safeText.describe("Detected word"),
                        })
                        .strict()
                    )
                    .max(MAX_INPUT_ARRAY),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoTranscriptModerationResult(parsed, parsed.body, { correlationId: parsed.correlationId })
    ),
  ];
}
