---
name: apisguru-apis-amazonaws-com-lightsail-2016-11-28-openapi
description: Call the Amazon Lightsail API (version 2016-11-28, 159 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-lightsail-2016-11-28-openapi. Use when a task mentions Amazon Lightsail or operations such as AllocateStaticIp, AttachCertificateToDistribution, AttachDisk.
---

# Amazon Lightsail

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Lightsail API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-lightsail-2016-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-lightsail-2016-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://lightsail.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 159 shown)

- `AllocateStaticIp` — `POST /#X-Amz-Target=Lightsail_20161128.AllocateStaticIp`: Allocates a static IP address.
- `AttachCertificateToDistribution` — `POST /#X-Amz-Target=Lightsail_20161128.AttachCertificateToDistribution`: Attaches an SSL/TLS certificate to your Amazon Lightsail content delivery network (CDN)…
- `AttachDisk` — `POST /#X-Amz-Target=Lightsail_20161128.AttachDisk`: Attaches a block storage disk to a running or stopped Lightsail instance and exposes it to the…
- `AttachInstancesToLoadBalancer` — `POST /#X-Amz-Target=Lightsail_20161128.AttachInstancesToLoadBalancer`: Attaches one or more Lightsail instances to a load balancer.
- `AttachLoadBalancerTlsCertificate` — `POST /#X-Amz-Target=Lightsail_20161128.AttachLoadBalancerTlsCertificate`: Attaches a Transport Layer Security (TLS) certificate to your load balancer.
- `AttachStaticIp` — `POST /#X-Amz-Target=Lightsail_20161128.AttachStaticIp`: Attaches a static IP address to a specific Amazon Lightsail instance.
- `CloseInstancePublicPorts` — `POST /#X-Amz-Target=Lightsail_20161128.CloseInstancePublicPorts`: Closes ports for a specific Amazon Lightsail instance.
- `CopySnapshot` — `POST /#X-Amz-Target=Lightsail_20161128.CopySnapshot`: Copies a manual snapshot of an instance or disk as another manual snapshot, or copies an automatic…
- `CreateBucket` — `POST /#X-Amz-Target=Lightsail_20161128.CreateBucket`: Creates an Amazon Lightsail bucket.
- `CreateBucketAccessKey` — `POST /#X-Amz-Target=Lightsail_20161128.CreateBucketAccessKey`: Creates a new access key for the specified Amazon Lightsail bucket.
- `CreateCertificate` — `POST /#X-Amz-Target=Lightsail_20161128.CreateCertificate`: Creates an SSL/TLS certificate for an Amazon Lightsail content delivery network (CDN) distribution…
- `CreateCloudFormationStack` — `POST /#X-Amz-Target=Lightsail_20161128.CreateCloudFormationStack`: Creates an AWS CloudFormation stack, which creates a new Amazon EC2 instance from an exported…
- `CreateContactMethod` — `POST /#X-Amz-Target=Lightsail_20161128.CreateContactMethod`: Creates an email or SMS text message contact method.
- `CreateContainerService` — `POST /#X-Amz-Target=Lightsail_20161128.CreateContainerService`: Creates an Amazon Lightsail container service.
- `CreateContainerServiceDeployment` — `POST /#X-Amz-Target=Lightsail_20161128.CreateContainerServiceDeployment`: Creates a deployment for your Amazon Lightsail container service.
- `CreateContainerServiceRegistryLogin` — `POST /#X-Amz-Target=Lightsail_20161128.CreateContainerServiceRegistryLogin`: Creates a temporary set of log in credentials that you can use to log in to the Docker process on…
- `CreateDisk` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDisk`: Creates a block storage disk that can be attached to an Amazon Lightsail instance in the same…
- `CreateDiskFromSnapshot` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDiskFromSnapshot`: Creates a block storage disk from a manual or automatic snapshot of a disk.
- `CreateDiskSnapshot` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDiskSnapshot`: Creates a snapshot of a block storage disk.
- `CreateDistribution` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDistribution`: Creates an Amazon Lightsail content delivery network (CDN) distribution.
- `CreateDomain` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDomain`: Creates a domain resource for the specified domain (e.g., example.com).
- `CreateDomainEntry` — `POST /#X-Amz-Target=Lightsail_20161128.CreateDomainEntry`: Creates one of the following domain name system (DNS) records in a domain DNS zone: Address (A)…
- `CreateGUISessionAccessDetails` — `POST /#X-Amz-Target=Lightsail_20161128.CreateGUISessionAccessDetails`: Creates two URLs that are used to access a virtual computer’s graphical user interface (GUI)…
- `CreateInstanceSnapshot` — `POST /#X-Amz-Target=Lightsail_20161128.CreateInstanceSnapshot`: Creates a snapshot of a specific virtual private server, or instance .
- `CreateInstances` — `POST /#X-Amz-Target=Lightsail_20161128.CreateInstances`: Creates one or more Amazon Lightsail instances.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-lightsail-2016-11-28-openapi/`.
