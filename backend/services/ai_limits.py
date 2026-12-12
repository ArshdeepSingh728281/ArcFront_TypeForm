"""In-memory limits shared by all AI actions on one FastAPI worker."""

from collections import deque
from contextlib import contextmanager
from math import ceil
from time import monotonic

from fastapi import HTTPException

WINDOW_SECONDS = 60
PER_IP = 5
TOTAL = 12
MAX_ACTIVE = 3


class AILimiter:
    def __init__(self):
        self.recent: deque[tuple[float, str]] = deque()
        self.active = 0

    @contextmanager
    def acquire(self, client: str):
        # No await between checking capacity and reserving it on the event loop.
        now = monotonic()
        while self.recent and self.recent[0][0] <= now - WINDOW_SECONDS:
            self.recent.popleft()

        # The global limit bounds this scan and the memory used by all clients.
        personal = [timestamp for timestamp, ip in self.recent if ip == client]
        deadlines = []
        if len(personal) >= PER_IP:
            deadlines.append(personal[0] + WINDOW_SECONDS)
        if len(self.recent) >= TOTAL:
            deadlines.append(self.recent[0][0] + WINDOW_SECONDS)
        if deadlines:
            seconds = max(1, ceil(max(deadlines) - now))
            raise HTTPException(429, "AI request limit reached.", headers={"Retry-After": str(seconds)})
        if self.active >= MAX_ACTIVE:
            raise HTTPException(429, "AI is busy.", headers={"Retry-After": "3"})

        self.recent.append((now, client))
        self.active += 1
        try:
            yield
        finally:
            self.active -= 1
