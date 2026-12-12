/** Settings resources exposed as GET/update/DELETE triplets, in API order. */
import { z } from "zod";
import { API_PATHS } from "./client";
import {
  distinctAttributeSchema,
  jsonBodySchema,
  stringArraySchema,
  synonymsSchema,
} from "./mcp-schemas";

/** One settings resource of the API. */
export interface SettingRow {
  readonly key: string;
  readonly label: string;
  readonly path: string;
  readonly get: string;
  readonly update: string;
  readonly reset: string;
  readonly method: string;
  readonly schema: z.ZodTypeAny;
  /** Field of the parsed input forwarded as the request body. */
  readonly field: "body" | "value";
}

const JSON_BODY = jsonBodySchema;
const STRING_ARRAY = stringArraySchema;

/** Every GET/update/DELETE settings resource of the API, in document order. */
export const SETTINGS: readonly SettingRow[] = [
  { key: "displayed_attributes", label: "displayed attributes", path: API_PATHS.settingsDisplayed, get: "getDisplayedAttributes", update: "updateDisplayedAttributes", reset: "resetDisplayedAttributes", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "distinct_attribute", label: "distinct attribute", path: API_PATHS.settingsDistinct, get: "getDistinctAttribute", update: "updateDistinctAttribute", reset: "resetDistinctAttribute", method: "PUT", schema: distinctAttributeSchema, field: "value" },
  { key: "faceting", label: "faceting settings", path: API_PATHS.settingsFaceting, get: "getFaceting", update: "updateFaceting", reset: "resetFaceting", method: "PATCH", schema: JSON_BODY, field: "body" },
  { key: "filterable_attributes", label: "filterable attributes", path: API_PATHS.settingsFilterable, get: "getFilterableAttributes", update: "updateFilterableAttributes", reset: "resetFilterableAttributes", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "pagination", label: "pagination settings", path: API_PATHS.settingsPagination, get: "getPagination", update: "updatePagination", reset: "resetPagination", method: "PATCH", schema: JSON_BODY, field: "body" },
  { key: "ranking_rules", label: "ranking rules", path: API_PATHS.settingsRanking, get: "getRankingRules", update: "updateRankingRules", reset: "resetRankingRules", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "searchable_attributes", label: "searchable attributes", path: API_PATHS.settingsSearchable, get: "getSearchableAttributes", update: "updateSearchableAttributes", reset: "resetSearchableAttributes", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "sortable_attributes", label: "sortable attributes", path: API_PATHS.settingsSortable, get: "getSortableAttributes", update: "updateSortableAttributes", reset: "resetSortableAttributes", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "stop_words", label: "stop-words", path: API_PATHS.settingsStopWords, get: "getStopWords", update: "updateStopWords", reset: "resetStopWords", method: "PUT", schema: STRING_ARRAY, field: "body" },
  { key: "synonyms", label: "synonyms", path: API_PATHS.settingsSynonyms, get: "getSynonyms", update: "updateSynonyms", reset: "resetSynonyms", method: "PUT", schema: synonymsSchema, field: "body" },
  { key: "typo_tolerance", label: "typo tolerance", path: API_PATHS.settingsTypo, get: "getTypoTolerance", update: "updateTypoTolerance", reset: "resetTypoTolerance", method: "PATCH", schema: JSON_BODY, field: "body" },
];
