import type { Row } from "./types";

/** Locale and Storage operations. */
export const PART_4: readonly Row[] = [
  ["GET", "/locale", "localeGet"],
  ["GET", "/locale/continents", "localeGetContinents"],
  ["GET", "/locale/countries", "localeGetCountries"],
  ["GET", "/locale/countries/eu", "localeGetCountriesEU"],
  ["GET", "/locale/countries/phones", "localeGetCountriesPhones"],
  ["GET", "/locale/currencies", "localeGetCurrencies"],
  ["GET", "/locale/languages", "localeGetLanguages"],
  ["GET", "/storage/files", "storageListFiles"],
  ["POST", "/storage/files", "storageCreateFile"],
  ["DELETE", "/storage/files/{fileId}", "storageDeleteFile"],
  ["GET", "/storage/files/{fileId}", "storageGetFile"],
  ["PUT", "/storage/files/{fileId}", "storageUpdateFile"],
  ["GET", "/storage/files/{fileId}/download", "storageGetFileDownload"],
  ["GET", "/storage/files/{fileId}/preview", "storageGetFilePreview"],
  ["GET", "/storage/files/{fileId}/view", "storageGetFileView"],
];
