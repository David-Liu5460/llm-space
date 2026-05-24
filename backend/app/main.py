"""FastAPI entrypoint."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import chat, threads, tools, runs

app = FastAPI(title="LLM Space", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(threads.router)
app.include_router(tools.router)
app.include_router(chat.router)
app.include_router(runs.router)


@app.get("/")
def root():
    return {
        "name": "llm-space",
        "version": "0.2.0",
        "workspace": str(settings.workspace_path),
        "providers": {
            "doubao": bool(settings.ark_api_key),
            "openai": bool(settings.openai_api_key),
            "anthropic": bool(settings.anthropic_api_key),
        },
    }


@app.get("/health")
def health():
    return {"status": "ok"}
