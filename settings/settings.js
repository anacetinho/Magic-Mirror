/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Settings Logic
   ═══════════════════════════════════════════════════════════════════ */

const DEFAULTS = {
    comfyuiUrl: 'http://YOUR_COMFYUI_URL:8188',
    workflowId: 'default',
    imageQuality: 0.92,
    maxPhotoHeight: 1024,
    enabled: true
};

document.addEventListener('DOMContentLoaded', async () => {
    // Load settings
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    const settings = response.settings || DEFAULTS;
    populateForm(settings);

    // Quality slider live update
    document.getElementById('image-quality').addEventListener('input', (e) => {
        document.getElementById('quality-value').textContent = Math.round(e.target.value * 100) + '%';
    });

    // Save
    document.getElementById('settings-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newSettings = {
            comfyuiUrl: document.getElementById('comfyui-url').value.trim() || DEFAULTS.comfyuiUrl,
            workflowId: document.getElementById('workflow-id').value.trim() || DEFAULTS.workflowId,
            imageQuality: parseFloat(document.getElementById('image-quality').value),
            maxPhotoHeight: parseInt(document.getElementById('max-height').value),
            enabled: document.getElementById('extension-enabled').checked
        };

        await chrome.runtime.sendMessage({ action: 'saveSettings', settings: newSettings });
        showToast('Settings saved!');
    });

    // Reset
    document.getElementById('btn-reset').addEventListener('click', async () => {
        if (confirm('Reset all settings to defaults?')) {
            populateForm(DEFAULTS);
            await chrome.runtime.sendMessage({ action: 'saveSettings', settings: DEFAULTS });
            showToast('Settings reset to defaults');
        }
    });
});

function populateForm(settings) {
    document.getElementById('comfyui-url').value = settings.comfyuiUrl || '';
    document.getElementById('workflow-id').value = settings.workflowId || '';
    document.getElementById('image-quality').value = settings.imageQuality || 0.92;
    document.getElementById('quality-value').textContent = Math.round((settings.imageQuality || 0.92) * 100) + '%';
    document.getElementById('max-height').value = settings.maxPhotoHeight || 1024;
    document.getElementById('extension-enabled').checked = settings.enabled !== false;
}

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    padding: 12px 24px; border-radius: 10px; background: rgba(52, 211, 153, 0.15);
    color: #34d399; font-size: 14px; font-weight: 600;
    border: 1px solid rgba(52, 211, 153, 0.25);
    box-shadow: 0 4px 16px rgba(0,0,0,0.3);
    animation: slideUp 0.3s ease;
    z-index: 100;
  `;
    toast.textContent = '✅ ' + message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}
