"""Infer broad device categories without storing identifying request headers."""

import os
import re

from fastapi import Request


def submission_context(request: Request | None) -> dict:
    headers = request.headers if request else {}
    agent = headers.get("user-agent", "").lower()
    mobile = headers.get("sec-ch-ua-mobile") == "?1"

    platforms = [
        ("ipad", "iPadOS"), ("iphone", "iOS"), ("ipod", "iOS"),
        ("android", "Android"), ("windows", "Windows"),
        ("macintosh", "macOS"), ("cros", "ChromeOS"), ("linux", "Linux"),
    ]
    browsers = [
        ("edg", "Edge"), ("opr/", "Opera"), ("samsungbrowser/", "Samsung Internet"),
        ("firefox/", "Firefox"), ("fxios/", "Firefox"), ("crios/", "Chrome"),
        ("chrome/", "Chrome"), ("safari/", "Safari"),
    ]
    platform = next((label for token, label in platforms if token in agent), "Unknown")
    browser = next((label for token, label in browsers if token in agent), "Unknown")
    if "ipad" in agent or "tablet" in agent or (
        platform == "Android" and not mobile and "mobile" not in agent
    ):
        device = "Tablet"
    elif mobile or "mobile" in agent or platform == "iOS":
        device = "Phone"
    elif platform in {"macOS", "Windows", "Linux", "ChromeOS"}:
        device = "Desktop"
    else:
        device = "Unknown"

    # Only enable when the origin accepts traffic exclusively through the proxy.
    country = None
    if os.getenv("TRUST_CLOUDFLARE") == "1":
        code = headers.get("cf-ipcountry", "").upper()
        if re.fullmatch("[A-Z]{2}", code) and code != "XX":
            country = code
    return dict(country=country, device=device, platform=platform, browser=browser)
