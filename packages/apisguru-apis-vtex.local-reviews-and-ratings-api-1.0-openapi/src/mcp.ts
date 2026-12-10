import { z } from "zod";
import {
  ReviewsAndRatingsClient,
  type ClientOptions,
  type EditReviewRequest,
  type ProductRating,
  type Review,
  type ReviewList,
  type SaveMultipleReviewsRequest,
  type SaveReviewRequest,
} from "./client.js";

export const GetProductRatingInput = z
  .object({
    productId: z.string().min(1).describe("Product ID whose rating should be retrieved."),
  })
  .strict();

export const SaveReviewInput = z
  .object({
    productId: z.string().min(1).describe("Product ID the review belongs to."),
    rating: z.number().int().min(0).describe("Customer rating for the product."),
    title: z.string().min(1).describe("Review title."),
    text: z.string().min(1).describe("Review body text."),
    reviewerName: z.string().min(1).describe("Name of the reviewer."),
  })
  .strict();

export const DeleteReviewInput = z
  .object({
    reviewId: z.string().min(1).describe("Review ID to delete."),
  })
  .strict();

export const GetReviewByIdInput = z
  .object({
    reviewId: z.string().min(1).describe("Review ID to retrieve."),
  })
  .strict();

export const EditReviewInput = z
  .object({
    reviewId: z.string().min(1).describe("Review ID to update."),
    productId: z.string().min(1).describe("Product ID the review belongs to."),
    rating: z.number().int().min(0).describe("Customer rating for the product."),
    title: z.string().min(1).describe("Review title."),
    text: z.string().min(1).describe("Review body text."),
    reviewerName: z.string().min(1).describe("Name of the reviewer."),
    locale: z.string().nullable().optional().describe("Review locale, for example en-US."),
    shopperId: z.string().min(1).optional().describe("Shopper email that authored the review."),
    verifiedPurchaser: z
      .boolean()
      .optional()
      .describe("Whether the reviewer is a verified purchaser."),
  })
  .strict();

export const DeleteMultipleReviewsInput = z
  .object({
    reviewIds: z
      .array(z.string().min(1))
      .min(1)
      .describe("Array of review IDs to delete in a single call."),
  })
  .strict();

export const ListReviewsInput = z
  .object({
    search_term: z
      .string()
      .describe("Search term matched against productId, sku, shopperId or reviewerName."),
    from: z.string().describe("Zero base starting record number."),
    to: z.string().describe("Zero base ending record number."),
    order_by: z
      .string()
      .describe("Case-sensitive field name to order records, optionally suffixed with :asc or :desc."),
    status: z.boolean().describe("Status of the review, approved (true) or not (false)."),
    product_id: z.string().describe("Filter the reviews by product ID."),
  })
  .strict();

export const SaveMultipleReviewsInput = z
  .object({
    reviews: z
      .array(
        z
          .object({
            productId: z.string().min(1),
            rating: z.number().int().min(0),
            title: z.string().min(1),
            text: z.string().min(1),
            reviewerName: z.string().min(1),
            approved: z.boolean(),
            verifiedPurchaser: z.boolean(),
            id: z.string().optional(),
          })
          .strict()
      )
      .min(1)
      .describe("Reviews to create in a single call."),
  })
  .strict();

export type GetProductRatingInput = z.infer<typeof GetProductRatingInput>;
export type SaveReviewInput = z.infer<typeof SaveReviewInput>;
export type DeleteReviewInput = z.infer<typeof DeleteReviewInput>;
export type GetReviewByIdInput = z.infer<typeof GetReviewByIdInput>;
export type EditReviewInput = z.infer<typeof EditReviewInput>;
export type DeleteMultipleReviewsInput = z.infer<typeof DeleteMultipleReviewsInput>;
export type ListReviewsInput = z.infer<typeof ListReviewsInput>;
export type SaveMultipleReviewsInput = z.infer<typeof SaveMultipleReviewsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export interface AnyMcpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<unknown>;
}

function clientFor(options: ClientOptions): ReviewsAndRatingsClient {
  return new ReviewsAndRatingsClient(options);
}

export function createGetProductRatingTool(
  options: ClientOptions = {}
): McpTool<GetProductRatingInput, ProductRating> {
  return {
    name: "get_product_rating",
    description: "Retrieve the average rating and total rating count for a single product.",
    method: "GET",
    path: "/rating/{productId}",
    operationId: "GetProductRating",
    inputSchema: GetProductRatingInput,
    handler: async (input: GetProductRatingInput): Promise<ProductRating> => {
      const parsed = GetProductRatingInput.parse(input);
      return clientFor(options).getProductRating(parsed.productId);
    },
  };
}

export function createSaveReviewTool(
  options: ClientOptions = {}
): McpTool<SaveReviewInput, Review> {
  return {
    name: "save_review",
    description: "Create a single product review with a rating, title, text and reviewer name.",
    method: "POST",
    path: "/review",
    operationId: "SaveReview",
    inputSchema: SaveReviewInput,
    handler: async (input: SaveReviewInput): Promise<Review> => {
      const parsed = SaveReviewInput.parse(input);
      const payload: SaveReviewRequest = {
        productId: parsed.productId,
        rating: parsed.rating,
        title: parsed.title,
        text: parsed.text,
        reviewerName: parsed.reviewerName,
      };
      return clientFor(options).saveReview(payload);
    },
  };
}

export function createDeleteReviewTool(
  options: ClientOptions = {}
): McpTool<DeleteReviewInput, boolean> {
  return {
    name: "delete_review",
    description: "Delete a single review by its review ID.",
    method: "DELETE",
    path: "/review/{reviewId}",
    operationId: "DeleteReview",
    inputSchema: DeleteReviewInput,
    handler: async (input: DeleteReviewInput): Promise<boolean> => {
      const parsed = DeleteReviewInput.parse(input);
      return clientFor(options).deleteReview(parsed.reviewId);
    },
  };
}

export function createGetReviewByIdTool(
  options: ClientOptions = {}
): McpTool<GetReviewByIdInput, Review> {
  return {
    name: "get_review_by_id",
    description: "Retrieve the full information of a product review by its review ID.",
    method: "GET",
    path: "/review/{reviewId}",
    operationId: "GetReviewbyReviewId",
    inputSchema: GetReviewByIdInput,
    handler: async (input: GetReviewByIdInput): Promise<Review> => {
      const parsed = GetReviewByIdInput.parse(input);
      return clientFor(options).getReviewById(parsed.reviewId);
    },
  };
}

export function createEditReviewTool(
  options: ClientOptions = {}
): McpTool<EditReviewInput, Review> {
  return {
    name: "edit_review",
    description: "Update the rating, title, text, locale or shopper of an existing review.",
    method: "PATCH",
    path: "/review/{reviewId}",
    operationId: "EditReview",
    inputSchema: EditReviewInput,
    handler: async (input: EditReviewInput): Promise<Review> => {
      const parsed = EditReviewInput.parse(input);
      const payload: EditReviewRequest = {
        productId: parsed.productId,
        rating: parsed.rating,
        title: parsed.title,
        text: parsed.text,
        reviewerName: parsed.reviewerName,
      };
      if (parsed.locale !== undefined) payload.locale = parsed.locale;
      if (parsed.shopperId !== undefined) payload.shopperId = parsed.shopperId;
      if (parsed.verifiedPurchaser !== undefined) {
        payload.verifiedPurchaser = parsed.verifiedPurchaser;
      }
      return clientFor(options).editReview(parsed.reviewId, payload);
    },
  };
}

export function createDeleteMultipleReviewsTool(
  options: ClientOptions = {}
): McpTool<DeleteMultipleReviewsInput, boolean> {
  return {
    name: "delete_multiple_reviews",
    description: "Delete several reviews at once by passing an array of review IDs.",
    method: "DELETE",
    path: "/reviews",
    operationId: "DeleteMultipleReviews",
    inputSchema: DeleteMultipleReviewsInput,
    handler: async (input: DeleteMultipleReviewsInput): Promise<boolean> => {
      const parsed = DeleteMultipleReviewsInput.parse(input);
      return clientFor(options).deleteMultipleReviews(parsed.reviewIds);
    },
  };
}

export function createListReviewsTool(
  options: ClientOptions = {}
): McpTool<ListReviewsInput, ReviewList> {
  return {
    name: "list_reviews",
    description:
      "List reviews filtered by search term, product ID and approval status with pagination and ordering.",
    method: "GET",
    path: "/reviews",
    operationId: "GetalistofReviews",
    inputSchema: ListReviewsInput,
    handler: async (input: ListReviewsInput): Promise<ReviewList> => {
      const parsed = ListReviewsInput.parse(input);
      return clientFor(options).listReviews(parsed);
    },
  };
}

export function createSaveMultipleReviewsTool(
  options: ClientOptions = {}
): McpTool<SaveMultipleReviewsInput, string[]> {
  return {
    name: "save_multiple_reviews",
    description: "Create several product reviews in a single call and return their review IDs.",
    method: "POST",
    path: "/reviews",
    operationId: "SaveMultipleReviews",
    inputSchema: SaveMultipleReviewsInput,
    handler: async (input: SaveMultipleReviewsInput): Promise<string[]> => {
      const parsed = SaveMultipleReviewsInput.parse(input);
      const payload: SaveMultipleReviewsRequest[] = parsed.reviews.map((review) => {
        const item: SaveMultipleReviewsRequest = {
          productId: review.productId,
          rating: review.rating,
          title: review.title,
          text: review.text,
          reviewerName: review.reviewerName,
          approved: review.approved,
          verifiedPurchaser: review.verifiedPurchaser,
        };
        if (review.id !== undefined) item.id = review.id;
        return item;
      });
      return clientFor(options).saveMultipleReviews(payload);
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createGetProductRatingTool(),
  createSaveReviewTool(),
  createDeleteReviewTool(),
  createGetReviewByIdTool(),
  createEditReviewTool(),
  createDeleteMultipleReviewsTool(),
  createListReviewsTool(),
  createSaveMultipleReviewsTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
