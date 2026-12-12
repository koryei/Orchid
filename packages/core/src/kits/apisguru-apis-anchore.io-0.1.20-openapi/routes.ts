/**
 * Route metadata helpers: turning a `"METHOD /path operationId"` row into a
 * method name, its leading arguments, and the body/query encoding it needs.
 */
import type { EndpointSpec } from "./types";

/** `{name}` placeholders of a path template, in order of appearance. */
export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  let index = 0;
  while (index < path.length) {
    const open = path.indexOf("{", index);
    if (open < 0) break;
    const close = path.indexOf("}", open + 1);
    if (close < 0) break;
    names.push(path.slice(open + 1, close));
    index = close + 1;
  }
  return names;
}

/** Split one row back into its method, path template and operation id. */
export function parseRoute(row: string): EndpointSpec {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
}

/** `snake_case_id` to `camelCaseId`. */
export function camelCase(name: string): string {
  return name.replace(/_([a-z0-9])/g, (_match: string, char: string) => char.toUpperCase());
}

/** Operations whose OpenAPI request defines a request body. */
const BODY_OPS = new Set<string>([
  "create_account",
  "update_account_state",
  "create_user",
  "create_user_credential",
  "archive_image_analysis",
  "create_analysis_archive_rule",
  "add_image",
  "import_image_archive",
  "import_image_dockerfile",
  "import_image_config",
  "import_image_manifest",
  "import_image_packages",
  "import_image_parent_manifest",
  "get_oauth_token",
  "add_policy",
  "update_policy",
  "create_registry",
  "update_registry",
  "add_subscription",
  "update_subscription",
  "add_credential",
]);

/** How a request body leaves the process for a given operation. */
export type BodyKind = "json" | "raw" | "form" | "file";

const BODY_KINDS: Readonly<Record<string, BodyKind>> = {
  get_oauth_token: "form",
  import_image_archive: "file",
  import_image_dockerfile: "raw",
};

/** Body kind of an operation, or `undefined` when it takes no body. */
export function bodyKindOf(operationId: string): BodyKind | undefined {
  return BODY_KINDS[operationId] ?? (BODY_OPS.has(operationId) ? "json" : undefined);
}

/** Leading argument name of the body parameter. */
export function bodyArgOf(operationId: string): string {
  if (operationId === "get_oauth_token") return "form";
  if (operationId === "import_image_archive") return "archiveFile";
  if (operationId === "import_image_dockerfile") return "dockerfile";
  return "body";
}

/** Content type forced for operations that do not accept plain JSON. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  import_image_dockerfile: "text/plain; utf-8",
  import_image_manifest: "application/vnd.docker.distribution.manifest.v2+json",
  import_image_parent_manifest: "application/vnd.oci.image.index.v1+json",
  get_oauth_token: "application/x-www-form-urlencoded",
};

/** Forced content type of an operation, if it is not plain JSON. */
export function contentTypeOf(operationId: string): string | undefined {
  return CONTENT_TYPES[operationId];
}

/** Extra leading arguments that are forwarded as query parameters. */
const QUERY_ARGS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  delete_user_credential: [["credentialType", "credential_type"]],
  get_image_policy_check_by_imageId: [["tag", "tag"]],
  get_image_policy_check: [["tag", "tag"]],
  query_images_by_package: [["name", "name"]],
  query_images_by_vulnerability: [["vulnerabilityId", "vulnerability_id"]],
  query_vulnerabilities: [["ids", "id"]],
  add_repository: [["repository", "repository"]],
  toggle_feed_enabled: [["enabled", "enabled"]],
  toggle_group_enabled: [["enabled", "enabled"]],
  delete_images_async: [["imageDigests", "imageDigests"]],
};

/** Query parameters attached to a given operation's extra arguments. */
export function queryArgsOf(operationId: string): readonly (readonly [string, string])[] {
  return QUERY_ARGS[operationId] ?? [];
}

/**
 * Ordered leading arguments of a generated method: path parameters, then
 * query arguments, then the body.
 */
export function methodArgs(spec: EndpointSpec): string[] {
  const names = [...pathParamsOf(spec.path)];
  for (const [arg] of queryArgsOf(spec.operationId)) {
    names.push(arg);
  }
  if (bodyKindOf(spec.operationId)) {
    names.push(bodyArgOf(spec.operationId));
  }
  return names;
}
