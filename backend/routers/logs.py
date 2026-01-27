"""Log viewing and streaming endpoints."""

import asyncio
import subprocess
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from config import ALLOWED_LOGS, USE_JOURNALCTL, JOURNAL_SERVICES

router = APIRouter(prefix="/api/logs", tags=["logs"])


class LogInfo(BaseModel):
    name: str
    path: str
    size: int
    modified: float
    exists: bool


class LogContent(BaseModel):
    name: str
    lines: list[str]
    total_lines: int


async def get_journal_lines(service: str, lines: int = 500) -> tuple[list[str], int]:
    """Get lines from journalctl for a service."""
    try:
        result = await asyncio.create_subprocess_exec(
            "journalctl", "-u", service, "-n", str(lines), "--no-pager", "-o", "short-iso",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        stdout, _ = await result.communicate()
        all_lines = stdout.decode(errors='replace').strip().split('\n')
        # Filter out empty lines
        all_lines = [line for line in all_lines if line.strip()]
        return all_lines, len(all_lines)
    except Exception as e:
        return [f"Error reading journal: {e}"], 1


async def get_journal_line_count(service: str) -> int:
    """Get approximate line count from journal."""
    try:
        result = await asyncio.create_subprocess_exec(
            "journalctl", "-u", service, "--no-pager", "-o", "short-iso",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        stdout, _ = await result.communicate()
        lines = stdout.decode(errors='replace').strip().split('\n')
        return len([line for line in lines if line.strip()])
    except Exception:
        return 0


@router.get("/", response_model=list[LogInfo])
async def list_logs():
    """List available log files/services."""
    logs = []

    if USE_JOURNALCTL:
        for name, service in JOURNAL_SERVICES.items():
            # Check if service has any logs
            try:
                result = await asyncio.create_subprocess_exec(
                    "journalctl", "-u", service, "-n", "1", "--no-pager",
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                )
                stdout, _ = await result.communicate()
                exists = bool(stdout.decode().strip())
                line_count = await get_journal_line_count(service) if exists else 0

                logs.append(LogInfo(
                    name=name,
                    path=f"journalctl -u {service}",
                    size=line_count,  # Use line count instead of file size
                    modified=0,
                    exists=exists,
                ))
            except Exception:
                logs.append(LogInfo(
                    name=name,
                    path=f"journalctl -u {service}",
                    size=0,
                    modified=0,
                    exists=False,
                ))
    else:
        for name, path in ALLOWED_LOGS.items():
            exists = path.exists()
            logs.append(LogInfo(
                name=name,
                path=str(path),
                size=path.stat().st_size if exists else 0,
                modified=path.stat().st_mtime if exists else 0,
                exists=exists,
            ))

    return logs


@router.get("/{name}", response_model=LogContent)
async def get_log_content(
    name: str,
    lines: int = Query(100, ge=1, le=10000, description="Number of lines to return"),
    offset: int = Query(0, ge=0, description="Line offset from end"),
):
    """Get log file/journal content."""
    if USE_JOURNALCTL:
        if name not in JOURNAL_SERVICES:
            raise HTTPException(status_code=404, detail="Log not found")

        service = JOURNAL_SERVICES[name]
        log_lines, total = await get_journal_lines(service, lines + offset)

        # Apply offset
        if offset > 0 and len(log_lines) > offset:
            log_lines = log_lines[:-offset]

        # Limit to requested number of lines
        if len(log_lines) > lines:
            log_lines = log_lines[-lines:]

        return LogContent(
            name=name,
            lines=log_lines,
            total_lines=total,
        )
    else:
        if name not in ALLOWED_LOGS:
            raise HTTPException(status_code=404, detail="Log not found")

        log_path = ALLOWED_LOGS[name]
        if not log_path.exists():
            raise HTTPException(status_code=404, detail="Log file does not exist")

        try:
            with open(log_path, "r", errors="replace") as f:
                all_lines = f.readlines()

            total = len(all_lines)

            if offset > 0:
                end = max(0, total - offset)
                start = max(0, end - lines)
                selected_lines = all_lines[start:end]
            else:
                selected_lines = all_lines[-lines:] if lines < total else all_lines

            return LogContent(
                name=name,
                lines=[line.rstrip("\n\r") for line in selected_lines],
                total_lines=total,
            )
        except PermissionError:
            raise HTTPException(status_code=403, detail="Permission denied")
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))


async def tail_journal(service: str):
    """Async generator that yields new lines from journalctl -f."""
    process = await asyncio.create_subprocess_exec(
        "journalctl", "-u", service, "-f", "-n", "0", "--no-pager", "-o", "short-iso",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        while True:
            if process.stdout is None:
                break
            line = await process.stdout.readline()
            if not line:
                break
            yield line.decode(errors='replace').rstrip()
    except asyncio.CancelledError:
        process.terminate()
        await process.wait()
        raise
    finally:
        if process.returncode is None:
            process.terminate()
            await process.wait()


async def tail_log(path: Path, last_position: int = 0):
    """Async generator that yields new lines from a log file."""
    position = last_position

    while True:
        try:
            if not path.exists():
                await asyncio.sleep(1)
                continue

            stat = path.stat()
            current_size = stat.st_size

            if current_size < position:
                position = 0

            if current_size > position:
                with open(path, "r", errors="replace") as f:
                    f.seek(position)
                    new_content = f.read()
                    position = f.tell()

                    for line in new_content.splitlines():
                        yield line

            await asyncio.sleep(0.5)
        except Exception as e:
            yield f"[Error reading log: {e}]"
            await asyncio.sleep(2)


@router.get("/{name}/stream")
async def stream_log(name: str):
    """SSE endpoint for real-time log streaming."""
    if USE_JOURNALCTL:
        if name not in JOURNAL_SERVICES:
            raise HTTPException(status_code=404, detail="Log not found")

        service = JOURNAL_SERVICES[name]

        async def event_generator():
            async for line in tail_journal(service):
                yield {"event": "log", "data": line}

        return EventSourceResponse(event_generator())
    else:
        if name not in ALLOWED_LOGS:
            raise HTTPException(status_code=404, detail="Log not found")

        log_path = ALLOWED_LOGS[name]

        async def event_generator():
            start_position = 0
            if log_path.exists():
                start_position = log_path.stat().st_size

            async for line in tail_log(log_path, start_position):
                yield {"event": "log", "data": line}

        return EventSourceResponse(event_generator())
