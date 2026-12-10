# URL construction invariants

`NetworkManagementClient.buildUrl` is the only place where a request URL is
created, so every request inherits these guarantees:

1. **Template integrity** — `{name}` placeholders are substituted with
   `encodeURIComponent` values; a missing or empty parameter throws before any
   network activity.
2. **Protocol allow-list** — only `https:` and `http:` URLs are accepted, so
   `file:`, `ftp:` or `data:` bases are rejected.
3. **Origin pinning** — the resolved URL origin must equal the configured base
   origin, and protocol-relative templates (`//host/path`) are rejected
   outright. Together these block SSRF attempts that try to redirect a request
   to an attacker-controlled host.
4. **Deterministic query** — `undefined`, `null` and empty values are dropped,
   everything else is written through `URLSearchParams`.
