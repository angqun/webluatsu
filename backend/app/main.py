from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.routes import attempts, exams

app = FastAPI(title="API Ôn tập luật sư", version="0.1.0")
app.include_router(exams.router)
app.include_router(attempts.router)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Báo trạng thái sống của API, không trả dữ liệu nhạy cảm."""
    return {"status": "ok"}


frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")
