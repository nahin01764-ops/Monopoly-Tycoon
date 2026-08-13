# City Tycoon Online — Full Version

A 2–4 player real-time online Monopoly-style board game.

## Included
- Room create/join with 4-character room code
- 2–4 players
- Real-time Socket.IO synchronization
- 40-space board
- Dice rolling and movement
- Buy properties
- Rent
- Color groups
- Houses and hotels
- Mortgage/unmortgage
- Trading
- Chance / Community cards
- Tax
- Jail / Go to Jail / doubles rules
- Free parking
- Passing Start bonus
- Bankruptcy
- Winner detection
- Rematch
- In-game chat
- Mobile-first responsive UI
- Server-authoritative game state

## Run locally

Requirements: Node.js 18+

```bash
npm install
npm start
```

Open http://localhost:3000 on multiple phones/devices on the same network, or deploy the project to a Node-compatible host.

## Production notes

For a public game, use HTTPS/WSS and a persistent/shared store if you plan to run multiple server instances. This starter keeps live rooms in server memory so a single server instance is required.
