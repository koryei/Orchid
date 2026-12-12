/** Per-operation Zod schemas of the Blogger MCP tools. */
import { z } from "zod";
import {
  blogIdSchema,
  commentIdSchema,
  commentStatusArraySchema,
  common,
  maxResultsSchema,
  orderBySchema,
  pageBodySchema,
  pageIdSchema,
  pageStatusSchema,
  postBodySchema,
  postIdSchema,
  postStatusSchema,
  sortOptionSchema,
  textSchema,
  userIdSchema,
  viewSchema,
} from "./mcp-schemas";

export const blogsGetByUrlSchema = z
  .object({ url: textSchema(2048, "URL of the blog").min(1), view: viewSchema.optional(), ...common })
  .strict();
export const blogsGetSchema = z
  .object({
    blogId: blogIdSchema,
    maxPosts: maxResultsSchema.optional().describe("Maximum number of posts to include"),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const commentsListByBlogSchema = z
  .object({
    blogId: blogIdSchema,
    endDate: textSchema(64, "Latest comment date, RFC 3339").optional(),
    fetchBodies: z.boolean().optional().describe("Include the comment content"),
    maxResults: maxResultsSchema.optional(),
    pageToken: textSchema(2048, "Continuation token").optional(),
    startDate: textSchema(64, "Earliest comment date, RFC 3339").optional(),
    status: commentStatusArraySchema.optional(),
    ...common,
  })
  .strict();
export const pagesListSchema = z
  .object({
    blogId: blogIdSchema,
    fetchBodies: z.boolean().optional(),
    maxResults: maxResultsSchema.optional(),
    pageToken: textSchema(2048, "Continuation token").optional(),
    status: pageStatusSchema.optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const pagesInsertSchema = z
  .object({
    blogId: blogIdSchema,
    isDraft: z.boolean().optional(),
    body: pageBodySchema,
    ...common,
  })
  .strict();
export const pagesDeleteSchema = z
  .object({
    blogId: blogIdSchema,
    pageId: pageIdSchema,
    useTrash: z.boolean().optional().describe("Move to Trash if possible"),
    ...common,
  })
  .strict();
export const pagesGetSchema = z
  .object({ blogId: blogIdSchema, pageId: pageIdSchema, view: viewSchema.optional(), ...common })
  .strict();
export const pagesPatchSchema = z
  .object({
    blogId: blogIdSchema,
    pageId: pageIdSchema,
    publish: z.boolean().optional(),
    revert: z.boolean().optional(),
    body: pageBodySchema,
    ...common,
  })
  .strict();
export const pagesUpdateSchema = pagesPatchSchema;
export const pagesPublishSchema = z
  .object({ blogId: blogIdSchema, pageId: pageIdSchema, ...common })
  .strict();
export const pagesRevertSchema = pagesPublishSchema;
export const pageViewsGetSchema = z
  .object({
    blogId: blogIdSchema,
    range: z.array(z.enum(["all", "30DAYS", "7DAYS"])).max(8).optional(),
    ...common,
  })
  .strict();
export const postsListSchema = z
  .object({
    blogId: blogIdSchema,
    endDate: textSchema(64, "Latest post date, RFC 3339").optional(),
    fetchBodies: z.boolean().optional(),
    fetchImages: z.boolean().optional(),
    labels: textSchema(2048, "Comma-separated labels").optional(),
    maxResults: maxResultsSchema.optional(),
    orderBy: orderBySchema.optional(),
    pageToken: textSchema(2048, "Continuation token").optional(),
    sortOption: sortOptionSchema.optional(),
    startDate: textSchema(64, "Earliest post date, RFC 3339").optional(),
    status: postStatusSchema.optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const postsInsertSchema = z
  .object({
    blogId: blogIdSchema,
    fetchBody: z.boolean().optional(),
    fetchImages: z.boolean().optional(),
    isDraft: z.boolean().optional(),
    body: postBodySchema,
    ...common,
  })
  .strict();
export const postsGetByPathSchema = z
  .object({
    blogId: blogIdSchema,
    path: textSchema(2048, "Path of the post").min(1),
    maxComments: maxResultsSchema.optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const postsSearchSchema = z
  .object({
    blogId: blogIdSchema,
    q: textSchema(2048, "Query terms").min(1),
    fetchBodies: z.boolean().optional(),
    orderBy: orderBySchema.optional(),
    ...common,
  })
  .strict();
export const postsDeleteSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    useTrash: z.boolean().optional().describe("Move to Trash if possible"),
    ...common,
  })
  .strict();
export const postsGetSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    fetchBody: z.boolean().optional(),
    fetchImages: z.boolean().optional(),
    maxComments: maxResultsSchema.optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const postsPatchSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    fetchBody: z.boolean().optional(),
    fetchImages: z.boolean().optional(),
    maxComments: maxResultsSchema.optional(),
    publish: z.boolean().optional(),
    revert: z.boolean().optional(),
    body: postBodySchema,
    ...common,
  })
  .strict();
export const postsUpdateSchema = postsPatchSchema;
export const commentsListSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    endDate: textSchema(64, "Latest comment date, RFC 3339").optional(),
    fetchBodies: z.boolean().optional(),
    maxResults: maxResultsSchema.optional(),
    pageToken: textSchema(2048, "Continuation token").optional(),
    startDate: textSchema(64, "Earliest comment date, RFC 3339").optional(),
    status: z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"]).optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const commentsDeleteSchema = z
  .object({ blogId: blogIdSchema, postId: postIdSchema, commentId: commentIdSchema, ...common })
  .strict();
export const commentsGetSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    commentId: commentIdSchema,
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const commentsApproveSchema = commentsDeleteSchema;
export const commentsRemoveContentSchema = commentsDeleteSchema;
export const commentsMarkAsSpamSchema = commentsDeleteSchema;
export const postsPublishSchema = z
  .object({
    blogId: blogIdSchema,
    postId: postIdSchema,
    publishDate: textSchema(64, "RFC 3339 publication date").optional(),
    ...common,
  })
  .strict();
export const postsRevertSchema = z
  .object({ blogId: blogIdSchema, postId: postIdSchema, ...common })
  .strict();
export const usersGetSchema = z.object({ userId: userIdSchema, ...common }).strict();
export const blogsListByUserSchema = z
  .object({
    userId: userIdSchema,
    fetchUserInfo: z.boolean().optional(),
    role: z.array(viewSchema).max(16).optional(),
    status: z.array(z.enum(["LIVE", "DELETED"])).max(16).optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const blogUserInfosGetSchema = z
  .object({
    userId: userIdSchema,
    blogId: blogIdSchema,
    maxPosts: maxResultsSchema.optional(),
    ...common,
  })
  .strict();
export const postUserInfosListSchema = z
  .object({
    userId: userIdSchema,
    blogId: blogIdSchema,
    endDate: textSchema(64, "Latest post date, RFC 3339").optional(),
    fetchBodies: z.boolean().optional(),
    labels: textSchema(2048, "Comma-separated labels").optional(),
    maxResults: maxResultsSchema.optional(),
    orderBy: orderBySchema.optional(),
    pageToken: textSchema(2048, "Continuation token").optional(),
    startDate: textSchema(64, "Earliest post date, RFC 3339").optional(),
    status: postStatusSchema.optional(),
    view: viewSchema.optional(),
    ...common,
  })
  .strict();
export const postUserInfosGetSchema = z
  .object({
    userId: userIdSchema,
    blogId: blogIdSchema,
    postId: postIdSchema,
    maxComments: maxResultsSchema.optional(),
    ...common,
  })
  .strict();
