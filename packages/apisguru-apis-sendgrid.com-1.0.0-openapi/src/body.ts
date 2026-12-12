import { ApiError } from "./errors";

const isWhitespace = (code: number): boolean => code === 32 || code === 10 || code === 13 || code === 9;

function firstMeaningfulIndex(text: string): number {
  let start = 0;
  while (start < text.length && isWhitespace(text.charCodeAt(start))) {
    start += 1;
  }
  return start;
}

function parseJsonText(text: string, ok: boolean): unknown {
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Decode a response body. The `Content-Type` header is only read when the body
 * is neither empty nor obviously JSON, so JSON traffic never touches `Headers`.
 */
export function parseBody(text: string, response: Response): unknown {
  const start = firstMeaningfulIndex(text);
  if (start === text.length) {
    return undefined;
  }
  const first = text.charCodeAt(start);
  const ok = response.status >= 200 && response.status < 300;
  if (first === 123 || first === 91) {
    return parseJsonText(text, ok);
  }
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.includes("json")) {
    return text;
  }
  return parseJsonText(text, ok);
}
