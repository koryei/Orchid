---
name: apisguru-apis-amazonaws-com-kinesis-video-archived-media-2-2100a
description: Call the Amazon Kinesis Video Streams Archived Media API (version 2017-09-30, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-kinesis-video-archived-media-2017-09-30-openapi. Use when a task mentions Amazon Kinesis Video Streams Archived Media or operations such as GetClip, GetDASHStreamingSessionURL, GetHLSStreamingSessionURL.
---

# Amazon Kinesis Video Streams Archived Media

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Kinesis Video Streams Archived Media API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-kinesis-video-archived-media-2017-09-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-kinesis-video-archived-media-2017-09-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://kinesisvideo.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `GetClip` — `POST /getClip`: Downloads an MP4 file (clip) containing the archived, on-demand media from the specified video…
- `GetDASHStreamingSessionURL` — `POST /getDASHStreamingSessionURL`: Retrieves an MPEG Dynamic Adaptive Streaming over HTTP (DASH) URL for the stream.
- `GetHLSStreamingSessionURL` — `POST /getHLSStreamingSessionURL`: Retrieves an HTTP Live Streaming (HLS) URL for the stream.
- `GetImages` — `POST /getImages`: Retrieves a list of Images corresponding to each timestamp for a given time range, sampling…
- `GetMediaForFragmentList` — `POST /getMediaForFragmentList`: Gets media for a list of fragments (specified by fragment number) from the archived data in an…
- `ListFragments` — `POST /listFragments`: Returns a list of Fragment objects from the specified stream and timestamp range within the…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-kinesis-video-archived-media-2017-09-30-openapi/`.
