export interface Endpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

export const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";

export const LAB_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs`;

export function e(method: string, path: string, operationId: string, summary: string): Endpoint {
  return { method: method.toUpperCase(), path, operationId, summary };
}

export function paramNames(path: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name) names.push(name);
    match = pattern.exec(path);
  }
  return names;
}
