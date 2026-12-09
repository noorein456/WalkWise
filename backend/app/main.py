
from pathlib import Path
import json

import osmnx as ox
import networkx as nx

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field


# --------------------------------------------------
# APPLICATION SETUP
# --------------------------------------------------

app = FastAPI(
    title="Walkwise API",
    description=(
        "Pedestrian infrastructure intelligence and "
        "accessibility-aware routing platform."
    ),
    version="0.3.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# FILE PATHS
# --------------------------------------------------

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


# --------------------------------------------------
# ROUTING GRAPH CACHE
# --------------------------------------------------

ROUTING_GRAPH = None


# --------------------------------------------------
# ROUTE REQUEST MODEL
# --------------------------------------------------

class RouteRequest(BaseModel):
    start_lat: float = Field(ge=-90, le=90)
    start_lon: float = Field(ge=-180, le=180)
    end_lat: float = Field(ge=-90, le=90)
    end_lon: float = Field(ge=-180, le=180)


# --------------------------------------------------
# LOAD PEDESTRIAN ROUTING NETWORK
# --------------------------------------------------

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

            graph = ox.load_graphml(
                filepath=GRAPHML_FILE
            ).to_undirected()

            components = list(nx.connected_components(graph))

            if not components:
                raise ValueError("The pedestrian network is empty.")

            largest_component = max(
                components,
                key=len
            )

            ROUTING_GRAPH = graph.subgraph(
                largest_component
            ).copy()

            print("Routing network loaded successfully!")
            print("Original nodes:", len(graph.nodes))
            print("Original edges:", len(graph.edges))
            print("Connected components:", len(components))
            print("Largest component nodes:", len(ROUTING_GRAPH.nodes))
            print("Largest component edges:", len(ROUTING_GRAPH.edges))

        except HTTPException:
            raise

        except Exception as error:
            raise HTTPException(
                status_code=500,
                detail=f"Unable to load routing network: {str(error)}"
            )

    return ROUTING_GRAPH


# --------------------------------------------------
# HOME ENDPOINT
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Welcome to Walkwise API",
        "status": "running"
    }


# --------------------------------------------------
# HEALTH CHECK ENDPOINT
# --------------------------------------------------

@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# --------------------------------------------------
# PEDESTRIAN NETWORK ENDPOINT
# --------------------------------------------------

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


# --------------------------------------------------
# ROUTING ENDPOINT
# --------------------------------------------------

@app.post("/api/route")
def calculate_route(request: RouteRequest):

    graph = get_routing_graph()

    try:

        # Find the nearest pedestrian network node
        # to the selected starting point.

        start_node = ox.distance.nearest_nodes(
            graph,
            X=request.start_lon,
            Y=request.start_lat
        )

        # Find the nearest pedestrian network node
        # to the selected destination.

        end_node = ox.distance.nearest_nodes(
            graph,
            X=request.end_lon,
            Y=request.end_lat
        )

        # Get the actual coordinates of the nearest nodes.

        start_node_data = graph.nodes[start_node]
        end_node_data = graph.nodes[end_node]

        snapped_start = {
            "lat": float(start_node_data["y"]),
            "lon": float(start_node_data["x"])
        }

        snapped_end = {
            "lat": float(end_node_data["y"]),
            "lon": float(end_node_data["x"])
        }

        # Calculate the distance between selected points
        # and their nearest network nodes.

        start_snap_distance = ox.distance.great_circle(
            request.start_lat,
            request.start_lon,
            snapped_start["lat"],
            snapped_start["lon"]
        )

        end_snap_distance = ox.distance.great_circle(
            request.end_lat,
            request.end_lon,
            snapped_end["lat"],
            snapped_end["lon"]
        )

        print("\n--- ROUTE REQUEST ---")
        print("Start node:", start_node)
        print("End node:", end_node)
        print("Start snap distance:", round(start_snap_distance, 2), "m")
        print("End snap distance:", round(end_snap_distance, 2), "m")

        # Reject selections that snap to the same node.

        if start_node == end_node:
            raise HTTPException(
                status_code=400,
                detail="Start and destination are too close together."
            )

        # Calculate the shortest walking route
        # using edge distance as the weight.

        route_nodes = nx.shortest_path(
            graph,
            source=start_node,
            target=end_node,
            weight="length"
        )

        # Build route geometry directly from graph edges.

        route_coordinates = []
        total_distance = 0.0

        for index in range(len(route_nodes) - 1):

            u = route_nodes[index]
            v = route_nodes[index + 1]

            edge_data = graph.get_edge_data(u, v)

            if not edge_data:
                raise ValueError(
                    f"Missing graph edge between {u} and {v}"
                )

            # Select the shortest available parallel edge.

            selected_edge = min(
                edge_data.values(),
                key=lambda edge: float(
                    edge.get("length", float("inf"))
                )
            )

            edge_length = float(
                selected_edge.get("length", 0)
            )

            total_distance += edge_length

            geometry = selected_edge.get("geometry")

            # Use the actual road geometry when available.
            # Fall back to a straight node-to-node segment.

            if (
                geometry is not None
                and geometry.geom_type == "LineString"
            ):

                edge_coordinates = [
                    [float(point[0]), float(point[1])]
                    for point in geometry.coords
                ]

            else:

                edge_coordinates = [
                    [
                        float(graph.nodes[u]["x"]),
                        float(graph.nodes[u]["y"])
                    ],
                    [
                        float(graph.nodes[v]["x"]),
                        float(graph.nodes[v]["y"])
                    ]
                ]

            # Ensure that the edge coordinates follow
            # the direction of the calculated route.

            u_x = float(graph.nodes[u]["x"])
            u_y = float(graph.nodes[u]["y"])

            forward_distance = (
                (edge_coordinates[0][0] - u_x) ** 2
                + (edge_coordinates[0][1] - u_y) ** 2
            )

            reverse_distance = (
                (edge_coordinates[-1][0] - u_x) ** 2
                + (edge_coordinates[-1][1] - u_y) ** 2
            )

            if reverse_distance < forward_distance:
                edge_coordinates.reverse()

            # Avoid duplicating the connecting coordinate.

            if route_coordinates:
                route_coordinates.extend(edge_coordinates[1:])
            else:
                route_coordinates.extend(edge_coordinates)

        # Create the route GeoJSON.

        route_geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "distance_meters": round(total_distance, 2)
                    },
                    "geometry": {
                        "type": "LineString",
                        "coordinates": route_coordinates
                    }
                }
            ]
        }

        # Estimate walking time at 4.5 km/h.

        estimated_minutes = (
            (total_distance / 1000) / 4.5
        ) * 60

        print("Route calculated successfully!")
        print("Distance:", round(total_distance, 2), "meters")
        print("---------------------\n")

        return {
            "status": "success",

            "snapped_start": snapped_start,
            "snapped_end": snapped_end,

            "start_snap_distance_meters": round(
                start_snap_distance, 2
            ),

            "end_snap_distance_meters": round(
                end_snap_distance, 2
            ),

            "distance_meters": round(
                total_distance, 2
            ),

            "distance_km": round(
                total_distance / 1000, 2
            ),

            "estimated_walking_minutes": round(
                estimated_minutes
            ),

            "route": route_geojson,

            "notice": (
                "This route is calculated using available "
                "pedestrian network data. Accessibility "
                "conditions may be incomplete or unverified."
            )
        }

    # --------------------------------------------------
    # ROUTING ERROR HANDLING
    # --------------------------------------------------

    except nx.NetworkXNoPath:

        print("No connected route was found.")
        print("Start node:", start_node)
        print("End node:", end_node)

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

        print("ROUTING ERROR:", str(error))

        raise HTTPException(
            status_code=500,
            detail=f"Route calculation failed: {str(error)}"
        )
