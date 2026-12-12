"""In-memory real-time SSE pub/sub broker for user-scoped SmartCare events."""

from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from datetime import datetime, timezone
from threading import Lock
from typing import Any


class RealtimeBroker:
    """Broadcasts live JSON events to connected SSE clients per user email."""

    def __init__(self) -> None:
        self._lock = Lock()
        self._subscribers: dict[str, list[tuple[asyncio.AbstractEventLoop, asyncio.Queue[dict[str, Any]]]]] = defaultdict(list)

    def subscribe(self, user_email: str) -> asyncio.Queue[dict[str, Any]]:
        norm = user_email.strip().lower()
        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=64)
        with self._lock:
            self._subscribers[norm].append((loop, queue))
        return queue

    def unsubscribe(self, user_email: str, queue: asyncio.Queue[dict[str, Any]]) -> None:
        norm = user_email.strip().lower()
        with self._lock:
            entries = self._subscribers.get(norm)
            if not entries:
                return
            remaining = [(lp, q) for lp, q in entries if q is not queue]
            if remaining:
                self._subscribers[norm] = remaining
            else:
                self._subscribers.pop(norm, None)

    def publish(self, user_email: str, event_type: str, payload: dict[str, Any]) -> None:
        norm = user_email.strip().lower()
        if not norm:
            return
        event = {
            "type": event_type,
            "payload": payload,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        with self._lock:
            targets = list(self._subscribers.get(norm, []))
        for loop, queue in targets:
            if loop.is_closed():
                continue

            def _enqueue(q: asyncio.Queue[dict[str, Any]] = queue, ev: dict[str, Any] = event) -> None:
                if q.full():
                    try:
                        q.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                try:
                    q.put_nowait(ev)
                except asyncio.QueueFull:
                    pass

            try:
                loop.call_soon_threadsafe(_enqueue)
            except RuntimeError:
                pass


broker = RealtimeBroker()


def format_sse(event_name: str, data: dict[str, Any]) -> str:
    return f"event: {event_name}\ndata: {json.dumps(data, separators=(',', ':'))}\n\n"
