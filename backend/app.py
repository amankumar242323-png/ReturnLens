"""Local FastAPI and SQLite implementation. Standalone browser mode uses IndexedDB."""
import base64
import binascii
import io
import json
import os
import shutil
import sqlite3
import subprocess
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from PIL import Image
from pydantic import Field

from backend.scoring import ROOT, Pickup, Strict, evaluate

SITE=ROOT/"dist"
DB=Path(os.environ.get("RETURNLENS_DB",ROOT/"data"/"reviews.sqlite3"))
app=FastAPI(title="ReturnLens",version="1.0.0",description="Local pickup routing and warehouse inspection")
app.add_middleware(TrustedHostMiddleware,allowed_hosts=["localhost","127.0.0.1","testserver","[::1]"])


@app.middleware("http")
async def same_origin(request:Request,call_next):
    if request.method not in ("GET","HEAD"):
        origin=request.headers.get("origin")
        if origin and urlsplit(origin).netloc != request.headers.get("host"):
            return JSONResponse({"detail":"Use the local app."},403)
        if request.method=="POST" and request.headers.get("content-type","").split(";")[0]!="application/json":
            return JSONResponse({"detail":"Send JSON."},415)
        size=request.headers.get("content-length","0")
        if not size.isdigit() or int(size)>16_000_000:
            return JSONResponse({"detail":"Reduce evidence size."},413)
    response=await call_next(request)
    response.headers["Cache-Control"]="no-store"
    response.headers["X-Content-Type-Options"]="nosniff"
    return response


@contextmanager
def connect():
    DB.parent.mkdir(parents=True,exist_ok=True)
    c=sqlite3.connect(DB,timeout=10)
    try:
        with c:
            c.execute("""CREATE TABLE IF NOT EXISTS cases(
                id TEXT PRIMARY KEY, rev INTEGER NOT NULL, payload TEXT NOT NULL,
                risk REAL NOT NULL, route TEXT NOT NULL, updated INTEGER NOT NULL)""")
            c.execute("BEGIN IMMEDIATE")
            yield c
    finally:
        c.close()


class Event(Strict):
    title:str=Field(min_length=1,max_length=80)
    at:int=Field(ge=0,le=8640000000000000)
    note:str=Field(min_length=1,max_length=700)
    photo:str=Field(default="",max_length=2_000_000)


class Case(Strict):
    id:str=Field(pattern=r"^RL-[A-Z0-9]{4,22}$")
    created:int=Field(gt=0,le=8640000000000000)
    input:Pickup
    events:list[Event]=Field(min_length=1,max_length=150)
    rev:int=Field(ge=0)
    status:int=Field(ge=0,le=3)
    demo:bool=False


class Scan(Strict):
    image:str=Field(max_length=4_500_000)


def jpeg(uri):
    try:
        if not uri.startswith("data:image/jpeg;base64,"):
            raise ValueError()
        raw=base64.b64decode(uri.split(",",1)[1],validate=True)
        with Image.open(io.BytesIO(raw)) as image:
            if image.format!="JPEG" or image.width*image.height>4_000_000:
                raise ValueError()
            image.load()
        return raw
    except (OSError,binascii.Error,ValueError,Image.DecompressionBombError):
        raise HTTPException(422,"Supply a valid JPEG frame.") from None


@app.get("/index.html",response_class=HTMLResponse,include_in_schema=False)
@app.get("/",response_class=HTMLResponse)
def home():
    return (SITE/"index.html").read_text(encoding="utf-8").replace("</head>","<script>window.RETURN_API=true</script></head>")


@app.get("/api/health")
def health():
    with connect() as c:
        n=c.execute("SELECT count(*) FROM cases").fetchone()[0]
    return {"ok":True,"stored_cases":n,"tesseract":bool(shutil.which("tesseract"))}


@app.post("/api/score")
def score(x:Pickup):
    return evaluate(x)


@app.get("/api/cases")
def cases():
    with connect() as c:
        return {"cases":[json.loads(row[0]) for row in c.execute("SELECT payload FROM cases")]}


@app.post("/api/cases")
def save(x:Case):
    for photo in [x.input.pack,x.input.pickup]+[e.photo for e in x.events]:
        if photo:
            jpeg(photo)
    result=evaluate(x.input)
    with connect() as c:
        row=c.execute("SELECT rev,payload FROM cases WHERE id=?",(x.id,)).fetchone()
        if x.rev!=(row[0] if row else 0):
            raise HTTPException(409,"Case changed in another tab. Reload before saving.")
        if row:
            prior=json.loads(row[1])
            new=x.model_dump()["events"]
            if (prior["created"]!=x.created or prior["demo"]!=x.demo or
                len(new)<=len(prior["events"]) or new[:len(prior["events"])]!=prior["events"]):
                raise HTTPException(409,"Existing history must be preserved.")
        x.rev+=1
        c.execute("INSERT OR REPLACE INTO cases VALUES (?,?,?,?,?,?)",
                  (x.id,x.rev,x.model_dump_json(),result["score"],result["route"],int(time.time()*1000)))
    return x


@app.delete("/api/cases/{case_id}")
def delete(case_id:str):
    with connect() as c:
        item=c.execute("SELECT payload FROM cases WHERE id=?",(case_id,)).fetchone()
        if not item or json.loads(item[0])["demo"]:
            raise HTTPException(404,"No personal case with this ID.")
        c.execute("DELETE FROM cases WHERE id=?",(case_id,))
    return {"deleted":case_id}


@app.post("/api/ocr")
def ocr(scan:Scan):
    raw=jpeg(scan.image)
    exe=shutil.which("tesseract")
    if not exe:
        raise HTTPException(503,"Optional Tesseract missing. Type the unit ID instead.")
    try:
        out=subprocess.run([exe,"stdin","stdout","-l","eng","--psm","7","-c",
                        "tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._"],
                        input=raw,capture_output=True,timeout=8,check=True)
    except (subprocess.SubprocessError,OSError):
        raise HTTPException(422,"OCR failed. Check the English language pack or enter manually.") from None
    value=out.stdout.decode("utf-8","ignore").strip()
    if not 3<=len(value)<=48 or "\n" in value:
        raise HTTPException(422,"No clear unit identifier. Crop to the text or enter manually.")
    return {"text":value,"requires_confirmation":True}


app.mount("/",StaticFiles(directory=SITE),name="assets")
