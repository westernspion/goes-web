"""goesrecv stats collector via statsd UDP."""

import socket
import logging
from datetime import datetime
from typing import Optional
from collections import deque
from threading import Thread

logger = logging.getLogger(__name__)

# Store latest stats and history
_latest_stats: dict = {}
_stats_history: deque = deque(maxlen=300)  # ~5 min at 1/sec
_connected: bool = False
_last_update: Optional[datetime] = None


def get_stats() -> dict:
    """Get current goesrecv stats."""
    return {
        "connected": _connected,
        "last_update": _last_update.isoformat() if _last_update else None,
        "stats": _latest_stats.copy(),
    }


def get_stats_history() -> list:
    """Get stats history for graphing."""
    return list(_stats_history)


def _parse_statsd_line(line: str) -> tuple[str, float] | None:
    """Parse a statsd line like 'metric.name:value|type'."""
    try:
        # Format: metric.name:value|type
        if ':' not in line or '|' not in line:
            return None
        metric_part, rest = line.split(':', 1)
        value_part = rest.split('|')[0]

        # Extract just the metric name (last part after dots)
        # e.g., "goesrecv.demodulator.viterbi_errors" -> "viterbi_errors"
        metric_name = metric_part.split('.')[-1]
        value = float(value_part)

        return metric_name, value
    except (ValueError, IndexError):
        return None


def _statsd_listener(port: int = 8125):
    """Listen for statsd UDP packets from goesrecv."""
    global _latest_stats, _connected, _last_update

    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)

    try:
        sock.bind(('0.0.0.0', port))
        logger.info(f"Statsd listener started on UDP port {port}")
    except OSError as e:
        logger.error(f"Failed to bind to port {port}: {e}")
        return

    sock.settimeout(5.0)  # 5 second timeout for checking connection status

    while True:
        try:
            data, addr = sock.recvfrom(4096)

            # Parse the statsd data
            lines = data.decode('utf-8').strip().split('\n')

            for line in lines:
                parsed = _parse_statsd_line(line)
                if parsed:
                    metric_name, value = parsed
                    _latest_stats[metric_name] = value

            _connected = True
            _last_update = datetime.now()

            # Add to history periodically (not every packet)
            if len(_stats_history) == 0 or \
               (datetime.now() - datetime.fromisoformat(_stats_history[-1]['timestamp'])).seconds >= 1:
                _stats_history.append({
                    "timestamp": _last_update.isoformat(),
                    **_latest_stats
                })

        except socket.timeout:
            # No data received - check if we should mark as disconnected
            if _last_update and (datetime.now() - _last_update).seconds > 10:
                _connected = False
        except Exception as e:
            logger.warning(f"Statsd listener error: {e}")


def start_stats_collector(address: str = None, port: int = None):
    """Start the statsd listener in a background thread."""
    if port is None:
        from config import STATSD_PORT
        port = STATSD_PORT
    thread = Thread(target=_statsd_listener, args=(port,), daemon=True)
    thread.start()
    logger.info(f"Started goesrecv statsd listener on port {port}")
