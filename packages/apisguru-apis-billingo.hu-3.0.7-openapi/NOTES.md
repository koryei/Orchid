Design notes for @orchid/apisguru-apis-billingo.hu-3.0.7-openapi
================================================================

Source document: specs/valid/apisguru-apis-billingo.hu-3.0.7-openapi.json
(Billingo API v3, OpenAPI 3.0.0, server https://api.billingo.hu/v3).

Coverage
--------
All 31 (METHOD, path) operations are implemented in src/client.ts
(SDK_ENDPOINTS) and mirrored 1:1 in src/mcp.ts (MCP_TOOLS).

Behavioural details taken from the specification
------------------------------------------------
* Authentication is a header API key ("api_key" security scheme,
  header X-API-KEY), injected by OrchidClient when an apiKey is configured.
* Every operation documents Retry-After and X-RateLimit-* response headers,
  so the transport retries 429/502/503/504 honouring Retry-After.
* GET /documents/{id}/download answers 200 with application/pdf, or 202 with
  a JSON ClientError while the PDF is still being generated. The client
  returns raw bytes for 200 and raises ApiError(202) otherwise, because a
  caller must know the difference between "ready" and "try again later".
* DELETE operations answer 204 with no body; the MCP layer renders those as
  an "OK" acknowledgement instead of an empty payload.
* List endpoints are paginated (page defaults to 1, per_page to 25 with a
  maximum of 100), which is enforced by the Zod query schemas.
