import type { Question } from "../src/client";

/** Collection payload returned by `GET /questions` in the mock transport. */
export const QUESTION_COLLECTION: readonly Question[] = [
  {
    question: "Favourite programming language?",
    published_at: "2015-08-05T08:40:51.620Z",
    choices: [
      { choice: "Swift", votes: 2048 },
      { choice: "Python", votes: 1024 },
      { choice: "Objective-C", votes: 512 },
      { choice: "Ruby", votes: 256 },
    ],
  },
];

/** Payload accepted by `POST /questions` when creating a poll. */
export const NEW_QUESTION_BODY = {
  question: "Favourite programming language?",
  choices: ["Swift", "Python", "Objective-C", "Ruby"],
} as const;
