import type { EndpointRow } from "./types";

export const PART_2: readonly EndpointRow[] = [
  ["GET", "/users/{id}/tags/{tags}/top-questions", "getUsersIdTagsTagsTopQuestions"],
  ["GET", "/users/{id}/top-answer-tags", "getUsersIdTopAnswerTags"],
  ["GET", "/users/{id}/top-question-tags", "getUsersIdTopQuestionTags"],
  ["GET", "/users/{id}/write-permissions", "getUsersIdWritePermissions"],
];
