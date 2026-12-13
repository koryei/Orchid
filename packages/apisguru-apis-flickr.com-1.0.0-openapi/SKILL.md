---
name: apisguru-apis-flickr-com-1-0-0-openapi
description: Call the Flickr API Schema API (version 1.0.0, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-flickr.com-1.0.0-openapi. Use when a task mentions Flickr API Schema or operations such as getAccessToken, getRequestToken, getFavoritesContextByID.
---

# Flickr API Schema

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Flickr API Schema API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-flickr.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-flickr.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.flickr.com/services`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25)

- `getAccessToken` — `GET /oauth/access_token`: Returns an access token
- `getRequestToken` — `GET /oauth/request_token`: Returns an oauth token and oauth token secret
- `getFavoritesContextByID` — `GET /rest?method=flickr.favorites.getContext`: Returns next and previous favorites for a photo in a user's favorites
- `getFavoritesByPersonID` — `GET /rest?method=flickr.favorites.getList`: Returns a list of the user's favorite photos.
- `getGalleryPhotosByID` — `GET /rest?method=flickr.galleries.getPhotos`: Returns a list of photos in a gallery.
- `getGroupTopicRepliesByID` — `GET /rest?method=flickr.groups.discuss.replies.getInfo`: Get information on a group topic reply
- `getGroupTopicByID` — `GET /rest?method=flickr.groups.discuss.topics.getInfo`: Get information about a group discussion topic
- `getGroupDiscussionsByID` — `GET /rest?method=flickr.groups.discuss.topics.getList`: Get a list of discussion topics in a group.
- `getGroupByID` — `GET /rest?method=flickr.groups.getInfo`: Get information about a group
- `GET /rest?method=flickr.groups.pools.getContext`: Returns next and previous photos for a photo in a group pool
- `getGroupPhotosByID` — `GET /rest?method=flickr.groups.pools.getPhotos`: Returns a list of pool photos for a given group
- `getPersonByID` — `GET /rest?method=flickr.people.getInfo`: Returns a person
- `getMediaByPersonID` — `GET /rest?method=flickr.people.getPhotos`: Return photos from the given user's photostream
- `getPhotolistContextByID` — `GET /rest?method=flickr.photolist.getContext`: Returns next and previous photos in a photo list
- `getPhotostreamContextByID` — `GET /rest?method=flickr.photos.getContext`: Returns next and previous photos for a photo in a photostream
- `getPhotoExifByID` — `GET /rest?method=flickr.photos.getExif`: Retrieves a list of EXIF/TIFF/GPS tags for a given photo.
- `getPhotoByID` — `GET /rest?method=flickr.photos.getInfo`: Returns a photo
- `getPhotoSizesByID` — `GET /rest?method=flickr.photos.getSizes`: Returns photo sizes
- `getLicenseByID` — `GET /rest?method=flickr.photos.licenses.getInfo`: Fetches a list of available photo licenses for Flickr
- `getMediaBySearch` — `GET /rest?method=flickr.photos.search`: Return a list of photos matching some criteria.
- `getAlbumContextByID` — `GET /rest?method=flickr.photosets.getContext`: Returns next and previous photos for a photo in a set
- `getAlbumsByPersonID` — `GET /rest?method=flickr.photosets.getList`: Returns the albums belonging to the specified user
- `getAlbumByID` — `GET /rest?method=flickr.photosets.getPhotos`: Returns a list of photos in an album.
- `echo` — `GET /rest?method=flickr.test.echo`: Echos the input parameters back in the response
- `uploadPhoto` — `POST /upload`: Uploads a new photo to Flickr

## Verify

Run `bun test` inside `packages/apisguru-apis-flickr.com-1.0.0-openapi/`.
