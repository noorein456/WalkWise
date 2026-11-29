
from pathlib import Path

import osmnx as ox


def convert_network_to_geojson():
    # Locate the project root
    project_root = Path(__file__).resolve().parents[2]

    # Locate the downloaded GraphML file
    input_file = (
        project_root
        / "data"
        / "raw"
        / "pedestrian_network.graphml"
    )

    # Create the processed data directory
    output_directory = project_root / "data" / "processed"
    output_directory.mkdir(parents=True, exist_ok=True)

    output_file = output_directory / "pedestrian_network.geojson"

    if not input_file.exists():
        raise FileNotFoundError(
            f"Pedestrian network not found: {input_file}"
        )

    print("Loading pedestrian network...")

    graph = ox.load_graphml(filepath=input_file)

    print("Converting network into geographic features...")

    nodes, edges = ox.graph_to_gdfs(graph)

    # Prepare edge attributes for GeoJSON export
    edges = edges.reset_index()

    for column in edges.columns:
        if column != "geometry":
            edges[column] = edges[column].apply(
                lambda value: ", ".join(map(str, value))
                if isinstance(value, (list, tuple, set))
                else value
            )

    edges.to_file(
        output_file,
        driver="GeoJSON",
        index=False
    )

    print("\nConversion completed successfully!")
    print(f"Nodes available: {len(nodes)}")
    print(f"Pedestrian segments: {len(edges)}")
    print(f"GeoJSON saved at: {output_file}")


if __name__ == "__main__":
    convert_network_to_geojson()

