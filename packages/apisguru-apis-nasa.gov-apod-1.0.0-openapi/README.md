# apisguru-apis-nasa.gov-apod-1.0.0-openapi

Zero-dependency TypeScript SDK for the NASA APOD (Astronomy Picture of the Day) API.

- `src/client.ts` exports the `ApodClient` SDK and the `SDK_ENDPOINTS` manifest (`GET /apod`).
- `src/mcp.ts` exports the semantic MCP server tools (`MCP_TOOLS`) with strict Zod schemas.
- `src/index.ts` re-exports the public surface.

Base URL: `https://api.nasa.gov/planetary`. Authentication uses the `api_key` query parameter.
