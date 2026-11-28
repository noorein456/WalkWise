
from app.services.osm_service import download_pedestrian_network


if __name__ == "__main__":
    graph = download_pedestrian_network(
        "Indiranagar, Bengaluru, Karnataka, India"
    )

    print("\nDownload completed successfully!")
    print(f"Total nodes: {len(graph.nodes)}")
    print(f"Total edges: {len(graph.edges)}")
