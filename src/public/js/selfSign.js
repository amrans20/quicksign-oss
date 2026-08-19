// Direct Self-Signing Studio Controller
(async function() {
  const pdfContainer = document.getElementById('pdfContainer');
  const docTitleEl = document.getElementById('docTitle');
  const btnOpenSignModal = document.getElementById('btnOpenSignModal');
  const placementGuideText = document.getElementById('placementGuideText');
  const btnConfirmPlacement = document.getElementById('btnConfirmPlacement');
  const btnCancelPlacement = document.getElementById('btnCancelPlacement');
  const btnDownloadPdf = document.getElementById('btnDownloadPdf');
  const signerActionBar = document.getElementById('signerActionBar');
  const zoomHud = document.getElementById('zoomHud');
  const btnChangePdf = document.getElementById('btnChangePdf');
  const initialUploadState = document.getElementById('initialUploadState');
  const loadingIndicator = document.getElementById('loadingIndicator');
  const selfSignDropzone = document.getElementById('selfSignDropzone');
  const selfSignFileInput = document.getElementById('selfSignFileInput');
  const selfSignErrorBox = document.getElementById('selfSignErrorBox');
  const toast = document.getElementById('toast');

  // Modals
  const downloadSuccessModal = document.getElementById('downloadSuccessModal');
  const btnCloseSuccessModal = document.getElementById('btnCloseSuccessModal');
  const sessionTimeoutModal = document.getElementById('sessionTimeoutModal');
  const btnRestartSelfSign = document.getElementById('btnRestartSelfSign');

  // Zoom HUD Elements
  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');
  const btnZoomReset = document.getElementById('btnZoomReset');
  const btnZoomFit = document.getElementById('btnZoomFit');
  const btnZoomFitWidth = document.getElementById('btnZoomFitWidth');

  // Scale Controls
  const scaleControls = document.getElementById('scaleControls');
  const btnScaleDown = document.getElementById('btnScaleDown');
  const btnScaleUp = document.getElementById('btnScaleUp');
  const scalePercentLabel = document.getElementById('scalePercentLabel');

  let activePdfFile = null;
  let activePdfBuffer = null;
  let activeFilename = 'document.pdf';
  let activeTitle = 'Direct Sign Document';
  let pdfDoc = null;
  let pageWrappers = [];
  let sigPad = null;
  let currentPlacement = null;
  let placedSignatures = []; // Array of locked signatures

  let baseScale = 1.0;
  let currentZoom = 1.0;
  const dpr = Math.max(window.devicePixelRatio || 1, 2);
  const minRenderScale = 2.5;

  // Session Inactivity & Auto-Purge Management (30 Minutes TTL)
  const SESSION_TTL_MS = 30 * 60 * 1000;
  let inactivityTimeoutId = null;

  function resetInactivityTracker() {
    if (inactivityTimeoutId) clearTimeout(inactivityTimeoutId);
    inactivityTimeoutId = setTimeout(() => {
      triggerSessionTimeout();
    }, SESSION_TTL_MS);
  }

  function triggerSessionTimeout() {
    purgeStoredPdfFromIndexedDB();
    if (sessionTimeoutModal) {
      sessionTimeoutModal.classList.add('active');
    }
    if (signerActionBar) signerActionBar.style.display = 'none';
    if (zoomHud) zoomHud.style.display = 'none';
  }

  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, resetInactivityTracker, { passive: true });
  });

  function showToast(message, duration = 3000) {
    if (!toast) return;
    toast.textContent = message;
    toast.style.display = 'block';
    setTimeout(() => {
      toast.style.display = 'none';
    }, duration);
  }

  function showSelfSignError(msg) {
    if (selfSignErrorBox) {
      selfSignErrorBox.textContent = msg;
      selfSignErrorBox.style.display = 'block';
    }
  }

  function clearSelfSignError() {
    if (selfSignErrorBox) {
      selfSignErrorBox.textContent = '';
      selfSignErrorBox.style.display = 'none';
    }
  }

  function getStoredPdfFromIndexedDB() {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open('QuickSignSelfSignDB', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('files')) {
            db.createObjectStore('files', { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => {
          const db = e.target.result;
          const tx = db.transaction('files', 'readonly');
          const store = tx.objectStore('files');
          const getReq = store.get('active_pdf');
          getReq.onsuccess = () => {
            const data = getReq.result;
            if (data && data.file) {
              const age = Date.now() - (data.timestamp || 0);
              if (age < SESSION_TTL_MS) {
                resolve({ valid: true, data });
              } else {
                resolve({ valid: false, expired: true });
              }
            } else {
              resolve({ valid: false, expired: false });
            }
          };
          getReq.onerror = () => resolve({ valid: false, expired: false });
        };
        req.onerror = () => resolve({ valid: false, expired: false });
      } catch (err) {
        resolve({ valid: false, expired: false });
      }
    });
  }

  function purgeStoredPdfFromIndexedDB() {
    try {
      const req = indexedDB.open('QuickSignSelfSignDB', 1);
      req.onsuccess = (e) => {
        const db = e.target.result;
        if (db.objectStoreNames.contains('files')) {
          const tx = db.transaction('files', 'readwrite');
          const store = tx.objectStore('files');
          store.delete('active_pdf');
        }
      };
    } catch (e) {}
  }

  async function loadPdfDocument(fileOrBuffer, filename = 'document.pdf', title = null) {
    try {
      clearSelfSignError();
      if (sessionTimeoutModal) sessionTimeoutModal.classList.remove('active');
      if (initialUploadState) initialUploadState.style.display = 'none';
      if (loadingIndicator) loadingIndicator.style.display = 'block';

      activeFilename = filename;
      activeTitle = title || filename.replace(/\.pdf$/i, '');
      docTitleEl.textContent = activeTitle;

      if (fileOrBuffer instanceof File || fileOrBuffer instanceof Blob) {
        activePdfFile = fileOrBuffer;
        activePdfBuffer = await fileOrBuffer.arrayBuffer();
      } else {
        activePdfBuffer = fileOrBuffer;
        activePdfFile = new Blob([fileOrBuffer], { type: 'application/pdf' });
      }

      // Load PDF.js
      const loadingTask = pdfjsLib.getDocument({ data: activePdfBuffer.slice(0) });
      pdfDoc = await loadingTask.promise;

      if (loadingIndicator) loadingIndicator.style.display = 'none';
      if (zoomHud) zoomHud.style.display = 'flex';
      if (signerActionBar) signerActionBar.style.display = 'flex';
      if (btnChangePdf) btnChangePdf.style.display = 'inline-flex';

      docTitleEl.textContent = `${activeTitle} (${pdfDoc.numPages} pages)`;

      // Clean existing pages
      pdfContainer.querySelectorAll('.pdf-page-wrapper').forEach(w => w.remove());
      pageWrappers = [];
      placedSignatures = [];
      updateDownloadButtonState();

      await renderDocumentPages();
      initSignaturePad();
      resetInactivityTracker();
      showToast('Document ready! Click "Add Signature" to begin.');
    } catch (err) {
      console.error('Failed to load PDF:', err);
      if (loadingIndicator) loadingIndicator.style.display = 'none';
      if (initialUploadState) initialUploadState.style.display = 'block';
      showSelfSignError(`Failed to load PDF: ${err.message}`);
    }
  }

  function calculateBaseScale(firstPageWidth = 595) {
    const availableWidth = Math.max(320, window.innerWidth - 32);
    baseScale = Math.min(1.6, availableWidth / firstPageWidth);
  }

  async function applyZoom(newZoom) {
    currentZoom = Math.max(0.5, Math.min(3.0, Math.round(newZoom * 100) / 100));
    if (btnZoomReset) {
      btnZoomReset.textContent = `${Math.round(currentZoom * 100)}%`;
    }

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const pageObj = pageWrappers[pageNum];
      if (!pageObj || !pageObj.page) continue;

      const page = pageObj.page;
      const cssScale = baseScale * currentZoom;
      const renderScale = Math.max(cssScale * dpr, minRenderScale * Math.min(1.0, currentZoom));

      const cssViewport = page.getViewport({ scale: cssScale });
      const renderViewport = page.getViewport({ scale: renderScale });

      pageObj.wrapper.style.width = `${Math.floor(cssViewport.width)}px`;
      pageObj.wrapper.style.height = `${Math.floor(cssViewport.height)}px`;

      const canvas = pageObj.canvas;
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      const context = canvas.getContext('2d');
      if (context) {
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
      }
      if (pageObj.renderTask) {
        try { pageObj.renderTask.cancel(); } catch (e) {}
      }
      pageObj.viewport = cssViewport;
      pageObj.renderTask = page.render({ canvasContext: context, viewport: renderViewport, intent: 'display' });
      try {
        await pageObj.renderTask.promise;
      } catch (e) {}
    }
  }

  if (btnZoomIn) btnZoomIn.addEventListener('click', () => applyZoom(currentZoom + 0.25));
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => applyZoom(currentZoom - 0.25));
  if (btnZoomReset) btnZoomReset.addEventListener('click', () => applyZoom(1.0));
  if (btnZoomFit) {
    btnZoomFit.addEventListener('click', async () => {
      const firstPage = await pdfDoc.getPage(1);
      const unscaled = firstPage.getViewport({ scale: 1.0 });
      calculateBaseScale(unscaled.width);
      applyZoom(1.0);
      showToast('Fitted to Page');
    });
  }
  if (btnZoomFitWidth) {
    btnZoomFitWidth.addEventListener('click', () => {
      baseScale = 1.0;
      applyZoom(1.0);
      showToast('Zoomed to Full Width');
    });
  }

  async function renderDocumentPages() {
    const firstPage = await pdfDoc.getPage(1);
    const unscaledVp = firstPage.getViewport({ scale: 1.0 });
    calculateBaseScale(unscaledVp.width);

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const cssScale = baseScale * currentZoom;
      const renderScale = Math.max(cssScale * dpr, minRenderScale * Math.min(1.0, currentZoom));

      const cssViewport = page.getViewport({ scale: cssScale });
      const renderViewport = page.getViewport({ scale: renderScale });

      const pageWrapper = document.createElement('div');
      pageWrapper.className = `pdf-page-wrapper page-${pageNum}`;
      pageWrapper.dataset.page = pageNum;
      pageWrapper.style.width = `${Math.floor(cssViewport.width)}px`;
      pageWrapper.style.height = `${Math.floor(cssViewport.height)}px`;

      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-canvas';
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      const context = canvas.getContext('2d');
      if (context) {
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
      }

      const overlayLayer = document.createElement('div');
      overlayLayer.className = 'pdf-overlay-layer';
      overlayLayer.dataset.page = pageNum;

      const badge = document.createElement('div');
      badge.className = 'page-badge';
      badge.textContent = `${pageNum} / ${pdfDoc.numPages}`;
      badge.title = `Page ${pageNum} of ${pdfDoc.numPages}`;

      pageWrapper.appendChild(canvas);
      pageWrapper.appendChild(overlayLayer);
      pageWrapper.appendChild(badge);
      pdfContainer.appendChild(pageWrapper);

      const renderTask = page.render({ canvasContext: context, viewport: renderViewport, intent: 'display' });
      pageWrappers[pageNum] = { wrapper: pageWrapper, overlay: overlayLayer, canvas, page, viewport: cssViewport, renderTask };

      overlayLayer.addEventListener('click', (e) => handleOverlayClick(e, pageNum));
    }
    renderPlacedSignatures();
  }

  function renderPlacedSignatures() {
    pdfContainer.querySelectorAll('.existing-signature-chip').forEach(el => el.remove());

    placedSignatures.forEach(sig => {
      const targetObj = pageWrappers[sig.page];
      if (!targetObj || !targetObj.overlay) return;

      const chip = document.createElement('div');
      chip.className = 'existing-signature-chip';
      chip.style.left = `${sig.x_ratio * 100}%`;
      chip.style.top = `${sig.y_ratio * 100}%`;
      chip.style.width = `${sig.width_ratio * 100}%`;
      chip.style.height = `${sig.height_ratio * 100}%`;

      const img = document.createElement('img');
      img.src = sig.signature_data;
      img.className = 'existing-signature-img';
      chip.appendChild(img);

      if (sig.show_name && sig.signer_name && sig.signer_name.trim() && sig.signer_name !== 'Signer') {
        const labelContainer = document.createElement('div');
        labelContainer.className = 'existing-signature-label';

        const nameLabel = document.createElement('span');
        nameLabel.className = 'existing-signature-name';
        nameLabel.textContent = sig.signer_name.trim();
        labelContainer.appendChild(nameLabel);

        if (sig.signer_title && sig.signer_title.trim()) {
          const titleLabel = document.createElement('span');
          titleLabel.className = 'existing-signature-title';
          titleLabel.textContent = sig.signer_title.trim();
          labelContainer.appendChild(titleLabel);
        }

        chip.appendChild(labelContainer);
      }

      targetObj.overlay.appendChild(chip);
    });
  }

  function initSignaturePad() {
    if (!sigPad && typeof SignaturePadController !== 'undefined') {
      sigPad = new SignaturePadController();
    }
  }

  function getCurrentVisiblePage() {
    let bestPage = 1;
    let maxVisibleHeight = 0;
    if (!pdfContainer) return 1;
    const containerRect = pdfContainer.getBoundingClientRect();

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const pageObj = pageWrappers[pageNum];
      if (!pageObj || !pageObj.wrapper) continue;
      const r = pageObj.wrapper.getBoundingClientRect();
      const visibleTop = Math.max(containerRect.top, r.top);
      const visibleBottom = Math.min(containerRect.bottom, r.bottom);
      const visibleHeight = Math.max(0, visibleBottom - visibleTop);
      if (visibleHeight > maxVisibleHeight) {
        maxVisibleHeight = visibleHeight;
        bestPage = pageNum;
      }
    }
    return bestPage;
  }

  if (btnOpenSignModal) {
    btnOpenSignModal.addEventListener('click', () => {
      initSignaturePad();
      if (!sigPad) {
        showToast('Signature Pad is initializing...');
        return;
      }
      // Re-read local storage slots so any signatures created in other tabs are loaded
      sigPad.loadLocalStorageSlots();
      sigPad.renderSlotsUI();
      sigPad.open((sigResult) => {
        startPlacement(sigResult);
      });
    });
  }

  if (btnScaleDown && btnScaleUp) {
    btnScaleDown.addEventListener('click', () => scalePlacement(0.9));
    btnScaleUp.addEventListener('click', () => scalePlacement(1.1));
  }

  function scalePlacement(factor) {
    if (!currentPlacement || !currentPlacement.element) return;
    const pageAspect = currentPlacement.pageAspect || 1;
    const aspectRatio = currentPlacement.aspectRatio || 2.5;

    const newWidth = Math.max(0.06, Math.min(0.75, currentPlacement.widthRatio * factor));
    const newHeight = (newWidth * pageAspect) / aspectRatio;

    const centerX = currentPlacement.xRatio + currentPlacement.widthRatio / 2;
    const centerY = currentPlacement.yRatio + currentPlacement.heightRatio / 2;
    const newX = Math.max(0, Math.min(1 - newWidth, centerX - newWidth / 2));
    const newY = Math.max(0, Math.min(1 - newHeight, centerY - newHeight / 2));

    currentPlacement.widthRatio = newWidth;
    currentPlacement.heightRatio = newHeight;
    currentPlacement.xRatio = newX;
    currentPlacement.yRatio = newY;

    currentPlacement.element.style.left = `${newX * 100}%`;
    currentPlacement.element.style.top = `${newY * 100}%`;
    currentPlacement.element.style.width = `${newWidth * 100}%`;
    currentPlacement.element.style.height = `${newHeight * 100}%`;

    updateScaleLabel();
  }

  function updateScaleLabel() {
    if (!currentPlacement || !scalePercentLabel) return;
    const baseW = currentPlacement.baseWidthRatio || 0.20;
    const percent = Math.round((currentPlacement.widthRatio / baseW) * 100);
    scalePercentLabel.textContent = `${percent}%`;
  }

  function resetActionBarToDefault() {
    if (btnOpenSignModal) {
      btnOpenSignModal.style.display = 'inline-flex';
      const desktopText = placedSignatures.length > 0 ? '✍️ Add Another Signature' : '✍️ Add Signature';
      const mobileText = placedSignatures.length > 0 ? '✍️ Add More' : '✍️ Sign';
      btnOpenSignModal.innerHTML = `<span class="desktop-text-inline">${desktopText}</span><span class="mobile-text-inline">${mobileText}</span>`;
      btnOpenSignModal.disabled = false;
    }
    if (placementGuideText) placementGuideText.style.display = 'none';
    if (scaleControls) scaleControls.style.display = 'none';
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'none';
    if (btnConfirmPlacement) {
      btnConfirmPlacement.style.display = 'none';
      btnConfirmPlacement.disabled = false;
      btnConfirmPlacement.innerHTML = '<span class="desktop-text-inline">✓ Lock on Page</span><span class="mobile-text-inline">✓ Lock</span>';
    }
    updateDownloadButtonState();
  }

  function updateDownloadButtonState() {
    if (!btnDownloadPdf) return;
    if (placedSignatures.length > 0) {
      btnDownloadPdf.style.display = 'inline-flex';
      btnDownloadPdf.innerHTML = `<span class="desktop-text-inline">📥 Download Signed PDF (${placedSignatures.length})</span><span class="mobile-text-inline">📥 Download (${placedSignatures.length})</span>`;
    } else {
      btnDownloadPdf.style.display = 'none';
    }
  }

  function cancelPlacement() {
    if (currentPlacement && currentPlacement.element) {
      currentPlacement.element.remove();
    }
    currentPlacement = null;
    resetActionBarToDefault();
    showToast('Signature placement cancelled');
  }

  if (btnCancelPlacement) {
    btnCancelPlacement.addEventListener('click', cancelPlacement);
  }

  function startPlacement(sigResult) {
    const defaultPage = getCurrentVisiblePage();

    if (currentPlacement && currentPlacement.element) {
      currentPlacement.element.remove();
    }

    const targetObj = pageWrappers[defaultPage];
    if (!targetObj || !targetObj.overlay) return;
    const overlayRect = targetObj.overlay.getBoundingClientRect();
    const pageAspect = overlayRect.width / overlayRect.height;
    const sigAspect = sigResult.aspectRatio || 2.5;

    const defaultWidthRatio = 0.20;
    const defaultHeightRatio = Math.max(0.02, Math.min(0.4, (defaultWidthRatio * pageAspect) / sigAspect));
    const defaultXRatio = Math.max(0, Math.min(1 - defaultWidthRatio, 0.40));
    const defaultYRatio = Math.max(0, Math.min(1 - defaultHeightRatio, 0.65));

    const chip = document.createElement('div');
    chip.className = 'active-placement-chip';
    chip.style.left = `${defaultXRatio * 100}%`;
    chip.style.top = `${defaultYRatio * 100}%`;
    chip.style.width = `${defaultWidthRatio * 100}%`;
    chip.style.height = `${defaultHeightRatio * 100}%`;

    const img = document.createElement('img');
    img.src = sigResult.signatureDataUrl;
    img.className = 'active-signature-img';
    chip.appendChild(img);

    ['nw', 'ne', 'sw', 'se'].forEach(pos => {
      const handle = document.createElement('div');
      handle.className = `chip-handle chip-handle-${pos}`;
      handle.dataset.corner = pos;
      chip.appendChild(handle);
    });

    const chipCancelBtn = document.createElement('button');
    chipCancelBtn.type = 'button';
    chipCancelBtn.className = 'chip-cancel-btn';
    chipCancelBtn.innerHTML = '&times;';
    chipCancelBtn.title = 'Cancel Placement';
    chipCancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      cancelPlacement();
    });
    chip.appendChild(chipCancelBtn);

    if (sigResult.showName && sigResult.name && sigResult.name.trim()) {
      const label = document.createElement('div');
      label.className = 'chip-label';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'chip-label-name';
      nameSpan.textContent = sigResult.name.trim();
      label.appendChild(nameSpan);

      if (sigResult.title && sigResult.title.trim()) {
        const titleSpan = document.createElement('span');
        titleSpan.className = 'chip-label-title';
        titleSpan.textContent = sigResult.title.trim();
        label.appendChild(titleSpan);
      }

      chip.appendChild(label);
    }

    targetObj.overlay.appendChild(chip);

    currentPlacement = {
      id: 'sig_' + Math.random().toString(36).substr(2, 9),
      name: sigResult.name || '',
      title: sigResult.title || '',
      signatureDataUrl: sigResult.signatureDataUrl,
      showName: Boolean(sigResult.showName),
      aspectRatio: sigAspect,
      pageAspect: pageAspect,
      baseWidthRatio: defaultWidthRatio,
      baseHeightRatio: defaultHeightRatio,
      pageNum: defaultPage,
      xRatio: defaultXRatio,
      yRatio: defaultYRatio,
      widthRatio: defaultWidthRatio,
      heightRatio: defaultHeightRatio,
      element: chip
    };

    makeChipInteractive(chip, targetObj.overlay, defaultPage);

    btnOpenSignModal.style.display = 'none';
    if (btnDownloadPdf) btnDownloadPdf.style.display = 'none';
    placementGuideText.textContent = 'Drag or resize signature to position';
    placementGuideText.style.display = 'block';
    if (scaleControls) scaleControls.style.display = 'inline-flex';
    updateScaleLabel();
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'inline-flex';
    btnConfirmPlacement.style.display = 'inline-flex';
    showToast('Signature placed! Drag to position or pinch/pull corners to resize.');
  }

  function handleOverlayClick(e, pageNum) {
    if (!currentPlacement || !currentPlacement.element) return;
    if (e.target.closest('.active-placement-chip') || e.target.closest('.chip-handle')) return;

    const overlay = pageWrappers[pageNum].overlay;
    const rect = overlay.getBoundingClientRect();

    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const xRatio = Math.max(0, Math.min(1 - currentPlacement.widthRatio, clickX / rect.width));
    const yRatio = Math.max(0, Math.min(1 - currentPlacement.heightRatio, clickY / rect.height));

    if (currentPlacement.pageNum !== pageNum) {
      currentPlacement.element.remove();
      overlay.appendChild(currentPlacement.element);
      currentPlacement.pageNum = pageNum;
      currentPlacement.pageAspect = rect.width / rect.height;
      const newHeightRatio = (currentPlacement.widthRatio * currentPlacement.pageAspect) / currentPlacement.aspectRatio;
      currentPlacement.heightRatio = newHeightRatio;
      currentPlacement.element.style.height = `${newHeightRatio * 100}%`;
    }

    currentPlacement.xRatio = xRatio;
    currentPlacement.yRatio = yRatio;
    currentPlacement.element.style.left = `${xRatio * 100}%`;
    currentPlacement.element.style.top = `${yRatio * 100}%`;
  }

  function makeChipInteractive(chip, overlay, pageNum) {
    let isDragging = false;
    let isResizing = false;
    let resizeCorner = null;
    let startX = 0, startY = 0;
    let initialXRatio = 0, initialYRatio = 0;
    let initialWRatio = 0, initialHRatio = 0;

    function onPointerDown(e) {
      const handle = e.target.closest('.chip-handle');
      if (handle) {
        isResizing = true;
        resizeCorner = handle.dataset.corner;
        e.stopPropagation();
      } else {
        if (e.target.closest('.chip-cancel-btn')) return;
        isDragging = true;
      }

      startX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      startY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

      initialXRatio = currentPlacement.xRatio;
      initialYRatio = currentPlacement.yRatio;
      initialWRatio = currentPlacement.widthRatio;
      initialHRatio = currentPlacement.heightRatio;

      document.addEventListener('pointermove', onPointerMove);
      document.addEventListener('pointerup', onPointerUp);
    }

    function onPointerMove(e) {
      if (!isDragging && !isResizing) return;
      const currentX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
      const currentY = e.clientY || (e.touches && e.touches[0].clientY) || 0;

      const overlayRect = pageWrappers[currentPlacement.pageNum].overlay.getBoundingClientRect();
      const deltaXRatio = (currentX - startX) / overlayRect.width;
      const deltaYRatio = (currentY - startY) / overlayRect.height;

      if (isDragging) {
        const newX = Math.max(0, Math.min(1 - currentPlacement.widthRatio, initialXRatio + deltaXRatio));
        const newY = Math.max(0, Math.min(1 - currentPlacement.heightRatio, initialYRatio + deltaYRatio));

        currentPlacement.xRatio = newX;
        currentPlacement.yRatio = newY;
        chip.style.left = `${newX * 100}%`;
        chip.style.top = `${newY * 100}%`;
      } else if (isResizing) {
        let newWidth = initialWRatio;
        if (resizeCorner === 'se' || resizeCorner === 'ne') {
          newWidth = initialWRatio + deltaXRatio;
        } else {
          newWidth = initialWRatio - deltaXRatio;
        }

        newWidth = Math.max(0.06, Math.min(0.85, newWidth));
        const pageAspect = currentPlacement.pageAspect || 1;
        const sigAspect = currentPlacement.aspectRatio || 2.5;
        const newHeight = (newWidth * pageAspect) / sigAspect;

        let newX = initialXRatio;
        let newY = initialYRatio;

        if (resizeCorner === 'nw' || resizeCorner === 'sw') {
          newX = Math.max(0, initialXRatio + (initialWRatio - newWidth));
        }
        if (resizeCorner === 'nw' || resizeCorner === 'ne') {
          newY = Math.max(0, initialYRatio + (initialHRatio - newHeight));
        }

        currentPlacement.widthRatio = newWidth;
        currentPlacement.heightRatio = newHeight;
        currentPlacement.xRatio = newX;
        currentPlacement.yRatio = newY;

        chip.style.width = `${newWidth * 100}%`;
        chip.style.height = `${newHeight * 100}%`;
        chip.style.left = `${newX * 100}%`;
        chip.style.top = `${newY * 100}%`;
        updateScaleLabel();
      }
    }

    function onPointerUp() {
      isDragging = false;
      isResizing = false;
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
    }

    chip.addEventListener('pointerdown', onPointerDown);
  }

  // Lock signature on page
  if (btnConfirmPlacement) {
    btnConfirmPlacement.addEventListener('click', () => {
      if (!currentPlacement || !currentPlacement.element) return;

      const sigRecord = {
        id: currentPlacement.id,
        page: currentPlacement.pageNum,
        x_ratio: currentPlacement.xRatio,
        y_ratio: currentPlacement.yRatio,
        width_ratio: currentPlacement.widthRatio,
        height_ratio: currentPlacement.heightRatio,
        signature_data: currentPlacement.signatureDataUrl,
        signer_name: currentPlacement.name,
        signer_title: currentPlacement.title,
        show_name: currentPlacement.showName
      };

      placedSignatures.push(sigRecord);

      // Cleanly remove active placement element
      if (currentPlacement.element) {
        currentPlacement.element.remove();
      }
      currentPlacement = null;

      // Re-render all locked signatures with clean existing-signature-chip DOM
      renderPlacedSignatures();

      resetActionBarToDefault();
      updateDownloadButtonState();
      showToast(`✓ Signature locked on Page ${sigRecord.page}!`);
    });
  }

  // Download Action
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener('click', async () => {
      if (placedSignatures.length === 0) {
        showToast('Please place at least one signature first.');
        return;
      }

      btnDownloadPdf.disabled = true;
      btnDownloadPdf.innerHTML = '<span class="desktop-text-inline">⏳ Sealing PDF...</span><span class="mobile-text-inline">⏳ Sealing...</span>';

      try {
        const formData = new FormData();
        formData.append('sourcePdf', activePdfFile, activeFilename);
        formData.append('signatures', JSON.stringify(placedSignatures));

        const res = await fetch('/api/self-sign/stamp', {
          method: 'POST',
          body: formData
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to seal PDF');
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const cleanName = activeFilename.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_');
        a.download = `Signed_${cleanName}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);

        // Clear in-memory storage upon successful download
        purgeStoredPdfFromIndexedDB();

        // Show Success Modal
        if (downloadSuccessModal) {
          downloadSuccessModal.classList.add('active');
        }
      } catch (err) {
        console.error('Download error:', err);
        showToast(`❌ Error: ${err.message}`);
      } finally {
        btnDownloadPdf.disabled = false;
        updateDownloadButtonState();
      }
    });
  }

  if (btnCloseSuccessModal && downloadSuccessModal) {
    btnCloseSuccessModal.addEventListener('click', () => {
      downloadSuccessModal.classList.remove('active');
    });
  }

  // Restart after Session Timeout
  if (btnRestartSelfSign) {
    btnRestartSelfSign.addEventListener('click', () => {
      if (sessionTimeoutModal) sessionTimeoutModal.classList.remove('active');
      if (selfSignFileInput) selfSignFileInput.click();
    });
  }

  // Handle Dropzone on Self-Sign page
  if (selfSignDropzone && selfSignFileInput) {
    selfSignDropzone.addEventListener('click', () => selfSignFileInput.click());

    ['dragenter', 'dragover'].forEach(name => {
      selfSignDropzone.addEventListener(name, (e) => {
        e.preventDefault();
        selfSignDropzone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(name => {
      selfSignDropzone.addEventListener(name, (e) => {
        e.preventDefault();
        selfSignDropzone.classList.remove('dragover');
      });
    });

    selfSignDropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleDirectFileSelected(e.dataTransfer.files[0]);
      }
    });

    selfSignFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleDirectFileSelected(e.target.files[0]);
      }
    });
  }

  if (btnChangePdf && selfSignFileInput) {
    btnChangePdf.addEventListener('click', () => {
      purgeStoredPdfFromIndexedDB();
      selfSignFileInput.click();
    });
  }

  function handleDirectFileSelected(file) {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      showSelfSignError('Please select a valid PDF file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      showSelfSignError('File exceeds 50MB maximum supported size.');
      return;
    }
    loadPdfDocument(file, file.name);
  }

  // Initial load check from IndexedDB
  async function init() {
    initSignaturePad();
    const result = await getStoredPdfFromIndexedDB();
    if (result.valid && result.data && result.data.file) {
      loadPdfDocument(result.data.file, result.data.filename, result.data.title);
    } else if (result.expired) {
      if (loadingIndicator) loadingIndicator.style.display = 'none';
      triggerSessionTimeout();
    } else {
      if (loadingIndicator) loadingIndicator.style.display = 'none';
      if (initialUploadState) initialUploadState.style.display = 'block';
    }
  }

  init();
})();
