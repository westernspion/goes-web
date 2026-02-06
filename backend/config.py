"""Configuration for the GOES Web Management Interface."""

from pathlib import Path

# Base paths
BASE_DIR = Path("/home/bradley/satellite_stuff")
DATA_DIRS = {
    "goes19": BASE_DIR / "goes19",
    "emwin": BASE_DIR / "emwin",
    "nws": BASE_DIR / "nws",
    "assets": BASE_DIR / "assets",
}

# Log configuration - using systemd journal
# Set to True to read from journalctl, False to read from log files
USE_JOURNALCTL = False

# Log files (used if USE_JOURNALCTL is False)
ALLOWED_LOGS = {
    "goesrecv": BASE_DIR / "goesrecv.log",
    "goesproc": BASE_DIR / "goesproc.log",
}

# Systemd service names for journalctl (used if USE_JOURNALCTL is True)
JOURNAL_SERVICES = {
    "goesproc": "goesproc.service",
    "goesrecv": "goesrecv.service",
}

# Services that can be controlled
ALLOWED_SERVICES = ["goesrecv", "goesproc"]

# Server configuration
HOST = "0.0.0.0"
PORT = 8080

# File browsing
ALLOWED_EXTENSIONS = {
    "image": [".png", ".jpg", ".jpeg", ".gif", ".webp"],
    "text": [".txt", ".json", ".xml", ".html"],
    "data": [".nc", ".bin"],
}
