#!/bin/bash
# GOES Web Management Interface - Startup Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

echo "=== GOES Web Management Interface ==="
echo ""

# Check if Python virtual environment exists
if [ ! -d "$BACKEND_DIR/venv" ]; then
    echo "Creating Python virtual environment..."
    python3 -m venv "$BACKEND_DIR/venv"
fi

# Activate virtual environment and install dependencies
echo "Installing Python dependencies..."
source "$BACKEND_DIR/venv/bin/activate"
pip install -q -r "$BACKEND_DIR/requirements.txt"

# Check if frontend is built
if [ ! -d "$FRONTEND_DIR/dist" ]; then
    echo "Frontend not built. Building now..."
    if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
        echo "Installing npm dependencies..."
        cd "$FRONTEND_DIR"
        npm install
    fi
    cd "$FRONTEND_DIR"
    npm run build
fi

# Start the server
echo ""
echo "Starting GOES Web server on http://0.0.0.0:8080"
echo "Press Ctrl+C to stop"
echo ""

cd "$BACKEND_DIR"
exec python -m uvicorn main:app --host 0.0.0.0 --port 8080
