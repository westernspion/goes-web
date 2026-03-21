"""Configuration for the GOES Web Management Interface."""

import os
from pathlib import Path

# Base paths — override with GOES_DATA_DIR env var for Docker
BASE_DIR = Path(os.environ.get("GOES_DATA_DIR", "/home/bradley/satellite_stuff"))
DATA_DIRS = {
    "goes19": BASE_DIR / "goes19",
    "emwin": BASE_DIR / "emwin",
    "nws": BASE_DIR / "nws",
    "assets": BASE_DIR / "assets",
}

# Database directory — override with GOES_DB_DIR for Docker (named volume)
DB_DIR = Path(os.environ.get("GOES_DB_DIR", str(BASE_DIR)))
DB_PATH = DB_DIR / "goes-web.db"

# Thumbnail cache — override with GOES_THUMBNAIL_CACHE_DIR for Docker overlay
THUMBNAIL_CACHE_DIR = Path(
    os.environ.get("GOES_THUMBNAIL_CACHE_DIR", str(BASE_DIR / ".thumbnail_cache"))
)

# Host agent Unix socket — set in Docker, absent on bare-metal
HOST_AGENT_SOCKET = os.environ.get("GOES_AGENT_SOCKET", "")

# StatsD UDP port for goesrecv metrics
STATSD_PORT = int(os.environ.get("GOES_STATSD_PORT", "8125"))

# Frontend dist directory
FRONTEND_DIST_DIR = Path(
    os.environ.get(
        "GOES_FRONTEND_DIST",
        str(Path(__file__).parent.parent / "frontend" / "dist"),
    )
)

# Log configuration - using systemd journal
USE_JOURNALCTL = False

# Log files (used if USE_JOURNALCTL is False)
ALLOWED_LOGS = {
    "goesrecv": BASE_DIR / "goesrecv.log",
    "goesproc": BASE_DIR / "goesproc.log",
}

# Systemd service names for journalctl
JOURNAL_SERVICES = {
    "goesproc": "goesproc.service",
    "goesrecv": "goesrecv.service",
}

# Services that can be controlled via systemctl (local only)
ALLOWED_SERVICES = ["goesproc"]

# Server configuration
HOST = "0.0.0.0"
PORT = 8080

# File browsing
ALLOWED_EXTENSIONS = {
    "image": [".png", ".jpg", ".jpeg", ".gif", ".webp"],
    "text": [".txt", ".json", ".xml", ".html"],
    "data": [".nc", ".bin"],
}
