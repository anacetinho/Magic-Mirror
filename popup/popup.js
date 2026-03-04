/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Popup Logic
   ═══════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', async () => {
    const noPhotoState = document.getElementById('state-no-photo');
    const hasPhotoState = document.getElementById('state-has-photo');
    const previewImg = document.getElementById('stored-photo-preview');

    // Load current state
    await refreshState();

    async function refreshState() {
        const response = await chrome.runtime.sendMessage({ action: 'getPhoto' });
        if (response.photo) {
            noPhotoState.style.display = 'none';
            hasPhotoState.style.display = 'block';
            previewImg.src = response.photo;
        } else {
            noPhotoState.style.display = 'block';
            hasPhotoState.style.display = 'none';
        }
    }

    // Take Photo button
    document.getElementById('btn-take-photo').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('camera/camera.html') });
        window.close();
    });

    // Retake button
    document.getElementById('btn-retake').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('camera/camera.html') });
        window.close();
    });

    // Clear button
    document.getElementById('btn-clear').addEventListener('click', async () => {
        if (confirm('Remove your stored photo?')) {
            await chrome.runtime.sendMessage({ action: 'clearPhoto' });
            await refreshState();
        }
    });

    // Settings button
    document.getElementById('btn-settings').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('settings/settings.html') });
        window.close();
    });

    // Help button
    document.getElementById('btn-help').addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('settings/settings.html#help') });
        window.close();
    });
});
