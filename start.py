"""Start a single-user workspace on this computer."""
from pathlib import Path
import os
import sys
import threading
import webbrowser
import uvicorn

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parent)
    if "--no-browser" not in sys.argv:
        timer = threading.Timer(1.5, webbrowser.open, args=("http://127.0.0.1:8040/",))
        timer.daemon = True
        timer.start()
    uvicorn.run("backend.app:app",host="127.0.0.1",port=8040)
