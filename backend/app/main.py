
from fastapi import FastAPI

app = FastAPI(
    title="Walkwise API",
    description="Pedestrian infrastructure intelligence and accessibility-aware routing platform.",
    version="0.1.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to Walkwise API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }
