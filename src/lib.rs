use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn convert_rgba(
    pixels: &[u8],
    width: u32,
    height: u32,
    quality: u8,
) -> Result<Vec<u8>, JsValue> {
    let error = |message: &str| JsValue::from_str(message);

    if width == 0 || height == 0 {
        return Err(error("The image has invalid dimensions."));
    }

    if quality > 100 {
        return Err(error("Quality must be between 0 and 100."));
    }

    let pixel_count = u64::from(width) * u64::from(height);

    if pixel_count > 24_000_000 {
        return Err(error("Please use an image smaller than 24 megapixels."));
    }

    if pixel_count * 4 != pixels.len() as u64 {
        return Err(error("The pixel buffer has an invalid length."));
    }

    let mut options = tiny_webp::Options::default();
    options.quality = quality;

    tiny_webp::encode_rgba(pixels, width, height, &options)
        .map_err(|e| error(&format!("WebP encoding failed: {e:?}")))
}