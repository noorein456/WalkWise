
from pathlib import Path
import json

import osmnx as ox
import networkx as nx

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field


app = FastAPI(
    title="Walkwise API",
    description="Pedestrian infrastructure intelligence and accessibility-aware routing platform.",
    version="0.3.0"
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

GRAPHML_FILE = (
    PROJECT_ROOT
    / "data"
    / "raw"
    / "pedestrian_network.graphml"
)

# Load the routing graph only once.
ROUTING_GRAPH = None


class RouteRequest(BaseModel):
    start_lat: float = Field(ge=-90, le=90)
    start_lon: float = Field(ge=-180, le=180)
    end_lat: float = Field(ge=-90, le=90)
    end_lon: float = Field(ge=-180, le=180)


def get_routing_graph():
    global ROUTING_GRAPH

    if ROUTING_GRAPH is None:
        if not GRAPHML_FILE.exists():
            raise HTTPException(
                status_code=404,
                detail="Pedestrian routing network is not available."
            )

        try:
            print("Loading pedestrian routing network...")

            ROUTING_GRAPH = ox.load_graphml(
                filepath=GRAPHML_FILE
            ).to_undirected()

            print("Routing network loaded successfully!")

        except Exception as error:
            raise HTTPException(
                status_code=500,
                detail=f"Unable to load routing network: {str(error)}"
            )

    return ROUTING_GRAPH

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


@app.post("/api/route")
def calculate_route(request: RouteRequest):

    graph = get_routing_graph()

    try:
        # Find the nearest pedestrian-network nodes.
        start_node = ox.distance.nearest_nodes(
            graph,
            X=request.start_lon,
            Y=request.start_lat
        )

        end_node = ox.distance.nearest_nodes(
            graph,
            X=request.end_lon,
            Y=request.end_lat
        )

        if start_node == end_node:
            raise HTTPException(
                status_code=400,
                detail="Start and destination are too close together."
            )

        # Calculate the shortest route by distance.
        route_nodes = nx.shortest_path(
            graph,
            start_node,
            end_node,
            weight="length"
        )

        # Convert the route edges into geographic features.
        route_edges = ox.routing.route_to_gdf(
            graph,
            route_nodes
        )

        # Build a GeoJSON FeatureCollection.
        route_geojson = json.loads(route_edges.to_json())

        # Calculate total route distance.
        total_distance = 0.0

        for index in range(len(route_nodes) - 1):
            edge_data = graph.get_edge_data(
                route_nodes[index],
                route_nodes[index + 1]
            )

            shortest_edge = min(
                edge_data.values(),
                key=lambda edge: float(edge.get("length", 0))
            )

            total_distance += float(
                shortest_edge.get("length", 0)
            )

        # Estimate walking time at 4.5 km/h.
        estimated_minutes = (total_distance / 1000) / 4.5 * 60

        return {
            "status": "success",
            "distance_meters": round(total_distance, 2),
            "distance_km": round(total_distance / 1000, 2),
            "estimated_walking_minutes": round(estimated_minutes),
            "route": route_geojson,
            "notice": (
                "This route is calculated using available pedestrian "
                "network data. Accessibility conditions may be incomplete "
                "or unverified."
            )
        }

       except nx.NetworkXNoPath:
        start_component = nx.node_connected_component(
            graph, start_node
        )

        end_component = nx.node_connected_component(
            graph, end_node
        )

        print("\n--- ROUTING DIAGNOSTICS ---")
        print("Start node:", start_node)
        print("End node:", end_node)

        print("Start coordinates:", graph.nodes[start_node])
        print("End coordinates:", graph.nodes[end_node])

        print("Start component size:", len(start_component))
        print("End component size:", len(end_component))

        print(
            "Same connected component:",
            end_node in start_component
        )

        print("---------------------------\n")

        raise HTTPException(
            status_code=404,
            detail="No connected pedestrian route was found."
        )

    except nx.NodeNotFound:
        raise HTTPException(
            status_code=404,
            detail="A nearby pedestrian network node could not be found."
        )

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Route calculation failed: {str(error)}"
        )
