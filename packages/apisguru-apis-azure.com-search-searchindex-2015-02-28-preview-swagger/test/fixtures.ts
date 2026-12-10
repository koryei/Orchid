import type { DocumentIndexResult, IndexingResult, SearchParametersPayload } from "../src/client";

export const BASE_URL = "https://azure.local";
export const API_VERSION = "2015-02-28-Preview";
export const SEARCH_KEY = "0123456789abcdef0123456789abcdef";
export const REQUEST_ID = "9f8e7d6c-5b4a-4321-8765-1029384756ab";
export const COUNT_PATH = "/docs/$count";

export const DOCUMENT_COUNT = 4242;

export const INDEXING_RESULTS: DocumentIndexResult = {
  value: [
    { key: "hotel-1", status: true, statusCode: 201, errorMessage: null },
    { key: "hotel-2", status: false, statusCode: 400, errorMessage: "Malformed document" },
  ],
};

export const FIRST_INDEXING_RESULT: IndexingResult = {
  key: "hotel-1",
  status: true,
  statusCode: 201,
  errorMessage: null,
};

export const SEARCH_PAYLOAD: SearchParametersPayload = {
  search: "wifi",
  count: true,
  facets: ["category"],
  filter: "rating gt 3",
  queryType: "full",
  searchMode: "all",
  top: 10,
  skip: 0,
};
