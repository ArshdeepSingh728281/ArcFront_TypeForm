"""Load local settings before the server or database utilities start."""

from pathlib import Path

from dotenv import load_dotenv

# Explicit environment variables from the host or test runner take precedence.
load_dotenv(Path(__file__).with_name(".env"), override=False)
