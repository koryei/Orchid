# Runtime dependencies

The SDK (`src/client.ts`) has **zero** runtime dependencies: it only uses Web
Standards (`fetch`, `URL`, `Headers`, `FormData`, `Blob`, `AbortController`).

`zod` is a dependency of the package solely because the semantic MCP server
(`src/mcp.ts`) declares its tool input schemas with Zod.

Authentication headers are supplied by the caller through
`new OrchidClient({ headers: { "X-RapidAPI-Key": key } })` (or the Byvalue proxy
header `Byvalue-Token`); no credentials are ever read from the environment or
committed to the repository.
