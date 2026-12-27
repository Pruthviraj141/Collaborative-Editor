import { DEFAULT_DIAGRAM_FONT_SIZE } from "./defaults";
import { memo, useEffect, useState } from "react";
import type { Graph, GraphEdge, GraphNode } from "../../../shared/graph";
import { DEFAULT_DIAGRAM_SWATCH } from "../../../shared/diagramColors";
import { getCachedBrandIcon, loadIconCatalog } from "./BrandIcon";
import { diagramLabelPaint, diagramPaint } from "./diagramPaint";
import type { ArchitectureIcon } from "./iconCatalog";
import {
  buildEdgeGeometry,
  computeHandleAnchor,
  nodeBounds,
  pickBestHandlePair,
  smoothStrokeSvgPath
} from "./geometry";

export function bounds(nodes: GraphNode[], edges: GraphEdge[] = []) {
  if (!nodes.length) return { left: -24, top: -24, width: 240, height: 120 };
  const boxes = nodes.map((node) => {
    const box = nodeBounds(node);
    if (node.shape !== "line" || !node.lineAngle) return box;
    const angle = node.lineAngle * Math.PI / 180;
    const width = Math.abs(box.width * Math.cos(angle)) + Math.abs(box.height * Math.sin(angle));
    const height = Math.abs(box.width * Math.sin(angle)) + Math.abs(box.height * Math.cos(angle));
    return { x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2, width, height };
  });
  for (const edge of edges) {
    for (const point of edge.waypoints ?? []) boxes.push({ ...point, width: 0, height: 0 });
  }
  const left = Math.min(...boxes.map((b) => b.x)) - 28;
  const top = Math.min(...boxes.map((b) => b.y)) - 28;
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + 28;
  const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + 28;
  return { left, top, width: Math.max(180, right - left), height: Math.max(88, bottom - top) };
}

function Preview({
  value,
  sequence,
  paper = false,
  assetSources
}: {
  value: Graph;
  sequence: string;
  paper?: boolean;
  assetSources?: ReadonlyMap<string, string>;
}) {
  const paint: typeof diagramPaint = paper ? (_channel, color) => color : diagramPaint;
  const { left, top, width, height } = bounds(value.nodes, value.edges);
  const lookup = new Map(value.nodes.map((node) => [node.id, node]));
  const sortedNodes = [...value.nodes].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));
  const needsBrandIcons = value.nodes.some((n) => Boolean(n.brandIcon));
  const [iconMap, setIconMap] = useState<ReadonlyMap<string, ArchitectureIcon> | null>(null);

  useEffect(() => {
    if (!needsBrandIcons || iconMap) return;
    let active = true;
    void loadIconCatalog().then((loaded) => {
      if (active) setIconMap(loaded);
    });
    return () => {
      active = false;
    };
  }, [iconMap, needsBrandIcons]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Architecture diagram"
      viewBox={`${left} ${top} ${width} ${height}`}
    >
      <rect
        x={left}
        y={top}
        width={width}
        height={height}
        fill={paper ? "#f7f9f8" : "light-dark(var(--diagram-paper), var(--diagram-canvas))"}
      />
      {sortedNodes.map((node) => {
        const box = nodeBounds(node);
        const w = box.width;
        const h = box.height;
        const strokeColor = paint("stroke", node.border ?? DEFAULT_DIAGRAM_SWATCH.border);
        const strokeW = node.borderWidth ?? 1.5;
        const fill =
          node.shape === "text" || node.shape === "freehand" || node.shape === "line"
            ? "none"
            : paint(node.shape === "frame" ? "frame" : "fill", node.fill ?? DEFAULT_DIAGRAM_SWATCH.fill);
        const textColor = diagramLabelPaint(
          node.textColor ?? (fill === "none" || fill === "transparent" ? undefined : DEFAULT_DIAGRAM_SWATCH.textColor),
          fill,
          paper ? "#f7f9f8" : "#f8f8f5",
          node.shape === "frame" ? 0.45 : 1,
          paper
        );
        const fontSize = node.fontSize ?? DEFAULT_DIAGRAM_FONT_SIZE;
        const dashArray = node.borderStyle === "dashed" || node.shape === "frame" ? "6 4" : undefined;
        const imageSource = node.assetId ? assetSources?.get(node.assetId) : undefined;

        if (node.shape === "line") {
          const cx = w / 2;
          const cy = h / 2;
          const angle = node.lineAngle ?? 0;
          const arrow = node.lineArrow ?? "single";
          const lineStart = arrow === "double" ? 10 : 0;
          const lineEnd = arrow === "none" ? w : w - 10;
          return (
            <g
              key={node.id}
              transform={`translate(${box.x} ${box.y}) rotate(${angle} ${cx} ${cy})`}
              opacity={node.opacity ?? 1}
            >
              <line
                x1={lineStart}
                y1={cy}
                x2={lineEnd}
                y2={cy}
                stroke={strokeColor}
                strokeWidth={Math.max(1.5, strokeW)}
                strokeDasharray={node.borderStyle === "dashed" ? "6 4" : undefined}
              />
              {arrow !== "none" && (
                <polygon
                  points={`${w},${cy} ${w - 10},${cy - 5} ${w - 10},${cy + 5}`}
                  fill={strokeColor}
                />
              )}
              {arrow === "double" && (
                <polygon points={`0,${cy} 10,${cy - 5} 10,${cy + 5}`} fill={strokeColor} />
              )}
            </g>
          );
        }

        const radius = node.radius ?? (node.shape === "rounded" ? 14 : node.shape === "frame" ? 10 : 6);
        const maxCharacters = Math.max(8, Math.floor((w - (node.brandIcon ? 56 : 28)) / (fontSize * 0.58)));
        const lines = node.label.split("\n").flatMap((line) => {
          if (node.shape === "frame") return [line];
          const rows = [""];
          for (const word of line.split(" ")) {
            const last = rows.length - 1;
            if (rows[last] && rows[last]!.length + word.length + 1 > maxCharacters) rows.push(word);
            else rows[last] = rows[last] ? `${rows[last]} ${word}` : word;
          }
          return rows;
        });
        const brandIcon = node.brandIcon
          ? iconMap?.get(node.brandIcon) ?? getCachedBrandIcon(node.brandIcon)
          : undefined;
        const iconOffset = brandIcon && node.shape !== "frame" ? 11 : 0;
        const textX =
          node.align === "left"
            ? 12 + iconOffset * 2
            : node.align === "right"
              ? w - 12
              : w / 2 + iconOffset;
        const anchor = node.align === "left" ? "start" : node.align === "right" ? "end" : "middle";
        const baseTextY =
          node.shape === "frame"
            ? 24
            : node.shape === "triangle"
              ? h * 0.65 - ((lines.length - 1) * fontSize * 1.25) / 2
              : h / 2 - ((lines.length - 1) * fontSize * 1.25) / 2;

        return (
          <g
            key={node.id}
            transform={`translate(${box.x} ${box.y})`}
            opacity={node.opacity ?? 1}
          >
            {node.shape === "freehand" && node.points ? (
              <path
                d={smoothStrokeSvgPath(node.points)}
                fill="none"
                stroke={strokeColor}
                strokeWidth={Math.max(1.5, strokeW)}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={
                  node.freehandStyle === "dashed"
                    ? "6 4"
                    : node.freehandStyle === "dotted"
                      ? "2 4"
                      : undefined
                }
              />
            ) : node.shape === "ellipse" ? (
              <ellipse
                cx={w / 2}
                cy={h / 2}
                rx={w / 2}
                ry={h / 2}
                fill={fill}
                stroke={strokeColor}
                strokeWidth={strokeW}
                strokeDasharray={dashArray}
              />
            ) : node.shape === "diamond" ? (
              <polygon
                points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
                fill={fill}
                stroke={strokeColor}
                strokeWidth={strokeW}
                strokeDasharray={dashArray}
              />
            ) : node.shape === "triangle" ? (
              <polygon
                points={`${w / 2},1 ${w - 1},${h - 1} 1,${h - 1}`}
                fill={fill}
                stroke={strokeColor}
                strokeWidth={strokeW}
                strokeDasharray={dashArray}
              />
            ) : node.shape === "text" ? null : (
              <rect
                width={w}
                height={h}
                rx={radius}
                fill={fill}
                fillOpacity={node.shape === "frame" ? 0.45 : 1}
                stroke={strokeColor}
                strokeWidth={strokeW}
                strokeDasharray={dashArray}
              />
            )}
            {brandIcon && node.shape !== "frame" && (
              <g
                transform={`translate(${
                  node.align === "left" ? 10 : Math.max(10, w / 2 - Math.min(w / 2 - 14, lines[0]!.length * 3.8 + 14))
                } ${h / 2 - 9})`}
              >
                {brandIcon.monogram ? (
                  <>
                    <rect width="18" height="18" rx="4" fill={brandIcon.color} />
                    <text
                      x="9"
                      y="9.5"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#ffffff"
                      fontSize={brandIcon.monogram.length >= 3 ? "6.5" : "8.5"}
                      fontWeight="700"
                      fontFamily="system-ui, sans-serif"
                    >
                      {brandIcon.monogram}
                    </text>
                  </>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24">
                    {!paper && (
                      <rect
                        width="24"
                        height="24"
                        rx="4"
                        fill="light-dark(transparent, var(--diagram-icon-plate))"
                      />
                    )}
                    <path
                      d={brandIcon.d}
                      fill={brandIcon.stroke ? "none" : brandIcon.color}
                      stroke={brandIcon.stroke ? brandIcon.color : "none"}
                      strokeWidth={brandIcon.stroke ? 2 : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </g>
            )}
            {imageSource && (
              <image href={imageSource} x={4} y={4} width={Math.max(1, w - 8)} height={Math.max(1, h - 8)} />
            )}
            {!imageSource && node.label && (
              <text
                x={node.shape === "frame" ? 14 : textX}
                y={baseTextY}
                style={{ fill: textColor }}
                textAnchor={node.shape === "frame" ? "start" : anchor}
                dominantBaseline="middle"
                fontSize={fontSize}
                fontWeight={node.fontWeight ?? 600}
                fontFamily={
                  node.handwriting
                    ? "'Segoe Print', 'Bradley Hand', 'Chalkboard SE', cursive, sans-serif"
                    : "system-ui, sans-serif"
                }
              >
                {lines.map((line, i) => (
                  <tspan
                    key={`${sequence}-${node.id}-${i}`}
                    x={node.shape === "frame" ? 14 : textX}
                    dy={i === 0 ? 0 : fontSize * 1.25}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            )}
          </g>
        );
      })}
      {value.edges.map((edge) => {
        const a = lookup.get(edge.source);
        const b = lookup.get(edge.target);
        if (!a || !b) return null;
        const fallback = pickBestHandlePair(a, b);
        const sourceAnchor = computeHandleAnchor(
          a,
          edge.sourceHandle ?? fallback.sourceHandle,
          "right"
        );
        const targetAnchor = computeHandleAnchor(
          b,
          edge.targetHandle ?? fallback.targetHandle,
          "left"
        );
        const geom = buildEdgeGeometry({
          sourceX: sourceAnchor.x,
          sourceY: sourceAnchor.y,
          targetX: targetAnchor.x,
          targetY: targetAnchor.y,
          sourceSide: sourceAnchor.side,
          targetSide: targetAnchor.side,
          route: edge.route ?? "free",
          waypoints: edge.waypoints,
          labelPosition: edge.labelPosition ?? 0.5
        });
        const stroke = paint("stroke", edge.stroke ?? DEFAULT_DIAGRAM_SWATCH.border);
        return (
          <g key={edge.id ?? `${edge.source}:${edge.target}`}>
            <path
              d={geom.path}
              fill="none"
              stroke={stroke}
              strokeWidth={edge.width ?? 2}
              strokeDasharray={edge.dashed ? "6 4" : undefined}
            />
            {edge.arrow !== "none" && (
              <polygon
                points="0,0 -9,-4.5 -9,4.5"
                transform={`translate(${targetAnchor.x} ${targetAnchor.y}) rotate(${geom.endAngle})`}
                fill={stroke}
              />
            )}
            {edge.arrow === "double" && (
              <polygon
                points="0,0 -9,-4.5 -9,4.5"
                transform={`translate(${sourceAnchor.x} ${sourceAnchor.y}) rotate(${geom.startAngle + 180})`}
                fill={stroke}
              />
            )}
            {edge.label && (
              <g transform={`translate(${geom.labelX} ${geom.labelY})`}>
                <rect
                  x={-Math.max(24, edge.label.length * 5.5 + 12)}
                  y={-15}
                  width={Math.max(48, edge.label.length * 11 + 24)}
                  height={30}
                  rx={5}
                  fill={paper ? "#ffffff" : "var(--surface)"}
                  stroke={paper ? "#cfd9d6" : "var(--border)"}
                />
                <text
                  x={0}
                  y={1}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={paper ? "#28313d" : "var(--ink)"}
                  fontSize={DEFAULT_DIAGRAM_FONT_SIZE}
                  fontWeight="600"
                  fontFamily="system-ui, sans-serif"
                >
                  {edge.label}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default memo(Preview);
