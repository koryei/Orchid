/**
 * Compact route table for the ContentDepot API. Every row is one OpenAPI
 * operation rendered as `"<METHOD> <path>"`, so the SDK manifest, the typed
 * client and the MCP tool catalogue are all generated from the same source.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RAW: readonly string[] = [
  "GET /api/v2/broadcastservices",
  "GET /api/v2/broadcastservices/{id}",
  "POST /api/v2/cddrive/files/content",
  "DELETE /api/v2/cddrive/files/{file-id}",
  "GET /api/v2/cddrive/files/{file-id}",
  "GET /api/v2/cddrive/files/{file-id}/content",
  "POST /api/v2/cddrive/folders",
  "DELETE /api/v2/cddrive/folders/{folder-id}",
  "GET /api/v2/cddrive/folders/{folder-id}",
  "GET /api/v2/cddrive/folders/{folder-id}/items",
  "GET /api/v2/episodes",
  "GET /api/v2/episodes/{id}",
  "POST /api/v2/metapub/program-information/batch",
  "GET /api/v2/metapub/program-information/batch/{batch-id}",
  "GET /api/v2/pieces",
  "POST /api/v2/pieces",
  "DELETE /api/v2/pieces/{id}",
  "GET /api/v2/pieces/{id}",
  "GET /api/v2/programs/search",
  "GET /api/v2/programs/{id}",
  "GET /api/v2/segments",
  "POST /api/v2/segments",
  "DELETE /api/v2/segments/{id}",
  "GET /api/v2/segments/{id}",
  "GET /api/v2/segments/{id}/content",
  "GET /api/v2/spotinsertions",
  "POST /api/v2/spotinsertions",
  "DELETE /api/v2/spotinsertions/{id}",
  "GET /api/v2/spotinsertions/{id}",
  "GET /api/v2/spots",
  "POST /api/v2/spots",
  "DELETE /api/v2/spots/{id}",
  "GET /api/v2/spots/{id}",
  "GET /radiodns/spi/3.1/GI.xml",
  "GET /radiodns/spi/3.1/SI.xml",
  "GET /radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml",
];

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS: readonly EndpointSpec[] = RAW.map((row) => {
  const cut = row.indexOf(" ");
  const method = row.slice(0, cut);
  const path = row.slice(cut + 1);
  return { method, path, operationId: `${method.toLowerCase()}${path.replace(/[^A-Za-z0-9]+/g, "_")}` };
});

/** Names of the `{placeholders}` in a path, in document order. */
export function paramNames(path: string): string[] {
  return (path.match(/\{[^}]+\}/g) ?? []).map((token) => token.slice(1, -1));
}
