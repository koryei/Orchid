/**
 * Route table and URL primitives for the AWS AppSync API (2017-07-25).
 *
 * Every OpenAPI operation is one `METHOD path OperationId` row; `/v1/` is
 * implied, `{}` marks a path parameter and a `#name` suffix marks a parameter
 * carried in the query string after the fragment.
 */

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single query-string value. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query-string parameters for a request. */
export type QueryParams = Record<string, QueryValue>;

const ROUTES = `
POST domainnames/{domainName}/apiassociation AssociateApi
DELETE domainnames/{domainName}/apiassociation DisassociateApi
GET domainnames/{domainName}/apiassociation GetApiAssociation
POST sourceApis/{sourceApiIdentifier}/mergedApiAssociations AssociateMergedGraphqlApi
POST mergedApis/{mergedApiIdentifier}/sourceApiAssociations AssociateSourceGraphqlApi
POST apis/{apiId}/ApiCaches CreateApiCache
DELETE apis/{apiId}/ApiCaches DeleteApiCache
GET apis/{apiId}/ApiCaches GetApiCache
POST apis/{apiId}/apikeys CreateApiKey
GET apis/{apiId}/apikeys ListApiKeys
POST apis/{apiId}/datasources CreateDataSource
GET apis/{apiId}/datasources ListDataSources
POST domainnames CreateDomainName
GET domainnames ListDomainNames
POST apis/{apiId}/functions CreateFunction
GET apis/{apiId}/functions ListFunctions
POST apis CreateGraphqlApi
GET apis ListGraphqlApis
POST apis/{apiId}/types/{typeName}/resolvers CreateResolver
GET apis/{apiId}/types/{typeName}/resolvers ListResolvers
POST apis/{apiId}/types CreateType
DELETE apis/{apiId}/apikeys/{id} DeleteApiKey
POST apis/{apiId}/apikeys/{id} UpdateApiKey
DELETE apis/{apiId}/datasources/{name} DeleteDataSource
GET apis/{apiId}/datasources/{name} GetDataSource
POST apis/{apiId}/datasources/{name} UpdateDataSource
DELETE domainnames/{domainName} DeleteDomainName
GET domainnames/{domainName} GetDomainName
POST domainnames/{domainName} UpdateDomainName
DELETE apis/{apiId}/functions/{functionId} DeleteFunction
GET apis/{apiId}/functions/{functionId} GetFunction
POST apis/{apiId}/functions/{functionId} UpdateFunction
DELETE apis/{apiId} DeleteGraphqlApi
GET apis/{apiId} GetGraphqlApi
POST apis/{apiId} UpdateGraphqlApi
DELETE apis/{apiId}/types/{typeName}/resolvers/{fieldName} DeleteResolver
GET apis/{apiId}/types/{typeName}/resolvers/{fieldName} GetResolver
POST apis/{apiId}/types/{typeName}/resolvers/{fieldName} UpdateResolver
DELETE apis/{apiId}/types/{typeName} DeleteType
POST apis/{apiId}/types/{typeName} UpdateType
DELETE sourceApis/{sourceApiIdentifier}/mergedApiAssociations/{associationId} DisassociateMergedGraphqlApi
DELETE mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId} DisassociateSourceGraphqlApi
GET mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId} GetSourceApiAssociation
POST mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId} UpdateSourceApiAssociation
POST dataplane-evaluatecode EvaluateCode
POST dataplane-evaluatetemplate EvaluateMappingTemplate
DELETE apis/{apiId}/FlushCache FlushApiCache
GET apis/{apiId}/schema#format GetIntrospectionSchema
GET apis/{apiId}/schemacreation GetSchemaCreationStatus
POST apis/{apiId}/schemacreation StartSchemaCreation
GET apis/{apiId}/types/{typeName}#format GetType
GET apis/{apiId}/functions/{functionId}/resolvers ListResolversByFunction
GET apis/{apiId}/sourceApiAssociations ListSourceApiAssociations
GET tags/{resourceArn} ListTagsForResource
POST tags/{resourceArn} TagResource
GET apis/{apiId}/types#format ListTypes
GET mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/types#format ListTypesByAssociation
POST mergedApis/{mergedApiIdentifier}/sourceApiAssociations/{associationId}/merge StartSchemaMerge
DELETE tags/{resourceArn}#tagKeys UntagResource
POST apis/{apiId}/ApiCaches/update UpdateApiCache
`.trim();

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("\n").map((line) => {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  return { method, path: `/v1/${path}`, operationId };
});

const BY_ID: Record<string, EndpointSpec> = {};
for (const spec of SDK_ENDPOINTS) {
  BY_ID[spec.operationId] = spec;
}

/** Looks an endpoint up by its OpenAPI operation id. */
export function endpoint(operationId: string): EndpointSpec {
  const found = BY_ID[operationId];
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Names of the `{placeholder}` path parameters of a route. */
export function pathParams(path: string): string[] {
  return Array.from(path.matchAll(/\{(\w+)\}/g), (found) => found[1] ?? "");
}

/** Names of the `#marker` query parameters of a route. */
export function queryParams(path: string): string[] {
  const hashAt = path.indexOf("#");
  return hashAt < 0 ? [] : path.slice(hashAt + 1).split("#");
}

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/** Path segments that would climb out of the routed prefix once decoded. */
const DOT_SEGMENTS = new Set([".", ".."]);

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Rejects path parameter values that could traverse outside their segment.
 *
 * `..`, `%2e%2e`, encoded or raw slashes and control characters are all
 * refused before the value is interpolated and encoded.
 *
 * @throws Error when `value` carries a traversal or injection sequence.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  const decoded = decodeOnce(decodeOnce(value));
  for (const segment of decoded.split(/[/\\]/)) {
    if (DOT_SEGMENTS.has(segment.trim().toLowerCase())) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
  }
}

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value or the value is unsafe.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePathParam(key, value);
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      entries.push([key, String(value)]);
      continue;
    }
    for (const item of value) {
      entries.push([key, item]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * The base path (if any) is kept as a prefix, and the resolved URL must stay
 * below it, so a `..` segment smuggled into a path cannot climb out.
 *
 * @throws Error when the resolved URL is not on the base origin and prefix.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (prefix.length > 0 && !url.pathname.startsWith(`${prefix}/`)) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}
