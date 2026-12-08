export interface OptimizedImageResult {
  blob: Blob
  contentType: string
  ext: string
}

/**
 * Redimensiona e comprime imagens grandes (ex.: fotos de celular ou PNGs de 10-20 MB)
 * direto no navegador antes de enviar ao Storage, mantendo ótima nitidez e carregamento rápido.
 */
export async function optimizeImageForUpload(
  file: File,
  options: { maxDimension?: number; quality?: number; maxRawBytes?: number } = {},
): Promise<OptimizedImageResult> {
  const maxDimension = options.maxDimension ?? 1600
  const quality = options.quality ?? 0.85
  const maxRawBytes = options.maxRawBytes ?? 25 * 1024 * 1024 // aceita originais de até 25 MB

  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).')
  }

  if (file.size > maxRawBytes) {
    throw new Error('A imagem original excede 25 MB. Escolha uma foto um pouco menor.')
  }

  // Mantém GIFs sem reprocessar para preservar animação (desde que caibam no limite de 15 MB)
  if (file.type === 'image/gif') {
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('GIFs precisam ter no máximo 15 MB.')
    }
    return { blob: file, contentType: file.type, ext: 'gif' }
  }

  const bitmap = await loadImageElement(file)
  const srcW = bitmap.naturalWidth || bitmap.width
  const srcH = bitmap.naturalHeight || bitmap.height

  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH, 1))
  const targetW = Math.max(1, Math.round(srcW * scale))
  const targetH = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return {
      blob: file,
      contentType: file.type || 'image/jpeg',
      ext: file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg',
    }
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, targetW, targetH)

  // Tenta WebP primeiro (menor peso + preserva transparência de logos); fallback para JPEG
  const webpBlob = await canvasToBlob(canvas, 'image/webp', quality)
  if (webpBlob && webpBlob.type === 'image/webp') {
    return { blob: webpBlob, contentType: 'image/webp', ext: 'webp' }
  }

  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality)
  if (jpegBlob) {
    return { blob: jpegBlob, contentType: 'image/jpeg', ext: 'jpg' }
  }

  return {
    blob: file,
    contentType: file.type || 'image/jpeg',
    ext: file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg',
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível ler esta imagem. Tente JPG, PNG ou WebP.'))
    }
    img.src = url
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality)
  })
}
