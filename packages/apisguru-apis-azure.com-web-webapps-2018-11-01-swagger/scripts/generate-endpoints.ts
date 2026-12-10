/**
 * Generates `src/endpoints.generated.ts` from the OpenAPI document for this
 * package. The generated table is committed so the SDK and MCP server stay
 * zero-config at runtime; this script documents exactly how it was derived.
 *
 * Usage: bun scripts/generate-endpoints.ts [path/to/spec.json]
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

interface Parameter {
  readonly in?: string;
  readonly name?: string;
  readonly $ref?: string;
}

interface Operation {
  readonly operationId?: string;
  readonly parameters?: readonly Parameter[];
  readonly requestBody?: unknown;
}

interface Doc {
  readonly paths?: Record<string, Record<string, Operation>>;
  readonly components?: { readonly parameters?: Record<string, Parameter> };
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

const SITE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}";
const SLOT = `${SITE}/slots/{slot}`;

function resolveParam(param: Parameter, doc: Doc): Parameter {
  if (!param.$ref) {
    return param;
  }
  const key = param.$ref.replace("#/components/parameters/", "");
  return doc.components?.parameters?.[key] ?? param;
}

function quote(value: string): string {
  return JSON.stringify(value);
}

/** Path expression using the shared SITE/SLOT prefixes to keep the table small. */
function pathExpr(endpointPath: string): string {
  if (endpointPath === SITE) {
    return "SITE";
  }
  if (endpointPath === SLOT) {
    return "SLOT";
  }
  if (endpointPath.startsWith(`${SLOT}/`)) {
    return `SLOT + ${quote(endpointPath.slice(SLOT.length))}`;
  }
  if (endpointPath.startsWith(`${SITE}/`)) {
    return `SITE + ${quote(endpointPath.slice(SITE.length))}`;
  }
  return quote(endpointPath);
}

export function generate(specPath?: string): string {
  const resolved =
    specPath ??
    path.join(
      import.meta.dir,
      "..",
      "..",
      "..",
      "specs",
      "valid",
      "apisguru-apis-azure.com-web-webapps-2018-11-01-swagger.json"
    );
  const doc = JSON.parse(readFileSync(resolved, "utf8")) as Doc;
  const rows: string[] = [];
  for (const [endpointPath, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const operation = operations[method];
      if (!operation || typeof operation !== "object") {
        continue;
      }
      const operationId = operation.operationId ?? `${method}_${endpointPath}`;
      const queryNames = (operation.parameters ?? [])
        .map((param) => resolveParam(param, doc))
        .filter((param) => param.in === "query" && param.name && param.name !== "api-version")
        .map((param) => param.name as string);
      const hasBody = operation.requestBody !== undefined;
      rows.push(
        `  [${quote(method.toUpperCase())}, ${pathExpr(endpointPath)}, ${quote(operationId)}, ${quote(
          queryNames.join(",")
        )}, ${hasBody ? "true" : "false"}],`
      );
    }
  }

  const source = `/**
 * Generated endpoint inventory for the WebApps API (2018-11-01).
 * Derived from specs/valid/apisguru-apis-azure.com-web-webapps-2018-11-01-swagger.json
 * via scripts/generate-endpoints.ts. Do not edit by hand.
 *
 * Tuple layout: [method, path, operationId, comma-joined query params, has request body]
 */

/** Shared path prefix of every app-scoped operation. */
export const SITE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}";

/** Shared path prefix of every deployment-slot-scoped operation. */
export const SLOT = \`\${SITE}/slots/{slot}\`;

/** One OpenAPI operation as a compact tuple. */
export type Endpoint = readonly [
  method: string,
  path: string,
  operationId: string,
  query: string,
  hasBody: boolean,
];

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS = [
${rows.join("\n")}
] as const;
`;

  const outPath = path.join(import.meta.dir, "..", "src", "endpoints.generated.ts");
  writeFileSync(outPath, source);
  return outPath;
}

if (import.meta.main) {
  console.log(generate(process.argv[2]));
}
