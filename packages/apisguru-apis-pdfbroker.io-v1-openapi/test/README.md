# PdfBroker.io v1 endpoint coverage

Every `(METHOD, path)` pair from `specs/valid/apisguru-apis-pdfbroker.io-v1-openapi.json`
is implemented twice: once in `../src/client.ts` (`SDK_ENDPOINTS`) and once in
`../src/mcp.ts` (`MCP_TOOLS`, strict Zod schemas plus executable handlers).

| Method | Path | SDK method | MCP tool |
| ------ | ---- | ---------- | -------- |
| GET  | /api/pdf                    | `pdfIsUp`            | `pdf_is_up`            |
| POST | /api/pdf/pdfconcat          | `pdfConcat`          | `pdf_concat`           |
| POST | /api/pdf/pdftoimage         | `pdfToImage`         | `pdf_to_image`         |
| POST | /api/pdf/pdfwritestring     | `pdfWriteString`     | `pdf_write_string`     |
| POST | /api/pdf/wkhtmltopdf        | `wkHtmlToPdf`        | `wkhtml_to_pdf`        |
| POST | /api/pdf/xslfo              | `xslFo`              | `xsl_fo`               |
| POST | /api/pdf/xslfowithtransform | `xslFoWithTransform` | `xsl_fo_with_transform` |

The behavioural suite covering request shapes, retries, auth and MCP handlers is
`sdk.test.ts`.
