import type { EndpointRow } from "./row";

// Accounts, DNS records and domains.
export const PART_1: EndpointRow[] = [
  ["GET", "/accounts", "GetAccounts"],
  ["POST", "/accounts", "CreateAccount"],
  ["GET", "/accounts/{accountId}", "GetAccount"],
  ["GET", "/dns/{domainName}/records", "GetDnsRecords"],
  ["POST", "/dns/{domainName}/records", "CreateDnsRecord"],
  ["DELETE", "/dns/{domainName}/records/{recordId}", "DeleteDnsRecord"],
  ["GET", "/dns/{domainName}/records/{recordId}", "GetDnsRecord"],
  ["PUT", "/dns/{domainName}/records/{recordId}", "UpdateDnsRecord"],
  ["GET", "/domains", "GetDomains"],
  ["POST", "/domains/registrations", "Register"],
  ["POST", "/domains/transfers", "Transfer"],
  ["GET", "/domains/{domainName}", "GetDomain"],
  ["PUT", "/domains/{domainName}/nameservers", "EditNameServers"],
  ["PUT", "/domains/{domainName}/renew", "ConfigureDomain"],
];
