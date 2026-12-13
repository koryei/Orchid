# apisguru-apis-apisetu.gov.in-edistrictup-3.0.0-openapi

Zero-dependency TypeScript SDK and semantic MCP server for the eDistrict Uttar Pradesh
certificate APIs published by API Setu (`https://apisetu.gov.in/edistrictup/v3`).

## Endpoints (100% OpenAPI parity)

| Method | Path                 | Operation | Certificate                        |
| ------ | -------------------- | --------- | ---------------------------------- |
| POST   | `/btcer/certificate` | `btcer`   | Birth Certificate                  |
| POST   | `/ctcer/certificate` | `ctcer`   | Caste Certificate                  |
| POST   | `/dmcer/certificate` | `dmcer`   | Domicile Certificate               |
| POST   | `/dpicr/certificate` | `dpicr`   | Disabled Person Identity Card      |
| POST   | `/dtcer/certificate` | `dtcer`   | Death Certificate                  |
| POST   | `/incer/certificate` | `incer`   | Income Certificate                 |

## Usage

```ts
import { createClient } from "@orchid/apisguru-apisetu-edistrictup";

const client = createClient();
const result = await client.getBirthCertificate({
  apiKey: process.env.APISETU_API_KEY ?? "",
  clientId: process.env.APISETU_CLIENT_ID ?? "",
  txnId: "f7f1469c-29b0-4325-9dfc-c567200a70f7",
  format: "pdf",
  certificateParameters: { ApplicationNo: "1234", CertificateID: "2345" },
});
```

JSON envelopes are returned as `text`; PDF bodies are returned as raw `bytes`.
Failures raise `ApiError` carrying the HTTP `status` and parsed `body`.
Retries cover `429` (honouring `Retry-After`), `502`, `503` and `504`.

## MCP server

`MCP_TOOLS` exposes one semantic tool per endpoint (`get_birth_certificate`,
`get_caste_certificate`, `get_domicile_certificate`,
`get_disabled_person_certificate`, `get_death_certificate`,
`get_income_certificate`) with a strict Zod `inputSchema` and an executable
`handler` wired to the SDK client.

## Scripts

- `bun test` — mock HTTP, retry, error-envelope and MCP handler suites
- `tsc --noEmit` — strict typecheck

**Operations:** 6
