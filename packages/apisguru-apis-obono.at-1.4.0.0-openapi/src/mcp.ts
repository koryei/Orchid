/**
 * Semantic MCP server for the obono RKSV API (v1.4.0.0).
 * Each tool exposes a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ObonoClient, createClient, DEFAULT_BASE_URL } from "./client.js";

export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown, client?: ObonoClient) => Promise<unknown>;
}

interface ToolShape<S extends z.ZodObject<z.ZodRawShape>> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ObonoClient) => Promise<unknown>;
}

function defineTool<S extends z.ZodObject<z.ZodRawShape>>(shape: ToolShape<S>): ToolDefinition {
  return {
    name: shape.name,
    description: shape.description,
    method: shape.method,
    path: shape.path,
    inputSchema: shape.inputSchema,
    handler: async (input: unknown, client?: ObonoClient): Promise<unknown> => {
      const parsed = shape.inputSchema.parse(input);
      const activeClient =
        client ?? createClient({ baseUrl: process.env.OBONO_BASE_URL ?? DEFAULT_BASE_URL });
      return shape.handler(parsed, activeClient);
    },
  };
}

const uuidSchema = z.string().min(1).max(128).describe("Unique resource identifier (_uuid)");
const dateTimeSchema = z
  .string()
  .min(1)
  .describe("Date-time string parseable by Date.parse()");

const postenSchema = z
  .object({
    Bezeichnung: z.string(),
    Satz: z.enum(["NORMAL", "ERMAESSIGT1", "ERMAESSIGT2", "BESONDERS", "NULL"]),
    Menge: z.number().int(),
    NettoBetrag: z.number().int().describe("The amount in cents"),
    BruttoBetrag: z.number().int().describe("The amount in cents"),
    "Externer-Beleg-Belegkreis": z.string().optional(),
    "Externer-Beleg-Bezeichnung": z.string().optional(),
    "Externer-Beleg-Referenz": z.string().optional(),
  })
  .strict();

const rabattSchema = z
  .object({
    Bezeichnung: z.string(),
    "Betrag-Netto": z.number().int().describe("The amount in cents"),
    "Betrag-Brutto": z.number().int().describe("The amount in cents"),
    Satz: z.enum(["NORMAL", "ERMAESSIGT1", "ERMAESSIGT2", "BESONDERS", "NULL"]).optional(),
  })
  .strict();

const zahlungSchema = z
  .object({
    Bezeichnung: z.string(),
    Betrag: z.number().int().describe("The amount in cents"),
    Referenz: z.string().optional(),
  })
  .strict();

const belegdatenSchema = z
  .object({
    Posten: z.array(postenSchema).optional(),
    Rabatte: z.array(rabattSchema).optional(),
    Zahlungen: z.array(zahlungSchema).optional(),
    Notizen: z.array(z.string()).optional(),
    Kunde: z.string().optional(),
    Storno: z.boolean().optional(),
    "Storno-Beleg-UUID": z.string().uuid().optional(),
    "Storno-Text": z.string().optional(),
    Training: z.boolean().optional(),
    "Unternehmen-Adresse1": z.string().optional(),
    "Unternehmen-Adresse2": z.string().optional(),
    "Unternehmen-Fusszeile": z.string().optional(),
    "Unternehmen-ID": z.string().optional(),
    "Unternehmen-ID-Typ": z.enum(["steuernummer", "uid", "gln"]).optional(),
    "Unternehmen-Kopfzeile": z.string().optional(),
    "Unternehmen-Name": z.string().optional(),
    "Unternehmen-Ort": z.string().optional(),
    "Unternehmen-PLZ": z.string().optional(),
    "Externer-Beleg-Belegkreis": z.string().optional(),
    "Externer-Beleg-Bezeichnung": z.string().optional(),
    "Externer-Beleg-Referenz": z.string().optional(),
  })
  .strict();

const abschlussSchema = z
  .object({
    "Abschluss-Beginn-Datum-Uhrzeit": dateTimeSchema,
    "Abschluss-Ende-Datum-Uhrzeit": dateTimeSchema,
  })
  .strict();

const dateRangeShape = {
  before: dateTimeSchema.optional(),
  after: dateTimeSchema.optional(),
};

export const MCP_TOOLS: ReadonlyArray<ToolDefinition> = [
  defineTool({
    name: "auth",
    description:
      "Request a JWT access token using obono username and password (HTTP Basic). Returns the accessToken and the registrierkasseUuid.",
    method: "GET",
    path: "/auth",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.auth(),
  }),
  defineTool({
    name: "get_beleg_by_uuid",
    description: "Retrieves a particular Beleg from the Datenerfassungsprotokoll by its _uuid.",
    method: "GET",
    path: "/belege/{belegUuid}",
    inputSchema: z.object({ belegUuid: uuidSchema }).strict(),
    handler: (input, client) => client.getBelegByUuid(input.belegUuid),
  }),
  defineTool({
    name: "export_csv",
    description:
      "Exports the Belege of a Registrierkasse as CSV, optionally exporting Posten instead of Belegdaten and filtering by date range.",
    method: "GET",
    path: "/export/csv/registrierkassen/{registrierkasseUuid}/belege",
    inputSchema: z
      .object({
        registrierkasseUuid: uuidSchema,
        ...dateRangeShape,
        posten: z.boolean().optional().describe("Export Posten instead of Belegdaten"),
      })
      .strict(),
    handler: (input, client) =>
      client.exportCsv(input.registrierkasseUuid, {
        before: input.before,
        after: input.after,
        posten: input.posten,
      }),
  }),
  defineTool({
    name: "export_dep131",
    description: "Exports the Belege of a Registrierkasse in DEP131 representation.",
    method: "GET",
    path: "/export/dep131/registrierkassen/{registrierkasseUuid}/belege",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema, ...dateRangeShape }).strict(),
    handler: (input, client) =>
      client.exportDep131(input.registrierkasseUuid, { before: input.before, after: input.after }),
  }),
  defineTool({
    name: "export_dep7",
    description: "Exports the Belege of a Registrierkasse in DEP7 representation.",
    method: "GET",
    path: "/export/dep7/registrierkassen/{registrierkasseUuid}/belege",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema, ...dateRangeShape }).strict(),
    handler: (input, client) =>
      client.exportDep7(input.registrierkasseUuid, { before: input.before, after: input.after }),
  }),
  defineTool({
    name: "export_gobd",
    description: "Exports a Registrierkasse in GoBD representation.",
    method: "GET",
    path: "/export/gobd/registrierkassen/{registrierkasseUuid}",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema, ...dateRangeShape }).strict(),
    handler: (input, client) =>
      client.exportGobd(input.registrierkasseUuid, { before: input.before, after: input.after }),
  }),
  defineTool({
    name: "export_html",
    description: "Exports a particular Beleg in its HTML representation.",
    method: "GET",
    path: "/export/html/belege/{belegUuid}",
    inputSchema: z.object({ belegUuid: uuidSchema }).strict(),
    handler: (input, client) => client.exportHtml(input.belegUuid),
  }),
  defineTool({
    name: "export_pdf",
    description: "Exports a particular Beleg in its PDF representation.",
    method: "GET",
    path: "/export/pdf/belege/{belegUuid}",
    inputSchema: z.object({ belegUuid: uuidSchema }).strict(),
    handler: (input, client) => client.exportPdf(input.belegUuid),
  }),
  defineTool({
    name: "export_qr",
    description: "Exports the RKSV QR-Code of a particular Beleg as a PNG file.",
    method: "GET",
    path: "/export/qr/belege/{belegUuid}",
    inputSchema: z.object({ belegUuid: uuidSchema }).strict(),
    handler: (input, client) => client.exportQr(input.belegUuid),
  }),
  defineTool({
    name: "export_thermal_print",
    description:
      "Exports a particular Beleg in its ESC/POS or STAR thermal printer representation, controlling QR rendering, line width, dialect and encoding.",
    method: "GET",
    path: "/export/thermal-print/belege/{belegUuid}",
    inputSchema: z
      .object({
        belegUuid: uuidSchema,
        qr: z.boolean().optional().describe("Should the RKSV QR code be rendered?"),
        width: z.number().int().positive().optional().describe("Number of characters per line"),
        dialect: z.enum(["escpos", "escposlite", "star", "text"]).optional(),
        encoding: z.enum(["raw", "base64"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.exportThermalPrint(input.belegUuid, {
        qr: input.qr,
        width: input.width,
        dialect: input.dialect,
        encoding: input.encoding,
      }),
  }),
  defineTool({
    name: "export_xls",
    description: "Exports the Belege of a Registrierkasse in Microsoft Excel representation.",
    method: "GET",
    path: "/export/xls/registrierkassen/{registrierkasseUuid}/belege",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema, ...dateRangeShape }).strict(),
    handler: (input, client) =>
      client.exportXls(input.registrierkasseUuid, { before: input.before, after: input.after }),
  }),
  defineTool({
    name: "get_registrierkasse",
    description: "Returns information about a particular Registrierkasse.",
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema }).strict(),
    handler: (input, client) => client.getRegistrierkasse(input.registrierkasseUuid),
  }),
  defineTool({
    name: "create_abschluss",
    description:
      "Generates an Abschlussbeleg for a Registrierkasse: it is created, signed and added to the Datenerfassungsprotokoll.",
    method: "POST",
    path: "/registrierkassen/{registrierkasseUuid}/abschluss",
    inputSchema: z
      .object({
        registrierkasseUuid: uuidSchema,
        daten: abschlussSchema,
      })
      .strict(),
    handler: (input, client) => client.createAbschluss(input.registrierkasseUuid, input.daten),
  }),
  defineTool({
    name: "get_belege",
    description:
      "Retrieves the Beleg collection from the Datenerfassungsprotokoll with format, ordering, pagination, date range and Belegnummer filters.",
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/belege",
    inputSchema: z
      .object({
        registrierkasseUuid: uuidSchema,
        format: z.enum(["export", "beleg", "uuidlist"]).describe("Format of the Beleg collection"),
        order: z.enum(["asc", "desc"]).optional().describe("Sorting order"),
        limit: z.number().int().positive().optional(),
        offset: z.number().int().nonnegative().optional(),
        ...dateRangeShape,
        gte: z.number().int().optional().describe("Minimum Belegnummer"),
        lte: z.number().int().optional().describe("Maximum Belegnummer"),
      })
      .strict(),
    handler: (input, client) =>
      client.getBelege(input.registrierkasseUuid, {
        format: input.format,
        order: input.order,
        limit: input.limit,
        offset: input.offset,
        before: input.before,
        after: input.after,
        gte: input.gte,
        lte: input.lte,
      }),
  }),
  defineTool({
    name: "get_beleg",
    description: "Retrieves a particular Beleg from the Datenerfassungsprotokoll.",
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema, belegUuid: uuidSchema }).strict(),
    handler: (input, client) => client.getBeleg(input.registrierkasseUuid, input.belegUuid),
  }),
  defineTool({
    name: "add_beleg",
    description:
      "Signs a receipt and stores it in the Datenerfassungsprotokoll using the Signaturerstellungseinheit of the Registrierkasse.",
    method: "PUT",
    path: "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
    inputSchema: z
      .object({
        registrierkasseUuid: uuidSchema,
        belegUuid: uuidSchema,
        daten: belegdatenSchema,
      })
      .strict(),
    handler: (input, client) => client.addBeleg(input.registrierkasseUuid, input.belegUuid, input.daten),
  }),
  defineTool({
    name: "get_dep",
    description: "Generates the DEP file of a Registrierkasse.",
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/dep",
    inputSchema: z.object({ registrierkasseUuid: uuidSchema }).strict(),
    handler: (input, client) => client.getDEP(input.registrierkasseUuid),
  }),
  defineTool({
    name: "get_monatsbelege",
    description: "Returns the list of Monatsbelege of a Registrierkasse, optionally for a year and month.",
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/monatsbelege",
    inputSchema: z
      .object({
        registrierkasseUuid: uuidSchema,
        year: z.number().int().min(2000).max(2100).optional(),
        month: z.number().int().min(1).max(12).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getMonatsbelege(input.registrierkasseUuid, { year: input.year, month: input.month }),
  }),
];

export function findTool(name: string): ToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, client?: ObonoClient): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

export function listTools(): ReadonlyArray<{
  name: string;
  description: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
