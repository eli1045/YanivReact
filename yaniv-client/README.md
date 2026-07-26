# Yaniv React Client

React client for the Yaniv final project.

## Run The Project

Open two terminals:

```bash
cd yaniv-server
npm install
npm start
```

```bash
cd yaniv-client
npm install
npm start
```

The client runs with Vite and connects to the server on port `5050`.

The SQLite database is created automatically at `yaniv-server/yaniv.db` when
the server starts. The database file is local and is not committed to Git.

## Main Screens

- Welcome, login and signup
- Main menu
- Machine game
- Online showdown with automatic matchmaking
- Online tournament with automatic four-player matchmaking
- Victory summary screen
- Profile and edit profile
- Instructions and settings

## Game Flow

Machine game and online showdown move directly from the menu to the game screen. Online modes use automatic matchmaking. Tournament mode is available only for registered users.
