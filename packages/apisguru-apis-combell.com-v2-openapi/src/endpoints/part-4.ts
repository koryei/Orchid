import type { EndpointRow } from "./row";

// MySql databases, provisioning jobs, servicepacks, SSH, SSL and Windows hostings.
export const PART_4: EndpointRow[] = [
  ["GET", "/mysqldatabases", "GetMySqlDatabases"],
  ["POST", "/mysqldatabases", "CreateMySqlDatabase"],
  ["DELETE", "/mysqldatabases/{databaseName}", "DeleteDatabase"],
  ["GET", "/mysqldatabases/{databaseName}", "GetMySqlDatabase"],
  ["GET", "/mysqldatabases/{databaseName}/users", "GetDatabaseUsers"],
  ["POST", "/mysqldatabases/{databaseName}/users", "CreateMySqlUser"],
  ["DELETE", "/mysqldatabases/{databaseName}/users/{userName}", "DeleteDatabaseUser"],
  ["PUT", "/mysqldatabases/{databaseName}/users/{userName}/password", "ChangeDatabaseUserPassword"],
  ["PUT", "/mysqldatabases/{databaseName}/users/{userName}/status", "ChangeDatabaseUserStatus"],
  ["GET", "/provisioningjobs/{jobId}", "GetProvisioningJob"],
  ["GET", "/servicepacks", "Servicepacks"],
  ["GET", "/ssh", "GetAllSshKeys"],
  ["GET", "/sslcertificaterequests", "GetSslCertificateRequests"],
  ["POST", "/sslcertificaterequests", "AddSslCertificateRequest"],
  ["GET", "/sslcertificaterequests/{id}", "GetSslCertificateRequest"],
  ["PUT", "/sslcertificaterequests/{id}", "VerifySslCertificateRequestDomainValidations"],
  ["GET", "/sslcertificates", "GetSslCertificates"],
  ["GET", "/sslcertificates/{sha1Fingerprint}", "GetSslCertificate"],
  ["GET", "/sslcertificates/{sha1Fingerprint}/download", "DownloadCertificate"],
  ["GET", "/windowshostings", "GetWindowsHostings"],
  ["GET", "/windowshostings/{domainName}", "GetWindowsHosting"],
];
