# 🪞 Magic Mirror – Local Virtual Try-On

Magic Mirror is a Chrome extension that enables **local virtual try-on** while shopping online. Unlike other services, it runs entirely on your own hardware using **ComfyUI** and the **Qwen-Image-Edit** model, ensuring your photos stay private and the service remains free to use.

## ✨ Main Differentiator
Most virtual try-on solutions are cloud-based and subscription-driven. **Magic Mirror** is built for the self-hosted community. It leverages the latest in AI (Qwen-Image-Edit) running on your local **ComfyUI** instance to provide a seamless, private, and powerful try-on experience directly in your browser.

## 🚀 Features

- **One-Click Try-On** – Right-click any product image → "🪞 Try This On"
- **2-Step Isolation** – Option to isolate the clothing item first for better results.
- **Camera Capture** – Built-in full-body photo capture with guide overlay.
- **Privacy First** – Your photos are stored locally in the browser and processed on your own server.
- **Web-Ready** – Works on Amazon, Zara, H&M, and almost any other clothing site.

## 💻 Hardware Requirements

To run the back-end (ComfyUI with Qwen-Image-Edit), we recommend the following:

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **GPU**   | 12GB VRAM (RTX 3060) | 16GB+ VRAM (RTX 4070 Ti Super or better) |
| **RAM**   | 16GB | 32GB |
| **Storage**| 20GB free | SSD for fast model loading |

**Performance Reference:**
- **RTX 4070 Ti Super:** ~20 seconds per generation.
- **RTX 3060 (12GB):** ~45-60+ seconds per generation.

## 🛠️ Installation

### 1. Back-end Setup (ComfyUI)
1. Ensure you have **ComfyUI** installed and running.
2. Download the following models and place them in their respective folders:
   - **UNET**: `qwen_image_edit_2509_fp8_e4m3fn.safetensors`
   - **CLIP**: `qwen_2.5_vl_7b_fp8_scaled.safetensors`
   - **VAE**: `qwen_image_vae.safetensors`
   - **LoRA**: `Qwen-Image-Edit-2509-Lightning-4steps-V1.0-bf16.safetensors`
3. Import the provided `Image edit.json` workflow into ComfyUI to verify everything is working.

### 2. Extension Installation
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select this folder (the one containing `manifest.json`)
5. Click the Magic Mirror icon in your toolbar → **Settings**
6. Enter your ComfyUI endpoint (e.g., `http://localhost:8188` or your local IP)

## 📖 Usage

1. **Capture Your Photo**: Click the extension icon → **"📸 Take Full-Body Photo"**. This photo is saved locally in your browser.
2. **Shop**: Go to any clothing website.
3. **Try-On**: Right-click a product image and select **"🪞 Try This On"**.
4. **Results**: A modal will appear showing the AI-generated result next to your original photo.

## 🔒 Privacy
- **Local Storage**: Your reference photo never leaves your browser's local storage.
- **Local Processing**: The only network requests made are to **your own** ComfyUI instance.
- **No Tracking**: No telemetry or third-party tracking is included.

## 📂 File Structure
```
├── manifest.json          # Extension configuration
├── background.js          # Main logic (ComfyUI API calls)
├── content.js             # UI injection for shopping sites
├── Image edit.json        # ComfyUI Workflow for Qwen-Image-Edit
├── camera/                # Camera capture interface
├── popup/                 # Toolbar popup
├── settings/              # Configuration page
└── icons/                 # Extension brandings
```

## 📄 License
MIT License. Feel free to contribute and improve the workflows!
