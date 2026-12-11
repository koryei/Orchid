import { PART_1, type EndpointRow } from "./part-1";
import { PART_2 } from "./part-2";

export type { EndpointRow };

export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** Path template without the AWS "#query" suffix. */
export function pathTemplate(path: string): string {
  const index = path.indexOf("#");
  return index < 0 ? path : path.slice(0, index);
}

/** Query parameter names encoded in the AWS "#a&b" path suffix. */
export function impliedQueryNames(path: string): string[] {
  const index = path.indexOf("#");
  if (index < 0) return [];
  return path
    .slice(index + 1)
    .split("&")
    .map((name) => name.trim())
    .filter(Boolean);
}

/** Path parameter names found in the "{name}" placeholders of a path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate(path).matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}
