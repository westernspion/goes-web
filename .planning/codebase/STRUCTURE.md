# Codebase Structure

**Analysis Date:** 2026-02-14

## Directory Layout

```
goes-web/
├── backend/                # Python FastAPI backend
│   ├── routers/           # API endpoint modules
│   ├── main.py            # Application entry point
│   ├── config.py          # Configuration management
│   ├── database.py        # SQLite connection singleton
│   ├── middleware.py      # HTTP middleware
│   ├── goesrecv_stats.py  # StatsD UDP listener
│   ├── requirements.txt   # Python dependencies
│   └── venv/              # Virtual environment (dev only)
├── frontend/              # React SPA frontend
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/         # Route page components
│   │   ├── lib/           # Utility functions
│   │   ├── main.tsx       # React entry point
│   │   └── App.tsx        # Router configuration
│   ├── public/            # Static assets
│   ├── dist/              # Vite build output
│   ├── package.json       # Node dependencies
│   ├── tsconfig.json      # TypeScript config
│   └── vite.config.ts     # Vite build config
├── .planning/             # GSD documentation
│   └── codebase/          # Architecture docs
├── screenshots/           # Documentation images
├── docker-compose.yml     # Container orchestration
├── Dockerfile             # Container build
├── start.sh               # Development startup script
└── README.md              # Project documentation
```

## Directory Purposes

**`backend/`:**
- Purpose: Python backend API server
- Contains: FastAPI application, routers, database logic, configuration
- Key files: 
  - `main.py`: Application initialization and lifecycle
  - `config.py`: Environment-based configuration
  - `database.py`: SQLite connection management
  - `middleware.py`: HTTP request/response logging
  - `goesrecv_stats.py`: Background UDP listener for satellite stats

**`backend/routers/`:**
- Purpose: API endpoint modules grouped by resource type
- Contains: Router modules with FastAPI endpoint definitions
- Key files:
  - `files.py`: File browsing, download, preview, thumbnails (253 lines)
  - `services.py`: Systemd service control, goesrecv stats (217 lines)
  - `logs.py`: Log file reading and tailing
  - `access_logs.py`: Access log retrieval from database
  - `__init__.py`: Package marker

**`backend/venv/`:**
- Purpose: Python virtual environment for development
- Contains: Python packages and dependencies
- Generated: Yes (by `python -m venv venv`)
- Committed: No (in `.gitignore`)

**`frontend/src/`:**
- Purpose: React application source code
- Contains: TypeScript/TSX files for UI
- Key files:
  - `main.tsx`: React app initialization
  - `App.tsx`: Route configuration
  - `index.css`: Global styles

**`frontend/src/components/`:**
- Purpose: Reusable React components
- Contains: Feature components and UI primitives
- Subdirectories:
  - `ui/`: shadcn/ui components (17 files) - buttons, cards, dialogs, etc.
  - `EarthTimelapse/`: Satellite image timelapse viewer with GIF generation
  - `FileBrowser/`: File browsing interface
  - `GoesrecvStats/`: Real-time satellite receiver statistics
  - `Layout/`: Application shell with navigation
  - `LogViewer/`: Log file viewer
  - `ServiceControl/`: Systemd service management controls

**`frontend/src/pages/`:**
- Purpose: Route-level page components
- Contains: Top-level components for each route
- Key files:
  - `Dashboard.tsx`: Home page with stats and timelapses
  - `FileBrowser.tsx`: File browsing page wrapper
  - `Logs.tsx`: Log viewer page
  - `Services.tsx`: Service management page
  - `Visitors.tsx`: Access log analytics

**`frontend/src/lib/`:**
- Purpose: Shared utility functions
- Contains: Helper functions used across components
- Key files:
  - `utils.ts`: `cn()` function for conditional class names (clsx + tailwind-merge)

**`frontend/dist/`:**
- Purpose: Vite production build output
- Contains: Optimized JavaScript, CSS, HTML, assets
- Generated: Yes (by `npm run build`)
- Committed: No (in `.gitignore`)
- Served by: Backend at runtime (static file serving)

**`frontend/public/`:**
- Purpose: Static assets copied to dist
- Contains: Favicon, images, other static files
- Generated: No

**`frontend/node_modules/`:**
- Purpose: Node.js dependencies
- Generated: Yes (by `npm install`)
- Committed: No (in `.gitignore`)

**`.planning/`:**
- Purpose: GSD (Get Stuff Done) planning and documentation
- Contains: Phase plans, codebase analysis documents
- Generated: By GSD commands
- Committed: Yes

**`.planning/codebase/`:**
- Purpose: Codebase architecture and structure documentation
- Contains: ARCHITECTURE.md, STRUCTURE.md (this file)
- Generated: By `/gsd-map-codebase`
- Committed: Yes

**`screenshots/`:**
- Purpose: Documentation screenshots
- Contains: Application UI screenshots for README
- Generated: Manually
- Committed: Yes

## Key File Locations

**Entry Points:**
- `backend/main.py`: Backend server entry point
- `frontend/src/main.tsx`: Frontend application entry point
- `frontend/index.html`: HTML shell for SPA
- `docker-compose.yml`: Container orchestration entry

**Configuration:**
- `backend/config.py`: Backend configuration with environment variable parsing
- `backend/requirements.txt`: Python dependencies
- `frontend/package.json`: Node dependencies and scripts
- `frontend/tsconfig.json`: TypeScript compiler configuration
- `frontend/vite.config.ts`: Vite bundler configuration
- `docker-compose.yml`: Docker container configuration
- `Dockerfile`: Container build instructions

**Core Logic:**
- Backend API: `backend/routers/*.py`
- Frontend components: `frontend/src/components/*/`
- Frontend pages: `frontend/src/pages/*.tsx`
- Database: `backend/database.py`
- Stats collection: `backend/goesrecv_stats.py`

**Testing:**
- Not detected

**Database:**
- Schema: `backend/database.py` (SCHEMA constant)
- Runtime location: Configured via `GOES_DB_DIR` env var
  - Dev: `/home/bradley/satellite_stuff/goes-web.db`
  - Docker: `/data/db/goes-web.db` (named volume)

## Naming Conventions

**Python Files:**
- Module files: `snake_case.py` (e.g., `goesrecv_stats.py`, `access_logs.py`)
- Package markers: `__init__.py`

**TypeScript Files:**
- Components: `PascalCase.tsx` (e.g., `Dashboard.tsx`, `FileBrowser.tsx`)
- Utilities: `camelCase.ts` (e.g., `utils.ts`)
- Config: `camelCase.config.ts` (e.g., `vite.config.ts`)
- Entry point: `main.tsx`

**Directories:**
- Backend: `snake_case` (e.g., `routers/`)
- Frontend components: `PascalCase` (e.g., `EarthTimelapse/`, `FileBrowser/`)
- Frontend infrastructure: `lowercase` (e.g., `pages/`, `lib/`)
- UI components: `lowercase` (e.g., `ui/`)

**Component Files:**
- Pattern: Component directory matches component name
- Example: `components/EarthTimelapse/EarthTimelapse.tsx`
- UI components: Flat in `components/ui/` (e.g., `button.tsx`, `card.tsx`)

**Python Modules:**
- Pattern: Descriptive noun or verb phrase
- Examples: `database.py`, `middleware.py`, `goesrecv_stats.py`

**Router Files:**
- Pattern: Plural resource name
- Examples: `files.py`, `logs.py`, `services.py`, `access_logs.py`

## Where to Add New Code

**New API Endpoint:**
- If related to existing resource: Add to existing router in `backend/routers/`
- If new resource: Create new router file `backend/routers/new_resource.py`
  - Follow pattern: `router = APIRouter(prefix="/api/resource", tags=["resource"])`
  - Import and include in `backend/main.py`: `app.include_router(new_resource.router)`

**New Frontend Page:**
- Primary code: `frontend/src/pages/PageName.tsx`
- Add route in `frontend/src/App.tsx`: `<Route path="/page" element={<PageName />} />`
- Add navigation item in `frontend/src/components/Layout/Layout.tsx` if needed
- Tests: Not applicable (no test infrastructure)

**New React Component:**
- Feature component: `frontend/src/components/ComponentName/ComponentName.tsx`
  - Create directory for component
  - Component file matches directory name
- UI component: `frontend/src/components/ui/component-name.tsx`
  - Flat structure, lowercase with hyphens
  - Typically from shadcn/ui library

**New Backend Service/Utility:**
- Implementation: `backend/module_name.py` at root level
- Import in `backend/main.py` or relevant router
- Follow pattern of `goesrecv_stats.py` for background services

**New Configuration:**
- Backend: Add to `backend/config.py` with environment variable support
- Frontend: Add to `frontend/vite.config.ts` for build-time config
- Docker: Add environment variable to `docker-compose.yml`

**Utilities:**
- Backend: Add functions directly to relevant module or create new module in `backend/`
- Frontend shared helpers: `frontend/src/lib/utils.ts` or new file in `lib/`
- Component-specific helpers: Inline in component file

**Database Schema Changes:**
- Modify `SCHEMA` constant in `backend/database.py`
- No migration system - schema applied on startup via `CREATE TABLE IF NOT EXISTS`
- For existing deployments: Manual migration or recreate database

## Special Directories

**`frontend/dist/`:**
- Purpose: Vite production build output
- Generated: Yes (by `npm run build`)
- Committed: No
- Backend serves files from this directory in production

**`backend/venv/`:**
- Purpose: Python virtual environment
- Generated: Yes (by `python -m venv venv`)
- Committed: No
- Used only in development

**`frontend/node_modules/`:**
- Purpose: NPM dependencies
- Generated: Yes (by `npm install`)
- Committed: No
- Used in development and build process

**`backend/__pycache__/`:**
- Purpose: Python bytecode cache
- Generated: Yes (by Python interpreter)
- Committed: No
- Safe to delete, regenerates on next run

**`.planning/`:**
- Purpose: GSD planning documents
- Generated: By GSD commands (`/gsd-map-codebase`, `/gsd-plan-phase`, etc.)
- Committed: Yes
- Human-readable markdown documentation

**Thumbnail Cache (Runtime):**
- Location: Configured via `GOES_THUMBNAIL_CACHE_DIR`
  - Dev: `/home/bradley/satellite_stuff/.thumbnail_cache/`
  - Docker: `/data/thumbnails/` (named volume)
- Purpose: Cached resized images with MD5 hash filenames
- Generated: Yes (at runtime by `files.py` router)
- Committed: No (not in git tree)

**Database (Runtime):**
- Location: Configured via `GOES_DB_DIR`
  - Dev: `/home/bradley/satellite_stuff/goes-web.db`
  - Docker: `/data/db/goes-web.db` (named volume)
- Purpose: SQLite database for access logs
- Generated: Yes (at runtime by `database.py`)
- Committed: No (not in git tree)

## Import Path Patterns

**Backend Imports:**
- Absolute from project root: `from config import HOST, PORT`
- From routers: `from routers import files, logs, services`
- Standard library: `import asyncio`, `from pathlib import Path`
- Third-party: `from fastapi import FastAPI`

**Frontend Imports:**
- Path alias for src: `@/` maps to `frontend/src/`
- Components: `import { Button } from '@/components/ui/button'`
- Utilities: `import { cn } from '@/lib/utils'`
- Pages: Direct relative import in App.tsx
- Third-party: Named imports from npm packages

**TypeScript Path Resolution:**
- Configured in `tsconfig.json`: `"@/*": ["./src/*"]`
- Base URL: `"baseUrl": "."`
- Used consistently across all frontend files

---

*Structure analysis: 2026-02-14*
