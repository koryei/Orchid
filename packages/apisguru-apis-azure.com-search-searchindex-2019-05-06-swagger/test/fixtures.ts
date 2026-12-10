import type {
  AutocompleteResult,
  DocumentIndexResult,
  DocumentSearchResult,
  DocumentSuggestResult,
} from "../src/client";

export const BASE_URL = "https://myservice.search.windows.net/indexes('myindex')";
export const DOC_KEY = "1";

export const SEARCH_RESULT: DocumentSearchResult = {
  "@odata.count": 25,
  "@search.coverage": 80,
  "@search.facets": { category: [{ count: 1, value: "Economy" }] },
  value: [
    {
      "@search.score": 1.5,
      "@search.highlights": { title: ["<em>Nice</em> <em>Hotel</em>"] },
      docId: "1",
      title: "Nice Hotel",
      description: "Cheapest hotel in town",
    },
  ],
};

export const SUGGEST_RESULT: DocumentSuggestResult = {
  "@search.coverage": 80,
  value: [{ "@search.text": "Nice <em>Hotel</em>", docId: "1", title: "Nice Hotel" }],
};

export const AUTOCOMPLETE_RESULT: AutocompleteResult = {
  value: [
    { text: "medicaid", queryPlusText: "washington medicaid" },
    { text: "medicare", queryPlusText: "washington medicare" },
  ],
};

export const INDEX_RESULT: DocumentIndexResult = {
  value: [
    { key: "1", status: true, statusCode: 200 },
    { key: "2", status: false, statusCode: 404, errorMessage: "Document not found." },
  ],
};

export const COUNT_VALUE = 427;

export const DOCUMENT: Record<string, unknown> = {
  docId: "1",
  title: "Nice Hotel",
  description: "Cheapest hotel in town",
};
