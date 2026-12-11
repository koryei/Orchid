import type { EndpointPart } from "./types.js";
import { ENDPOINT_PARTS } from "./parts.js";

/** One OpenAPI operation exposed by the SDK and the MCP server. */
export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

const METHOD_LETTERS: Record<string, string> = {
  G: "GET",
  P: "POST",
  U: "PUT",
  C: "PATCH",
  D: "DELETE",
  H: "HEAD",
  O: "OPTIONS",
};

function unescapeValue(value: string): string {
  return value.replace(/%(25|2C|3B)/g, (_match, code: string) => (code === "25" ? "%" : code === "2C" ? "," : ";"));
}

function decodePart(part: EndpointPart): Endpoint[] {
  const segments = part.segments.split(",").map(unescapeValue);
  const words = part.words.split(",").map(unescapeValue);
  const endpoints: Endpoint[] = [];
  let pathSegmentIds: number[] = [];
  let operationWords: string[] = [];
  for (const line of part.rows.split("\n")) {
    if (!line) continue;
    const fields = line.split(";");
    const sharedSegments = Number(fields[0] ?? 0);
    const newSegments = (fields[1] ?? "").split(",").filter(Boolean).map(Number);
    const sharedWords = Number(fields[3] ?? 0);
    const newWords = (fields[4] ?? "").split(",").filter(Boolean).map(Number);
    pathSegmentIds = [...pathSegmentIds.slice(0, sharedSegments), ...newSegments];
    operationWords = [...operationWords.slice(0, sharedWords), ...newWords.map((id) => words[id] ?? "")];
    const method = METHOD_LETTERS[fields[2] ?? ""];
    if (method === undefined) continue;
    endpoints.push({
      method,
      path: `/${pathSegmentIds.map((id) => segments[id] ?? "").join("/")}`,
      operationId: operationWords.join(""),
    });
  }
  return endpoints;
}

/** Every OpenAPI operation of the Loket.nl API v2, in specification order. */
export const ENDPOINTS: Endpoint[] = ENDPOINT_PARTS.flatMap(decodePart);

/** Names of the `{placeholders}` used in a path template, in order of appearance. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}
