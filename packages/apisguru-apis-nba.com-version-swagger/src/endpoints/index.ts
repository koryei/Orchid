import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { Method, Row } from "./types";

export type { Method, Row };

export const ENDPOINT_ROWS: Row[] = [...PART_1, ...PART_2, ...PART_3];

function toCamel(value: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9]+/g, " ").trim();
  const words = cleaned.split(" ");
  return words
    .map((word, index) => {
      if (word.length === 0) return "";
      if (index === 0) {
        return word.charAt(0).toLowerCase() + word.slice(1);
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join("");
}

export function operationIdFor(method: Method, path: string): string {
  const name = toCamel(path);
  const base = name.length > 0 ? name : "root";
  return `${method.toLowerCase()}${base.charAt(0).toUpperCase()}${base.slice(1)}`;
}

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

export function findRow(method: Method, path: string): Row | undefined {
  return ENDPOINT_ROWS.find((row) => row[0] === method && row[1] === path);
}
