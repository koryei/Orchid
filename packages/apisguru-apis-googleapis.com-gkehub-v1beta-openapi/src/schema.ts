/**
 * Path parameter schema shared by every MCP tool.
 *
 * Google resource names are multi-segment (`projects/p/locations/global`), so
 * `/` is allowed, while traversal, empty segments and control characters are not.
 */
export const PATH_PARAM_PATTERN = /^(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9._:@-]+(?:\/[A-Za-z0-9._:@-]+)*$/;
