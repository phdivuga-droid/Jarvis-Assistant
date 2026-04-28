"""
J.A.R.V.I.S. Local PC Agent
============================

This script runs on your PC and executes commands queued by the Jarvis HUD
running in your browser. It polls the server every second for new commands,
executes them locally (open apps, type text, control media, etc.), and
sends a heartbeat so the HUD knows you're connected.

USAGE
-----
1) Install deps:
       pip install requests pyautogui

2) Set the SERVER_URL below to your published Replit URL (or local URL).
   It must point at the API base path, e.g. https://your-app.replit.app/api

3) Run:
       python jarvis_agent.py

You should see the HUD's "Local Agent" pill flip to CONNECTED within a few
seconds.

SECURITY NOTE
-------------
This script runs real OS commands on your machine. Only run it on a
trusted machine and review the COMMAND_HANDLERS before adding more.
"""

import os
import platform
import sys
import time
import webbrowser

import requests

try:
    import pyautogui  # noqa: F401
    HAS_PYAUTOGUI = True
except ImportError:
    HAS_PYAUTOGUI = False
    print("[warn] pyautogui not installed — install it for typing/clicking/media keys.")

# ─── CONFIG ───────────────────────────────────────────────────────────────────
SERVER_URL = os.environ.get(
    "JARVIS_SERVER",
    "http://localhost:80/api",  # change to your replit URL + /api
)
AGENT_NAME = os.environ.get("JARVIS_AGENT_NAME", platform.node() or "default")
POLL_INTERVAL_SEC = 1.0
HEARTBEAT_EVERY_N_POLLS = 10

IS_WINDOWS = platform.system() == "Windows"
IS_MAC = platform.system() == "Darwin"


# ─── ACTION HANDLERS ──────────────────────────────────────────────────────────
def open_chrome():
    if IS_WINDOWS:
        os.system("start chrome")
    elif IS_MAC:
        os.system("open -a 'Google Chrome'")
    else:
        os.system("google-chrome &")


def open_calc():
    if IS_WINDOWS:
        os.system("calc")
    elif IS_MAC:
        os.system("open -a Calculator")
    else:
        os.system("gnome-calculator &")


def open_notepad():
    if IS_WINDOWS:
        os.system("notepad")
    elif IS_MAC:
        os.system("open -a TextEdit")
    else:
        os.system("gedit &")


def open_web(url: str):
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    webbrowser.open(url)


def type_text(text: str):
    if HAS_PYAUTOGUI:
        pyautogui.write(text, interval=0.02)


def mouse_click():
    if HAS_PYAUTOGUI:
        pyautogui.click()


def media_play_pause():
    if HAS_PYAUTOGUI:
        pyautogui.press("playpause")


def media_next():
    if HAS_PYAUTOGUI:
        pyautogui.press("nexttrack")


def screenshot():
    if HAS_PYAUTOGUI:
        out = os.path.expanduser(f"~/jarvis_screenshot_{int(time.time())}.png")
        pyautogui.screenshot(out)
        print(f"[ok] Screenshot saved to {out}")


def lock_pc():
    if IS_WINDOWS:
        os.system("rundll32.exe user32.dll,LockWorkStation")
    elif IS_MAC:
        os.system("pmset displaysleepnow")
    else:
        os.system("xdg-screensaver lock")


def system_status():
    print(f"[status] platform={platform.platform()} cpu={platform.processor() or 'n/a'}")


def defense_mode():
    print("[defense] engaging defense protocol")
    if IS_WINDOWS:
        os.system("taskkill /f /im chrome.exe")
        os.system("start taskmgr")
    elif IS_MAC:
        os.system("pkill -x 'Google Chrome'")
        os.system("open -a 'Activity Monitor'")
    else:
        os.system("pkill chrome")
        os.system("gnome-system-monitor &")


COMMAND_HANDLERS = {
    "open_chrome": open_chrome,
    "open_calc": open_calc,
    "open_notepad": open_notepad,
    "mouse_click": mouse_click,
    "media_play_pause": media_play_pause,
    "media_next": media_next,
    "screenshot": screenshot,
    "lock_pc": lock_pc,
    "system_status": system_status,
    "defense_mode": defense_mode,
}


def execute(cmd: str):
    if not cmd:
        return
    print(f"[cmd] {cmd}")
    if cmd in COMMAND_HANDLERS:
        try:
            COMMAND_HANDLERS[cmd]()
        except Exception as exc:
            print(f"[err] handler failed: {exc}")
        return
    if cmd.startswith("open_web:"):
        open_web(cmd.split(":", 1)[1])
        return
    if cmd.startswith("type:"):
        type_text(cmd.split(":", 1)[1])
        return
    print(f"[warn] unknown command: {cmd}")


# ─── MAIN LOOP ────────────────────────────────────────────────────────────────
def main():
    print(f"[boot] J.A.R.V.I.S. Agent | server={SERVER_URL} | name={AGENT_NAME}")
    poll_count = 0
    while True:
        try:
            if poll_count % HEARTBEAT_EVERY_N_POLLS == 0:
                requests.post(
                    f"{SERVER_URL}/agent/heartbeat",
                    json={"agentName": AGENT_NAME, "metadata": {"os": platform.platform()}},
                    timeout=5,
                )

            res = requests.get(f"{SERVER_URL}/command", timeout=5).json()
            cmd = res.get("command")
            if cmd:
                execute(cmd)

        except KeyboardInterrupt:
            print("\n[shutdown] agent stopping.")
            sys.exit(0)
        except Exception as exc:
            print(f"[net] {exc}")
            time.sleep(2)

        poll_count += 1
        time.sleep(POLL_INTERVAL_SEC)


if __name__ == "__main__":
    main()
