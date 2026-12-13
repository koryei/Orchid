---
name: apisguru-apis-amazonaws-com-gamelift-2015-10-01-openapi
description: Call the Amazon GameLift API (version 2015-10-01, 104 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi. Use when a task mentions Amazon GameLift or operations such as AcceptMatch, ClaimGameServer, CreateAlias.
---

# Amazon GameLift

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon GameLift API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://gamelift.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 104 shown)

- `AcceptMatch` — `POST /#X-Amz-Target=GameLift.AcceptMatch`: Registers a player's acceptance or rejection of a proposed FlexMatch match.
- `ClaimGameServer` — `POST /#X-Amz-Target=GameLift.ClaimGameServer`: This operation is used with the Amazon GameLift FleetIQ solution and game server groups.
- `CreateAlias` — `POST /#X-Amz-Target=GameLift.CreateAlias`: Creates an alias for a fleet.
- `CreateBuild` — `POST /#X-Amz-Target=GameLift.CreateBuild`: Creates a new Amazon GameLift build resource for your game server binary files.
- `CreateFleet` — `POST /#X-Amz-Target=GameLift.CreateFleet`: Creates a fleet of Amazon Elastic Compute Cloud (Amazon EC2) instances to host your custom game…
- `CreateFleetLocations` — `POST /#X-Amz-Target=GameLift.CreateFleetLocations`: Adds remote locations to a fleet and begins populating the new locations with EC2 instances.
- `CreateGameServerGroup` — `POST /#X-Amz-Target=GameLift.CreateGameServerGroup`: This operation is used with the Amazon GameLift FleetIQ solution and game server groups.
- `CreateGameSession` — `POST /#X-Amz-Target=GameLift.CreateGameSession`: Creates a multiplayer game session for players in a specific fleet location.
- `CreateGameSessionQueue` — `POST /#X-Amz-Target=GameLift.CreateGameSessionQueue`: Creates a placement queue that processes requests for new game sessions.
- `CreateLocation` — `POST /#X-Amz-Target=GameLift.CreateLocation`: Creates a custom location for use in an Anywhere fleet.
- `CreateMatchmakingConfiguration` — `POST /#X-Amz-Target=GameLift.CreateMatchmakingConfiguration`: Defines a new matchmaking configuration for use with FlexMatch.
- `CreateMatchmakingRuleSet` — `POST /#X-Amz-Target=GameLift.CreateMatchmakingRuleSet`: Creates a new rule set for FlexMatch matchmaking.
- `CreatePlayerSession` — `POST /#X-Amz-Target=GameLift.CreatePlayerSession`: Reserves an open player slot in a game session for a player.
- `CreatePlayerSessions` — `POST /#X-Amz-Target=GameLift.CreatePlayerSessions`: Reserves open slots in a game session for a group of players.
- `CreateScript` — `POST /#X-Amz-Target=GameLift.CreateScript`: Creates a new script record for your Realtime Servers script.
- `CreateVpcPeeringAuthorization` — `POST /#X-Amz-Target=GameLift.CreateVpcPeeringAuthorization`: Requests authorization to create or delete a peer connection between the VPC for your Amazon…
- `CreateVpcPeeringConnection` — `POST /#X-Amz-Target=GameLift.CreateVpcPeeringConnection`: Establishes a VPC peering connection between a virtual private cloud (VPC) in an Amazon Web…
- `DeleteAlias` — `POST /#X-Amz-Target=GameLift.DeleteAlias`: Deletes an alias.
- `DeleteBuild` — `POST /#X-Amz-Target=GameLift.DeleteBuild`: Deletes a build.
- `DeleteFleet` — `POST /#X-Amz-Target=GameLift.DeleteFleet`: Deletes all resources and information related a fleet.
- `DeleteFleetLocations` — `POST /#X-Amz-Target=GameLift.DeleteFleetLocations`: Removes locations from a multi-location fleet.
- `DeleteGameServerGroup` — `POST /#X-Amz-Target=GameLift.DeleteGameServerGroup`: This operation is used with the Amazon GameLift FleetIQ solution and game server groups.
- `DeleteGameSessionQueue` — `POST /#X-Amz-Target=GameLift.DeleteGameSessionQueue`: Deletes a game session queue.
- `DeleteLocation` — `POST /#X-Amz-Target=GameLift.DeleteLocation`: Deletes a custom location.
- `DeleteMatchmakingConfiguration` — `POST /#X-Amz-Target=GameLift.DeleteMatchmakingConfiguration`: Permanently removes a FlexMatch matchmaking configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-gamelift-2015-10-01-openapi/`.
