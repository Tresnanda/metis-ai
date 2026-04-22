from fastapi import FastAPI
from pydantic import BaseModel
from runner import run_code

app = FastAPI(title="Forge Python Executor", version="1.0.0")


class RunRequest(BaseModel):
    code: str
    inputs: dict = {}
    secrets: dict = {}


class RunResponse(BaseModel):
    output: dict | None
    error: str | None
    logs: list[str]


@app.post("/run", response_model=RunResponse)
def run_endpoint(req: RunRequest) -> RunResponse:
    result = run_code(req.code, req.inputs, req.secrets)
    return RunResponse(**result)


@app.get("/health")
def health():
    return {"status": "ok"}
