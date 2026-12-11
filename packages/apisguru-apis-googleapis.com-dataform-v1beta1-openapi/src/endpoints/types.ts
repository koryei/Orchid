/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operation row of the package endpoint table: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path template parameter, e.g. `name` for `/v1beta1/{name}`. */
export interface PathParam {
  readonly name: string;
  readonly token: string;
}

/** Expand a `[method, path, operationId]` row into an {@link EndpointSpec}. */
export function toSpec([method, path, operationId]: EndpointRow): EndpointSpec {
  return { method, path, operationId };
}

/** Path parameters of a path template, in declaration order. */
export function pathParams(path: string): readonly PathParam[] {
  const found: PathParam[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      found.push({ name, token: match[0] });
    }
  }
  return found;
}

/**
 * Encode one path parameter value. Resource names such as
 * `projects/p/locations/us` keep their slashes, every segment is escaped.
 */
export function encodePathValue(value: string): string {
  return value.split("/").map(encodeURIComponent).join("/");
}

/** Substitute path parameters; missing values keep the template token. */
export function fillPath(path: string, params: Record<string, string | undefined> = {}): string {
  let out = path;
  for (const param of pathParams(path)) {
    const value = params[param.name];
    if (value !== undefined && value !== "") {
      out = out.split(param.token).join(encodePathValue(value));
    }
  }
  return out;
}
