# J.A.R.V.I.S. Local PC Agent

A small Python script that runs on your PC and executes the commands you
issue from the Jarvis HUD in your browser.

## Quick start

```bash
pip install requests pyautogui
export JARVIS_SERVER="https://YOUR-REPLIT-APP.replit.app/api"
python jarvis_agent.py
```

Within a few seconds the HUD's **Local Agent** pill should flip from
`OFFLINE` to `CONNECTED`. From there, every voice command, typed
directive, or quick-action button on the HUD will be queued and executed
on your machine.

## What it can do today

- Open Chrome / Calculator / Notepad / TextEdit / etc.
- Open arbitrary URLs (`abrir site youtube.com`)
- Type text via `pyautogui` (`digitar olá mundo`)
- Click, play/pause/skip media (Spotify or any media app)
- Take screenshots
- Lock the workstation
- Run a "defense protocol" (kill Chrome + open Task Manager)

Add more by editing `COMMAND_HANDLERS` in `jarvis_agent.py`.

## How it works

1. The Jarvis HUD sends commands to `POST /api/jarvis`.
2. The server matches them to an `intent` and queues a `pcCommand`.
3. The agent polls `GET /api/command` every second and executes whatever
   it receives. Each command is dispatched once.
4. The agent posts a heartbeat to `POST /api/agent/heartbeat` so the HUD
   can show the connection light.

## Security

This script runs real OS commands. Only run it on a trusted machine.
Review the handlers before adding new ones. If you expose your Replit
URL publicly, add an auth token check before going live.
