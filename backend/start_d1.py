"""Start the D1 server, prompting only for missing settings."""

import os
from getpass import getpass

import uvicorn


if __name__ == "__main__":
    os.environ["DB_PROVIDER"] = "d1"
    for key, label in (
        ("CLOUDFLARE_ACCOUNT_ID", "Cloudflare account ID"),
        ("CLOUDFLARE_D1_DATABASE_ID", "D1 database UUID"),
        ("CLOUDFLARE_API_TOKEN", "Cloudflare D1 API token"),
    ):
        if not os.getenv(key):
            prompt = getpass if key.endswith("TOKEN") else input
            os.environ[key] = prompt(label + ": ").strip()
    # uvicorn.run("backend.main:app", host="127.0.0.1", port=8000)
    uvicorn.run("main:app", host="127.0.0.1", port=8000)
