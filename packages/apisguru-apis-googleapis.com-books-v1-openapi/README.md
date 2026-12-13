# Books API

<!-- orchid-docs: polished -->

A TypeScript client and an MCP server for the Google Books API (v1), generated from the API's OpenAPI document. Together they cover all 51 operations of the API.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-googleapis.com-books-v1-openapi` |
| **API version** | v1 |
| **Operations** | 51 |
| **Base URL** | `https://books.googleapis.com/` |
| **Authentication** | OAuth 2.0 (`Oauth2`, `Oauth2c`) |

## What is in this package

- `src/client.ts` is the SDK (software development kit, a typed client library). It has no runtime dependencies: it uses only web standards, `fetch`, `URL`, `Headers` and `AbortController`. It exports `OrchidClient`, `createClient`, `OPERATIONS` and `SDK_ENDPOINTS`.
- `src/mcp.ts` is an MCP server. MCP (Model Context Protocol) is a standard way for AI assistants to call tools. It exports `MCP_TOOLS` (one tool per operation) and `MCP_SERVER`. Each tool has a strict input schema written with Zod, a small schema library; Zod is the package's only dependency and is used only here.
- `src/index.ts` re-exports the SDK and the MCP server.
- `test/sdk.test.ts` holds the tests. They run the SDK and the MCP tools against a mock HTTP server, so no network or API key is needed.

## Quick start

```ts
import { OrchidClient } from "@orchid/apisguru-apis-googleapis.com-books-v1-openapi";

const apiKey = "google-books-api-key";
const client = new OrchidClient({ apiKey });

// Search the catalogue: GET /books/v1/volumes
const search = await client.call("books.volumes.list", {
  query: { q: "dune", maxResults: 5 },
});

// Read one volume: GET /books/v1/volumes/{volumeId}
const volume = await client.call("books.volumes.get", {
  pathParams: { volumeId: "abc123" }, // any volume id
  query: { projection: "FULL" },
});

console.log(search, volume);
```

`apiKey` is sent as the `key` query parameter. If you have an OAuth 2.0 token instead, pass it as `accessToken` and it is sent as an `Authorization: Bearer` header.

## How a call works

Call `client.call(operationId, args)`. `operationId` is one of the keys of `OPERATIONS`, such as `books.volumes.list`. `args` can hold:

- `pathParams`: values for the `{placeholders}` in the path, URL-encoded for you.
- `query`: query-string values. An array is appended once per element; empty values are skipped.
- `body`: the JSON request body for operations that accept one.
- `signal`: an `AbortSignal` to cancel the request.

The client checks the arguments against the operation before sending anything: a missing required parameter, an unknown parameter or a missing body raises `ValidationError`. A non-2xx response raises `ApiError`, which carries `status` and `body`. Requests time out after 15 seconds and are retried up to 2 times on 429, 502, 503, 504 and network errors. All of these defaults can be changed through `ClientOptions`. `createClient(options)` is shorthand for `new OrchidClient(options)`.

## Operations (51)

| Method | Path | Operation | What it does |
|---|---|---|---|
| `POST` | `/books/v1/cloudloading/addBook` | `books.cloudloading.addBook` | Add a user-upload volume and trigger processing. |
| `POST` | `/books/v1/cloudloading/deleteBook` | `books.cloudloading.deleteBook` | Remove an uploaded book and its contents. |
| `POST` | `/books/v1/cloudloading/updateBook` | `books.cloudloading.updateBook` | Update a user-upload volume. |
| `GET` | `/books/v1/dictionary/listOfflineMetadata` | `books.dictionary.listOfflineMetadata` | List available offline dictionary metadata. |
| `GET` | `/books/v1/familysharing/getFamilyInfo` | `books.familysharing.getFamilyInfo` | Get family membership information for the user. |
| `POST` | `/books/v1/familysharing/share` | `books.familysharing.share` | Share content with the user's family. |
| `POST` | `/books/v1/familysharing/unshare` | `books.familysharing.unshare` | Revoke content already shared with the user's family. |
| `GET` | `/books/v1/myconfig/getUserSettings` | `books.myconfig.getUserSettings` | Get the current settings for the user. |
| `POST` | `/books/v1/myconfig/releaseDownloadAccess` | `books.myconfig.releaseDownloadAccess` | Release downloaded content access restrictions. |
| `POST` | `/books/v1/myconfig/requestAccess` | `books.myconfig.requestAccess` | Request concurrent and download access restrictions. |
| `POST` | `/books/v1/myconfig/syncVolumeLicenses` | `books.myconfig.syncVolumeLicenses` | Request downloaded content access for volumes on the My eBooks shelf. |
| `POST` | `/books/v1/myconfig/updateUserSettings` | `books.myconfig.updateUserSettings` | Set the settings for the user. |
| `GET` | `/books/v1/mylibrary/annotations` | `books.mylibrary.annotations.list` | List annotations, optionally filtered. |
| `POST` | `/books/v1/mylibrary/annotations` | `books.mylibrary.annotations.insert` | Insert a new annotation. |
| `POST` | `/books/v1/mylibrary/annotations/summary` | `books.mylibrary.annotations.summary` | Get the summary of the specified layers. |
| `DELETE` | `/books/v1/mylibrary/annotations/{annotationId}` | `books.mylibrary.annotations.delete` | Delete an annotation. |
| `PUT` | `/books/v1/mylibrary/annotations/{annotationId}` | `books.mylibrary.annotations.update` | Update an existing annotation. |
| `GET` | `/books/v1/mylibrary/bookshelves` | `books.mylibrary.bookshelves.list` | List the authenticated user's bookshelves. |
| `GET` | `/books/v1/mylibrary/bookshelves/{shelf}` | `books.mylibrary.bookshelves.get` | Get metadata for one of the user's bookshelves. |
| `POST` | `/books/v1/mylibrary/bookshelves/{shelf}/addVolume` | `books.mylibrary.bookshelves.addVolume` | Add a volume to a bookshelf. |
| `POST` | `/books/v1/mylibrary/bookshelves/{shelf}/clearVolumes` | `books.mylibrary.bookshelves.clearVolumes` | Clear all volumes from a bookshelf. |
| `POST` | `/books/v1/mylibrary/bookshelves/{shelf}/moveVolume` | `books.mylibrary.bookshelves.moveVolume` | Move a volume within a bookshelf. |
| `POST` | `/books/v1/mylibrary/bookshelves/{shelf}/removeVolume` | `books.mylibrary.bookshelves.removeVolume` | Remove a volume from a bookshelf. |
| `GET` | `/books/v1/mylibrary/bookshelves/{shelf}/volumes` | `books.mylibrary.bookshelves.volumes.list` | Get volume information for volumes on a bookshelf. |
| `GET` | `/books/v1/mylibrary/readingpositions/{volumeId}` | `books.mylibrary.readingpositions.get` | Get the user's reading position for a volume. |
| `POST` | `/books/v1/mylibrary/readingpositions/{volumeId}/setPosition` | `books.mylibrary.readingpositions.setPosition` | Set the user's reading position for a volume. |
| `GET` | `/books/v1/notification/get` | `books.notification.get` | Get notification details for a notification id. |
| `GET` | `/books/v1/onboarding/listCategories` | `books.onboarding.listCategories` | List categories for the onboarding experience. |
| `GET` | `/books/v1/onboarding/listCategoryVolumes` | `books.onboarding.listCategoryVolumes` | List available volumes under categories for onboarding. |
| `GET` | `/books/v1/personalizedstream/get` | `books.personalizedstream.get` | Return a stream of personalized book clusters. |
| `POST` | `/books/v1/promooffer/accept` | `books.promooffer.accept` | Accept the promo offer. |
| `POST` | `/books/v1/promooffer/dismiss` | `books.promooffer.dismiss` | Mark the promo offer as dismissed. |
| `GET` | `/books/v1/promooffer/get` | `books.promooffer.get` | List promo offers available to the user. |
| `GET` | `/books/v1/series/get` | `books.series.get` | Return series metadata for the given series ids. |
| `GET` | `/books/v1/series/membership/get` | `books.series.membership.get` | Return series membership data for a series id. |
| `GET` | `/books/v1/users/{userId}/bookshelves` | `books.bookshelves.list` | List public bookshelves for the specified user. |
| `GET` | `/books/v1/users/{userId}/bookshelves/{shelf}` | `books.bookshelves.get` | Get metadata for a specific bookshelf of the specified user. |
| `GET` | `/books/v1/users/{userId}/bookshelves/{shelf}/volumes` | `books.bookshelves.volumes.list` | Retrieve volumes in a specific bookshelf of the specified user. |
| `GET` | `/books/v1/volumes` | `books.volumes.list` | Perform a book search. |
| `GET` | `/books/v1/volumes/mybooks` | `books.volumes.mybooks.list` | Return a list of books in My Library. |
| `GET` | `/books/v1/volumes/recommended` | `books.volumes.recommended.list` | Return a list of recommended books for the current user. |
| `POST` | `/books/v1/volumes/recommended/rate` | `books.volumes.recommended.rate` | Rate a recommended book for the current user. |
| `GET` | `/books/v1/volumes/useruploaded` | `books.volumes.useruploaded.list` | Return a list of books uploaded by the current user. |
| `GET` | `/books/v1/volumes/{volumeId}` | `books.volumes.get` | Get volume information for a single volume. |
| `GET` | `/books/v1/volumes/{volumeId}/associated` | `books.volumes.associated.list` | Return a list of associated books. |
| `GET` | `/books/v1/volumes/{volumeId}/layers/{layerId}` | `books.layers.volumeAnnotations.list` | Get the volume annotations for a volume and layer. |
| `GET` | `/books/v1/volumes/{volumeId}/layers/{layerId}/annotations/{annotationId}` | `books.layers.volumeAnnotations.get` | Get one volume annotation. |
| `GET` | `/books/v1/volumes/{volumeId}/layers/{layerId}/data` | `books.layers.annotationData.list` | Get the annotation data for a volume and layer. |
| `GET` | `/books/v1/volumes/{volumeId}/layers/{layerId}/data/{annotationDataId}` | `books.layers.annotationData.get` | Get one annotation data entry. |
| `GET` | `/books/v1/volumes/{volumeId}/layersummary` | `books.layers.list` | List the layer summaries for a volume. |
| `GET` | `/books/v1/volumes/{volumeId}/layersummary/{summaryId}` | `books.layers.get` | Get the layer summary for a volume. |

The same list is available at runtime as `SDK_ENDPOINTS` (method, path and operation id) and as the keys of `OPERATIONS`.

## Tests

From this folder, run `bun test` for the test suite and `bun run typecheck` for the strict TypeScript check.

See also: [`SKILL.md`](SKILL.md), a short guide for AI assistants, and the [package catalog](../../CATALOG.md).
