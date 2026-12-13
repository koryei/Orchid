---
name: apisguru-apis-googleapis-com-books-v1-openapi
description: Call the Google Books API (v1, 51 operations) from TypeScript or through MCP tools using the Orchid package apisguru-apis-googleapis.com-books-v1-openapi, whose SDK has no runtime dependencies. Use when a task mentions Google Books, book search, volumes, bookshelves, reading positions or annotations, or operations such as books.volumes.list, books.volumes.get, books.mylibrary.bookshelves.list or books.mylibrary.readingpositions.setPosition.
---

# Books API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs the Google Books API: searching books, reading volume details, or managing a signed-in user's library (bookshelves, annotations, reading positions, uploads, family sharing, promo offers).

Typical requests that should trigger it:

- "Search Google Books for Dune and list the results." (`books.volumes.list`)
- "Look up the details of this volume id." (`books.volumes.get`)
- "What books are related to this one?" (`books.volumes.associated.list`)
- "Show the books on my shelf." (`books.mylibrary.bookshelves.volumes.list`)
- "Add this volume to my 'Favorites' shelf." (`books.mylibrary.bookshelves.addVolume`)
- "Where did the user stop reading this book?" (`books.mylibrary.readingpositions.get`)
- "Save the user's reading position." (`books.mylibrary.readingpositions.setPosition`)
- "List or create my highlights and notes." (`books.mylibrary.annotations.list`, `books.mylibrary.annotations.insert`)
- "Summarize the annotations for these layers." (`books.mylibrary.annotations.summary`)
- "Which books did I upload?" (`books.volumes.useruploaded.list`)
- "Share this book with my family." (`books.familysharing.share`)
- "What are my recommendations?" (`books.volumes.recommended.list`, `books.personalizedstream.get`)
- "Show the promo offers and accept one." (`books.promooffer.get`, `books.promooffer.accept`)

Skip it when the task does not involve Google Books, or when a plain HTTP request to another API is enough.

## Setup

```ts
import { OrchidClient } from "@orchid/apisguru-apis-googleapis.com-books-v1-openapi";

const client = new OrchidClient({ apiKey: "google-books-api-key" });
```

- Base URL: `https://books.googleapis.com/`. Override it with `baseUrl` if needed.
- Authentication: OAuth 2.0 (`Oauth2`, `Oauth2c`) per the API document. Pass an `apiKey` (sent as the `key` query parameter) or an `accessToken` (sent as `Authorization: Bearer`).

## How to use it

1. SDK: `src/client.ts`. `SDK_ENDPOINTS` lists every operation as method, path and operation id, and `OPERATIONS` holds the same data plus each operation's parameters.
2. MCP: `src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `MCP_SERVER` is a ready server. Tool names are the operation ids in snake_case, for example `books.volumes.list` becomes `books_volumes_list`.
3. Call an operation: `await client.call("books.volumes.list", { query: { q: "dune" } })`.
4. Errors: `ValidationError` for bad arguments (raised before any request), `ApiError` for non-2xx responses (it carries `status` and `body`).

## Operations (51)

- `books.cloudloading.addBook` — `POST /books/v1/cloudloading/addBook`: Add a user-upload volume and trigger processing.
- `books.cloudloading.deleteBook` — `POST /books/v1/cloudloading/deleteBook`: Remove an uploaded book and its contents.
- `books.cloudloading.updateBook` — `POST /books/v1/cloudloading/updateBook`: Update a user-upload volume.
- `books.dictionary.listOfflineMetadata` — `GET /books/v1/dictionary/listOfflineMetadata`: List available offline dictionary metadata.
- `books.familysharing.getFamilyInfo` — `GET /books/v1/familysharing/getFamilyInfo`: Get family membership information for the user.
- `books.familysharing.share` — `POST /books/v1/familysharing/share`: Share content with the user's family.
- `books.familysharing.unshare` — `POST /books/v1/familysharing/unshare`: Revoke content already shared with the user's family.
- `books.myconfig.getUserSettings` — `GET /books/v1/myconfig/getUserSettings`: Get the current settings for the user.
- `books.myconfig.releaseDownloadAccess` — `POST /books/v1/myconfig/releaseDownloadAccess`: Release downloaded content access restrictions.
- `books.myconfig.requestAccess` — `POST /books/v1/myconfig/requestAccess`: Request concurrent and download access restrictions.
- `books.myconfig.syncVolumeLicenses` — `POST /books/v1/myconfig/syncVolumeLicenses`: Request downloaded content access for volumes on the My eBooks shelf.
- `books.myconfig.updateUserSettings` — `POST /books/v1/myconfig/updateUserSettings`: Set the settings for the user.
- `books.mylibrary.annotations.list` — `GET /books/v1/mylibrary/annotations`: List annotations, optionally filtered.
- `books.mylibrary.annotations.insert` — `POST /books/v1/mylibrary/annotations`: Insert a new annotation.
- `books.mylibrary.annotations.summary` — `POST /books/v1/mylibrary/annotations/summary`: Get the summary of the specified layers.
- `books.mylibrary.annotations.delete` — `DELETE /books/v1/mylibrary/annotations/{annotationId}`: Delete an annotation.
- `books.mylibrary.annotations.update` — `PUT /books/v1/mylibrary/annotations/{annotationId}`: Update an existing annotation.
- `books.mylibrary.bookshelves.list` — `GET /books/v1/mylibrary/bookshelves`: List the authenticated user's bookshelves.
- `books.mylibrary.bookshelves.get` — `GET /books/v1/mylibrary/bookshelves/{shelf}`: Get metadata for one of the user's bookshelves.
- `books.mylibrary.bookshelves.addVolume` — `POST /books/v1/mylibrary/bookshelves/{shelf}/addVolume`: Add a volume to a bookshelf.
- `books.mylibrary.bookshelves.clearVolumes` — `POST /books/v1/mylibrary/bookshelves/{shelf}/clearVolumes`: Clear all volumes from a bookshelf.
- `books.mylibrary.bookshelves.moveVolume` — `POST /books/v1/mylibrary/bookshelves/{shelf}/moveVolume`: Move a volume within a bookshelf.
- `books.mylibrary.bookshelves.removeVolume` — `POST /books/v1/mylibrary/bookshelves/{shelf}/removeVolume`: Remove a volume from a bookshelf.
- `books.mylibrary.bookshelves.volumes.list` — `GET /books/v1/mylibrary/bookshelves/{shelf}/volumes`: Get volume information for volumes on a bookshelf.
- `books.mylibrary.readingpositions.get` — `GET /books/v1/mylibrary/readingpositions/{volumeId}`: Get the user's reading position for a volume.
- `books.mylibrary.readingpositions.setPosition` — `POST /books/v1/mylibrary/readingpositions/{volumeId}/setPosition`: Set the user's reading position for a volume.
- `books.notification.get` — `GET /books/v1/notification/get`: Get notification details for a notification id.
- `books.onboarding.listCategories` — `GET /books/v1/onboarding/listCategories`: List categories for the onboarding experience.
- `books.onboarding.listCategoryVolumes` — `GET /books/v1/onboarding/listCategoryVolumes`: List available volumes under categories for onboarding.
- `books.personalizedstream.get` — `GET /books/v1/personalizedstream/get`: Return a stream of personalized book clusters.
- `books.promooffer.accept` — `POST /books/v1/promooffer/accept`: Accept the promo offer.
- `books.promooffer.dismiss` — `POST /books/v1/promooffer/dismiss`: Mark the promo offer as dismissed.
- `books.promooffer.get` — `GET /books/v1/promooffer/get`: List promo offers available to the user.
- `books.series.get` — `GET /books/v1/series/get`: Return series metadata for the given series ids.
- `books.series.membership.get` — `GET /books/v1/series/membership/get`: Return series membership data for a series id.
- `books.bookshelves.list` — `GET /books/v1/users/{userId}/bookshelves`: List public bookshelves for the specified user.
- `books.bookshelves.get` — `GET /books/v1/users/{userId}/bookshelves/{shelf}`: Get metadata for a specific bookshelf of the specified user.
- `books.bookshelves.volumes.list` — `GET /books/v1/users/{userId}/bookshelves/{shelf}/volumes`: Retrieve volumes in a specific bookshelf of the specified user.
- `books.volumes.list` — `GET /books/v1/volumes`: Perform a book search.
- `books.volumes.mybooks.list` — `GET /books/v1/volumes/mybooks`: Return a list of books in My Library.
- `books.volumes.recommended.list` — `GET /books/v1/volumes/recommended`: Return a list of recommended books for the current user.
- `books.volumes.recommended.rate` — `POST /books/v1/volumes/recommended/rate`: Rate a recommended book for the current user.
- `books.volumes.useruploaded.list` — `GET /books/v1/volumes/useruploaded`: Return a list of books uploaded by the current user.
- `books.volumes.get` — `GET /books/v1/volumes/{volumeId}`: Get volume information for a single volume.
- `books.volumes.associated.list` — `GET /books/v1/volumes/{volumeId}/associated`: Return a list of associated books.
- `books.layers.volumeAnnotations.list` — `GET /books/v1/volumes/{volumeId}/layers/{layerId}`: Get the volume annotations for a volume and layer.
- `books.layers.volumeAnnotations.get` — `GET /books/v1/volumes/{volumeId}/layers/{layerId}/annotations/{annotationId}`: Get one volume annotation.
- `books.layers.annotationData.list` — `GET /books/v1/volumes/{volumeId}/layers/{layerId}/data`: Get the annotation data for a volume and layer.
- `books.layers.annotationData.get` — `GET /books/v1/volumes/{volumeId}/layers/{layerId}/data/{annotationDataId}`: Get one annotation data entry.
- `books.layers.list` — `GET /books/v1/volumes/{volumeId}/layersummary`: List the layer summaries for a volume.
- `books.layers.get` — `GET /books/v1/volumes/{volumeId}/layersummary/{summaryId}`: Get the layer summary for a volume.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-books-v1-openapi/`.
