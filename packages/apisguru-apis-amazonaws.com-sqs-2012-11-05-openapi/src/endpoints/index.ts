import type { Endpoint, HttpMethod } from "../types.js";
import { ACTION_TABLE } from "./actions.js";

export const API_VERSION = "2012-11-05";

export const QUEUE_PATH_PREFIX = "/{AccountNumber}/{QueueName}/#Action=";
export const ROOT_PATH_PREFIX = "/#Action=";

interface Combo {
  readonly letter: string;
  readonly method: HttpMethod;
  readonly prefix: string;
  readonly operationPrefix: string;
}

const COMBOS: readonly Combo[] = [
  { letter: "g", method: "GET", prefix: QUEUE_PATH_PREFIX, operationPrefix: "GET_" },
  { letter: "p", method: "POST", prefix: QUEUE_PATH_PREFIX, operationPrefix: "POST_" },
  { letter: "G", method: "GET", prefix: ROOT_PATH_PREFIX, operationPrefix: "GET_ROOT_" },
  { letter: "P", method: "POST", prefix: ROOT_PATH_PREFIX, operationPrefix: "POST_ROOT_" },
];

const buildEndpoint = (row: string): Endpoint[] => {
  const separator = row.indexOf(":");
  if (separator < 0) return [];
  const action = row.slice(0, separator);
  const mask = row.slice(separator + 1);
  const endpoints: Endpoint[] = [];
  for (const combo of COMBOS) {
    if (!mask.includes(combo.letter)) continue;
    endpoints.push({
      method: combo.method,
      path: `${combo.prefix}${action}`,
      operationId: `${combo.operationPrefix}${action}`,
    });
  }
  return endpoints;
};

export const ENDPOINTS: readonly Endpoint[] = ACTION_TABLE.flatMap(buildEndpoint);

export const pathParamNames = (path: string): string[] =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "").filter((name) => name.length > 0);

export const actionName = (path: string): string => {
  const marker = "#Action=";
  const index = path.indexOf(marker);
  return index < 0 ? "" : path.slice(index + marker.length);
};
