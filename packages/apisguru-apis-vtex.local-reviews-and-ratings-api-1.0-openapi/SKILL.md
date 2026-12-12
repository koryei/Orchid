---
name: apisguru-apis-vtex-local-reviews-and-ratings-api-1-0-openapi
description: Call the Reviews and Ratings API API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-reviews-and-ratings-api-1.0-openapi. Use when a task mentions Reviews and Ratings API or operations such as GetProductRating, SaveReview, GetReviewbyReviewId.
---

# Reviews and Ratings API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Reviews and Ratings API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-reviews-and-ratings-api-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-reviews-and-ratings-api-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (8)

- `GetProductRating` — `GET /rating/{productId}`: Get Product Rating
- `SaveReview` — `POST /review`: Create a Review
- `GetReviewbyReviewId` — `GET /review/{reviewId}`: Get Review by Review ID
- `DeleteReview` — `DELETE /review/{reviewId}`: Delete Review
- `EditReview` — `PATCH /review/{reviewId}`: Update a Review
- `GetalistofReviews` — `GET /reviews`: Get a list of Reviews
- `SaveMultipleReviews` — `POST /reviews`: Create Multiple Reviews
- `DeleteMultipleReviews` — `DELETE /reviews`: Delete Multiple Reviews

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-reviews-and-ratings-api-1.0-openapi/`.
