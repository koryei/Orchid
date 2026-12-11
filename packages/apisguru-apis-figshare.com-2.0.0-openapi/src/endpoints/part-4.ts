import type { EndpointRow } from "./types.ts";

// Public categories, collections, files, institutions, item types, licenses and projects.
export const PART_4: readonly EndpointRow[] = [
  ["GET", "/categories", "categories_list"],
  ["GET", "/collections", "collections_list"],
  ["POST", "/collections/search", "collections_search"],
  ["GET", "/collections/{collection_id}", "collection_details"],
  ["GET", "/collections/{collection_id}/articles", "collection_articles"],
  ["GET", "/collections/{collection_id}/versions", "collection_versions"],
  ["GET", "/collections/{collection_id}/versions/{version_id}", "collection_version_details"],
  ["GET", "/file/download/{file_id}", "file_download"],
  ["POST", "/institution/hrfeed/upload", "institution_hrfeed_upload"],
  ["GET", "/institutions/{institution_string_id}/articles/filter-by", "institution_articles"],
  ["GET", "/item_types", "item_types_list"],
  ["GET", "/licenses", "licenses_list"],
  ["GET", "/projects", "projects_list"],
  ["POST", "/projects/search", "projects_search"],
  ["GET", "/projects/{project_id}", "project_details"],
  ["GET", "/projects/{project_id}/articles", "project_articles"],
];
