/**
 * Wire types for the 1Password Connect API (v1.5.7).
 *
 * These mirror `components.schemas` of the published OpenAPI document.
 */

/** Error envelope returned for every non-2xx response. */
export interface ErrorResponse {
  /** A message detailing the error. */
  message?: string;
  /** HTTP status code. */
  status?: number;
}

/** A single API request recorded by the server. */
export interface ApiRequest {
  action?: "READ" | "CREATE" | "UPDATE" | "DELETE";
  actor?: {
    account?: string;
    id?: string;
    jti?: string;
    requestIp?: string;
    userAgent?: string;
  };
  requestId?: string;
  resource?: {
    item?: { id?: string };
    itemVersion?: number;
    type?: "ITEM" | "VAULT";
    vault?: { id?: string };
  };
  result?: "SUCCESS" | "DENY";
  timestamp?: string;
}

/** The state of a registered server dependency. */
export interface ServiceDependency {
  message?: string;
  service?: string;
  status?: string;
}

/** Health report of the Connect server. */
export interface HealthReport {
  dependencies?: ServiceDependency[];
  name: string;
  version: string;
}

/** Character set recipe used to generate field values. */
export interface GeneratorRecipe {
  characterSets?: Array<"LETTERS" | "DIGITS" | "SYMBOLS">;
  excludeCharacters?: string;
  length?: number;
}

/** A single field of an Item. */
export interface Field {
  entropy?: number;
  generate?: boolean;
  id: string;
  label?: string;
  purpose?: "" | "USERNAME" | "PASSWORD" | "NOTES";
  recipe?: GeneratorRecipe;
  section?: { id?: string };
  type: "STRING" | "EMAIL" | "CONCEALED" | "URL" | "TOTP" | "DATE" | "MONTH_YEAR" | "MENU";
  value?: string;
}

/** A file attached to an Item. */
export interface File {
  content?: string;
  content_path?: string;
  id?: string;
  name?: string;
  section?: { id?: string };
  size?: number;
}

/** Core attributes shared by Items and FullItems. */
export interface Item {
  category:
    | "LOGIN"
    | "PASSWORD"
    | "API_CREDENTIAL"
    | "SERVER"
    | "DATABASE"
    | "CREDIT_CARD"
    | "MEMBERSHIP"
    | "PASSPORT"
    | "SOFTWARE_LICENSE"
    | "OUTDOOR_LICENSE"
    | "SECURE_NOTE"
    | "WIRELESS_ROUTER"
    | "BANK_ACCOUNT"
    | "DRIVER_LICENSE"
    | "IDENTITY"
    | "REWARD_PROGRAM"
    | "DOCUMENT"
    | "EMAIL_ACCOUNT"
    | "SOCIAL_SECURITY_NUMBER"
    | "MEDICAL_RECORD"
    | "SSH_KEY"
    | "CUSTOM";
  createdAt?: string;
  favorite?: boolean;
  id?: string;
  lastEditedBy?: string;
  state?: "ARCHIVED" | "DELETED";
  tags?: string[];
  title?: string;
  updatedAt?: string;
  urls?: Array<{ href: string; label?: string; primary?: boolean }>;
  vault: { id?: string };
  version?: number;
}

/** An Item including its fields, files and sections. */
export type FullItem = Item & {
  fields?: Field[];
  files?: File[];
  sections?: Array<{ id?: string; label?: string }>;
};

/** A single RFC6902 JSON Patch operation. */
export interface PatchOperation {
  op: "add" | "remove" | "replace";
  path: string;
  value?: unknown;
}

/** An RFC6902 JSON Patch document. */
export type Patch = PatchOperation[];

/** A Vault and its metadata. */
export interface Vault {
  attributeVersion?: number;
  contentVersion?: number;
  createdAt?: string;
  description?: string;
  id?: string;
  items?: number;
  name?: string;
  type?: "USER_CREATED" | "PERSONAL" | "EVERYONE" | "TRANSFER";
  updatedAt?: string;
}
