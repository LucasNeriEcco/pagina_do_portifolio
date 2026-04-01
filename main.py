import os
import json
import shutil
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel

BASE_DIR   = Path(__file__).parent
DATA_FILE  = BASE_DIR / "data" / "portfolio.json"
UPLOADS_DIR = BASE_DIR / "uploads"
STATIC_DIR  = BASE_DIR / "static"

ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "admin123")

app = FastAPI(title="Portfolio API", docs_url=None, redoc_url=None)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


def load_data() -> dict:
    if DATA_FILE.exists():
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"locked": False}


def save_data(data: dict) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


class UnlockRequest(BaseModel):
    password: str


class PortfolioData(BaseModel):
    locked:      Optional[bool] = False
    name:        Optional[str]  = ""
    title:       Optional[str]  = ""
    tagline:     Optional[str]  = ""
    about:       Optional[str]  = ""
    photo:       Optional[str]  = ""
    email:       Optional[str]  = ""
    linkedin:    Optional[str]  = ""
    github:      Optional[str]  = ""
    website:     Optional[str]  = ""
    experiences: Optional[list] = []
    education:   Optional[list] = []
    projects:    Optional[list] = []
    skills:      Optional[list] = []


@app.get("/api/portfolio")
def get_portfolio():
    return load_data()


@app.post("/api/portfolio")
def save_portfolio(data: PortfolioData):
    current = load_data()
    if current.get("locked") and not data.locked:
        raise HTTPException(
            status_code=403,
            detail="Portfólio bloqueado. Use /api/unlock para editar."
        )
    payload = data.model_dump()
    payload["locked"] = True
    save_data(payload)
    return {"ok": True, "message": "Portfólio salvo com sucesso."}


@app.post("/api/unlock")
def unlock_portfolio(req: UnlockRequest):
    if req.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Senha incorreta.")
    data = load_data()
    data["locked"] = False
    save_data(data)
    return {"ok": True, "message": "Portfólio desbloqueado para edição."}


@app.post("/api/upload-photo")
async def upload_photo(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Formato inválido. Use JPEG, PNG ou WebP."
        )
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    ext  = Path(file.filename or "photo").suffix or ".jpg"
    dest = UPLOADS_DIR / f"profile{ext}"
    with open(dest, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return {"ok": True, "url": f"/uploads/profile{ext}"}


app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")
app.mount("/static",  StaticFiles(directory=str(STATIC_DIR)),  name="static")


@app.get("/")
def index():
    return FileResponse(str(STATIC_DIR / "index.html"))
