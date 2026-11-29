
from pathlib import Path
import json

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

app = FastAPI(
    title="Walkwise API",
    description="Pedestrian infrastructure intelligence and accessibility-aware routing platform.",
    version="0.2.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]

GEOJSON_FILE = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "pedestrian_network.geojson"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to Walkwise API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/api/network")
def get_pedestrian_network():
    if not GEOJSON_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="Pedestrian network dataset is not available."
        )

    try:
        with open(GEOJSON_FILE, "r", encoding="utf-8") as file:
            network = json.load(file)

        return JSONResponse(content=network)

    except (json.JSONDecodeError, OSError):
        raise HTTPException(
            status_code=500,
            detail="Unable to read the pedestrian network dataset."
        )
