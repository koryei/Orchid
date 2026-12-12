---
name: apisguru-apis-amazonaws-com-route53domains-2014-05-15-openapi
description: Call the Amazon Route 53 Domains API (version 2014-05-15, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53domains-2014-05-15-openapi. Use when a task mentions Amazon Route 53 Domains or operations such as AcceptDomainTransferFromAnotherAwsAccount, AssociateDelegationSignerToDomain, CancelDomainTransferToAnotherAwsAccount.
---

# Amazon Route 53 Domains

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Route 53 Domains API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53domains-2014-05-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53domains-2014-05-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://route53domains.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `AcceptDomainTransferFromAnotherAwsAccount` — `POST /#X-Amz-Target=Route53Domains_v20140515.AcceptDomainTransferFromAnotherAwsAccount`: Accepts the transfer of a domain from another Amazon Web Services account to the currentAmazon Web…
- `AssociateDelegationSignerToDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.AssociateDelegationSignerToDomain`: Creates a delegation signer (DS) record in the registry zone for this domain name.
- `CancelDomainTransferToAnotherAwsAccount` — `POST /#X-Amz-Target=Route53Domains_v20140515.CancelDomainTransferToAnotherAwsAccount`: Cancels the transfer of a domain from the current Amazon Web Services account to another Amazon…
- `CheckDomainAvailability` — `POST /#X-Amz-Target=Route53Domains_v20140515.CheckDomainAvailability`: This operation checks the availability of one domain name.
- `CheckDomainTransferability` — `POST /#X-Amz-Target=Route53Domains_v20140515.CheckDomainTransferability`: Checks whether a domain name can be transferred to Amazon Route 53.
- `DeleteDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.DeleteDomain`: This operation deletes the specified domain.
- `DeleteTagsForDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.DeleteTagsForDomain`: This operation deletes the specified tags for a domain.
- `DisableDomainAutoRenew` — `POST /#X-Amz-Target=Route53Domains_v20140515.DisableDomainAutoRenew`: This operation disables automatic renewal of domain registration for the specified domain.
- `DisableDomainTransferLock` — `POST /#X-Amz-Target=Route53Domains_v20140515.DisableDomainTransferLock`: This operation removes the transfer lock on the domain (specifically the clientTransferProhibited…
- `DisassociateDelegationSignerFromDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.DisassociateDelegationSignerFromDomain`: Deletes a delegation signer (DS) record in the registry zone for this domain name.
- `EnableDomainAutoRenew` — `POST /#X-Amz-Target=Route53Domains_v20140515.EnableDomainAutoRenew`: This operation configures Amazon Route 53 to automatically renew the specified domain before the…
- `EnableDomainTransferLock` — `POST /#X-Amz-Target=Route53Domains_v20140515.EnableDomainTransferLock`: This operation sets the transfer lock on the domain (specifically the clientTransferProhibited…
- `GetContactReachabilityStatus` — `POST /#X-Amz-Target=Route53Domains_v20140515.GetContactReachabilityStatus`: For operations that require confirmation that the email address for the registrant contact is…
- `GetDomainDetail` — `POST /#X-Amz-Target=Route53Domains_v20140515.GetDomainDetail`: This operation returns detailed information about a specified domain that is associated with the…
- `GetDomainSuggestions` — `POST /#X-Amz-Target=Route53Domains_v20140515.GetDomainSuggestions`: The GetDomainSuggestions operation returns a list of suggested domain names.
- `GetOperationDetail` — `POST /#X-Amz-Target=Route53Domains_v20140515.GetOperationDetail`: This operation returns the current status of an operation that is not completed.
- `ListDomains` — `POST /#X-Amz-Target=Route53Domains_v20140515.ListDomains`: This operation returns all the domain names registered with Amazon Route 53 for the current Amazon…
- `ListOperations` — `POST /#X-Amz-Target=Route53Domains_v20140515.ListOperations`: Returns information about all of the operations that return an operation ID and that have ever…
- `ListPrices` — `POST /#X-Amz-Target=Route53Domains_v20140515.ListPrices`: Lists the following prices for either all the TLDs supported by Route 53, or the specified TLD…
- `ListTagsForDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.ListTagsForDomain`: This operation returns all of the tags that are associated with the specified domain.
- `PushDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.PushDomain`: Moves a domain from Amazon Web Services to another registrar.
- `RegisterDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.RegisterDomain`: This operation registers a domain.
- `RejectDomainTransferFromAnotherAwsAccount` — `POST /#X-Amz-Target=Route53Domains_v20140515.RejectDomainTransferFromAnotherAwsAccount`: Rejects the transfer of a domain from another Amazon Web Services account to the current Amazon…
- `RenewDomain` — `POST /#X-Amz-Target=Route53Domains_v20140515.RenewDomain`: This operation renews a domain for the specified number of years.
- `ResendContactReachabilityEmail` — `POST /#X-Amz-Target=Route53Domains_v20140515.ResendContactReachabilityEmail`: For operations that require confirmation that the email address for the registrant contact is…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53domains-2014-05-15-openapi/`.
