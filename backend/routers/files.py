"""File browsing and download endpoints."""

import os
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

from config import BASE_DIR, DATA_DIRS, ALLOWED_EXTENSIONS

router = APIRouter(prefix="/api/files", tags=["files"])


class FileInfo(BaseModel):
    name: str
    path: str
    is_dir: bool
    size: Optional[int] = None
    modified: Optional[float] = None
    extension: Optional[str] = None
    is_image: bool = False


class DirectoryListing(BaseModel):
    path: str
    parent: Optional[str]
    items: list[FileInfo]


def is_path_safe(path: Path) -> bool:
    """Check if path is within allowed directories."""
    try:
        resolved = path.resolve()
        return any(
            resolved == allowed.resolve() or
            str(resolved).startswith(str(allowed.resolve()) + os.sep)
            for allowed in DATA_DIRS.values()
        )
    except (ValueError, RuntimeError):
        return False


def get_file_info(path: Path, relative_to: Path) -> FileInfo:
    """Get file information."""
    stat = path.stat()
    ext = path.suffix.lower() if path.is_file() else None
    is_image = ext in ALLOWED_EXTENSIONS.get("image", []) if ext else False

    return FileInfo(
        name=path.name,
        path=str(path.relative_to(BASE_DIR)),
        is_dir=path.is_dir(),
        size=stat.st_size if path.is_file() else None,
        modified=stat.st_mtime,
        extension=ext,
        is_image=is_image,
    )


@router.get("/browse", response_model=DirectoryListing)
async def browse_directory(path: str = Query("", description="Relative path to browse")):
    """List directory contents."""
    if path:
        full_path = BASE_DIR / path
    else:
        # Return list of root data directories
        items = []
        for name, dir_path in DATA_DIRS.items():
            if dir_path.exists():
                items.append(FileInfo(
                    name=name,
                    path=name,
                    is_dir=True,
                    modified=dir_path.stat().st_mtime if dir_path.exists() else None,
                ))
        return DirectoryListing(path="", parent=None, items=items)

    if not is_path_safe(full_path):
        raise HTTPException(status_code=403, detail="Access denied")

    if not full_path.exists():
        raise HTTPException(status_code=404, detail="Path not found")

    if not full_path.is_dir():
        raise HTTPException(status_code=400, detail="Path is not a directory")

    items = []
    try:
        for item in sorted(full_path.iterdir(), key=lambda x: (not x.is_dir(), x.name.lower())):
            try:
                items.append(get_file_info(item, BASE_DIR))
            except (PermissionError, OSError):
                continue
    except PermissionError:
        raise HTTPException(status_code=403, detail="Permission denied")

    # Calculate parent path
    parent = None
    relative = full_path.relative_to(BASE_DIR)
    if relative.parent != relative:
        parent = str(relative.parent) if str(relative.parent) != "." else ""

    return DirectoryListing(
        path=str(relative),
        parent=parent,
        items=items,
    )


@router.get("/download/{path:path}")
async def download_file(path: str):
    """Download a file."""
    full_path = BASE_DIR / path

    if not is_path_safe(full_path):
        raise HTTPException(status_code=403, detail="Access denied")

    if not full_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    if not full_path.is_file():
        raise HTTPException(status_code=400, detail="Path is not a file")

    return FileResponse(
        path=full_path,
        filename=full_path.name,
        media_type="application/octet-stream",
    )


@router.get("/preview/{path:path}")
async def preview_file(path: str):
    """Get file for preview (images)."""
    full_path = BASE_DIR / path

    if not is_path_safe(full_path):
        raise HTTPException(status_code=403, detail="Access denied")

    if not full_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    if not full_path.is_file():
        raise HTTPException(status_code=400, detail="Path is not a file")

    ext = full_path.suffix.lower()
    media_types = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".webp": "image/webp",
    }

    media_type = media_types.get(ext, "application/octet-stream")
    return FileResponse(path=full_path, media_type=media_type)


@router.get("/dates")
async def get_available_dates(type: str = Query(..., description="Data type (goes19, emwin, nws)")):
    """Get available dates for a data type."""
    if type not in DATA_DIRS:
        raise HTTPException(status_code=400, detail="Invalid data type")

    data_dir = DATA_DIRS[type]
    if not data_dir.exists():
        return {"dates": []}

    dates = set()
    # Look for date-like directories (YYYY-MM-DD or similar patterns)
    for item in data_dir.rglob("*"):
        if item.is_dir():
            name = item.name
            # Check for date patterns
            if len(name) == 10 and name[4] == "-" and name[7] == "-":
                dates.add(name)
            elif len(name) == 8 and name.isdigit():
                # YYYYMMDD format
                dates.add(f"{name[:4]}-{name[4:6]}-{name[6:8]}")

    return {"dates": sorted(dates, reverse=True)}
