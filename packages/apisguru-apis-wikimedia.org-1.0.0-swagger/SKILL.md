---
name: apisguru-apis-wikimedia-org-1-0-0-swagger
description: Call the Wikimedia API (version 1.0.0, 35 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-wikimedia.org-1.0.0-swagger. Use when a task mentions Wikimedia, Wikipedia, pageviews, unique devices, edited pages, editors, TeX or math formula rendering, or machine translation and dictionary lookup.
---

# Wikimedia

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need data from the Wikimedia REST API and want a typed client or ready-made MCP tools instead of writing HTTP calls by hand. The package is in `packages/apisguru-apis-wikimedia.org-1.0.0-swagger/`.

## Triggers

Use this package when the request sounds like one of these:

- "How many pageviews did en.wikipedia get last month?" → `getPageviewsAggregate`
- "Which articles were most viewed yesterday?" → `getPageviewsTop`
- "Which countries read this project?" → `getPageviewsTopByCountry`
- "How many views did the article *Are You the One?* get?" → `getPageviewsPerArticle`
- "How many unique devices visited the mobile site?" → `getUniqueDevices`
- "How many people registered on this wiki this week?" → `getRegisteredUsersNew`
- "How many edits happened, broken down by editor type?" → `getEditsAggregate`
- "How many edits did this page get?" → `getEditsPerPage`
- "Who were the top editors by edit count?" → `getEditorsTopByEdits`
- "Which pages changed the most, by bytes?" → `getEditedPagesTopByAbsoluteBytesDifference`
- "How many new pages were created?" → `getEditedPagesNew`
- "What is the net byte change across all projects?" → `getBytesDifferenceNetAggregate`
- "Check and render this TeX formula" → `checkMathFormula`, then `renderMathFormula`
- "Fetch a previously stored formula" → `getMathFormula`
- "Is the featured feed available for this wiki?" → `getFeedAvailability`
- "Translate this HTML from English to French" → `postTransformHtml` or `postTransformHtmlWithProvider`
- "What language pairs can this service translate?" → `getTransformLanguagePairs`
- "Which tools exist for the English–French pair?" → `getTransformPair`
- "Look up this word in a dictionary" → `getTransformWord` or `getTransformWordWithProvider`
- "What are the legacy pagecounts for this project?" → `getLegacyPagecountsAggregate`

## How to use it

1. SDK: the client lives in `src/client.ts`. `SDK_ENDPOINTS` lists every operation as a `(method, path, operationId)` entry, and `OrchidClient` has one typed method per entry. `createClient(options)` is a shortcut for `new OrchidClient(options)`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, named in snake_case after the operation id (`get_unique_devices`, `check_math_formula`, ...), each with a strict Zod input schema. `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `https://wikimedia.org/api/rest_v1`. Pass `baseUrl` to point the client elsewhere.
4. Authentication: public data needs none. If you have a bearer token, pass a `TokenSource` as `tokenSource` and the client sends `Authorization: Bearer ...`, refreshing once on a 401. The OpenAPI document declares a cookie scheme, `mediawiki_auth`, which this SDK does not implement.
5. Path parameters are camelCase in the SDK and in MCP tool input: `page-title` becomes `pageTitle`, `access-site` becomes `accessSite`, `from_lang` becomes `fromLang`.
6. Retries: 429, 502, 503 and 504 responses are retried (default 2 times), honouring `Retry-After`. Failures surface as `ApiError` (`status`, `body`) or `TimeoutError`.

## Operations (35)

Math and feed:

- `GET /feed/availability` (`getFeedAvailability`): Gets availability of featured feed content for the apps by wiki domain.
- `POST /media/math/check/{type}` (`checkMathFormula`): Check and normalize a TeX formula. Sends a form body with `q`.
- `GET /media/math/formula/{hash}` (`getMathFormula`): Get a previously-stored formula.
- `GET /media/math/render/{format}/{hash}` (`renderMathFormula`): Get rendered formula in the given format. Returns `status`, `contentType` and the raw `body`, not JSON.

Metrics:

- `GET /metrics/bytes-difference/absolute/aggregate/...` (`getBytesDifferenceAbsoluteAggregate`): Sum of absolute text bytes difference.
- `GET /metrics/bytes-difference/absolute/per-page/...` (`getBytesDifferenceAbsolutePerPage`): Sum of absolute text bytes difference per page.
- `GET /metrics/bytes-difference/net/aggregate/...` (`getBytesDifferenceNetAggregate`): Sum of net text bytes difference.
- `GET /metrics/bytes-difference/net/per-page/...` (`getBytesDifferenceNetPerPage`): Sum of net text bytes difference per page.
- `GET /metrics/edited-pages/aggregate/...` (`getEditedPagesAggregate`): Edited-pages counts for a project.
- `GET /metrics/edited-pages/new/...` (`getEditedPagesNew`): New pages counts for a project.
- `GET /metrics/edited-pages/top-by-absolute-bytes-difference/...` (`getEditedPagesTopByAbsoluteBytesDifference`): Top 100 edited-pages by absolute bytes-difference.
- `GET /metrics/edited-pages/top-by-edits/...` (`getEditedPagesTopByEdits`): Top 100 edited-pages by edits count.
- `GET /metrics/edited-pages/top-by-net-bytes-difference/...` (`getEditedPagesTopByNetBytesDifference`): Top 100 edited-pages by net bytes-difference.
- `GET /metrics/editors/aggregate/...` (`getEditorsAggregate`): Editors counts for a project.
- `GET /metrics/editors/top-by-absolute-bytes-difference/...` (`getEditorsTopByAbsoluteBytesDifference`): Top 100 editors by absolute bytes-difference.
- `GET /metrics/editors/top-by-edits/...` (`getEditorsTopByEdits`): Top 100 editors by edits count.
- `GET /metrics/editors/top-by-net-bytes-difference/...` (`getEditorsTopByNetBytesDifference`): Top 100 editors by net bytes-difference.
- `GET /metrics/edits/aggregate/...` (`getEditsAggregate`): Edits counts for a project.
- `GET /metrics/edits/per-page/...` (`getEditsPerPage`): Edit counts for a page in a project.
- `GET /metrics/legacy/pagecounts/aggregate/...` (`getLegacyPagecountsAggregate`): Timeseries of pagecounts.
- `GET /metrics/pageviews/aggregate/...` (`getPageviewsAggregate`): Pageview counts for a project.
- `GET /metrics/pageviews/per-article/...` (`getPageviewsPerArticle`): Pageview counts for a page.
- `GET /metrics/pageviews/top-by-country/...` (`getPageviewsTopByCountry`): Pageviews by country and access method.
- `GET /metrics/pageviews/top/...` (`getPageviewsTop`): The most viewed articles for a project.
- `GET /metrics/registered-users/new/...` (`getRegisteredUsersNew`): Newly registered users counts for a project.
- `GET /metrics/unique-devices/...` (`getUniqueDevices`): Unique devices count per project.

Transform:

- `POST /transform/html/from/{from_lang}/to/{to_lang}` (`postTransformHtml`): Machine-translate content. Sends a form body with `html`.
- `POST /transform/html/from/{from_lang}/to/{to_lang}/{provider}` (`postTransformHtmlWithProvider`): Machine-translate content with a provider (`Apertium`, `Yandex`, `Youdao`).
- `GET /transform/list/languagepairs/` (`getTransformLanguagePairs`): Lists the language pairs supported by the back-end.
- `GET /transform/list/pair/{from}/{to}/` (`getTransformPair`): Lists the tools available for a language pair.
- `GET /transform/list/tool/{tool}` (`getTransformTool`): Lists the tools and language pairs available for the given tool category.
- `GET /transform/list/tool/{tool}/{from}` (`getTransformToolFrom`): Same, narrowed to one source language.
- `GET /transform/list/tool/{tool}/{from}/{to}` (`getTransformToolFromTo`): Same, narrowed to one language pair.
- `GET /transform/word/from/{from_lang}/to/{to_lang}/{word}` (`getTransformWord`): Fetch the dictionary meaning of a word.
- `GET /transform/word/from/{from_lang}/to/{to_lang}/{word}/{provider}` (`getTransformWordWithProvider`): Same, with a dictionary provider (`JsonDict`, `Dictd`).

## Example

```ts
import { createClient } from "@orchid/apisguru-apis-wikimedia.org-1.0.0-swagger";

const client = createClient();
const top = await client.getPageviewsTop({
  project: "en.wikipedia",
  access: "all-access",
  year: "2024",
  month: "01",
  day: "15",
});
```

## Verify

Run `bun test` inside `packages/apisguru-apis-wikimedia.org-1.0.0-swagger/`.
