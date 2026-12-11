/**
 * Route-table sanity helper: every `(METHOD, path)` row must be unique and
 * every row must carry a non-empty operation id.
 */
import { METHODS, ROUTES } from "../src/routes.ts";

const seen = new Set<string>();
for (const [index, path, operationId] of ROUTES) {
  const method = METHODS[index];
  if (method === undefined) throw new Error(`unknown method index ${index} for ${path}`);
  if (operationId.length === 0) throw new Error(`missing operationId for ${method} ${path}`);
  const key = `${method} ${path}`;
  if (seen.has(key)) throw new Error(`duplicate route ${key}`);
  seen.add(key);
}
console.log(`${ROUTES.length} unique routes`);
