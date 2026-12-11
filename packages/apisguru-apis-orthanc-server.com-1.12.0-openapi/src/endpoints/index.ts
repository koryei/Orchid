import { part1 } from "./part1";
import { part2 } from "./part2";

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

const ROWS: readonly string[] = [...part1, ...part2];

export function pathParamsFor(path: string): string[] {
  const names: string[] = [];
  const matcher = /\{([^{}]+)\}/g;
  let match = matcher.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name) names.push(name);
    match = matcher.exec(path);
  }
  return names;
}

function capitalize(piece: string): string {
  return piece.charAt(0).toUpperCase() + piece.slice(1);
}

export function operationIdFor(method: string, path: string): string {
  const words: string[] = [method.toLowerCase()];
  for (const segment of path.split("/")) {
    if (!segment) continue;
    const cleaned = segment.replace(/[{}]/g, "");
    for (const piece of cleaned.split(/[^A-Za-z0-9]+/)) {
      if (piece) words.push(capitalize(piece));
    }
  }
  return words.join("");
}

function parseRow(row: string): Endpoint {
  const space = row.indexOf(" ");
  if (space <= 0) throw new Error(`Malformed endpoint row: ${row}`);
  const method = row.slice(0, space);
  const path = row.slice(space + 1);
  return { method, path, operationId: operationIdFor(method, path) };
}

export const ENDPOINTS: Endpoint[] = ROWS.map(parseRow);

export function findEndpoint(operationId: string): Endpoint | undefined {
  return ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}
