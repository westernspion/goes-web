"""Systemd service control endpoints."""

import asyncio
import subprocess
from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from config import ALLOWED_SERVICES
from goesrecv_stats import get_stats, get_stats_history

router = APIRouter(prefix="/api/services", tags=["services"])


class ServiceStatus(BaseModel):
    name: str
    active: bool
    status: str  # running, stopped, failed, unknown
    description: Optional[str] = None
    uptime: Optional[str] = None
    memory: Optional[str] = None
    cpu: Optional[str] = None


class ServiceAction(BaseModel):
    success: bool
    message: str


async def get_service_status(name: str) -> ServiceStatus:
    """Get status of a systemd service."""
    try:
        # Check if service is active
        result = await asyncio.create_subprocess_exec(
            "systemctl", "is-active", f"{name}.service",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        stdout, _ = await result.communicate()
        is_active = stdout.decode().strip()

        active = is_active == "active"
        status = "running" if active else ("stopped" if is_active == "inactive" else is_active)

        # Get more details if running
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


@router.get("/status", response_model=list[ServiceStatus])
async def get_all_statuses():
    """Get status of all allowed services."""
    statuses = await asyncio.gather(*[
        get_service_status(name) for name in ALLOWED_SERVICES
    ])
    return list(statuses)


@router.get("/{name}/status", response_model=ServiceStatus)
async def get_single_status(name: str):
    """Get status of a specific service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found")
    return await get_service_status(name)


async def run_systemctl(action: str, name: str) -> ServiceAction:
    """Run a systemctl command with sudo."""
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


@router.post("/{name}/start", response_model=ServiceAction)
async def start_service(name: str):
    """Start a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found")
    return await run_systemctl("start", name)


@router.post("/{name}/stop", response_model=ServiceAction)
async def stop_service(name: str):
    """Stop a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found")
    return await run_systemctl("stop", name)


@router.post("/{name}/restart", response_model=ServiceAction)
async def restart_service(name: str):
    """Restart a service."""
    if name not in ALLOWED_SERVICES:
        raise HTTPException(status_code=404, detail="Service not found")
    return await run_systemctl("restart", name)


@router.get("/goesrecv/stats")
async def get_goesrecv_stats():
    """Get current goesrecv stats from nanomsg subscription."""
    return get_stats()


@router.get("/goesrecv/stats/history")
async def get_goesrecv_stats_history():
    """Get goesrecv stats history for graphing."""
    return get_stats_history()
