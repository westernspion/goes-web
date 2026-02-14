# Coding Conventions

**Analysis Date:** 2026-02-14

## Naming Patterns

**Files:**
- Python: snake_case - `goesrecv_stats.py`, `database.py`, `access_logs.py`
- TypeScript/React: PascalCase for components - `ServiceControl.tsx`, `Dashboard.tsx`, `EarthTimelapse.tsx`
- TypeScript utilities: camelCase - `utils.ts`
- Config files: lowercase - `main.py`, `config.py`, `middleware.py`
- UI components: lowercase - `button.tsx`, `card.tsx`, `badge.tsx`

**Functions:**
- Python: snake_case - `get_storage_stats()`, `get_service_status()`, `is_path_safe()`
- TypeScript: camelCase - `formatBytes()`, `parseGoesTimestamp()`, `formatLocalTime()`
- React components: PascalCase - `ServiceControl()`, `Dashboard()`, `App()`
- Private/internal Python: leading underscore - `_parse_statsd_line()`, `_statsd_listener()`, `_agent_request()`

**Variables:**
- Python: snake_case - `full_path`, `cache_path`, `storage_stats`, `service_name`
- TypeScript: camelCase - `queryClient`, `isLoading`, `statusVariant`
- Constants: UPPER_SNAKE_CASE (Python) or UPPER_CASE (TypeScript)
  - `ALLOWED_SERVICES`, `BASE_DIR`, `DATA_DIRS`, `THUMBNAIL_CACHE_DIR`
  - `DEFAULT_IMAGE_TYPES`, `CONUS_IMAGE_TYPES`

**Types:**
- Python: PascalCase for Pydantic models - `ServiceStatus`, `ServiceAction`, `FileInfo`, `DirectoryListing`
- TypeScript: PascalCase for interfaces - `ServiceStatus`, `FileInfo`, `StorageStats`, `TimelapseProps`
- TypeScript: lowercase for union types - `type TimeRange = '24h' | '48h' | '72h'`

## Code Style

**Formatting:**
- Frontend: ESLint with TypeScript plugin
- Config: `frontend/.eslintrc.cjs`
- No Prettier config detected (using ESLint only)
- Indentation: 2 spaces (TypeScript), 4 spaces (Python)

**Linting:**
- Tool: ESLint (frontend only)
- Key rules:
  - `@typescript-eslint/recommended`
  - `react-hooks/recommended`
  - `react-refresh/only-export-components` (warn)
  - `@typescript-eslint/no-unused-vars` with `argsIgnorePattern: '^_'`
  - ES2020 environment
- Backend: No formal linter configured (follows Python conventions)

**TypeScript Config:**
- Strict mode enabled: `"strict": true`
- `noUnusedLocals: true`
- `noUnusedParameters: true`
- `noFallthroughCasesInSwitch: true`
- Target: ES2020
- JSX: react-jsx

**Python Style:**
- Type hints used extensively: `async def get_db() -> aiosqlite.Connection:`
- Modern type syntax: `list[str]`, `dict[str, Any]`, `tuple[str, float] | None`
- Docstrings for modules and public functions

## Import Organization

**Frontend Order:**
1. React and core libraries
   ```typescript
   import React from 'react'
   import ReactDOM from 'react-dom/client'
   import { BrowserRouter } from 'react-router-dom'
   ```
2. Third-party libraries
   ```typescript
   import { useQuery, useMutation } from '@tanstack/react-query'
   import { Play, Square, Loader2 } from 'lucide-react'
   import { toast } from 'sonner'
   ```
3. Local UI components (using alias)
   ```typescript
   import { Card, CardContent } from '@/components/ui/card'
   import { Button } from '@/components/ui/button'
   ```
4. Local utilities and pages
   ```typescript
   import { cn } from '@/lib/utils'
   import Dashboard from '@/pages/Dashboard'
   ```
5. CSS imports last
   ```typescript
   import './index.css'
   ```

**Backend Order:**
1. Standard library imports
   ```python
   import asyncio
   import json
   import logging
   from pathlib import Path
   from typing import Optional
   ```
2. Third-party libraries
   ```python
   from fastapi import APIRouter, HTTPException
   from pydantic import BaseModel
   ```
3. Local imports
   ```python
   from config import ALLOWED_SERVICES, HOST_AGENT_SOCKET
   from database import get_db
   ```

**Path Aliases:**
- `@/*` maps to `frontend/src/*` (configured in `frontend/tsconfig.json` and `frontend/vite.config.ts`)
- Used consistently throughout frontend: `@/components/ui/button`, `@/lib/utils`, `@/pages/Dashboard`

## Error Handling

**Backend Patterns:**
- FastAPI HTTPException for API errors with status codes and detail messages
  ```python
  if not is_path_safe(full_path):
      raise HTTPException(status_code=403, detail="Access denied")
  if not full_path.exists():
      raise HTTPException(status_code=404, detail="File not found")
  ```
- Try/except for external operations (filesystem, subprocess, database)
  ```python
  try:
      usage = shutil.disk_usage(BASE_DIR)
  except Exception as e:
      stats["disk"] = {"error": str(e)}
  ```
- Silent failure with logging for non-critical operations
  ```python
  try:
      await db.execute(...)
      await db.commit()
  except Exception:
      logger.exception("Failed to log access")
  ```
- Async subprocess error handling returns fallback responses
  ```python
  except Exception as e:
      return ServiceStatus(name=name, active=False, status="unknown", description=str(e))
  ```

**Frontend Patterns:**
- React Query error handling with Error type checking
  ```typescript
  if (error) {
    return (
      <Alert variant="error">
        <AlertDescription>
          Failed to load: {error instanceof Error ? error.message : 'Unknown error'}
        </AlertDescription>
      </Alert>
    )
  }
  ```
- Toast notifications for user-facing errors
  ```typescript
  onError: (error) => {
    toast.error(error instanceof Error ? error.message : 'Unknown error')
  }
  ```
- Mutation error handling with success/failure branches
  ```typescript
  onSuccess: (data) => {
    if (data.success) {
      toast.success(data.message)
    } else {
      toast.error(data.message)
    }
  }
  ```

## Logging

**Backend Framework:** Python `logging` module

**Patterns:**
- Module-level logger: `logger = logging.getLogger(__name__)`
- Info for lifecycle events: `logger.info("Database initialized at %s", DB_PATH)`
- Warning for recoverable errors: `logger.warning("Agent request failed, falling back to direct: %s", e)`
- Error for failures: `logger.error(f"Failed to bind to port {port}: {e}")`
- Exception for critical failures: `logger.exception("Failed to log access")`

**Frontend Framework:** `sonner` toast notifications

**Patterns:**
- Success notifications: `toast.success(data.message)`
- Error notifications: `toast.error(error.message)`
- Configured globally in `frontend/src/main.tsx` with dark theme
- No console logging in production code

## Comments

**When to Comment:**
- Module docstrings for all Python files
  ```python
  """Access-log middleware — logs HTTP requests to SQLite."""
  ```
- Function docstrings for public API endpoints
  ```python
  async def get_storage_stats():
      """Get storage statistics."""
  ```
- Inline comments for complex logic or gotchas
  ```python
  # Middleware (order matters — outermost first)
  # Skip noisy / recursive paths
  ```
- Timestamp format explanations
  ```typescript
  // Parse GOES filename timestamp to Date object
  // Format: OR_ABI-L2-CMIPF-M6CFC_G19_s20260300000213_e...
  ```

**JSDoc/TSDoc:**
- Not consistently used
- Type annotations via TypeScript interfaces preferred over JSDoc
- Inline comments for complex functions

## Function Design

**Size:**
- Backend: Functions range 10-80 lines, typically 20-40
- Frontend: Components range 50-200 lines, hooks kept small
- Complex operations broken into helper functions (`get_file_info`, `is_path_safe`, `parseGoesTimestamp`)

**Parameters:**
- Type hints mandatory (Python and TypeScript)
- Optional parameters with defaults: `lines: int = 500`, `size: int = Query(800, ge=100, le=1920)`
- Query/path parameters use FastAPI dependency injection
  ```python
  async def browse_directory(path: str = Query("", description="Relative path to browse"))
  ```
- React props use interface definitions
  ```typescript
  interface TimelapseProps {
    title?: string
    basePath?: string
  }
  ```

**Return Values:**
- Explicit return types always specified
- Python: `-> dict`, `-> ServiceStatus`, `-> tuple[list[str], int] | None`
- TypeScript: Interface types for objects, `Promise<T>` for async
- Pydantic models for structured API responses

## Module Design

**Backend Exports:**
- Routers exported from router modules: `router = APIRouter(prefix="/api/services")`
- Functions exported directly (no explicit export list)
- `__init__.py` files mostly empty (just docstrings)

**Frontend Exports:**
- Default export for components: `export default function ServiceControl()`
- Named exports for utilities: `export function cn(...inputs: ClassValue[])`
- Named exports for variants/constants: `export { Button, buttonVariants }`
- Constants exported directly: `export const DEFAULT_IMAGE_TYPES`, `export const CONUS_IMAGE_TYPES`

**Barrel Files:**
- Not used - direct imports preferred
- Router imports via module: `from routers import files, logs, services`

---

*Convention analysis: 2026-02-14*
