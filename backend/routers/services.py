"""Systemd service control endpoints."""

import asyncio
import json
import logging
import subprocess
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from config import ALLOWED_SERVICES, HOST_AGENT_SOCKET
from goesrecv_stats import get_stats, get_stats_history

# goesrecv runs remotely — no systemctl, status derived from statsd connection
REMOTE_SERVICES = ["goesrecv"]

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/services", tags=["services"])


class ServiceStatus(BaseModel):
    name: str
    active: bool
    status: str  # running, stopped, failed, unknown
    description: Optional[str] = None
    uptime: Optional[str] = None
    memory: Optional[str] = None
    cpu: Optional[str] = None
    controllable: bool = True  # False for remote services


class ServiceAction(BaseModel):
    success: bool
    message: str


# ---------------------------------------------------------------------------
# Host-agent Unix socket client
# ---------------------------------------------------------------------------

async def _agent_request(payload: dict) -> dict:
    """Send a JSON request to the host agent via Unix socket."""
    reader, writer = await asyncio.open_unix_connection(HOST_AGENT_SOCKET)
    try:
        writer.write(json.dumps(payload).encode() + b"\n")
        await writer.drain()
        data = await asyncio.wait_for(reader.readline(), timeout=10)
        return json.loads(data.decode())
    finally:
        writer.close()
        await writer.wait_closed()


# ---------------------------------------------------------------------------
# Service status
# ---------------------------------------------------------------------------

async def get_service_status(name: str) -> ServiceStatus:
    """Get status of a systemd service."""
    if HOST_AGENT_SOCKET:
        try:
            resp = await _agent_request({"action": "status", "service": name})
            if resp.get("error"):
                return ServiceStatus(name=name, active=False, status="unknown", description=resp["error"])
            active = resp.get("active_state") == "active"
            return ServiceStatus(
                name=name,
                active=active,
                status="running" if active else resp.get("active_state", "unknown"),
                description=resp.get("description"),
                uptime=resp.get("active_enter_timestamp"),
                memory=resp.get("memory"),
            )
        except Exception as e:
            logger.warning("Agent request failed, falling back to direct: %s", e)

    # Direct systemctl fallback (bare-metal dev)
    try:
        result = await asyncio.create_subprocess_exec(
            "systemctl", "is-active", f"{name}.service",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        stdout, _ = await result.communicate()
        is_active = stdout.decode().strip()

        active = is_active == "active"
        status = "running" if active else ("stopped" if is_active == "inactive" else is_active)

        description = None
        uptime = None
        memory = None

        if active:
            result = await asyncio.create_subprocess_exec(
                "systemctl", "show", f"{name}.service",
                "--property=Description,ActiveEnterTimestamp,MemoryCurrent",
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
            stdout, _ = await result.communicate()

            for line in stdout.decode().split("\n"):
                if line.startswith("Description="):
                    description = line.split("=", 1)[1]
                elif line.startswith("ActiveEnterTimestamp="):
                    uptime = line.split("=", 1)[1]
                elif line.startswith("MemoryCurrent="):
                    mem_bytes = line.split("=", 1)[1]
                    if mem_bytes.isdigit():
                        mem_mb = int(mem_bytes) / 1024 / 1024
                        memory = f"{mem_mb:.1f} MB"

        return ServiceStatus(
            name=name,
            active=active,
            status=status,
            description=description,
            uptime=uptime,
            memory=memory,
        )
    except Exception as e:
        return ServiceStatus(
            name=name,
            active=False,
            status="unknown",
            description=str(e),
        )


# ---------------------------------------------------------------------------
# Service control
# ---------------------------------------------------------------------------

async def run_systemctl(action: str, name: str) -> ServiceAction:
    """Run a systemctl command — via agent or directly."""
    if HOST_AGENT_SOCKET:
        try:
            resp = await _agent_request({"action": action, "service": name})
            if resp.get("error"):
                return ServiceAction(success=False, message=resp["error"])
            return ServiceAction(success=True, message=resp.get("message", f"{action} ok"))
        except Exception as e:
            logger.warning("Agent request failed, falling back to direct: %s", e)

    # Direct fallback
    try:
        result = await asyncio.create_subprocess_exec(
            "sudo", "systemctl", action, f"{name}.service",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        _, stderr = await result.communicate()

        if result.returncode == 0:
            return ServiceAction(success=True, message=f"Service {name} {action}ed successfully")
        else:
            error = stderr.decode().strip() or f"Failed to {action} service"
            return ServiceAction(success=False, message=error)
    except Exception as e:
        return ServiceAction(success=False, message=str(e))


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

def _get_goesrecv_status() -> ServiceStatus:
    """Derive goesrecv status from statsd connection (runs remotely)."""
    stats = get_stats()
    connected = stats.get("connected", False)
    return ServiceStatus(
        name="goesrecv",
        active=connected,
        status="connected" if connected else "no data",
        description="Remote receiver (stats via statsd)",
        controllable=False,
    )


ALL_SERVICES = REMOTE_SERVICES + ALLOWED_SERVICES


@router.get("/status", response_model=list[ServiceStatus])
async def get_all_statuses():
    """Get status of all services (local + remote)."""
    # Remote services — derive status from stats
    remote_statuses = [_get_goesrecv_status()]
    # Local services — check systemd
    local_statuses = await asyncio.gather(*[
        get_service_status(name) for name in ALLOWED_SERVICES
    ])
    return remote_statuses + list(local_statuses)


@router.get("/{name}/status", response_model=ServiceStatus)
async def get_single_status(name: str):
    """Get status of a specific service."""
    if name in REMOTE_SERVICES:
        return _get_goesrecv_status()
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found")
    return await get_service_status(name)


@router.post("/{name}/start", response_model=ServiceAction)
async def start_service(name: str):
    """Start a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found or not controllable")
    return await run_systemctl("start", name)


@router.post("/{name}/stop", response_model=ServiceAction)
async def stop_service(name: str):
    """Stop a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found or not controllable")
    return await run_systemctl("stop", name)


@router.post("/{name}/restart", response_model=ServiceAction)
async def restart_service(name: str):
    """Restart a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found or not controllable")
    return await run_systemctl("restart", name)


@router.get("/goesrecv/stats")
async def get_goesrecv_stats():
    """Get current goesrecv stats from nanomsg subscription."""
    return get_stats()


@router.get("/goesrecv/stats/history")
async def get_goesrecv_stats_history():
    """Get goesrecv stats history for graphing."""
    return get_stats_history()
