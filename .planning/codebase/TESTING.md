# Testing Patterns

**Analysis Date:** 2026-02-14

## Test Framework

**Runner:**
- Not detected - no test framework configured

**Assertion Library:**
- Not detected

**Run Commands:**
```bash
# No test commands available
npm run test         # Not defined in package.json
pytest               # No pytest config or test files found
```

## Test File Organization

**Location:**
- No test files detected in codebase
- No `__tests__` directories
- No `.test.ts`, `.test.tsx`, `.spec.ts`, `.spec.tsx` files
- No `test_*.py` files in backend

**Naming:**
- Not applicable - no tests present

**Structure:**
```
Not applicable - no test infrastructure
```

## Test Structure

**Suite Organization:**
```
Not applicable - no tests present
```

**Patterns:**
- No testing patterns established yet

## Mocking

**Framework:** Not configured

**Patterns:**
```
Not applicable - no tests present
```

**What to Mock:**
- API calls to `/api/*` endpoints
- File system operations in `backend/routers/files.py`
- Subprocess calls (systemctl, journalctl) in `backend/routers/services.py` and `backend/routers/logs.py`
- Database operations using `aiosqlite` in `backend/database.py`
- Socket operations in `backend/goesrecv_stats.py`
- External agent socket in `backend/routers/services.py`

**What NOT to Mock:**
- Utility functions like `cn()` in `frontend/src/lib/utils.ts`
- Pure functions like `parseGoesTimestamp()`, `formatLocalTime()`, `formatBytes()`
- Type definitions and interfaces
- Constants like `ALLOWED_SERVICES`, `DATA_DIRS`

## Fixtures and Factories

**Test Data:**
```
Not applicable - no fixtures present
```

**Location:**
- No fixture files detected

## Coverage

**Requirements:** None enforced

**View Coverage:**
```bash
# No coverage tools configured
```

## Test Types

**Unit Tests:**
- Not implemented
- Should test:
  - Python utilities: `is_path_safe()`, `get_file_info()`, `_parse_statsd_line()`
  - TypeScript utilities: `cn()`, `parseGoesTimestamp()`, `formatBytes()`, `formatLocalTime()`
  - Pydantic models: `ServiceStatus`, `FileInfo`, `DirectoryListing`
  - React hooks and custom logic

**Integration Tests:**
- Not implemented
- Should test:
  - FastAPI endpoints in `backend/routers/`
  - Database operations with real SQLite
  - File browsing and thumbnail generation
  - Service status checking (mocked systemctl)
  - Log streaming endpoints

**E2E Tests:**
- Not implemented
- Framework recommendation: Playwright (already in devDependencies detection space)

## Common Patterns

**Async Testing:**
```
Not yet established - recommend:

# Python (pytest-asyncio)
@pytest.mark.asyncio
async def test_get_storage_stats():
    response = await client.get("/api/storage")
    assert response.status_code == 200

# TypeScript (Vitest or Jest)
test('fetches services', async () => {
  const result = await queryClient.fetchQuery(['services'], fetchServices)
  expect(result).toBeDefined()
})
```

**Error Testing:**
```
Not yet established - recommend:

# Python
async def test_path_traversal_blocked():
    with pytest.raises(HTTPException) as exc_info:
        await browse_directory("../../etc/passwd")
    assert exc_info.value.status_code == 403

# TypeScript
test('shows error on fetch failure', async () => {
  server.use(rest.get('/api/services/status', (req, res, ctx) => {
    return res(ctx.status(500))
  }))
  
  render(<ServiceControl />)
  expect(await screen.findByText(/Failed to load/)).toBeInTheDocument()
})
```

## Recommended Setup

**Backend (Python/FastAPI):**
- Framework: pytest + pytest-asyncio
- HTTP testing: httpx (async client for FastAPI)
- Mocking: pytest-mock or unittest.mock
- Coverage: pytest-cov
- Config file: `pytest.ini` or `pyproject.toml`

**Frontend (TypeScript/React):**
- Framework: Vitest (Vite-native, already using Vite)
- React testing: @testing-library/react
- Mocking: msw (Mock Service Worker) for API calls
- Coverage: vitest built-in (via c8/istanbul)
- Config file: `vitest.config.ts`

**Installation commands:**
```bash
# Backend
cd backend
pip install pytest pytest-asyncio pytest-cov httpx

# Frontend
cd frontend
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event msw
```

**Critical Areas Needing Tests:**

1. **Path security** - `backend/routers/files.py:is_path_safe()`
   - Path traversal attacks
   - Access to allowed directories only
   
2. **File operations** - `backend/routers/files.py`
   - Browse directory listing
   - Thumbnail generation and caching
   - File download security
   
3. **Service control** - `backend/routers/services.py`
   - Status checking with mocked systemctl
   - Service actions (start/stop/restart)
   - Agent fallback logic
   
4. **Database operations** - `backend/database.py`, `backend/middleware.py`
   - Access log recording
   - WAL mode initialization
   - Connection singleton pattern
   
5. **React Query integration** - `frontend/src/components/ServiceControl/ServiceControl.tsx`
   - Mutation success/error handling
   - Cache invalidation
   - Polling behavior
   
6. **Stats parsing** - `backend/goesrecv_stats.py:_parse_statsd_line()`
   - StatsD line parsing
   - Invalid input handling
   - Metric name extraction

---

*Testing analysis: 2026-02-14*
