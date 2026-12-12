let loading: Promise<HTMLImageElement> | undefined;

export function loadWatermark() {
  if (!loading) {
    const image = new Image();
    image.src = "/skortahmin.webp";
    loading = image.decode().then(() => image).catch(() => {
      loading = undefined;
      throw new Error("SKORTAHMİN filigranı yüklenemedi. Tekrar deneyin.");
    });
  }
  return loading;
}

export function drawWatermark(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  const portrait = ctx.canvas.height > ctx.canvas.width;
  const scale = portrait ? 1 : ctx.canvas.width / 1280;
  const width = portrait ? 132 : 112 * scale;
  const height = width * image.naturalHeight / image.naturalWidth;
  const x = portrait ? ctx.canvas.width - width - 36 : 32 * scale;
  const y = ctx.canvas.height - height - (portrait ? 22 : 64 * scale);
  ctx.save();
  ctx.globalAlpha = 0.84;
  ctx.drawImage(image, x, y, width, height);
  ctx.restore();
}
