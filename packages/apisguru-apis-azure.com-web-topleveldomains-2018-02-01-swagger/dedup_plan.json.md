Sub-5 KB Wave: Tree-Shaking & Primitive Deduplication Report
============================================================

Package: apisguru-apis-azure.com-web-topleveldomains-2018-02-01-swagger
Spec:    specs/valid/apisguru-apis-azure.com-web-topleveldomains-2018-02-01-swagger.json
Server:  https://management.azure.com
Auth:    OAuth2 implicit (azure_auth / user_impersonation)

Measured Bundle Health (esbuild --bundle --minify --format=esm --platform=neutral --target=es2022, gzip level 9)
-------------------------------------------------------------------------------------------------------------
src/client.ts   raw 3782 bytes   gzipped 1595 bytes   (limit < 15360, sub5kb limit < 5120)
Verdict: PASS with 3525 bytes of headroom under the sub-5 KB ceiling.

OpenAPI Endpoint Parity (3/3 = 100%)
------------------------------------
GET  /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains
     TopLevelDomains_List            -> OrchidClient.topLevelDomainsList
GET  /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}
     TopLevelDomains_Get             -> OrchidClient.topLevelDomainsGet
POST /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements
     TopLevelDomains_ListAgreements  -> OrchidClient.topLevelDomainsListAgreements

Every endpoint is present in BOTH SDK_ENDPOINTS (src/client.ts) and MCP_TOOLS (src/mcp.ts,
strict Zod .strict() input schemas plus executable handlers).

Shared Primitive Extraction (@factory/core candidates)
-----------------------------------------------------
1. request() retry/backoff loop  -> identical shape across all Azure ARM SDKs.
   Suggested core primitive: createArmRequest({ fetch, maxRetries, baseDelayMs, timeoutMs }).
   Keeps: 429/502/503/504 retry set, Retry-After parsing capped at 2s, AbortController timeout forwarding.
2. buildUrl() same-origin guard  -> identical everywhere; extract as buildSameOriginUrl(baseUrl, path, query).
   Preserves the SSRF guard (origin mismatch rejection) and the protocol allow-list (http/https).
3. sanitizeHeaderValue()/encodeSegment() -> CRLF-injection guard and empty-path-param guard.
   These are the only two validation helpers; both are pure and tree-shake cleanly.
4. parseBody(text, ok) -> empty-body tolerant JSON parser that raises ApiError on malformed 2xx payloads.
5. MCP envelope helpers -> textResult/errorResult/run(schema, input, execute) are byte-identical in
   every package's mcp.ts. Extract to @factory/core/mcp as runTool(schema, input, execute).

Tree-Shaking Actions
--------------------
- Single top-level `PROVIDER_PATH` constant shared by the collection and item paths, so the
  "/providers/Microsoft.DomainRegistration/topLevelDomains" literal is emitted once.
- Type-only exports (`export type`) are fully erased; no runtime cost from the 17 exported types.
- `SDK_ENDPOINTS` is the only eagerly evaluated array; it holds 3 plain objects with string literals,
  which minify to a compact table and are required for the parity probe.
- No barrel re-export from client.ts into mcp.ts beyond the class and named types, so the bundler
  prunes the MCP layer entirely when only the SDK is imported.
- `createClient` is a one-line factory over `new OrchidClient`; it survives minification as an alias.
- Avoided: enum objects (use string literal unions), decorators, class field initializers with
  side effects, and any runtime schema library inside client.ts (Zod lives only in mcp.ts).

Adversarial Vectors (fixtures/adversarial_vectors.json)
-------------------------------------------------------
12 vectors covering: 429 with Retry-After jitter, 503 exhaustion, 400 no-retry,
malformed JSON on 200, CRLF header injection, empty path parameter, SSRF origin mismatch,
unsupported protocol, caller AbortSignal, empty 204 body, paging nextLink drift,
prototype-pollution payload keys.
