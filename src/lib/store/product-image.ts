export const PRODUCT_IMAGE_MARKER = '__nexzen_product_image__:';

export type ProductImageMetadata = {
  path: string | null;
  alt: string | null;
};

export function isProductImageMarker(value: unknown) {
  return typeof value === 'string' && value.startsWith(PRODUCT_IMAGE_MARKER);
}

export function parseProductImageMarker(value: unknown): ProductImageMetadata | null {
  if (!isProductImageMarker(value)) return null;
  try {
    const parsed = JSON.parse(String(value).slice(PRODUCT_IMAGE_MARKER.length)) as Record<string, unknown>;
    return {
      path: typeof parsed.path === 'string' && parsed.path.trim() ? parsed.path.trim() : null,
      alt: typeof parsed.alt === 'string' && parsed.alt.trim() ? parsed.alt.trim().slice(0, 160) : null,
    };
  } catch {
    return null;
  }
}
