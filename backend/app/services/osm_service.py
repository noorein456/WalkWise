
from pathlib import Path

import osmnx as ox
ox.settings.overpass_url = "https://overpass.private.coffee/api"

def download_pedestrian_network(place: str):
    """
    Download the pedestrian street network for a given place
    using OpenStreetMap data.
    """

    print(f"Retrieving pedestrian network for {place}...")

    graph = ox.graph_from_place(
        place,
        network_type="walk",
        simplify=True,
        retain_all=True
    )

    project_root = Path(__file__).resolve().parents[3]
    output_directory = project_root / "data" / "raw"

    output_directory.mkdir(parents=True, exist_ok=True)

    output_file = output_directory / "pedestrian_network.graphml"

    ox.save_graphml(graph, filepath=output_file)

    print(f"Pedestrian network saved to: {output_file}")
    print(f"Nodes: {len(graph.nodes)}")
    print(f"Edges: {len(graph.edges)}")

    return graph
