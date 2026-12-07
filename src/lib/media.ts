// Resize Cloudinary images on the fly (other URLs are returned unchanged).
export function cloudinaryResize(url: string | null | undefined, transform: string) {
  if (!url) return undefined
  if (!/res\.cloudinary\.com\/.+\/image\/upload\//.test(url)) return url
  return url.replace('/image/upload/', `/image/upload/${transform}/`)
}
