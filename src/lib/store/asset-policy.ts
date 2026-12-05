export const PUBLIC_MIME = new Set([
  'image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif',
]);

export const PRIVATE_MIME = new Set([
  'application/pdf', 'application/zip', 'application/x-zip-compressed', 'text/plain', 'text/markdown',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'video/mp4', 'video/quicktime',
]);

export const EXTENSIONS: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif',
  'application/pdf': 'pdf', 'application/zip': 'zip', 'application/x-zip-compressed': 'zip',
  'text/plain': 'txt', 'text/markdown': 'md', 'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
};

export const MAX_PUBLIC_ASSET_BYTES = 10 * 1024 * 1024;
export const MAX_PRIVATE_DELIVERY_BYTES = 500 * 1024 * 1024;
export const PRIVATE_BUCKET = 'store-private';
export const PUBLIC_BUCKET = 'store-public';
