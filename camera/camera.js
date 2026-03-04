/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Camera Capture Logic
   ═══════════════════════════════════════════════════════════════════ */

let cameraStream = null;
let facingMode = 'user';
let useTimer = true;
let capturedBase64 = null;

document.addEventListener('DOMContentLoaded', () => {
    startCamera();

    // Zoom toggle
    document.getElementById('btn-zoom').addEventListener('click', (e) => {
        const video = document.getElementById('camera-video');
        const isWide = video.classList.toggle('zoom-wide');
        e.target.textContent = isWide ? '🔍 Mode: Full-Body' : '🔍 Mode: Waist-Up';
    });

    // Upload photo
    const fileInput = document.getElementById('file-input');
    document.getElementById('btn-upload').addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            capturedBase64 = event.target.result;

            // Show preview
            document.getElementById('preview-image').src = capturedBase64;
            document.getElementById('camera-live-view').style.display = 'none';
            document.getElementById('camera-preview-view').style.display = '';

            // Stop camera
            if (cameraStream) {
                cameraStream.getTracks().forEach(t => t.stop());
                cameraStream = null;
            }
        };
        reader.readAsDataURL(file);
    });

    // Flip camera
    document.getElementById('btn-flip').addEventListener('click', () => {
        facingMode = facingMode === 'user' ? 'environment' : 'user';
        startCamera();
    });

    // Toggle timer
    document.getElementById('btn-timer').addEventListener('click', (e) => {
        useTimer = !useTimer;
        e.target.textContent = useTimer ? '⏱️ Timer (10s)' : '⏱️ Timer OFF';
    });

    // Capture
    document.getElementById('btn-capture').addEventListener('click', () => {
        if (useTimer) {
            startCountdown();
        } else {
            doCapture();
        }
    });

    // Retake
    document.getElementById('btn-retake').addEventListener('click', () => {
        document.getElementById('camera-preview-view').style.display = 'none';
        document.getElementById('camera-live-view').style.display = '';
        startCamera();
    });

    // Save
    document.getElementById('btn-save').addEventListener('click', savePhoto);

    // Close tab
    document.getElementById('btn-close-tab').addEventListener('click', () => {
        window.close();
    });
});

async function startCamera() {
    try {
        if (cameraStream) {
            cameraStream.getTracks().forEach(t => t.stop());
        }
        const constraints = {
            video: {
                facingMode: facingMode,
                width: { ideal: 1080 },
                height: { ideal: 1920 }
            }
        };
        cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
        document.getElementById('camera-video').srcObject = cameraStream;
    } catch (e) {
        console.error('Camera access failed:', e);
        alert('Could not access camera. Please grant camera permissions and try again.');
    }
}

function startCountdown() {
    const overlay = document.getElementById('countdown-overlay');
    const numberEl = document.getElementById('countdown-number');
    overlay.classList.add('active');

    let count = 10;
    numberEl.textContent = count;

    const interval = setInterval(() => {
        count--;
        if (count <= 0) {
            clearInterval(interval);
            overlay.classList.remove('active');
            doCapture();
        } else {
            numberEl.textContent = count;
            // Re-trigger animation
            numberEl.style.animation = 'none';
            numberEl.offsetHeight; // force reflow
            numberEl.style.animation = 'countPulse 1s ease-in-out';
        }
    }, 1000);
}

function doCapture() {
    const video = document.getElementById('camera-video');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');

    // Mirror to match displayed view
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);

    capturedBase64 = canvas.toDataURL('image/jpeg', 0.92);

    // Show preview
    document.getElementById('preview-image').src = capturedBase64;
    document.getElementById('camera-live-view').style.display = 'none';
    document.getElementById('camera-preview-view').style.display = '';

    // Stop camera
    if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
    }
}

async function savePhoto() {
    if (!capturedBase64) return;

    try {
        // Compress: resize to max 1024px height
        const compressed = await compressImage(capturedBase64, 1024, 0.92);

        // Save via background script
        await chrome.runtime.sendMessage({
            action: 'savePhoto',
            photo: compressed
        });

        // Show success
        document.getElementById('camera-preview-view').style.display = 'none';
        document.getElementById('camera-success-view').style.display = '';
    } catch (e) {
        console.error('Failed to save photo:', e);
        alert('Failed to save photo. Please try again.');
    }
}

async function compressImage(base64, maxHeight, quality) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            let w = img.width;
            let h = img.height;

            if (h > maxHeight) {
                const ratio = maxHeight / h;
                w = Math.round(w * ratio);
                h = maxHeight;
            }

            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = base64;
    });
}
