# Red-team hardening notes

Threat model covered by `test/redteam.test.ts` and enforced in `src/`:

1. **SSRF / origin override** - `OrchidClient.buildUrl` rejects protocol downgrades,
   scheme-relative (`//host`) and backslash paths, CR/LF in paths, userinfo in the
   base URL, and any URL whose origin differs from the configured base origin.
2. **Path traversal** - every path parameter goes through `assertSafeSegment`,
   which decodes up to three times and rejects `..`, `/`, `\` and control
   characters, then percent-encodes the original value.
3. **Prototype pollution** - JSON responses and request bodies are parsed with a
   reviver that drops `__proto__`, `constructor` and `prototype`; query keys with
   those names are refused.
4. **CRLF / header injection** - header names are validated against the RFC 7230
   token grammar, `Host`/`Content-Length`/hop-by-hop headers are refused, and
   CR/LF/NUL in any header value or bearer token aborts the request.
5. **ReDoS / payload DoS** - MCP schemas bound every string, array and record,
   `assertBoundedInput` caps tool input at 2000 nodes / 12 levels, request bodies
   are depth-limited, and response bodies are read through a byte cap.
6. **Token leakage / OAuth race** - `redact` scrubs bearer tokens, authorization
   headers, SAS keys and key material from every error message and body, and
   `tokenProvider` refreshes are single-flight so concurrent calls share one
   refresh.
