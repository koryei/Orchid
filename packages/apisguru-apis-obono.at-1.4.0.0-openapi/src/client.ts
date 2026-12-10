/**
 * Zero-dependency TypeScript SDK for the obono RKSV API (v1.4.0.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://app.obono.at/api/v1";

export const API_VERSION = "1.4.0.0";

export interface ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export type QueryValue = string | number | boolean | undefined;

export type QueryValues = Record<string, QueryValue>;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: QueryValues;
  body?: unknown;
  contentType?: string;
  accept?: string;
  headers?: Record<string, string>;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
  { method: "GET", path: "/auth", operationId: "auth" },
  { method: "GET", path: "/belege/{belegUuid}", operationId: "getBelegByUuid" },
  {
    method: "GET",
    path: "/export/csv/registrierkassen/{registrierkasseUuid}/belege",
    operationId: "exportCsv",
  },
  {
    method: "GET",
    path: "/export/dep131/registrierkassen/{registrierkasseUuid}/belege",
    operationId: "exportDep131",
  },
  {
    method: "GET",
    path: "/export/dep7/registrierkassen/{registrierkasseUuid}/belege",
    operationId: "exportDep7",
  },
  {
    method: "GET",
    path: "/export/gobd/registrierkassen/{registrierkasseUuid}",
    operationId: "exportGobd",
  },
  { method: "GET", path: "/export/html/belege/{belegUuid}", operationId: "exportHtml" },
  { method: "GET", path: "/export/pdf/belege/{belegUuid}", operationId: "exportPdf" },
  { method: "GET", path: "/export/qr/belege/{belegUuid}", operationId: "exportQr" },
  {
    method: "GET",
    path: "/export/thermal-print/belege/{belegUuid}",
    operationId: "exportThermalPrint",
  },
  {
    method: "GET",
    path: "/export/xls/registrierkassen/{registrierkasseUuid}/belege",
    operationId: "exportXls",
  },
  {
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}",
    operationId: "getRegistrierkasse",
  },
  {
    method: "POST",
    path: "/registrierkassen/{registrierkasseUuid}/abschluss",
    operationId: "createAbschluss",
  },
  {
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/belege",
    operationId: "getBelege",
  },
  {
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
    operationId: "getBeleg",
  },
  {
    method: "PUT",
    path: "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
    operationId: "addBeleg",
  },
  { method: "GET", path: "/registrierkassen/{registrierkasseUuid}/dep", operationId: "getDEP" },
  {
    method: "GET",
    path: "/registrierkassen/{registrierkasseUuid}/monatsbelege",
    operationId: "getMonatsbelege",
  },
] as const;

export interface AuthResult {
  accessToken?: string;
  registrierkasseUuid?: string;
}

export type Satz = "NORMAL" | "ERMAESSIGT1" | "ERMAESSIGT2" | "BESONDERS" | "NULL";

export type UnternehmenIdTyp = "steuernummer" | "uid" | "gln";

export interface Posten {
  Bezeichnung: string;
  Satz: Satz;
  Menge: number;
  NettoBetrag: number;
  BruttoBetrag: number;
  "Externer-Beleg-Belegkreis"?: string;
  "Externer-Beleg-Bezeichnung"?: string;
  "Externer-Beleg-Referenz"?: string;
}

export interface Rabatt {
  Bezeichnung: string;
  "Betrag-Netto": number;
  "Betrag-Brutto": number;
  Satz?: Satz;
}

export interface Zahlung {
  Bezeichnung: string;
  Betrag: number;
  Referenz?: string;
}

export interface Belegdaten {
  Posten?: Posten[];
  Rabatte?: Rabatt[];
  Zahlungen?: Zahlung[];
  Notizen?: string[];
  Kunde?: string;
  Storno?: boolean;
  "Storno-Beleg-UUID"?: string;
  "Storno-Text"?: string;
  Training?: boolean;
  "Unternehmen-Adresse1"?: string;
  "Unternehmen-Adresse2"?: string;
  "Unternehmen-Fusszeile"?: string;
  "Unternehmen-ID"?: string;
  "Unternehmen-ID-Typ"?: UnternehmenIdTyp;
  "Unternehmen-Kopfzeile"?: string;
  "Unternehmen-Name"?: string;
  "Unternehmen-Ort"?: string;
  "Unternehmen-PLZ"?: string;
  "Externer-Beleg-Belegkreis"?: string;
  "Externer-Beleg-Bezeichnung"?: string;
  "Externer-Beleg-Referenz"?: string;
}

export interface Abschlussbelegdaten {
  "Abschluss-Beginn-Datum-Uhrzeit": string;
  "Abschluss-Ende-Datum-Uhrzeit": string;
}

export interface SignierteBelegdaten extends Belegdaten {
  "Beleg-Datum-Uhrzeit"?: string;
  Belegnummer?: string;
  "Betrag-Brutto"?: number;
  "Betrag-Netto"?: number;
  "Kassen-ID"?: string;
  "Zertifikat-Seriennummer"?: string;
  "Betrag-Satz-Besonders-Brutto"?: number;
  "Betrag-Satz-Besonders-Netto"?: number;
  "Betrag-Satz-Ermaessigt-1-Brutto"?: number;
  "Betrag-Satz-Ermaessigt-1-Netto"?: number;
  "Betrag-Satz-Ermaessigt-2-Brutto"?: number;
  "Betrag-Satz-Ermaessigt-2-Netto"?: number;
  "Betrag-Satz-Normal-Brutto"?: number;
  "Betrag-Satz-Normal-Netto"?: number;
  "Betrag-Satz-Null-Brutto"?: number;
  "Betrag-Satz-Null-Netto"?: number;
}

export type BelegTyp =
  | "Belegkreisinitialisierung"
  | "Kassenbericht"
  | "Monatsabschluss"
  | "Startbeleg"
  | "Storno"
  | "Systembeleg"
  | "Training";

export interface Beleg {
  _uuid?: string;
  _href?: string;
  JWS?: string;
  QR?: string;
  "QR-Link"?: string;
  "Registrierkasse-UUID"?: string;
  "Signaturerstellungseinheit-UUID"?: string;
  Belegdaten?: SignierteBelegdaten;
  "Beleg-Typen"?: BelegTyp[];
  "Beleg-Codes"?: string[];
}

export interface BelegeGroupe {
  Signaturzertifikat: string;
  Zertifizierungsstellen: string[];
  "Belege-kompakt": string[];
}

export interface Belege {
  Belege?: Beleg[];
  "Belege-Gruppe"?: BelegeGroupe[];
}

export interface Registrierkasse {
  _uuid?: string;
  _href?: string;
  "Kassen-ID"?: string;
  Benutzerschluessel?: string;
  "Signaturerstellungseinheit-UUID"?: string;
}

export interface Monatsbeleg {
  "Beleg-UUID"?: string;
  Jahr?: number;
  Monat?: number;
  "FON-Geprueft-Datum-Uhrzeit"?: string;
  "FON-Geprueft-Erfolgreich"?: boolean;
}

export interface BelegFormatOption {
  format: "export" | "beleg" | "uuidlist";
  order?: "asc" | "desc";
  limit?: number;
  offset?: number;
  before?: string;
  after?: string;
  gte?: number;
  lte?: number;
}

export interface DateRangeOptions {
  before?: string;
  after?: string;
}

export interface CsvExportOptions extends DateRangeOptions {
  posten?: boolean;
}

export interface ThermalPrintOptions {
  qr?: boolean;
  width?: number;
  dialect?: "escpos" | "escposlite" | "star" | "text";
  encoding?: "raw" | "base64";
}

export interface MonatsbelegeOptions {
  year?: number;
  month?: number;
}

export interface ExportResult {
  status: number;
  contentType: string;
  text: string;
}

export interface CreatedResult {
  status: number;
  location?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: QueryValues
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  const url = new URL(prefix + resolved, base.origin);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RawResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function send(
  cfg: ClientConfig,
  method: string,
  pathTemplate: string,
  opts: RequestOptions = {}
): Promise<RawResponse> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const url = buildUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, pathTemplate, opts.pathParams, opts.query);
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;

  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers ?? {})) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(opts.headers ?? {})) {
    headers.set(key, value);
  }
  if (opts.accept) {
    headers.set("Accept", opts.accept);
  }
  let bodyText: string | undefined;
  if (opts.body !== undefined) {
    headers.set("Content-Type", opts.contentType ?? "application/json");
    bodyText = typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body);
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(url, {
        method,
        headers,
        body: bodyText,
        signal: controller.signal,
      });
      const text = method === "HEAD" ? "" : await response.text();
      if (response.ok || !RETRYABLE_STATUSES.has(response.status) || attempt === maxRetries) {
        return { status: response.status, ok: response.ok, headers: response.headers, text };
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

async function requestJson<T>(
  cfg: ClientConfig,
  method: string,
  path: string,
  opts: RequestOptions = {}
): Promise<T> {
  const raw = await send(cfg, method, path, opts);
  const parsed = parseBody(raw.text, raw.status);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, parsed);
  }
  return parsed as T;
}

async function requestExport(
  cfg: ClientConfig,
  path: string,
  pathParams: Record<string, string | number>,
  query?: QueryValues
): Promise<ExportResult> {
  const raw = await send(cfg, "GET", path, { pathParams, query, accept: "*/*" });
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, raw.text);
  }
  return {
    status: raw.status,
    contentType: raw.headers.get("Content-Type") ?? "application/octet-stream",
    text: raw.text,
  };
}

async function requestCreated(
  cfg: ClientConfig,
  method: string,
  path: string,
  opts: RequestOptions = {}
): Promise<CreatedResult> {
  const raw = await send(cfg, method, path, opts);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, parseBody(raw.text, raw.status));
  }
  const location = raw.headers.get("Location");
  return location === null ? { status: raw.status } : { status: raw.status, location };
}

export class ObonoClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
  }

  auth(): Promise<AuthResult> {
    return requestJson<AuthResult>(this.config, "GET", "/auth", { accept: "application/json" });
  }

  getBelegByUuid(belegUuid: string): Promise<Beleg> {
    return requestJson<Beleg>(this.config, "GET", "/belege/{belegUuid}", {
      pathParams: { belegUuid },
      accept: "application/json",
    });
  }

  exportCsv(registrierkasseUuid: string, options: CsvExportOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/csv/registrierkassen/{registrierkasseUuid}/belege", {
      registrierkasseUuid,
    }, { before: options.before, after: options.after, posten: options.posten });
  }

  exportDep131(registrierkasseUuid: string, options: DateRangeOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/dep131/registrierkassen/{registrierkasseUuid}/belege", {
      registrierkasseUuid,
    }, { before: options.before, after: options.after });
  }

  exportDep7(registrierkasseUuid: string, options: DateRangeOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/dep7/registrierkassen/{registrierkasseUuid}/belege", {
      registrierkasseUuid,
    }, { before: options.before, after: options.after });
  }

  exportGobd(registrierkasseUuid: string, options: DateRangeOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/gobd/registrierkassen/{registrierkasseUuid}", {
      registrierkasseUuid,
    }, { before: options.before, after: options.after });
  }

  exportHtml(belegUuid: string): Promise<ExportResult> {
    return requestExport(this.config, "/export/html/belege/{belegUuid}", { belegUuid });
  }

  exportPdf(belegUuid: string): Promise<ExportResult> {
    return requestExport(this.config, "/export/pdf/belege/{belegUuid}", { belegUuid });
  }

  exportQr(belegUuid: string): Promise<ExportResult> {
    return requestExport(this.config, "/export/qr/belege/{belegUuid}", { belegUuid });
  }

  exportThermalPrint(belegUuid: string, options: ThermalPrintOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/thermal-print/belege/{belegUuid}", { belegUuid }, {
      qr: options.qr,
      width: options.width,
      dialect: options.dialect,
      encoding: options.encoding,
    });
  }

  exportXls(registrierkasseUuid: string, options: DateRangeOptions = {}): Promise<ExportResult> {
    return requestExport(this.config, "/export/xls/registrierkassen/{registrierkasseUuid}/belege", {
      registrierkasseUuid,
    }, { before: options.before, after: options.after });
  }

  getRegistrierkasse(registrierkasseUuid: string): Promise<Registrierkasse> {
    return requestJson<Registrierkasse>(
      this.config,
      "GET",
      "/registrierkassen/{registrierkasseUuid}",
      { pathParams: { registrierkasseUuid }, accept: "application/json" }
    );
  }

  createAbschluss(
    registrierkasseUuid: string,
    daten: Abschlussbelegdaten
  ): Promise<CreatedResult> {
    return requestCreated(
      this.config,
      "POST",
      "/registrierkassen/{registrierkasseUuid}/abschluss",
      { pathParams: { registrierkasseUuid }, body: daten, accept: "application/json" }
    );
  }

  getBelege(registrierkasseUuid: string, options: BelegFormatOption): Promise<Belege> {
    return requestJson<Belege>(this.config, "GET", "/registrierkassen/{registrierkasseUuid}/belege", {
      pathParams: { registrierkasseUuid },
      accept: "application/json",
      query: {
        format: options.format,
        order: options.order,
        limit: options.limit,
        offset: options.offset,
        before: options.before,
        after: options.after,
        gte: options.gte,
        lte: options.lte,
      },
    });
  }

  getBeleg(registrierkasseUuid: string, belegUuid: string): Promise<Beleg> {
    return requestJson<Beleg>(
      this.config,
      "GET",
      "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
      { pathParams: { registrierkasseUuid, belegUuid }, accept: "application/json" }
    );
  }

  addBeleg(registrierkasseUuid: string, belegUuid: string, daten: Belegdaten): Promise<CreatedResult> {
    return requestCreated(
      this.config,
      "PUT",
      "/registrierkassen/{registrierkasseUuid}/belege/{belegUuid}",
      { pathParams: { registrierkasseUuid, belegUuid }, body: daten, accept: "application/json" }
    );
  }

  getDEP(registrierkasseUuid: string): Promise<ExportResult> {
    return requestExport(this.config, "/registrierkassen/{registrierkasseUuid}/dep", {
      registrierkasseUuid,
    });
  }

  getMonatsbelege(registrierkasseUuid: string, options: MonatsbelegeOptions = {}): Promise<Monatsbeleg[]> {
    return requestJson<Monatsbeleg[]>(
      this.config,
      "GET",
      "/registrierkassen/{registrierkasseUuid}/monatsbelege",
      {
        pathParams: { registrierkasseUuid },
        accept: "application/json",
        query: { year: options.year, month: options.month },
      }
    );
  }
}

export function createClient(config: ClientConfig = {}): ObonoClient {
  return new ObonoClient(config);
}
