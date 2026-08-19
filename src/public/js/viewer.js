// Multi-Page PDF Viewer & Collaborative Placement Controller with Reassurance Overlay
(async function() {
  const pdfContainer = document.getElementById('pdfContainer');
  const docTitleEl = document.getElementById('docTitle');
  const jumpPageNumEl = document.getElementById('jumpPageNum');
  const btnJumpToTarget = document.getElementById('btnJumpToTarget');
  const btnOpenSignModal = document.getElementById('btnOpenSignModal');
  const placementGuideText = document.getElementById('placementGuideText');
  const btnConfirmPlacement = document.getElementById('btnConfirmPlacement');
  const btnCancelPlacement = document.getElementById('btnCancelPlacement');
  const btnSignerAuth = document.getElementById('btnSignerAuth');
  const completionModal = document.getElementById('completionModal');
  const completionModalTitle = document.getElementById('completionModalTitle');
  const completionModalDesc = document.getElementById('completionModalDesc');
  const btnCloseCompletionModal = document.getElementById('btnCloseCompletionModal');
  const btnCloseCompletionModalPro = document.getElementById('btnCloseCompletionModalPro');
  const btnSignAnotherPage = document.getElementById('btnSignAnotherPage');
  const completionUpsellSection = document.getElementById('completionUpsellSection');
  const completionProSection = document.getElementById('completionProSection');
  const toast = document.getElementById('toast');

  // Sequential Signing Elements
  const signerStepBadge = document.getElementById('signerStepBadge');
  const btnFinishHandOff = document.getElementById('btnFinishHandOff');
  const handOffModal = document.getElementById('handOffModal');
  const handOffModalDesc = document.getElementById('handOffModalDesc');
  const btnCancelHandOff = document.getElementById('btnCancelHandOff');
  const btnConfirmHandOff = document.getElementById('btnConfirmHandOff');
  const gatingModal = document.getElementById('gatingModal');
  const gatingIcon = document.getElementById('gatingIcon');
  const gatingTitle = document.getElementById('gatingTitle');
  const gatingMessage = document.getElementById('gatingMessage');
  const btnGatingRefresh = document.getElementById('btnGatingRefresh');

  const urlParams = new URLSearchParams(window.location.search);
  const signerToken = urlParams.get('token') || urlParams.get('signer') || '';

  const pathParts = window.location.pathname.split('/');
  const roomId = pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2];

  let roomData = null;
  let signerSession = null;
  let pdfDoc = null;
  let pageWrappers = [];
  let sigPad = null;
  let currentPlacement = null;
  let currentUser = null;
  let hasSignedOnce = false;
  let pollIntervalId = null;
  let isRoomFinalized = false;

  function startPolling(intervalMs = 5000) {
    stopPolling();
    if (isRoomFinalized) return;
    pollIntervalId = setInterval(pollPeerSignatures, intervalMs);
  }

  function stopPolling() {
    if (pollIntervalId) {
      clearInterval(pollIntervalId);
      pollIntervalId = null;
    }
  }

  // Page Visibility API: Throttle polling in inactive tabs to preserve worker quota
  document.addEventListener('visibilitychange', () => {
    if (isRoomFinalized) return;
    if (document.hidden) {
      startPolling(25000); // 25s idle throttle
    } else {
      pollPeerSignatures(); // instant refresh on active focus
      startPolling(5000);   // resume 5s active polling
    }
  });

  function showToast(message, duration = 3000) {
    if (!toast) return;
    toast.textContent = message;
    toast.style.display = 'block';
    setTimeout(() => {
      toast.style.display = 'none';
    }, duration);
  }

  async function checkUserAuth() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.user) {
        currentUser = data.user;
        if (btnSignerAuth) {
          btnSignerAuth.innerHTML = `<span>👤 ${escapeHtml(currentUser.email.split('@')[0])}</span>`;
          btnSignerAuth.style.borderColor = 'var(--primary)';
          btnSignerAuth.style.color = 'var(--primary)';
        }
      }
    } catch (e) {}
  }

  if (btnSignerAuth) {
    btnSignerAuth.addEventListener('click', () => {
      if (currentUser) {
        alert(`Signed in as: ${currentUser.email}\nSubscription: ${currentUser.isProActive ? 'Pro' : 'Free'}`);
      } else {
        window.location.href = '/';
      }
    });
  }

  function closeCompletionModalAndContinue() {
    if (completionModal) {
      completionModal.classList.remove('active');
    }
    resetActionBarToDefault('✍️ Add Another Signature');
  }

  if (btnCloseCompletionModal) {
    btnCloseCompletionModal.addEventListener('click', closeCompletionModalAndContinue);
  }
  if (btnCloseCompletionModalPro) {
    btnCloseCompletionModalPro.addEventListener('click', closeCompletionModalAndContinue);
  }
  if (btnSignAnotherPage) {
    btnSignAnotherPage.addEventListener('click', () => {
      closeCompletionModalAndContinue();
      showToast('Scroll to any page to place your next signature.');
    });
  }

  // Initialize
  async function init() {
    sigPad = new SignaturePadController();
    await checkUserAuth();

    try {
      // 1. Fetch Room metadata
      const res = await fetch(`/api/rooms/${roomId}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const msg = errJson.error || 'Failed to load room details';
        throw new Error(msg);
      }
      roomData = await res.json();

      // 1b. If Sequential Room, check signer session & gating
      if (roomData.isSequential) {
        try {
          const sRes = await fetch(`/api/rooms/${roomId}/signer-session?token=${encodeURIComponent(signerToken)}`);
          signerSession = await sRes.json();

          if (!sRes.ok || !signerSession.canSign) {
            handleSequentialGating(signerSession);
          } else {
            // It is active signer's turn!
            if (signerStepBadge) {
              signerStepBadge.textContent = `Step ${signerSession.myStep} of ${signerSession.totalSteps}`;
              signerStepBadge.style.display = 'inline-flex';
            }
            if (signerSession.signerName) {
              const signerNameInput = document.getElementById('signerNameInput');
              if (signerNameInput && !signerNameInput.value) {
                signerNameInput.value = signerSession.signerName;
              }
            }
            if (btnFinishHandOff) {
              btnFinishHandOff.innerHTML = signerSession.myStep === signerSession.totalSteps
                ? '<span>🔒 Finish &amp; Seal Document</span>'
                : '<span>✅ Finish &amp; Hand Off</span>';
              btnFinishHandOff.style.display = 'inline-flex';
            }
          }
        } catch (e) {
          console.warn('Signer session check error:', e);
        }
      }

      docTitleEl.textContent = `${roomData.title} (${roomData.totalPages} pages)`;

      const hasTarget = roomData.targetPage && Number(roomData.targetPage) > 0 && Number(roomData.targetPage) <= roomData.totalPages;
      if (hasTarget) {
        jumpPageNumEl.textContent = `${roomData.targetPage}`;
        btnJumpToTarget.style.display = 'inline-flex';
        btnJumpToTarget.addEventListener('click', () => {
          scrollToPage(roomData.targetPage);
        });
      } else {
        btnJumpToTarget.style.display = 'none';
      }

      // 2. Load PDF Document
      const loadingTask = pdfjsLib.getDocument(`/api/rooms/${roomId}/pdf`);
      pdfDoc = await loadingTask.promise;

      document.getElementById('loadingIndicator')?.remove();
      await renderDocumentPages();

      renderExistingSignatures(roomData.signatures || []);
      if (roomData.isFinalized || roomData.is_finalized) {
        isRoomFinalized = true;
        stopPolling();
      } else {
        startPolling(5000);
      }

      if (hasTarget) {
        setTimeout(() => {
          scrollToPage(roomData.targetPage, 'smooth');
        }, 500);
      }

    } catch (err) {
      console.error('Init error:', err);
      pdfContainer.innerHTML = `<div style="max-width: 480px; margin: 4rem auto; text-align: center; padding: 2rem; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
        <div style="font-size: 2.5rem; margin-bottom: 1rem;">🔒</div>
        <div style="font-size: 1.25rem; font-weight: 700; color: #0f172a; margin-bottom: 0.75rem;">Document Unavailable</div>
        <div style="font-size: 0.95rem; color: #475569; line-height: 1.6; margin-bottom: 1.5rem;">${escapeHtml(err.message)}</div>
        <a href="/" class="btn btn-primary" style="text-decoration: none; display: inline-flex; justify-content: center; font-weight: 700; padding: 0.75rem 1.5rem;">🏠 Back to QuickSign Home</a>
      </div>`;
    }
  }

  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');
  const btnZoomReset = document.getElementById('btnZoomReset');
  const btnZoomFit = document.getElementById('btnZoomFit');
  const btnZoomFitWidth = document.getElementById('btnZoomFitWidth');

  let baseScale = 1.0;
  let currentZoom = 1.0;
  const dpr = Math.max(window.devicePixelRatio || 1, 2);
  const minRenderScale = 2.5; // Guaranteed minimum resolution floor for crystal-sharp text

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
      } catch (e) {
        // Handled if cancelled during rapid zoom
      }
    }
  }

  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => applyZoom(currentZoom + 0.25));
  }
  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => applyZoom(currentZoom - 0.25));
  }
  if (btnZoomReset) {
    btnZoomReset.addEventListener('click', () => applyZoom(1.0));
  }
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
      showToast('Zoomed to Full Reading Width');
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
      if (pageNum === roomData.targetPage) {
        pageWrapper.classList.add('target-signature-page');
      }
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
      badge.textContent = `${pageNum} / ${pdfDoc.numPages}${pageNum === roomData.targetPage ? ' • 🎯' : ''}`;
      badge.title = `Page ${pageNum} of ${pdfDoc.numPages}${pageNum === roomData.targetPage ? ' (Designated Signature Page)' : ''}`;

      pageWrapper.appendChild(canvas);
      pageWrapper.appendChild(overlayLayer);
      pageWrapper.appendChild(badge);
      pdfContainer.appendChild(pageWrapper);

      const renderTask = page.render({ canvasContext: context, viewport: renderViewport, intent: 'display' });
      pageWrappers[pageNum] = { wrapper: pageWrapper, overlay: overlayLayer, canvas, page, viewport: cssViewport, renderTask };

      overlayLayer.addEventListener('click', (e) => handleOverlayClick(e, pageNum));
    }
  }

  function scrollToPage(pageNum, behavior = 'smooth') {
    const target = pageWrappers[pageNum];
    if (target && target.wrapper) {
      target.wrapper.scrollIntoView({ behavior, block: 'center' });
      showToast(`Navigated to Page ${pageNum}`);
    }
  }

  function renderExistingSignatures(signatures) {
    document.querySelectorAll('.existing-signature-chip').forEach(el => el.remove());

    signatures.forEach(sig => {
      const targetObj = pageWrappers[sig.page];
      if (!targetObj) return;

      const chip = document.createElement('div');
      chip.className = 'existing-signature-chip';
      chip.style.left = `${sig.xRatio * 100}%`;
      chip.style.top = `${sig.yRatio * 100}%`;
      chip.style.width = `${sig.widthRatio * 100}%`;
      chip.style.height = `${sig.heightRatio * 100}%`;

      const img = document.createElement('img');
      img.src = sig.signatureData;
      img.className = 'existing-signature-img';
      chip.appendChild(img);

      if (sig.showName && sig.signerName && sig.signerName !== 'Signer') {
        const labelContainer = document.createElement('div');
        labelContainer.className = 'existing-signature-label';

        const nameLabel = document.createElement('span');
        nameLabel.className = 'existing-signature-name';
        nameLabel.textContent = sig.signerName;
        labelContainer.appendChild(nameLabel);

        if (sig.signerTitle && sig.signerTitle.trim()) {
          const titleLabel = document.createElement('span');
          titleLabel.className = 'existing-signature-title';
          titleLabel.textContent = sig.signerTitle.trim();
          labelContainer.appendChild(titleLabel);
        }

        chip.appendChild(labelContainer);
      }

      targetObj.overlay.appendChild(chip);
    });
  }

  async function pollPeerSignatures() {
    try {
      const res = await fetch(`/api/rooms/${roomId}`);
      if (res.ok) {
        const data = await res.json();
        renderExistingSignatures(data.signatures || []);
        if (data.isFinalized || data.is_finalized) {
          isRoomFinalized = true;
          stopPolling();
        }
      }

      // If in sequential room and currently waiting, poll session to automatically unlock when turn arrives
      if (roomData && roomData.isSequential && signerToken && (!signerSession || !signerSession.canSign)) {
        const sRes = await fetch(`/api/rooms/${roomId}/signer-session?token=${encodeURIComponent(signerToken)}`);
        if (sRes.ok) {
          const freshSession = await sRes.json();
          if (freshSession.canSign && (!signerSession || !signerSession.canSign)) {
            signerSession = freshSession;
            if (gatingModal) gatingModal.classList.remove('active');
            if (btnOpenSignModal) btnOpenSignModal.style.display = 'inline-flex';
            if (signerStepBadge) {
              signerStepBadge.textContent = `Step ${signerSession.myStep} of ${signerSession.totalSteps}`;
              signerStepBadge.style.display = 'inline-flex';
            }
            if (btnFinishHandOff) {
              btnFinishHandOff.innerHTML = signerSession.myStep === signerSession.totalSteps
                ? '<span>🔒 Finish &amp; Seal Document</span>'
                : '<span>✅ Finish &amp; Hand Off</span>';
              btnFinishHandOff.style.display = 'inline-flex';
            }
            showToast('🎉 It is now your turn to review and sign this document!', 5000);
          }
        }
      }
    } catch (e) {}
  }

  // Open Signature Pad Modal
  btnOpenSignModal.addEventListener('click', () => {
    sigPad.open((sigResult) => {
      startPlacement(sigResult);
    });
  });

  // Scale controls elements
  const scaleControls = document.getElementById('scaleControls');
  const btnScaleDown = document.getElementById('btnScaleDown');
  const btnScaleUp = document.getElementById('btnScaleUp');
  const scalePercentLabel = document.getElementById('scalePercentLabel');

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

  function lockSignerSessionToCompleted() {
    if (signerSession) {
      signerSession.canSign = false;
      signerSession.status = 'signed';
    }
    if (btnOpenSignModal) btnOpenSignModal.style.display = 'none';
    if (btnFinishHandOff) btnFinishHandOff.style.display = 'none';
    if (placementGuideText) placementGuideText.style.display = 'none';
    if (scaleControls) scaleControls.style.display = 'none';
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'none';
    if (btnConfirmPlacement) btnConfirmPlacement.style.display = 'none';

    if (currentPlacement && currentPlacement.element) {
      currentPlacement.element.remove();
      currentPlacement = null;
    }

    if (signerStepBadge && signerSession) {
      signerStepBadge.textContent = `Step ${signerSession.myStep} of ${signerSession.totalSteps} (✓ Completed)`;
      signerStepBadge.style.background = 'rgba(16, 185, 129, 0.2)';
      signerStepBadge.style.color = '#6ee7b7';
      signerStepBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
      signerStepBadge.style.display = 'inline-flex';
    }

    const signerActionBar = document.getElementById('signerActionBar');
    if (signerActionBar) {
      let completedNotice = document.getElementById('signerCompletedNotice');
      if (!completedNotice) {
        completedNotice = document.createElement('div');
        completedNotice.id = 'signerCompletedNotice';
        completedNotice.style.cssText = 'color: #10b981; font-weight: 700; font-size: 0.92rem; display: flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.8rem; background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 9999px;';
        completedNotice.innerHTML = '<span>✓ Your signature is saved and locked (Read-Only)</span>';
        signerActionBar.appendChild(completedNotice);
      } else {
        completedNotice.style.display = 'flex';
      }
    }
  }

  function resetActionBarToDefault(buttonText = null) {
    if (signerSession && (!signerSession.canSign || signerSession.status === 'signed')) {
      lockSignerSessionToCompleted();
      return;
    }
    const desktopText = buttonText || (hasSignedOnce ? '✍️ Add Another Signature' : '✍️ Add My Signature');
    const mobileText = buttonText ? (hasSignedOnce ? '✍️ Add More' : buttonText) : (hasSignedOnce ? '✍️ Add More' : '✍️ Sign Document');
    if (btnOpenSignModal) {
      btnOpenSignModal.style.display = 'inline-flex';
      btnOpenSignModal.innerHTML = `<span class="desktop-text-inline">${desktopText}</span><span class="mobile-text-inline">${mobileText}</span>`;
      btnOpenSignModal.disabled = false;
    }
    if (placementGuideText) placementGuideText.style.display = 'none';
    if (scaleControls) scaleControls.style.display = 'none';
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'none';
    if (btnConfirmPlacement) {
      btnConfirmPlacement.style.display = 'none';
      btnConfirmPlacement.disabled = false;
      btnConfirmPlacement.innerHTML = '<span class="desktop-text-inline">✓ Submit &amp; Lock Signature</span><span class="mobile-text-inline">✓ Lock Signature</span>';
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
    if (signerSession && (!signerSession.canSign || signerSession.status === 'signed')) {
      showToast('You have already completed and locked your signatures for this document.');
      return;
    }
    const hasTarget = roomData.targetPage && Number(roomData.targetPage) > 0 && Number(roomData.targetPage) <= pdfDoc.numPages;
    const defaultPage = hasTarget ? Number(roomData.targetPage) : getCurrentVisiblePage();

    if (hasTarget) {
      scrollToPage(defaultPage);
    }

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

    // 1-Tap Floating Delete / Cancel Button on Active Chip
    const chipCancelBtn = document.createElement('button');
    chipCancelBtn.type = 'button';
    chipCancelBtn.className = 'chip-cancel-btn';
    chipCancelBtn.innerHTML = '&times;';
    chipCancelBtn.title = 'Cancel Placement';
    chipCancelBtn.setAttribute('aria-label', 'Cancel placement');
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
    placementGuideText.textContent = 'Drag or resize signature';
    placementGuideText.style.display = 'block';
    if (scaleControls) scaleControls.style.display = 'inline-flex';
    updateScaleLabel();
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'inline-flex';
    btnConfirmPlacement.style.display = 'inline-flex';
    showToast('Signature placed! Drag to position or pinch/pull corners to resize.');
  }

  function handleOverlayClick(e, pageNum) {
    if (signerSession && (!signerSession.canSign || signerSession.status === 'signed')) return;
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
      makeChipInteractive(currentPlacement.element, overlay, pageNum);
    }

    currentPlacement.xRatio = xRatio;
    currentPlacement.yRatio = yRatio;
    currentPlacement.element.style.left = `${xRatio * 100}%`;
    currentPlacement.element.style.top = `${yRatio * 100}%`;
  }

  let activeGestureCleanup = null;

  function makeChipInteractive(chip, overlay, pageNum) {
    if (activeGestureCleanup) {
      activeGestureCleanup();
      activeGestureCleanup = null;
    }

    let isDragging = false;
    let isResizing = false;
    let resizeCorner = null;
    let startX, startY, startLeftRatio, startTopRatio, startWidthRatio, startHeightRatio;
    let initialPinchDistance = 0;
    let initialPinchWidthRatio = 0;

    const onPointerDown = (e) => {
      const cornerHandle = e.target.closest('.chip-handle');
      if (cornerHandle) {
        isResizing = true;
        resizeCorner = cornerHandle.dataset.corner;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        startX = clientX;
        startY = clientY;
        startLeftRatio = currentPlacement.xRatio;
        startTopRatio = currentPlacement.yRatio;
        startWidthRatio = currentPlacement.widthRatio;
        startHeightRatio = currentPlacement.heightRatio;
        e.stopPropagation();
        e.preventDefault();
        return;
      }

      if (e.touches && e.touches.length === 2) {
        isResizing = true;
        resizeCorner = 'pinch';
        initialPinchDistance = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        initialPinchWidthRatio = currentPlacement.widthRatio;
        e.stopPropagation();
        e.preventDefault();
        return;
      }

      isDragging = true;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      startX = clientX;
      startY = clientY;
      startLeftRatio = currentPlacement.xRatio;
      startTopRatio = currentPlacement.yRatio;
      e.stopPropagation();
    };

    const onPointerMove = (e) => {
      const rect = overlay.getBoundingClientRect();
      const pageAspect = currentPlacement.pageAspect || (rect.width / rect.height);
      const sigAspect = currentPlacement.aspectRatio || 2.5;

      if (isResizing && resizeCorner === 'pinch' && e.touches && e.touches.length === 2) {
        const currentDistance = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (initialPinchDistance > 0) {
          const scaleFactor = currentDistance / initialPinchDistance;
          const newW = Math.max(0.06, Math.min(0.75, initialPinchWidthRatio * scaleFactor));
          const newH = (newW * pageAspect) / sigAspect;

          const centerX = currentPlacement.xRatio + currentPlacement.widthRatio / 2;
          const centerY = currentPlacement.yRatio + currentPlacement.heightRatio / 2;
          const newX = Math.max(0, Math.min(1 - newW, centerX - newW / 2));
          const newY = Math.max(0, Math.min(1 - newH, centerY - newH / 2));

          currentPlacement.widthRatio = newW;
          currentPlacement.heightRatio = newH;
          currentPlacement.xRatio = newX;
          currentPlacement.yRatio = newY;

          chip.style.left = `${newX * 100}%`;
          chip.style.top = `${newY * 100}%`;
          chip.style.width = `${newW * 100}%`;
          chip.style.height = `${newH * 100}%`;
          updateScaleLabel();
        }
        e.preventDefault();
        return;
      }

      if (isResizing && resizeCorner) {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const deltaXRatio = (clientX - startX) / rect.width;

        let newW = startWidthRatio;
        if (resizeCorner === 'se' || resizeCorner === 'ne') {
          newW = Math.max(0.06, Math.min(0.75, startWidthRatio + deltaXRatio));
        } else if (resizeCorner === 'sw' || resizeCorner === 'nw') {
          newW = Math.max(0.06, Math.min(0.75, startWidthRatio - deltaXRatio));
        }

        const newH = (newW * pageAspect) / sigAspect;
        let newX = startLeftRatio;
        let newY = startTopRatio;

        if (resizeCorner === 'sw' || resizeCorner === 'nw') {
          newX = Math.max(0, startLeftRatio - (newW - startWidthRatio));
        }
        if (resizeCorner === 'nw' || resizeCorner === 'ne') {
          newY = Math.max(0, startTopRatio - (newH - startHeightRatio));
        }

        newX = Math.max(0, Math.min(1 - newW, newX));
        newY = Math.max(0, Math.min(1 - newH, newY));

        currentPlacement.widthRatio = newW;
        currentPlacement.heightRatio = newH;
        currentPlacement.xRatio = newX;
        currentPlacement.yRatio = newY;

        chip.style.left = `${newX * 100}%`;
        chip.style.top = `${newY * 100}%`;
        chip.style.width = `${newW * 100}%`;
        chip.style.height = `${newH * 100}%`;

        updateScaleLabel();
        e.preventDefault();
        return;
      }

      if (isDragging) {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        const deltaXRatio = (clientX - startX) / rect.width;
        const deltaYRatio = (clientY - startY) / rect.height;

        const newXRatio = Math.max(0, Math.min(1 - currentPlacement.widthRatio, startLeftRatio + deltaXRatio));
        const newYRatio = Math.max(0, Math.min(1 - currentPlacement.heightRatio, startTopRatio + deltaYRatio));

        currentPlacement.xRatio = newXRatio;
        currentPlacement.yRatio = newYRatio;
        chip.style.left = `${newXRatio * 100}%`;
        chip.style.top = `${newYRatio * 100}%`;
        e.preventDefault();
      }
    };

    const onPointerUp = () => {
      isDragging = false;
      isResizing = false;
      resizeCorner = null;
    };

    chip.onmousedown = onPointerDown;
    chip.ontouchstart = onPointerDown;

    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('mouseup', onPointerUp);
    window.addEventListener('touchend', onPointerUp);

    activeGestureCleanup = () => {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseup', onPointerUp);
      window.removeEventListener('touchend', onPointerUp);
      chip.onmousedown = null;
      chip.ontouchstart = null;
    };
  }

  function handleSequentialGating(session) {
    if (!gatingModal) return;
    if (session.status === 'signed' || session.isFinalized) {
      if (gatingIcon) gatingIcon.textContent = '✅';
      if (gatingTitle) gatingTitle.textContent = 'Signature Completed';
      if (gatingMessage) gatingMessage.textContent = 'Your signature has been securely recorded on this document. Thank you!';
    } else if (session.status === 'waiting_previous') {
      if (gatingIcon) gatingIcon.textContent = '⏳';
      if (gatingTitle) gatingTitle.textContent = 'Awaiting Previous Signatures';
      const activeText = session.activeSignerEmail ? ` (${session.activeSignerEmail})` : '';
      if (gatingMessage) gatingMessage.textContent = `This document is routed in sequential order. It is currently with Step ${session.currentStep}${activeText}. You will receive an email notification as soon as it is your turn to review and sign.`;
    } else {
      if (gatingIcon) gatingIcon.textContent = '🔒';
      if (gatingTitle) gatingTitle.textContent = 'Personal Access Token Required';
      if (gatingMessage) gatingMessage.textContent = session.message || 'Please use the personalized signing link sent to your email to access this sequential document.';
    }

    if (btnOpenSignModal) btnOpenSignModal.style.display = 'none';
    if (btnFinishHandOff) btnFinishHandOff.style.display = 'none';
    gatingModal.classList.add('active');
  }

  if (btnGatingRefresh) {
    btnGatingRefresh.addEventListener('click', () => {
      window.location.reload();
    });
  }

  // Hand-off button handlers
  if (btnFinishHandOff) {
    btnFinishHandOff.addEventListener('click', () => {
      const placedSignatures = (roomData?.signatures || []).length;
      if (!hasSignedOnce && placedSignatures === 0) {
        showToast('Please place at least one signature on the document before completing your turn.', 4000);
        return;
      }

      if (handOffModalDesc && signerSession) {
        if (signerSession.myStep === signerSession.totalSteps) {
          handOffModalDesc.textContent = 'You have placed your signature(s). Completing your turn will finalize and seal the document for all parties.';
        } else {
          handOffModalDesc.textContent = 'You have placed your signature(s). Completing your turn will lock your signatures and automatically notify the next signer via email.';
        }
      }

      if (handOffModal) {
        handOffModal.classList.add('active');
      }
    });
  }

  if (btnCancelHandOff) {
    btnCancelHandOff.addEventListener('click', () => {
      if (handOffModal) handOffModal.classList.remove('active');
    });
  }

  if (btnConfirmHandOff) {
    btnConfirmHandOff.addEventListener('click', async () => {
      btnConfirmHandOff.disabled = true;
      btnConfirmHandOff.textContent = 'Completing turn...';

      try {
        const res = await fetch(`/api/rooms/${roomId}/complete-step`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: signerToken })
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Failed to complete signing step');
        }

        if (handOffModal) handOffModal.classList.remove('active');

        // Immediately lock session locally to completed/read-only mode
        lockSignerSessionToCompleted();

        showToast(data.message || '🎉 Your turn is complete!');

        if (data.allCompleted) {
          isRoomFinalized = true;
          stopPolling();
        }

        // Show completion confirmation with clean hand-off copy (no "Sign Another Page")
        if (completionModal) {
          if (btnSignAnotherPage) {
            btnSignAnotherPage.style.display = 'none';
          }
          if (completionModalTitle) {
            completionModalTitle.textContent = data.allCompleted 
              ? 'Document Fully Signed & Sealed' 
              : 'Step Completed & Handed Off';
          }
          if (completionModalDesc) {
            completionModalDesc.innerHTML = data.allCompleted
              ? 'Thank you! The document has been fully signed and sealed. The document owner has received the finalized PDF copy. <strong style="color: var(--text-primary);">You may now safely close this window.</strong>'
              : 'Thank you! Your signatures have been securely recorded. The next signer has been notified via email. <strong style="color: var(--text-primary);">You may now safely close this window.</strong>';
          }

          const isPro = Boolean(currentUser && currentUser.isProActive);
          if (completionUpsellSection) completionUpsellSection.style.display = isPro ? 'none' : 'block';
          if (completionProSection) completionProSection.style.display = isPro ? 'block' : 'none';
          completionModal.classList.add('active');
        }
      } catch (err) {
        console.error('Complete step error:', err);
        showToast(err.message || 'Failed to complete turn.');
      } finally {
        btnConfirmHandOff.disabled = false;
        btnConfirmHandOff.textContent = 'Confirm & Send →';
      }
    });
  }

  // Submit and lock signature
  btnConfirmPlacement.addEventListener('click', async () => {
    if (!currentPlacement) return;

    btnConfirmPlacement.disabled = true;
    btnConfirmPlacement.innerHTML = '<span class="desktop-text-inline">Saving signature...</span><span class="mobile-text-inline">Saving...</span>';

    const payload = {
      signerName: currentPlacement.name,
      signerTitle: currentPlacement.title,
      page: currentPlacement.pageNum,
      xRatio: currentPlacement.xRatio,
      yRatio: currentPlacement.yRatio,
      widthRatio: currentPlacement.widthRatio,
      heightRatio: currentPlacement.heightRatio,
      showName: Boolean(currentPlacement.showName),
      signatureData: currentPlacement.signatureDataUrl,
      token: signerToken || undefined
    };

    try {
      const res = await fetch(`/api/rooms/${roomId}/signatures`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit signature');
      }

      showToast('🎉 Signature successfully stamped and saved!');
      
      if (currentPlacement && currentPlacement.element) {
        currentPlacement.element.remove();
      }
      currentPlacement = null;

      hasSignedOnce = true;
      await pollPeerSignatures();

      // Reset action bar with "Add Another Signature" for continuous multi-page signing
      resetActionBarToDefault('✍️ Add Another Signature');

      // In sequential mode, ensure the Finish & Hand Off button is clearly visible
      if (signerSession && btnFinishHandOff) {
        btnFinishHandOff.style.display = 'inline-flex';
      }

      // Trigger reassurance viral completion dialog with smart Pro detection
      if (completionModal) {
        if (btnSignAnotherPage) {
          btnSignAnotherPage.style.display = 'block';
        }
        if (completionModalTitle) {
          completionModalTitle.textContent = 'Signature Confirmed & Saved';
        }
        if (completionModalDesc) {
          completionModalDesc.innerHTML = `Your signature has been securely placed on the document. ${
            roomData && roomData.isSequential 
              ? 'You can sign additional pages or click <strong>Finish &amp; Hand Off</strong> when done.' 
              : "You're all done — <strong style=\"color: var(--text-primary);\">it is completely safe to close this page.</strong>"
          }`;
        }

        const isPro = Boolean(currentUser && currentUser.isProActive);
        if (completionUpsellSection) {
          completionUpsellSection.style.display = isPro ? 'none' : 'block';
        }
        if (completionProSection) {
          completionProSection.style.display = isPro ? 'block' : 'none';
        }
        completionModal.classList.add('active');
      }

    } catch (err) {
      console.error('Submit signature error:', err);
      showToast(err.message || 'Error submitting signature.');
      btnConfirmPlacement.disabled = false;
      btnConfirmPlacement.innerHTML = '<span class="desktop-text-inline">✓ Submit &amp; Lock Signature</span><span class="mobile-text-inline">✓ Lock Signature</span>';
    }
  });

  function escapeHtml(str) {
    return (str || '').replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  init();
})();
