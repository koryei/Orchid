/**
 * Zod input schemas of the PandaScore MCP tools, generated from a path
 * template: required path parameters plus the query family of the operation.
 */
import { z } from "zod";

const idValue = z.union([z.string().min(1), z.number().int()]);

const deepValue = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

const pageShape: Record<string, z.ZodTypeAny> = {
  page: z.number().int().min(1).optional().describe("Page number, starting at 1"),
  per_page: z.number().int().min(1).max(100).optional().describe("Page size, up to 100"),
};

const listShape: Record<string, z.ZodTypeAny> = {
  ...pageShape,
  sort: z.string().optional().describe("Comma separated sort fields, prefix with - for descending"),
  filter: z.record(deepValue).optional().describe("Exact-match filters, e.g. { serie_id: 1808 }"),
  range: z.record(deepValue).optional().describe("Inclusive range filters, e.g. { begin_at: [from, to] }"),
  search: z.record(deepValue).optional().describe("Substring search on string fields"),
};

const incidentsShape: Record<string, z.ZodTypeAny> = {
  ...pageShape,
  type: z.string().optional().describe("Filter by result type(s)"),
  since: z.string().optional().describe("Filter out results modified before this ISO-8601 timestamp"),
  videogame: z.string().optional().describe("Filter by videogame slug"),
};

type QueryKind = "incidents" | "page" | "list" | "none";

/** Query parameter family of one operation, derived from its path template. */
export function queryKind(path: string): QueryKind {
  if (/^\/(additions|changes|deletions|incidents)$/.test(path)) {
    return "incidents";
  }
  if (path === "/lives" || path === "/videogames" || path.endsWith("/standings")) {
    return "page";
  }
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last.startsWith("{")) {
    return "none";
  }
  return "list";
}

function queryShape(kind: QueryKind): Record<string, z.ZodTypeAny> {
  if (kind === "incidents") {
    return incidentsShape;
  }
  if (kind === "page") {
    return pageShape;
  }
  if (kind === "list") {
    return listShape;
  }
  return {};
}

/** Strict input schema of one operation: required path params plus its query family. */
export function toolInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      shape[name] = idValue.describe(`Path parameter ${name}`);
    }
  }
  for (const [name, schema] of Object.entries(queryShape(queryKind(path)))) {
    shape[name] = schema;
  }
  return z.object(shape).strict();
}
