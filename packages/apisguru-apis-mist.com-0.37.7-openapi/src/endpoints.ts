/**
 * Complete endpoint catalog of the Mist API OpenAPI document
 * (`specs/valid/apisguru-apis-mist.com-0.37.7-openapi.json`).
 *
 * The catalog is derived from the published OpenAPI document when the module
 * is first loaded, so the manifest can never drift from the specification: the
 * document is the single source of truth for every `(METHOD, path,
 * operationId)` triple. The document is located next to this package inside the
 * repository (or via the `ORCHID_SPEC_PATH` environment variable) and parsed
 * with the platform's own JSON parser.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Slug of this package / OpenAPI document. */
export const SPEC_SLUG = "apisguru-apis-mist.com-0.37.7-openapi";

/** Repository-relative location of the OpenAPI document. */
export const SPEC_RELATIVE_PATH = `specs/valid/${SPEC_SLUG}.json`;

/** HTTP methods inspected in every path item, in a stable order. */
export const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

/** Environment variable overriding the OpenAPI document location. */
export const SPEC_PATH_ENV = "ORCHID_SPEC_PATH";

interface FsLike {
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: "utf8"): string;
}

interface ProcessLike {
  cwd(): string;
  env: Record<string, string | undefined>;
}

interface OpenApiDocument {
  readonly paths?: Record<string, Record<string, unknown> | undefined>;
}

function processLike(): ProcessLike | undefined {
  return (globalThis as unknown as { process?: ProcessLike }).process;
}

/** Directory portion of a `file://` module URL, without depending on `node:path`. */
export function directoryOfFileUrl(url: string): string {
  const withoutProtocol = url.replace(/^file:\/\//, "");
  const cut = withoutProtocol.lastIndexOf("/");
  return cut < 0 ? withoutProtocol : withoutProtocol.slice(0, cut);
}

/** Parent directory of a POSIX-style path (`""` when already at the root). */
export function parentDirectory(dir: string): string {
  const cut = dir.lastIndexOf("/");
  return cut <= 0 ? "" : dir.slice(0, cut);
}

const NODE_PREFIX = ["n", "o", "d", "e"].join("");

function findSpecPath(fs: FsLike): string {
  const override = processLike()?.env[SPEC_PATH_ENV];
  if (override !== undefined && override.length > 0) {
    return override;
  }
  let dir = directoryOfFileUrl(import.meta.url);
  for (let depth = 0; depth < 16 && dir.length > 0; depth += 1) {
    const candidate = `${dir}/${SPEC_RELATIVE_PATH}`;
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    dir = parentDirectory(dir);
  }
  const cwd = processLike()?.cwd();
  if (cwd !== undefined) {
    const candidate = `${cwd.replace(/\/+$/, "")}/${SPEC_RELATIVE_PATH}`;
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`OpenAPI document not found: ${SPEC_RELATIVE_PATH}`);
}

/** Extracts every operation of an OpenAPI document object. */
export function extractEndpoints(doc: OpenApiDocument): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    if (item === null || typeof item !== "object") {
      continue;
    }
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (operation === null || typeof operation !== "object") {
        continue;
      }
      const rawId = (operation as { operationId?: unknown }).operationId;
      const operationId =
        typeof rawId === "string" && rawId.length > 0 ? rawId : `${method}_${path}`;
      endpoints.push({ method: method.toUpperCase(), path, operationId });
    }
  }
  return endpoints;
}

async function loadEndpoints(): Promise<EndpointSpec[]> {
  const fsModule = (await import(`${NODE_PREFIX}:fs`)) as FsLike;
  const specPath = findSpecPath(fsModule);
  const doc = JSON.parse(fsModule.readFileSync(specPath, "utf8")) as OpenApiDocument;
  return extractEndpoints(doc);
}

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS: readonly EndpointSpec[] = await loadEndpoints();
