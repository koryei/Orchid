---
name: apisguru-apis-channel4-com-1-0-0-swagger
description: Call the Channel 4 Programmes API (version 1.0.0, 68 GET operations returning Atom XML) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-channel4.com-1.0.0-swagger. Use when a task mentions Channel 4 programme data, TV listings, 4oD, episode guides or clips, or operations such as aToZ, search, tvListingsChannel or brandEpisodeGuideSeries.
---

# Channel 4 Programmes API

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs Channel 4 programme data and you want a typed client or ready-made MCP tools instead of writing URLs and HTTP calls by hand. Every operation is a `GET` that returns an Atom feed (XML).

Trigger phrases that should bring you here:

- "What is on Channel 4 tonight?" or "Give me the TV listings for 28 November 2010" -> `tvListings` (`GET /tv-listings/daily/{yyyy}/{mm}/{dd}.atom`).
- "What is on E4 that day?" -> `tvListingsChannel` (`GET /tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom`).
- "Find the programme The IT Crowd" or "Search Channel 4 for a show name" -> `search` (`GET /search.atom?q=...`), or `brand` (`GET /{brand-web-safe-title}.atom`) when you already know the web-safe title.
- "Which episodes are in series 1 of Father Ted?" -> `brandEpisodeGuideSeries` (`GET /{brand-web-safe-title}/episode-guide/series-{series_number}.atom`).
- "Show me one specific episode" -> `brandEpisodeGuideEpisode` (`GET /{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom`).
- "List the categories Channel 4 uses" -> `categories` (`GET /categories.atom`).
- "What comedy programmes are on E4?" -> `categoryChannel` (`GET /categories/{category}/channel/{channel}.atom`).
- "What is popular on 4oD right now?" -> `mostPopularEpisodes` (`GET /4od/episode-list/popular.atom`) or `popularBrands` (`GET /brands/popular.atom`).
- "Show 4oD catch-up clips" -> `clipsCatchUp` (`GET /4od/recently-added/videos.atom`).
- "What is coming soon to TV?" -> `comingSoon` (`GET /coming-soon.atom`).
- "Find clips for this brand" or "Get one clip by asset id" -> `brandVideos` (`GET /{brand-web-safe-title}/videos/all.atom`) or `brandClip` (`GET /{brand-web-safe-title}/videos/{clip-asset-id}.atom`).
- "When is this show next on TV?" -> `brandEpg` (`GET /{brand-web-safe-title}/epg.atom`).
- "Show a promotional collection" -> `collection` (`GET /collections/{collection_name}.atom`).
- "Look up a programme by programme id" -> `programme` (`GET /programme/{programme-id}.atom`).

Do not use it for video playback or for data about other broadcasters: the API only serves Channel 4 programme metadata.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-channel4.com-1.0.0-swagger/src/client.ts`. Create it with `new OrchidClient({ apiKey })` or `createClient({ apiKey })`. `SDK_ENDPOINTS` lists every operation as method, path and operation id.
2. MCP: the tools live in `packages/apisguru-apis-channel4.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `http://channel4.com/pmlsd`. Override it with the `baseUrl` option.
4. Authentication: API key, sent as the `apikey` query parameter. Pass it as `apiKey`, or supply `apiKeyProvider` for a key that rotates.

```ts
import { OrchidClient } from "@orchid/apisguru-apis-channel4.com-1.0.0-swagger";

const client = new OrchidClient({ apiKey: process.env.C4_API_KEY });
const listings = await client.tvListingsChannel({ yyyy: "2010", mm: "11", dd: "28", channel: "4s" });
console.log(listings.body); // raw Atom XML
```

## Parameters

- Path placeholders are filled from the parameter object. Any other key becomes a query parameter.
- `platform` is optional: `c4`, `ps3`, `yv`, `ios`, `fm`, `p06`, `ctv`, `freesat`, `android` or `samsung`.
- `channel` is one of `c4`, `f4`, `e4`, `m4`, `4m`, `4s`.
- `pageno` is a number; other parameters are strings.
- Brand paths use the key `"brand-web-safe-title"` in the SDK and `brand` in the MCP tools. The programme path uses `"programme-id"` (SDK) and `programme_id` (MCP); the clip path uses `"clip-asset-id"` (SDK) and `clip_asset_id` (MCP).

## What you get back

- Success: `{ status, contentType, body }`, where `body` is the Atom XML text.
- Failure: `ApiError` with `status` and `body`. `429`, `502`, `503` and `504` responses and network errors are retried (2 retries by default) and `Retry-After` is honoured.
- MCP tool results are `{ content: [{ type: "text", text }], isError? }`; the text is the feed body or a redacted error message.

## Operations (a sample of the 68)

- `aToZ` - `GET /atoz.atom`: A to Z landing feed
- `aToZLetter` - `GET /atoz/{start_letter}.atom`: programmes starting with a letter
- `categories` - `GET /categories.atom`: category landing feed
- `category` - `GET /categories/{category}.atom`: programmes in a category by TX date
- `category4od` - `GET /categories/{category}/4od.atom`: 4oD programmes in a category
- `categoryPopular` - `GET /categories/{category}/popular.atom`: popular brands in a category
- `search` - `GET /search.atom`: search programmes by title
- `searchPage` - `GET /search/page-{pageno}.atom`: paginated search
- `searchByTerm` - `GET /search/{q}.atom`: search with the term in the path
- `tvListings` - `GET /tv-listings/daily/{yyyy}/{mm}/{dd}.atom`: daily TV listings
- `tvListingsChannel` - `GET /tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom`: listings for one channel
- `comingSoon` - `GET /coming-soon.atom`: episodes coming soon to linear TV
- `brand` - `GET /{brand-web-safe-title}.atom`: brand hub
- `brand4od` - `GET /{brand-web-safe-title}/4od.atom`: on-demand content for a brand
- `brandEpisodeGuide` - `GET /{brand-web-safe-title}/episode-guide.atom`: series list
- `brandEpisodeGuideSeries` - `GET /{brand-web-safe-title}/episode-guide/series-{series_number}.atom`: one series
- `brandVideos` - `GET /{brand-web-safe-title}/videos/all.atom`: all clips for a brand
- `brandClip` - `GET /{brand-web-safe-title}/videos/{clip-asset-id}.atom`: one clip
- `mostPopularEpisodes` - `GET /4od/episode-list/popular.atom`: most popular 4oD episodes
- `clipsCatchUp` - `GET /4od/recently-added/videos.atom`: recently added 4oD clips

The full list is `SDK_ENDPOINTS` in `src/client.ts` and `MCP_TOOLS` in `src/mcp.ts`.

## Verify

Run `bun test` inside `packages/apisguru-apis-channel4.com-1.0.0-swagger/`.
