import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.agent import ask_agent


app = FastAPI(title="DSA Mentor API", version="1.0")

cors_origins = [
    origin.strip().rstrip("/")
    for origin in os.environ.get(
        "BACKEND_CORS_ORIGINS",
        "http://localhost:3000",
    ).split(",")
    if origin.strip()
]
if not cors_origins:
    raise RuntimeError(
        "BACKEND_CORS_ORIGINS must contain at least one frontend origin."
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    response: str

@app.get("/")
def home():
    return {"message": "DSA Mentor Agent is running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):

    response = ask_agent(request.message)

    return ChatResponse(response=response)