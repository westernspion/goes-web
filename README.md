# GOES-19 Web Management Interface

A modern web-based control and monitoring interface for GOES-19 satellite receivers running on Raspberry Pi. View real-time satellite imagery, manage receiver services, browse processed data files, and monitor system logs all from your browser.

> **Disclaimer:** This entire project was generated using AI (Claude by Anthropic). All code, configuration, and documentation were created through AI-assisted development.

## Screenshots

### Desktop View
![Desktop Dashboard](screenshots/desktop-dashboard.png)
*Dashboard showing service status, storage statistics, and recent satellite imagery*

### Mobile View
![Mobile View](screenshots/mobile-view.png)
*Responsive mobile interface for on-the-go monitoring*

### Sample GOES-19 False Color Image
![GOES-19 False Color](screenshots/goes19-false-color-sample.png)
*False color composite image captured from GOES-19 satellite*

## Features

- **Real-time Dashboard** - Monitor service status, disk usage, and view recent satellite captures
- **File Browser** - Navigate and preview GOES imagery with full-screen image viewing
- **Log Viewer** - Stream live logs from goesrecv and goesproc with search and filtering
- **Service Control** - Start, stop, and restart satellite receiver services directly from the UI
- **Responsive Design** - Works seamlessly on desktop, tablet, and mobile devices
- **Dark Theme** - Easy on the eyes during those late-night satellite tracking sessions

## Tech Stack

**Backend:**
- FastAPI (Python)
- Uvicorn ASGI Server
- Server-Sent Events for real-time log streaming

**Frontend:**
- React 18 with TypeScript
- Material-UI (MUI) component library
- TanStack React Query for data fetching
- Vite build system

## Deployment

This application is designed to run on your local network, typically on the same Raspberry Pi that runs your GOES satellite receiver.

### Access
- **Local:** `http://localhost:8080`
- **Home Network:** `http://<raspberry-pi-ip>:8080`

### Quick Start

```bash
# Clone the repository
git clone <repository-url>
cd goes-web

# Run the start script (handles all setup)
./start.sh
```

The start script will:
1. Create a Python virtual environment
2. Install Python dependencies
3. Install Node.js dependencies
4. Build the frontend
5. Start the server on port 8080

### Service Control Setup

To enable service control from the web interface, add passwordless sudo permissions:

```bash
sudo visudo -f /etc/sudoers.d/goes-services
```

Add the following lines:
```
pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesrecv.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl start goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl stop goesproc.service
pi ALL=(ALL) NOPASSWD: /bin/systemctl restart goesproc.service
```

## Data Directories

The application monitors these directories in `/home/pi/goes_stuff/`:

| Directory | Description |
|-----------|-------------|
| `goes19/fd` | Full-disk GOES-19 satellite images |
| `goes19/false-color` | False-color composite imagery |
| `goes19/m1` | Mesoscale mode 1 imagery |
| `emwin` | NOAA EMWIN weather data feeds |
| `nws` | National Weather Service products |

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Health check |
| `GET /api/storage` | Disk usage statistics |
| `GET /api/files/browse` | Directory listing |
| `GET /api/files/preview/{path}` | Image preview |
| `GET /api/logs/{name}/stream` | Real-time log streaming (SSE) |
| `POST /api/services/{name}/start` | Start a service |
| `POST /api/services/{name}/stop` | Stop a service |

## Requirements

- Raspberry Pi (or similar Linux system)
- Python 3.10+
- Node.js 18+
- Active GOES satellite receiver setup (goesrecv, goesproc)

## License

MIT License - Feel free to use and modify as needed.

---

*Built with AI assistance for the amateur radio and weather satellite enthusiast community.*
