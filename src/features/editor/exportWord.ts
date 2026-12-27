import { Document, Packer, Paragraph, HeadingLevel } from "docx";
import { htmlToContent } from "docx/html";
import type { Doc } from "yjs";
import { getDiagramTitle } from "../../../shared/diagrams";
import { rasterizePng } from "../../lib/exportImage";
import { readGraph } from "../diagrams/model";

export async function exportWord({
  title,
  html,
  doc,
  loadAsset
}: {
  title: string;
  html: string;
  doc: Doc;
  loadAsset: (id: string) => Promise<Blob>;
}) {
  const content = document.createElement("template");
  content.innerHTML = html;
  const blocks = Array.from(content.content.querySelectorAll<HTMLElement>("[data-diagram-id], [data-asset-id]"));
  const images = new Map<string, ArrayBuffer>();
  const assets = new Map<string, Promise<Blob>>();
  const cachedAsset = (id: string) => {
    const existing = assets.get(id);
    if (existing) return existing;
    const source = loadAsset(id);
    assets.set(id, source);
    return source;
  };

  // Capture all diagrams before awaiting images so text and diagrams come from the same edit.
  const snapshots = blocks.map((block) => {
    const id = block.dataset.diagramId;
    return id ? { graph: readGraph(doc, id), title: getDiagramTitle(doc, id) } : null;
  });

  for (const [index, block] of blocks.entries()) {
    const snapshot = snapshots[index];
    const caption = snapshot?.title ?? block.getAttribute("aria-label") ?? "Document image";
    const figure = document.createElement("p");
    if (snapshot || !block.dataset.assetId) figure.textContent = caption;
    if (snapshot?.graph.nodes.length || block.dataset.assetId) {
      let blob: Blob;
      if (snapshot) {
        const { exportDiagramSvg } = await import("../diagrams/exportDiagram");
        blob = await rasterizePng(await exportDiagramSvg(snapshot.graph, cachedAsset), 2200, 2);
      } else {
        blob = await cachedAsset(block.dataset.assetId!);
        if (blob.type === "image/webp") blob = await rasterizePng(blob, 2200);
      }
      const source = `writerflow-image-${index}.${blob.type === "image/jpeg" ? "jpg" : blob.type === "image/gif" ? "gif" : "png"}`;
      images.set(source, await blob.arrayBuffer());
      const image = document.createElement("img");
      image.setAttribute("src", source);
      image.alt = caption;
      const paragraph = document.createElement("p");
      paragraph.appendChild(image);
      block.replaceWith(...(figure.textContent ? [figure, paragraph] : [paragraph]));
    } else {
      block.replaceWith(figure);
    }
  }

  const children = htmlToContent(content.innerHTML, {
    baseUrl: location.href,
    images: (source) => images.get(source)
  });
  return Packer.toBlob(new Document({
    title,
    sections: [{ children: [new Paragraph({ text: title, heading: HeadingLevel.TITLE }), ...children] }]
  }));
}
