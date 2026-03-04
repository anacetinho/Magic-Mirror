/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Image Utilities (shared between background & pages)
   Works in both Service Worker and DOM contexts.
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Convert a Blob to a base64 data URL string.
 * @param {Blob} blob
 * @returns {Promise<string>} base64 data URL
 */
function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/**
 * Convert a base64 data URL to a Blob.
 * @param {string} base64 - data URL string
 * @param {string} mimeType
 * @returns {Blob}
 */
function base64ToBlob(base64, mimeType = 'image/jpeg') {
    const parts = base64.split(',');
    const byteString = atob(parts[1]);
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
    }
    return new Blob([ab], { type: mimeType });
}

/**
 * Load an image from a base64 data URL into an ImageBitmap.
 * Works in Service Workers (no DOM Image element needed).
 * @param {string} base64DataUrl
 * @returns {Promise<ImageBitmap>}
 */
async function loadImageBitmap(base64DataUrl) {
    const blob = base64ToBlob(base64DataUrl);
    return await createImageBitmap(blob);
}

/**
 * Create a side-by-side composite image and return its ratio.
 */
async function createCompositeImage(userPhotoBase64, productImageBase64) {
    const userBitmap = await loadImageBitmap(userPhotoBase64);
    const productBitmap = await loadImageBitmap(productImageBase64);

    const targetHeight = userBitmap.height;
    const productRatio = productBitmap.width / productBitmap.height;
    const productNewWidth = Math.round(targetHeight * productRatio);

    const compositeWidth = userBitmap.width + productNewWidth;
    const userRatio = userBitmap.width / compositeWidth;

    const canvas = new OffscreenCanvas(compositeWidth, targetHeight);
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, compositeWidth, targetHeight);
    ctx.drawImage(userBitmap, 0, 0, userBitmap.width, targetHeight);
    ctx.drawImage(productBitmap, userBitmap.width, 0, productNewWidth, targetHeight);

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    const base64 = await blobToBase64(blob);

    return { base64, userRatio };
}

/**
 * Crop image based on a specific width ratio.
 */
async function cropToRatio(imageBase64, ratio) {
    const bitmap = await loadImageBitmap(imageBase64);
    const width = bitmap.width;
    const height = bitmap.height;

    const cropWidth = Math.floor(width * ratio);

    const canvas = new OffscreenCanvas(cropWidth, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, cropWidth, height, 0, 0, cropWidth, height);

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    return await blobToBase64(blob);
}

/**
 * Crop image to remove white background on the right side.
 * Scans from 40% width to find consecutive white columns.
 *
 * @param {string} imageBase64 - base64 data URL
 * @param {number} threshold - RGB threshold for "white" (default 250)
 * @param {number} consecutiveCols - How many white cols trigger crop (default 10)
 * @returns {Promise<string>} base64 data URL of cropped image
 */
async function cropWhiteBackground(imageBase64, threshold = 250, consecutiveCols = 10) {
    const bitmap = await loadImageBitmap(imageBase64);
    const width = bitmap.width;
    const height = bitmap.height;

    // Draw to get pixel data
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Start scanning from 40% of width
    const startCol = Math.floor(width * 0.4);
    let whiteStart = null;
    let whiteCount = 0;

    for (let col = startCol; col < width; col++) {
        let whitePixels = 0;
        for (let row = 0; row < height; row++) {
            const idx = (row * width + col) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            if (r > threshold && g > threshold && b > threshold) {
                whitePixels++;
            }
        }

        const whiteRatio = whitePixels / height;
        if (whiteRatio > 0.90) {
            if (whiteStart === null) whiteStart = col;
            whiteCount++;
        } else {
            whiteStart = null;
            whiteCount = 0;
        }

        if (whiteCount >= consecutiveCols) {
            // Crop at whiteStart
            const croppedCanvas = new OffscreenCanvas(whiteStart, height);
            const croppedCtx = croppedCanvas.getContext('2d');
            croppedCtx.drawImage(bitmap, 0, 0, whiteStart, height, 0, 0, whiteStart, height);
            const croppedBlob = await croppedCanvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
            return await blobToBase64(croppedBlob);
        }
    }

    // No white region found, return original
    return imageBase64;
}

/**
 * Compress a photo to a target max height while maintaining aspect ratio.
 * @param {string} base64DataUrl
 * @param {number} maxHeight
 * @param {number} quality - JPEG quality 0-1
 * @returns {Promise<string>} compressed base64 data URL
 */
async function compressPhoto(base64DataUrl, maxHeight = 1024, quality = 0.92) {
    const bitmap = await loadImageBitmap(base64DataUrl);

    let width = bitmap.width;
    let height = bitmap.height;

    if (height > maxHeight) {
        const ratio = maxHeight / height;
        width = Math.round(width * ratio);
        height = maxHeight;
    }

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    return await blobToBase64(blob);
}
