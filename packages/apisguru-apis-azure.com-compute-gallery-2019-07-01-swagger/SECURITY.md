# Hardening utilities (`src/guards.ts`)

Dependency-free, fail-closed guards shared by the SDK client and the MCP server.
Every untrusted value crosses one of these before it reaches the network or a
tool result.

| Threat | Guard | Behaviour |
| --- | --- | --- |
| SSRF / origin override | `safeBaseUrl`, `buildUrl` | Only `http:`/`https:`, no embedded credentials, no query/fragment in the base, and every request URL must keep the configured origin. |
| Origin override via path | `safePathParam` | Rejects scheme-like prefixes (`http:`, `//host`) inside path parameters. |
| Path traversal | `safePathParam` | Rejects `..`, `%2e`, `%252e`, raw and encoded slashes/backslashes, `?`, `#`, `%`. |
| CRLF / header injection | `safeHeaderValue`, `safeHeaderName`, `safeQueryEntry` | Rejects `\r`, `\n`, NUL and non-token header names; bounds lengths. |
| Prototype pollution | `safeJsonBody` | Rejects `__proto__`, `constructor` and `prototype` keys at any depth before serialization. |
| Payload DoS | `safeJsonBody` | Bounds depth (12), object width (512 keys), serialized size (256 KB) and rejects cycles. |
| Token leakage | `redactSecrets`, `boundedRedacted`, `describeUntrustedBody` | Strips bearer/basic credentials, `access_token`/`sig`/`api_key` style pairs and `sk-` keys, then truncates to 512 characters. |

The client additionally single-flights token refresh (`tokenProvider`): concurrent
requests share one in-flight mint, a failed mint is not cached, and a `401`
invalidates the cached token.
