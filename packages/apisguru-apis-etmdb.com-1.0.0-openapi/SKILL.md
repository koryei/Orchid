---
name: apisguru-apis-etmdb-com-1-0-0-openapi
description: Call the EtMDB REST API v1 API (version 1.0.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-etmdb.com-1.0.0-openapi. Use when a task mentions EtMDB REST API v1 or operations such as cinema-detailsearchread, cinema-schedulesearchread, cinema-schedulesearchallread.
---

# EtMDB REST API v1

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EtMDB REST API v1 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-etmdb.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-etmdb.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://etmdb.com`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 27 shown)

- `cinema-detailsearchread` — `GET /api/v1/cinema-detail/search/{cinema_name}`: Return cinema details search result
- `cinema-schedulesearchread` — `GET /api/v1/cinema-schedule/search/{movie_title}`: Return cinema schedule search result
- `cinema-schedulesearchallread` — `GET /api/v1/cinema-schedule/searchall/{param}`: Return cinema schedule search result
- `cinema-shedule-showtimesearchread` — `GET /api/v1/cinema-shedule-showtime/search/{movie_title}`: Return cinema schedule and showtime search result
- `cinema-shedule-showtimesearchallread` — `GET /api/v1/cinema-shedule-showtime/searchall/{param}`: Return cinema schedule and showtime search result
- `cinemasearchread` — `GET /api/v1/cinema/search/{id}`: Return cinema search result
- `company-creditssearchread` — `GET /api/v1/company-credits/search/{movie_title}`: Return company credits search result
- `company-creditssearchallread` — `GET /api/v1/company-credits/searchall/{param}`: Return company credits search result
- `companysearchread` — `GET /api/v1/company/search/{company_name}`: Return company search result
- `filmography-typesearchread` — `GET /api/v1/filmography-type/search/{filmography_description}`: Return filmography type search result
- `filmographysearchread` — `GET /api/v1/filmography/search/{movie_title}`: Return filmography search result
- `filmographysearchallread` — `GET /api/v1/filmography/searchall/{param}`: Return filmography search result
- `genre-typesearchread` — `GET /api/v1/genre-type/search/{genre_description}`: Return genre type search result
- `genresearchread` — `GET /api/v1/genre/search/{movie_title}`: Return movie genre search result
- `genresearchallread` — `GET /api/v1/genre/searchall/{movie_genre_type}`: Return movie genre search result
- `jobsearchread` — `GET /api/v1/job/search/{job_title}`: Return job details search result
- `jobsearchallread` — `GET /api/v1/job/searchall/{company_name}`: Return job details search result
- `mediasearchread` — `GET /api/v1/media/search/{movie_title}`: Return movie media search result
- `mediasearchallread` — `GET /api/v1/media/searchall/{user}`: Return cast media search result
- `movie-castsearchread` — `GET /api/v1/movie-cast/search/{movie_title}`: Return movie cast search result
- `movie-castsearchallread` — `GET /api/v1/movie-cast/searchall/{param}`: Return movie cast search result
- `moviesearchread` — `GET /api/v1/movie/search/{movie_title}`: Return movie search result
- `newssearchread` — `GET /api/v1/news/search/{title}`: Return news or article search result
- `peoplesearchread` — `GET /api/v1/people/search/{user}`: Return cast search result
- `showtimesearchallread` — `GET /api/v1/showtime/searchall/{param}`: Return showtime search result

## Verify

Run `bun test` inside `packages/apisguru-apis-etmdb.com-1.0.0-openapi/`.
