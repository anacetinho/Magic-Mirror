/* ═══════════════════════════════════════════════════════════════════
   Magic Mirror – Content Script (injected into e-commerce pages)
   Handles: loading overlay, result modal, error notifications
   ═══════════════════════════════════════════════════════════════════ */

// ─── Message Listener ───────────────────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'showLoading':
            showLoadingOverlay(request.message);
            break;
        case 'showResult':
            hideLoadingOverlay();
            showResultModal(request.before, request.after, request.resultId);
            break;
        case 'showError':
            hideLoadingOverlay();
            showErrorNotification(request.message);
            break;
    }
});

// ─── Loading Overlay ────────────────────────────────────────────────
function showLoadingOverlay(message) {
    // Remove existing
    hideLoadingOverlay();

    const overlay = document.createElement('div');
    overlay.id = 'mm-loading-overlay';
    overlay.innerHTML = `
    <div class="mm-loading-content">
      <div class="mm-spinner"></div>
      <div class="mm-loading-text">${escapeHtml(message || 'Processing your virtual try-on...')}</div>
      <div class="mm-loading-subtext">This usually takes 10-20 seconds</div>
    </div>
  `;
    document.body.appendChild(overlay);
    // Trigger animation
    requestAnimationFrame(() => overlay.classList.add('mm-active'));
}

function hideLoadingOverlay() {
    const overlay = document.getElementById('mm-loading-overlay');
    if (overlay) {
        overlay.classList.remove('mm-active');
        setTimeout(() => overlay.remove(), 300);
    }
}

// ─── Result Modal ───────────────────────────────────────────────────
function showResultModal(beforeBase64, afterBase64, resultId) {
    // Remove existing
    const existing = document.getElementById('mm-result-modal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'mm-result-modal';
    modal.innerHTML = `
    <div class="mm-modal-backdrop" id="mm-modal-backdrop"></div>
    <div class="mm-modal-container">
      <div class="mm-modal-header">
        <h2 class="mm-modal-title">🪞 Virtual Try-On Result</h2>
        <button class="mm-modal-close" id="mm-close-btn">×</button>
      </div>
      <div class="mm-comparison">
        <div class="mm-comparison-item">
          <img src="${beforeBase64}" alt="Before" class="mm-result-img" />
          <span class="mm-result-label">Before</span>
        </div>
        <div class="mm-comparison-item">
          <img src="${afterBase64}" alt="After" class="mm-result-img" />
          <span class="mm-result-label">After</span>
        </div>
      </div>
      <div class="mm-modal-actions">
        <button class="mm-btn mm-btn-primary" id="mm-download-btn">💾 Download</button>
        <button class="mm-btn mm-btn-secondary" id="mm-close-action-btn">Close</button>
      </div>
    </div>
  `;

    document.body.appendChild(modal);
    requestAnimationFrame(() => modal.classList.add('mm-active'));

    // Event listeners
    document.getElementById('mm-modal-backdrop').addEventListener('click', () => closeResultModal());
    document.getElementById('mm-close-btn').addEventListener('click', () => closeResultModal());
    document.getElementById('mm-close-action-btn').addEventListener('click', () => closeResultModal());
    document.getElementById('mm-download-btn').addEventListener('click', () => {
        downloadImage(afterBase64);
    });
}

function closeResultModal() {
    const modal = document.getElementById('mm-result-modal');
    if (modal) {
        modal.classList.remove('mm-active');
        setTimeout(() => modal.remove(), 300);
    }
}

function downloadImage(base64) {
    const a = document.createElement('a');
    a.href = base64;
    a.download = `magic-mirror-tryon-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

// ─── Error Notification ─────────────────────────────────────────────
function showErrorNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'mm-notification mm-notification-error';
    notification.innerHTML = `
    <span>❌</span>
    <span>${escapeHtml(message)}</span>
    <button class="mm-notification-close" onclick="this.parentElement.remove()">×</button>
  `;
    document.body.appendChild(notification);
    requestAnimationFrame(() => notification.classList.add('mm-active'));
    setTimeout(() => {
        notification.classList.remove('mm-active');
        setTimeout(() => notification.remove(), 300);
    }, 6000);
}

// ─── Utilities ──────────────────────────────────────────────────────
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}
