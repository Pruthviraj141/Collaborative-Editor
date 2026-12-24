import { memo, useEffect, useState } from "react";
import type { ArchitectureIcon } from "./iconCatalog";

let catalogCache: ReadonlyMap<string, ArchitectureIcon> | null = null;
let catalogPromise: Promise<ReadonlyMap<string, ArchitectureIcon>> | null = null;

export function getCachedBrandIcon(slug?: string): ArchitectureIcon | undefined {
  if (!slug || !catalogCache) return undefined;
  return catalogCache.get(slug);
}

export function loadIconCatalog(): Promise<ReadonlyMap<string, ArchitectureIcon>> {
  if (catalogCache) return Promise.resolve(catalogCache);
  if (!catalogPromise) {
    catalogPromise = import("./iconCatalog").then((mod) => {
      catalogCache = mod.ICON_MAP;
      return mod.ICON_MAP;
    });
  }
  return catalogPromise;
}

export const BrandIcon = memo(function BrandIcon({
  slug,
  size = 18
}: {
  slug: string;
  size?: number;
}) {
  const [icon, setIcon] = useState<ArchitectureIcon | undefined>(() => getCachedBrandIcon(slug));

  useEffect(() => {
    let active = true;
    const cached = getCachedBrandIcon(slug);
    if (cached) {
      setIcon(cached);
      return;
    }
    void loadIconCatalog().then((map) => {
      if (active) setIcon(map.get(slug));
    });
    return () => {
      active = false;
    };
  }, [slug]);

  if (!icon) return null;
  return <BrandIconGlyph icon={icon} size={size} />;
});

export function BrandIconGlyph({
  icon,
  size = 18
}: {
  icon: ArchitectureIcon;
  size?: number;
}) {
  if (icon.monogram) {
    return (
      <span
        className="brand-icon-badge"
        style={{
          width: size + 4,
          height: size + 4,
          background: icon.color,
          fontSize: icon.monogram.length >= 3 ? Math.max(7, size * 0.42) : Math.max(8, size * 0.5)
        }}
        title={icon.name}
        aria-hidden="true"
      >
        {icon.monogram}
      </span>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={icon.stroke ? "none" : icon.color}
      stroke={icon.stroke ? icon.color : "none"}
      strokeWidth={icon.stroke ? 2 : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="brand-icon-svg"
    >
      <path d={icon.d} />
    </svg>
  );
}

