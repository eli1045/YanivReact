# Yaniv React

Final project implementation of the Yaniv card game with a React client, an
Express server and a local SQLite database.

## Project Structure

- `yaniv-client` - React/Vite client
- `yaniv-server` - Express API and SQLite database

## Run Locally

Open two terminals from the project root.

Server:

```bash
cd yaniv-server
npm install
npm start
```

Client:

```bash
cd yaniv-client
npm install
npm start
```

The client runs on Vite's local port, usually `http://127.0.0.1:5173`.
The server runs on `http://localhost:5050`.

## Available Scripts

Client:

```bash
npm start
npm test
npm run lint
npm run build
```

Server:

```bash
npm start
npm test
```

## Main Features

- Signup and login
- Guest entry
- Profile and edit profile
- Machine game
- Online showdown with automatic matchmaking
- Online tournament with automatic four-player matchmaking
- Victory summary screen
- Instructions and settings
- Local SQLite statistics for registered users

## Player Access

- Guests can play against the computer.
- Guests can play online showdown.
- Tournament mode is only for registered users.
- Guest games are not saved to registered-user statistics.

## Database

The SQLite database is created automatically at `yaniv-server/yaniv.db` when the
server starts. This file is local only and is ignored by Git.

## Tests

The client includes Yaniv rule tests. The server includes authentication,
database and online-game logic tests.
