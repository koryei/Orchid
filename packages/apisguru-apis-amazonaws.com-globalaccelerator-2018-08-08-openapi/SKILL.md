---
name: apisguru-apis-amazonaws-com-globalaccelerator-2018-08-08-openapi
description: Call the AWS Global Accelerator API (version 2018-08-08, 49 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-globalaccelerator-2018-08-08-openapi. Use when a task mentions AWS Global Accelerator or operations such as AddCustomRoutingEndpoints, AddEndpoints, AdvertiseByoipCidr.
---

# AWS Global Accelerator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Global Accelerator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-globalaccelerator-2018-08-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-globalaccelerator-2018-08-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://globalaccelerator.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 49 shown)

- `AddCustomRoutingEndpoints` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.AddCustomRoutingEndpoints`: Associate a virtual private cloud (VPC) subnet endpoint with your custom routing accelerator.
- `AddEndpoints` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.AddEndpoints`: Add endpoints to an endpoint group.
- `AdvertiseByoipCidr` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.AdvertiseByoipCidr`: Advertises an IPv4 address range that is provisioned for use with your Amazon Web Services…
- `AllowCustomRoutingTraffic` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.AllowCustomRoutingTraffic`: Specify the Amazon EC2 instance (destination) IP addresses and ports for a VPC subnet endpoint…
- `CreateAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateAccelerator`: Create an accelerator.
- `CreateCustomRoutingAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateCustomRoutingAccelerator`: Create a custom routing accelerator.
- `CreateCustomRoutingEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateCustomRoutingEndpointGroup`: Create an endpoint group for the specified listener for a custom routing accelerator.
- `CreateCustomRoutingListener` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateCustomRoutingListener`: Create a listener to process inbound connections from clients to a custom routing accelerator.
- `CreateEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateEndpointGroup`: Create an endpoint group for the specified listener.
- `CreateListener` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.CreateListener`: Create a listener to process inbound connections from clients to an accelerator.
- `DeleteAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteAccelerator`: Delete an accelerator.
- `DeleteCustomRoutingAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteCustomRoutingAccelerator`: Delete a custom routing accelerator.
- `DeleteCustomRoutingEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteCustomRoutingEndpointGroup`: Delete an endpoint group from a listener for a custom routing accelerator.
- `DeleteCustomRoutingListener` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteCustomRoutingListener`: Delete a listener for a custom routing accelerator.
- `DeleteEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteEndpointGroup`: Delete an endpoint group from a listener.
- `DeleteListener` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeleteListener`: Delete a listener from an accelerator.
- `DenyCustomRoutingTraffic` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DenyCustomRoutingTraffic`: Specify the Amazon EC2 instance (destination) IP addresses and ports for a VPC subnet endpoint…
- `DeprovisionByoipCidr` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DeprovisionByoipCidr`: Releases the specified address range that you provisioned to use with your Amazon Web Services…
- `DescribeAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeAccelerator`: Describe an accelerator.
- `DescribeAcceleratorAttributes` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeAcceleratorAttributes`: Describe the attributes of an accelerator.
- `DescribeCustomRoutingAccelerator` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeCustomRoutingAccelerator`: Describe a custom routing accelerator.
- `DescribeCustomRoutingAcceleratorAttributes` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeCustomRoutingAcceleratorAttributes`: Describe the attributes of a custom routing accelerator.
- `DescribeCustomRoutingEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeCustomRoutingEndpointGroup`: Describe an endpoint group for a custom routing accelerator.
- `DescribeCustomRoutingListener` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeCustomRoutingListener`: The description of a listener for a custom routing accelerator.
- `DescribeEndpointGroup` — `POST /#X-Amz-Target=GlobalAccelerator_V20180706.DescribeEndpointGroup`: Describe an endpoint group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-globalaccelerator-2018-08-08-openapi/`.
