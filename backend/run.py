"""Entrypoint for running the Bakalytics Flask API locally or with Waitress."""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Ensure backend/ is importable regardless of working directory
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import create_app  # noqa: E402


app = create_app()


if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    use_waitress = os.getenv("USE_WAITRESS", "0") == "1"
    if use_waitress:
        from waitress import serve

        serve(app, host=host, port=port)
    else:
        app.run(host=host, port=port, debug=False)
