# Codebase Concerns

**Analysis Date:** 2026-02-14

## Tech Debt

**No test coverage:**
- Issue: Zero test files exist for either frontend or backend code
- Files: All source files in `frontend/src/` and `backend/` (4,397 total lines of code)
- Impact: No safety net for refactoring, high risk of regression bugs, unclear if features work as intended
- Fix approach: Start with critical paths - service control, file browsing, GIF generation. Use Vitest for frontend (already has vite), pytest for backend.

**Type safety bypasses:**
- Issue: Single use of `any` type in TypeScript
- Files: `frontend/src/pages/Visitors.tsx:62` (RankedList component)
- Impact: Loses type checking benefits, potential runtime errors
- Fix approach: Define proper interface for items parameter, use generic types

**Silent error handling:**
- Issue: Empty catch blocks and bare `catch` statements that ignore errors
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:264` (image loading failures silently ignored)
- Impact: Debugging is difficult when errors are swallowed without logging
- Fix approach: Add console.error or proper error tracking at minimum

**Console.error left in production code:**
- Issue: Production GIF generation uses console.error for user-facing errors
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:401`
- Impact: Poor user experience - errors only visible in browser console, not UI
- Fix approach: Use toast notifications (already imported) or error state for user feedback

**Backend broad exception catches:**
- Issue: Generic `except Exception` catches used throughout backend
- Files: `backend/main.py:67`, `backend/routers/files.py:251`, `backend/routers/services.py:72,120,141,158`
- Impact: Masks specific errors, makes debugging harder, can hide serious issues
- Fix approach: Catch specific exceptions (ValueError, IOError, etc.) where possible, log all caught exceptions

## Known Bugs

**GIF worker script path assumption:**
- Symptoms: GIF generation will fail if `public/gif.worker.js` is not accessible
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:342`
- Trigger: Click "Download GIF" button when worker file missing or incorrect path
- Workaround: Ensure worker file is present at `/gif.worker.js` in served files

**Statsd connection never marked disconnected initially:**
- Symptoms: `_connected` flag starts as False but stats show as "disconnected" until first packet received, then only becomes disconnected after 10 second timeout
- Files: `backend/goesrecv_stats.py:16,92-95`
- Trigger: Server starts before goesrecv sends stats
- Workaround: Wait for first stats packet or restart

## Security Considerations

**CORS wide open:**
- Risk: Allows any origin to access API endpoints
- Files: `backend/main.py:39` (`allow_origins=["*"]`)
- Current mitigation: Container only binds to localhost, cloudflared provides access control
- Recommendations: Restrict to specific origins when deployment pattern is stable

**No authentication on service control:**
- Risk: Anyone with network access can start/stop critical satellite receiver services
- Files: `backend/routers/services.py:130-160` (start/stop/restart endpoints)
- Current mitigation: Container port only exposed to localhost per `docker-compose.yml:7`
- Recommendations: Add authentication middleware or API keys before exposing publicly

**Filesystem path traversal protection relies on path resolution:**
- Risk: Path traversal vulnerability if `is_path_safe()` logic has edge cases
- Files: `backend/routers/files.py:36-46`
- Current mitigation: Uses `Path.resolve()` and whitelist checking
- Recommendations: Add integration tests for path traversal attempts, consider additional sanitization

**Read-only filesystem may cause runtime failures:**
- Risk: Container runs with `read_only: true` but code attempts to write to non-tmpfs locations
- Files: `docker-compose.yml:27`, potential writes in `backend/database.py`, `backend/routers/files.py` (thumbnail cache)
- Current mitigation: Named volumes for `/data/db` and `/data/thumbnails`, tmpfs for `/tmp`
- Recommendations: Verify all write operations go to designated volumes, add startup checks

## Performance Bottlenecks

**Synchronous directory size calculation on every storage stats request:**
- Problem: Recursively walks entire directory tree with `rglob("*")` for each data directory
- Files: `backend/main.py:71-79` (get_dir_size function)
- Cause: Blocking operation in async endpoint, runs on every `/api/storage` request
- Improvement path: Cache results for 1-5 minutes, or compute async in background task

**No image precache progress indication during loading:**
- Problem: Large batches of images loaded sequentially can appear frozen
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:240-278`
- Cause: Progress only updates after each batch completes, not per-image
- Improvement path: Update progress per image or show loading state earlier

**GIF generation blocks UI thread:**
- Problem: CPU-intensive canvas operations and image processing run on main thread
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:350-380`
- Cause: Canvas drawing and encoding done synchronously despite 2 web workers for final render
- Improvement path: Use OffscreenCanvas or move more work to workers

**Database WAL mode with single connection:**
- Problem: Singleton connection pattern limits concurrent access
- Files: `backend/database.py:10,30-41` (global `_db` connection)
- Cause: All requests share one aiosqlite connection, potential bottleneck under high traffic
- Scaling path: Use connection pool or separate read/write connections

## Fragile Areas

**EarthTimelapse component (592 lines):**
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx`
- Why fragile: Large complex component handling state, API calls, image loading, GIF generation, animations. Multiple useEffect dependencies.
- Safe modification: Extract sub-components (controls, image display, GIF generator). Add PropTypes/interface validation. Break into smaller hooks.
- Test coverage: None - extremely risky to modify

**Image precaching with AbortController:**
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:240-292`
- Why fragile: Complex async flow with cleanup logic, depends on useEffect dependency array being correct
- Safe modification: Add extensive comments, ensure abort cleanup runs on unmount and dependency changes
- Test coverage: None

**GOES filename timestamp parsing:**
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:84-96`
- Why fragile: Regex parsing of specific filename format, returns null if format changes
- Safe modification: Add validation for expected format, handle null returns gracefully
- Test coverage: None - breaking changes would only be caught in production

**Service control with Unix socket fallback:**
- Files: `backend/routers/services.py:56-110`
- Why fragile: Two different code paths (agent socket vs direct systemctl), error handling differs between them
- Safe modification: Test both paths separately, ensure error messages are clear about which path failed
- Test coverage: None

## Scaling Limits

**Thumbnail cache unbounded growth:**
- Current capacity: Limited only by disk space of named volume
- Limit: Cache grows indefinitely, no cleanup mechanism
- Files: `backend/routers/files.py:189-252`
- Scaling path: Implement LRU eviction, size limits, or TTL-based cleanup

**Access log table unbounded growth:**
- Current capacity: SQLite database will grow indefinitely
- Limit: Performance degrades as table grows (indexes help but don't prevent growth)
- Files: `backend/database.py:13-27`, `backend/middleware.py:39-53`
- Scaling path: Add log rotation/archival, or retention policy (e.g., keep 30 days)

**Stats history in-memory deque:**
- Current capacity: 300 items hardcoded (5 minutes at 1/sec)
- Limit: Lost on restart, cannot query historical data beyond 5 minutes
- Files: `backend/goesrecv_stats.py:14`
- Scaling path: Persist to database, increase maxlen, or implement time-based windowing

**Statsd listener single-threaded:**
- Current capacity: One UDP socket on dedicated thread
- Limit: Blocking socket operations, packet loss under high rate
- Files: `backend/goesrecv_stats.py:52-98`
- Scaling path: Use async UDP, increase socket buffer, or batch processing

## Dependencies at Risk

**gif.js unmaintained:**
- Risk: Last release 2017, uses deprecated APIs
- Impact: GIF generation feature, critical for timelapse downloads
- Files: `frontend/package.json:28`, used in `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx`
- Migration plan: Consider modern alternatives like `gifenc` or server-side generation with Pillow

**Python 3.10 in venv but 3.12 in Dockerfile:**
- Risk: Development environment differs from production
- Impact: Potential runtime differences, library compatibility issues
- Files: `backend/venv/` (Python 3.10), `Dockerfile:8` (python:3.12-slim)
- Migration plan: Align dev and prod Python versions, use pyenv or update venv

## Missing Critical Features

**No health check for critical dependencies:**
- Problem: No validation that goesrecv is running or data directories are mounted
- Blocks: Early detection of misconfiguration
- Fix approach: Add startup checks in lifespan, expose health check endpoint with dependency status

**No error boundaries in React app:**
- Problem: Unhandled errors crash entire app instead of isolated components
- Blocks: Graceful degradation, better user experience
- Fix approach: Add ErrorBoundary components around major sections

**No request timeout handling:**
- Problem: Fetch calls have no timeout, can hang indefinitely
- Blocks: Poor UX when network is slow or API is unresponsive
- Files: All fetch calls in `frontend/src/`
- Fix approach: Add AbortController with timeout to fetch calls, or use React Query's built-in timeout

## Test Coverage Gaps

**Service control endpoints:**
- What's not tested: Start/stop/restart actions, socket vs systemctl fallback, error handling
- Files: `backend/routers/services.py`
- Risk: Could accidentally stop critical services, permission issues, socket connection failures
- Priority: High - controls production services

**File path security:**
- What's not tested: Path traversal attempts, symlink handling, permission checks
- Files: `backend/routers/files.py:36-46` (`is_path_safe`)
- Risk: Potential security vulnerability allowing directory traversal
- Priority: High - security critical

**Image precaching and cleanup:**
- What's not tested: AbortController cleanup, memory leak prevention, error recovery
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:240-292`
- Risk: Memory leaks from unreleased blob URLs, incomplete cleanup on unmount
- Priority: Medium - affects performance and stability

**GIF generation:**
- What's not tested: Worker loading, error handling, progress updates, download trigger
- Files: `frontend/src/components/EarthTimelapse/EarthTimelapse.tsx:317-405`
- Risk: Silent failures, memory issues, poor error messages
- Priority: Medium - key feature but not critical to core functionality

**Database initialization and schema:**
- What's not tested: Schema creation, WAL mode activation, connection pooling behavior
- Files: `backend/database.py`
- Risk: Migration issues, data loss, performance problems
- Priority: Medium - affects all logged requests

---

*Concerns audit: 2026-02-14*
