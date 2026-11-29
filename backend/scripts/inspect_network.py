
from pathlib import Path

import osmnx as ox
import pandas as pd


def inspect_pedestrian_network():
    project_root = Path(__file__).resolve().parents[2]

    input_file = (
        project_root
        / "data"
        / "raw"
        / "pedestrian_network.graphml"
    )

    if not input_file.exists():
        raise FileNotFoundError(f"Dataset not found: {input_file}")

    print("Loading pedestrian network...")
    graph = ox.load_graphml(filepath=input_file)

    nodes, edges = ox.graph_to_gdfs(graph)

    print("\n========== NETWORK OVERVIEW ==========")
    print(f"Total nodes: {len(nodes)}")
    print(f"Total pedestrian segments: {len(edges)}")

    print("\n========== AVAILABLE ATTRIBUTES ==========")
    for column in edges.columns:
        print(f"- {column}")

    important_attributes = [
        "highway",
        "footway",
        "surface",
        "smoothness",
        "width",
        "lit",
        "crossing",
        "access",
        "incline",
        "kerb",
        "tactile_paving",
    ]

    print("\n========== ACCESSIBILITY DATA ==========")

    for attribute in important_attributes:
        if attribute not in edges.columns:
            print(f"\n{attribute}: NOT AVAILABLE")
            continue

        values = edges[attribute].dropna()

        print(f"\n{attribute}")
        print(f"Recorded segments: {len(values)}")
        print(f"Missing segments: {len(edges) - len(values)}")

        if not values.empty:
            print("Recorded values:")
            print(values.astype(str).value_counts().head(10).to_string())


if __name__ == "__main__":
    inspect_pedestrian_network()

