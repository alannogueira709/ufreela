
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getApiOrigin() {
  return API_BASE_URL.endsWith("/api") ? API_BASE_URL.slice(0, -4) : API_BASE_URL;
}


function hashValue(value: string) {
  // FNV-1a 32-bit: deterministico, sem dependencia de node:crypto no browser.
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Identicon gerado localmente (SVG em data URI). Substitui o Gravatar para
 * nao enviar o hash do e-mail do usuario a terceiros (LGPD).
 */
export function getIdenticonUrl(email: string, size: number = 128): string {
  const seed = hashValue(email.trim().toLowerCase());
  const hue = seed % 360;
  const cells: string[] = [];

  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const value = Math.imul(seed ^ (row * 31 + column * 17), 2654435761) >>> 0;
      if (value % 2 === 0) {
        cells.push(`<rect x="${column}" y="${row}" width="1" height="1"/>`);
        if (column < 2) {
          cells.push(`<rect x="${4 - column}" y="${row}" width="1" height="1"/>`);
        }
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 5 5"><rect width="5" height="5" rx="1" fill="#e2e8f0"/><g fill="hsl(${hue} 70% 48%)">${cells.join("")}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const PASSTHROUGH_URL = /^(https?:|data:|blob:)/;

export function resolveMediaUrl(path:string | null | undefined): string | null {
  if (!path) return null;
  
  if (PASSTHROUGH_URL.test(path)) {
    return path;
  }

  const apiOrigin = getApiOrigin();

  if (path.startsWith("/media/")) {
    return `${apiOrigin}${path}`;
  }

  return `${apiOrigin}/media/${path.replace(/^media\//, "")}`;
}

export function resolveAvatarSrc(src: string | null | undefined): string | null {
  if (!src) return null;

  if (PASSTHROUGH_URL.test(src)) {
    return src;
  }

  if (src.startsWith("/media/") || src.startsWith("media/")) {
    return resolveMediaUrl(src);
  }

  if (src.startsWith("/")) {
    return src;
  }

  return resolveMediaUrl(src);
}

export function getAvatarUrl(
  email:string | undefined,
  profileImgPath:string | null | undefined,
  size:number = 128): string {
  
  const backendUrl = resolveMediaUrl(profileImgPath);
  if (backendUrl) {
    return `${backendUrl}?v=${Date.now()}`;
  }

  return getIdenticonUrl(email ?? "", size);
}
