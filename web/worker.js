let encoder;

async function getEncoder() {
  if (!encoder) {
    const moduleUrl = new URL(
      `${import.meta.env.BASE_URL}pkg/photo_webp.js`,
      self.location.origin,
    ).href;

    encoder = import(/* @vite-ignore */ moduleUrl).then(async (module) => {
      await module.default();
      return module.convert_rgba;
    });
  }

  return encoder;
}

self.onmessage = async ({ data }) => {
  const { file, quality } = data;
  let bitmap;

  try {
    const convert = await getEncoder();

    bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });

    const { width, height } = bitmap;

    if (width * height > 24_000_000) {
      throw new Error("Please use images smaller than 24 megapixels.");
    }

    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not create an image canvas.");
    }

    context.drawImage(bitmap, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, width, height);

    const webp = convert(pixels, width, height, quality);

    self.postMessage({ bytes: webp }, [webp.buffer]);
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    bitmap?.close();
  }
};
