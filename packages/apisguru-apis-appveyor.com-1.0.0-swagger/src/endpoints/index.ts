import { PART_1_ROWS } from "./part-1";
import { PART_2_ROWS } from "./part-2";
import type { EndpointDescriptor } from "./types";

export type { EndpointDescriptor, HttpMethod } from "./types";

export const ENDPOINTS: readonly EndpointDescriptor[] = [...PART_1_ROWS, ...PART_2_ROWS];

export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
    match = pattern.exec(path);
  }
  return names;
}

export function operationIdFor(method: string, path: string): string {
  const found = ENDPOINTS.find((row) => row.method === method.toUpperCase() && row.path === path);
  return found ? found.operationId : `${method.toLowerCase()}_${path}`;
}
