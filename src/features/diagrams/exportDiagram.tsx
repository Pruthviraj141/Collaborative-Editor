import { renderToStaticMarkup } from "react-dom/server";
import type { Graph } from "../../../shared/graph";
import { loadIconCatalog } from "./BrandIcon";
import Preview, { bounds } from "./Preview";

export async function exportDiagramSvg(graph: Graph, loadAsset?: (id: string) => Promise<Blob>) {
  if (graph.nodes.some((node) => node.brandIcon)) await loadIconCatalog();
  const assetSources = new Map<string, string>();
  if (loadAsset) {
    for (const id of new Set(graph.nodes.flatMap((node) => node.assetId ? [node.assetId] : []))) {
      const blob = await loadAsset(id);
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(Error("Could not read a diagram image."));
        reader.readAsDataURL(blob);
      });
      assetSources.set(id, dataUrl);
    }
  }
  const { width, height } = bounds(graph.nodes, graph.edges);
  const svg = renderToStaticMarkup(
    <Preview value={graph} sequence="export" paper assetSources={assetSources} />
  ).replace("<svg ", `<svg width="${width}" height="${height}" `);
  return new Blob([svg], { type: "image/svg+xml" });
}
