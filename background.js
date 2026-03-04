/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Chrome Extension | Background Service Worker
   ═══════════════════════════════════════════════════════════════════ */

// ─── Import image utilities ─────────────────────────────────────────
importScripts('lib/image-utils.js');

// ─── Context Menu Setup ─────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: 'magic-mirror-tryon',
        title: '🪞 Try This On',
        contexts: ['image']
    });

    chrome.contextMenus.create({
        id: 'magic-mirror-tryon-2step',
        title: '🪞 Try This On - 2 step',
        contexts: ['image']
    });

    // Set default settings
    chrome.storage.local.get(['settings'], (result) => {
        if (!result.settings) {
            chrome.storage.local.set({
                settings: {
                    comfyuiUrl: 'http://YOUR_COMFYUI_URL:8188',
                    workflowId: 'default',
                    imageQuality: 0.92,
                    maxPhotoHeight: 1024,
                    enabled: true
                }
            });
        }
    });
});

// ─── Context Menu Handler ───────────────────────────────────────────
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== 'magic-mirror-tryon' && info.menuItemId !== 'magic-mirror-tryon-2step') return;
    const isTwoStep = info.menuItemId === 'magic-mirror-tryon-2step';

    try {
        // 1. Check for stored photo
        const { userPhoto } = await chrome.storage.local.get('userPhoto');
        if (!userPhoto) {
            chrome.notifications.create('no-photo', {
                type: 'basic',
                iconUrl: 'icons/icon128.png',
                title: 'No Photo Found',
                message: 'Please capture your photo first using the extension.'
            });
            return;
        }

        // 2. Get product image
        const productImageUrl = info.srcUrl;
        if (!productImageUrl) throw new Error('Product image not found');

        // 3. Start loading
        chrome.tabs.sendMessage(tab.id, {
            action: 'showLoading',
            message: isTwoStep ? 'Step 1/2: Isolating product...' : 'Processing your virtual try-on...'
        });

        // 4. Fetch initial product image
        const productRes = await fetch(productImageUrl);
        const productBlob = await productRes.blob();
        let productBase64 = await blobToBase64(productBlob);

        const { settings } = await chrome.storage.local.get('settings');
        const comfyuiUrl = settings?.comfyuiUrl || 'http://YOUR_COMFYUI_URL:8188';

        // 5. IF 2-STEP: Isolate product first
        if (isTwoStep) {
            const isolationPrompt = "Extract only the clothing item from this photo. Remove the person, mannequin, and any background details. Output the isolated clothing on a plain white background. Maintain the original color, texture, and shape of the garment.";
            productBase64 = await runComfyWorkflow(comfyuiUrl, productBase64, isolationPrompt, false);

            chrome.tabs.sendMessage(tab.id, {
                action: 'showLoading',
                message: 'Step 2/2: Finalizing try-on...'
            });
        }

        // 6. Create composite and get ratio
        const { base64: compositeBase64, userRatio } = await createCompositeImage(userPhoto, productBase64);

        // 7. Run final try-on workflow
        const tryonPrompt = "Dress the person on the left wearing [product image on the right] (if the product is being worn by some subject consider only the clothing and ignore the subject features when dressing the person on the left). Preserve the person's face, body proportions, pose, and background. Only replace their clothing with the shown item, if a full suit or dress dress both above and bellow waist. If product is a shirt replace only the above the waist and keep original clothing bellow the waist. If the pants or shorts replace only bellow the waist and keep original clothing above the waist. Keep acessories like watches, glasses, pacifiers from the original photo if they exist do not add any aditional peices of clothing asside from the ones existing originally or the item to be dressed. Maintain realistic lighting and fit. Output should feature the person dressed with the product on left and the original product photo on the right.";
        const resultImage = await runComfyWorkflow(comfyuiUrl, compositeBase64, tryonPrompt, true);

        // 8. Precise Crop
        const croppedResult = await cropToRatio(resultImage, userRatio);

        // 9. Cache and Show
        const resultId = `result_${Date.now()}`;
        await chrome.storage.local.set({
            [resultId]: { before: userPhoto, after: croppedResult, productUrl: productImageUrl, timestamp: Date.now() }
        });

        chrome.tabs.sendMessage(tab.id, {
            action: 'showResult',
            before: userPhoto,
            after: croppedResult,
            resultId: resultId
        });

    } catch (error) {
        console.error('Magic Mirror Error:', error);
        chrome.tabs.sendMessage(tab.id, { action: 'showError', message: error.message || 'Try-on failed.' });
    }
});

/**
 * Helper to run a ComfyUI workflow and return the resulting base64 image.
 */
async function runComfyWorkflow(comfyuiUrl, imageBase64, promptText, expectNode60 = true) {
    // 1. Upload
    const blob = base64ToBlob(imageBase64, 'image/jpeg');
    const filename = `mm_proc_${Date.now()}.jpg`;
    const formData = new FormData();
    formData.append('image', blob, filename);
    formData.append('overwrite', 'true');

    const uploadRes = await fetch(`${comfyuiUrl}/upload/image`, { method: 'POST', body: formData });
    if (!uploadRes.ok) throw new Error('ComfyUI Upload Failed');
    const { name: uploadedName } = await uploadRes.json();

    // 2. Queue
    const workflow = buildWorkflow(uploadedName, promptText);
    const promptRes = await fetch(`${comfyuiUrl}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow, client_id: 'magic-mirror-extension' })
    });
    if (!promptRes.ok) throw new Error('ComfyUI Queue Failed');
    const { prompt_id } = await promptRes.json();

    // 3. Poll
    for (let i = 0; i < 120; i++) {
        await sleep(1000);
        const historyRes = await fetch(`${comfyuiUrl}/history/${prompt_id}`);
        if (!historyRes.ok) continue;

        const history = await historyRes.json();
        if (history[prompt_id]) {
            const outputs = history[prompt_id].outputs || {};
            // Most workflows use node 60 for saving, but handle variants if needed
            const saveNode = outputs['60'] || Object.values(outputs)[0];
            const images = saveNode?.images || [];

            if (images.length > 0) {
                const img = images[0];
                const viewUrl = `${comfyuiUrl}/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || '')}&type=${encodeURIComponent(img.type || 'output')}`;
                const imgRes = await fetch(viewUrl);
                return await blobToBase64(await imgRes.blob());
            }
        }
    }
    throw new Error('ComfyUI request timed out');
}

// ─── Message Handler ────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getPhoto') {
        chrome.storage.local.get('userPhoto', (result) => {
            sendResponse({ photo: result.userPhoto || null });
        });
        return true;
    }

    if (request.action === 'savePhoto') {
        chrome.storage.local.set({ userPhoto: request.photo }, () => {
            sendResponse({ success: true });
        });
        return true;
    }

    if (request.action === 'clearPhoto') {
        chrome.storage.local.remove('userPhoto', () => {
            sendResponse({ success: true });
        });
        return true;
    }

    if (request.action === 'getSettings') {
        chrome.storage.local.get('settings', (result) => {
            sendResponse({ settings: result.settings });
        });
        return true;
    }

    if (request.action === 'saveSettings') {
        chrome.storage.local.set({ settings: request.settings }, () => {
            sendResponse({ success: true });
        });
        return true;
    }
});

// ─── Helpers ────────────────────────────────────────────────────────
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function buildWorkflow(imageFilename, promptText) {
    const prompt = promptText || "Dress the person on the left wearing [product image on the right] (if the product is being worn by some subject consider only the clothing and ignore the subject features when dressing the person on the left). Preserve the person's face, body proportions, pose, and background. Only replace their clothing with the shown item, if a full suit or dress dress both above and bellow waist. If product is a shirt replace only the above the waist and keep original clothing bellow the waist. If the pants or shorts replace only bellow the waist and keep original clothing above the waist. Keep acessories like watches, glasses, pacifiers from the original photo if they exist do not add any aditional peices of clothing asside from the ones existing originally or the item to be dressed. Maintain realistic lighting and fit. Output should feature the person dressed with the product on left and the original product photo on the right.";

    return {
        "60": { "inputs": { "filename_prefix": "MagicMirror", "images": ["433:8", 0] }, "class_type": "SaveImage", "_meta": { "title": "Save Image" } },
        "78": { "inputs": { "image": imageFilename }, "class_type": "LoadImage", "_meta": { "title": "Load Image" } },
        "435": { "inputs": { "value": prompt }, "class_type": "PrimitiveStringMultiline", "_meta": { "title": "Prompt" } },
        "433:75": { "inputs": { "strength": 1, "model": ["433:66", 0] }, "class_type": "CFGNorm", "_meta": { "title": "CFGNorm" } },
        "433:39": { "inputs": { "vae_name": "qwen_image_vae.safetensors" }, "class_type": "VAELoader", "_meta": { "title": "Load VAE" } },
        "433:38": { "inputs": { "clip_name": "qwen_2.5_vl_7b_fp8_scaled.safetensors", "type": "qwen_image", "device": "default" }, "class_type": "CLIPLoader", "_meta": { "title": "Load CLIP" } },
        "433:37": { "inputs": { "unet_name": "qwen_image_edit_2509_fp8_e4m3fn.safetensors", "weight_dtype": "default" }, "class_type": "UNETLoader", "_meta": { "title": "Load Diffusion Model" } },
        "433:110": { "inputs": { "prompt": "", "clip": ["433:38", 0], "vae": ["433:39", 0], "image1": ["433:117", 0] }, "class_type": "TextEncodeQwenImageEditPlus", "_meta": { "title": "TextEncodeQwenImageEditPlus" } },
        "433:66": { "inputs": { "shift": 3, "model": ["433:89", 0] }, "class_type": "ModelSamplingAuraFlow", "_meta": { "title": "ModelSamplingAuraFlow" } },
        "433:111": { "inputs": { "prompt": ["435", 0], "clip": ["433:38", 0], "vae": ["433:39", 0], "image1": ["433:117", 0] }, "class_type": "TextEncodeQwenImageEditPlus", "_meta": { "title": "TextEncodeQwenImageEditPlus" } },
        "433:88": { "inputs": { "pixels": ["433:117", 0], "vae": ["433:39", 0] }, "class_type": "VAEEncode", "_meta": { "title": "VAE Encode" } },
        "433:8": { "inputs": { "samples": ["433:3", 0], "vae": ["433:39", 0] }, "class_type": "VAEDecode", "_meta": { "title": "VAE Decode" } },
        "433:89": { "inputs": { "lora_name": "Qwen-Image-Edit-2509-Lightning-4steps-V1.0-bf16.safetensors", "strength_model": 1, "model": ["433:37", 0] }, "class_type": "LoraLoaderModelOnly", "_meta": { "title": "Load LoRA" } },
        "433:117": { "inputs": { "image": ["78", 0] }, "class_type": "FluxKontextImageScale", "_meta": { "title": "FluxKontextImageScale" } },
        "433:3": { "inputs": { "seed": 37371021578796, "steps": 4, "cfg": 1, "sampler_name": "euler", "scheduler": "simple", "denoise": 1, "model": ["433:75", 0], "positive": ["433:111", 0], "negative": ["433:110", 0], "latent_image": ["433:88", 0] }, "class_type": "KSampler", "_meta": { "title": "KSampler" } }
    };
}
