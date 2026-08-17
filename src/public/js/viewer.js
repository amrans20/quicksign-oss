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
  const btnSignerPricing = document.getElementById('btnSignerPricing');
  const btnOpenPricingFromCompletion = document.getElementById('btnOpenPricingFromCompletion');
  const completionModal = document.getElementById('completionModal');
  const btnCloseCompletionModal = document.getElementById('btnCloseCompletionModal');
  const btnCloseCompletionModalPro = document.getElementById('btnCloseCompletionModalPro');
  const btnSignAnotherPage = document.getElementById('btnSignAnotherPage');
  const completionUpsellSection = document.getElementById('completionUpsellSection');
  const completionProSection = document.getElementById('completionProSection');
  const toast = document.getElementById('toast');

  // Pricing Modal Elements
  const pricingModal = document.getElementById('pricingModal');
  const btnClosePricingModal = document.getElementById('btnClosePricingModal');
  const btnCurrUSD = document.getElementById('btnCurrUSD');
  const btnCurrIDR = document.getElementById('btnCurrIDR');
  const monthlyPriceText = document.getElementById('monthlyPriceText');
  const annualOriginalPriceText = document.getElementById('annualOriginalPriceText');
  const annualPriceText = document.getElementById('annualPriceText');
  const annualDiscountBadge = document.getElementById('annualDiscountBadge');
  const btnBuyProMailto = document.getElementById('btnBuyProMailto');
  const btnCopyFounderEmail = document.getElementById('btnCopyFounderEmail');
  const tierMonthly = document.getElementById('tierMonthly');
  const tierAnnual = document.getElementById('tierAnnual');
  const licenseKeyInput = document.getElementById('licenseKeyInput');
  const btnRedeemKey = document.getElementById('btnRedeemKey');
  const licenseErrorBox = document.getElementById('licenseErrorBox');

  const pathParts = window.location.pathname.split('/');
  const roomId = pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2];

  let roomData = null;
  let pdfDoc = null;
  let pageWrappers = [];
  let sigPad = null;
  let currentPlacement = null;
  let currentUser = null;
  let hasSignedOnce = false;
  let currentCurrency = 'usd';
  let selectedPricingTier = 'annual';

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
        btnSignerAuth.innerHTML = `<span>👤 ${escapeHtml(currentUser.email.split('@')[0])}</span>`;
        btnSignerAuth.style.borderColor = 'var(--primary)';
        btnSignerAuth.style.color = 'var(--primary)';

        if (btnSignerPricing) {
          btnSignerPricing.style.display = currentUser.isProActive ? 'none' : 'inline-flex';
        }
      } else {
        if (btnSignerPricing) {
          btnSignerPricing.style.display = 'inline-flex';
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

  // Pricing Modal Logic in Viewer
  function updateViewerPricingDisplay() {
    if (currentCurrency === 'usd') {
      if (monthlyPriceText) monthlyPriceText.textContent = '$5';
      if (annualOriginalPriceText) annualOriginalPriceText.textContent = '$25';
      if (annualPriceText) annualPriceText.textContent = '$20';
      if (annualDiscountBadge) annualDiscountBadge.textContent = 'SAVE 20% • $1.67/mo';
    } else {
      if (monthlyPriceText) monthlyPriceText.textContent = 'Rp 75.000';
      if (annualOriginalPriceText) annualOriginalPriceText.textContent = 'Rp 356.000';
      if (annualPriceText) annualPriceText.textContent = 'Rp 250.000';
      if (annualDiscountBadge) annualDiscountBadge.textContent = 'DISKON 30% • ~Rp 20.800/bln';
    }
    updateViewerPricingMailto();
  }

  function updateViewerPricingMailto() {
    if (!btnBuyProMailto) return;
    const emailToUse = currentUser ? currentUser.email : '';
    const planName = selectedPricingTier === 'annual'
      ? (currentCurrency === 'usd' ? 'Annual Pro ($20/year - Discounted from $25)' : 'Annual Pro (Rp 250.000/tahun - Diskon dari Rp 356.000)')
      : (currentCurrency === 'usd' ? 'Monthly Pass ($5/30 Days)' : 'Monthly Pass (Rp 75.000/30 Hari)');

    const subject = encodeURIComponent('[QuickSignPDF Pro] Signer Upgrade Order');
    const body = encodeURIComponent(
      `Hi Amran,\n\nI would like to order QuickSignPDF Pro:\n- Selected Plan: ${planName}\n- Currency: ${currentCurrency.toUpperCase()}\n- My Account Email: ${emailToUse || '(Please specify email)'}\n- Preferred Payment: PayPal / Bank Transfer\n\nPlease reply with payment/transfer details so I can receive my activation key.\n\nThank you!`
    );

    btnBuyProMailto.href = `mailto:support@example.com?subject=${subject}&body=${body}`;
  }

  if (btnSignerPricing) {
    btnSignerPricing.addEventListener('click', () => {
      if (pricingModal) {
        pricingModal.classList.add('active');
        updateViewerPricingDisplay();
      }
    });
  }

  if (btnOpenPricingFromCompletion) {
    btnOpenPricingFromCompletion.addEventListener('click', () => {
      if (completionModal) completionModal.classList.remove('active');
      if (pricingModal) {
        pricingModal.classList.add('active');
        updateViewerPricingDisplay();
      }
    });
  }

  if (btnClosePricingModal) {
    btnClosePricingModal.addEventListener('click', () => {
      if (pricingModal) pricingModal.classList.remove('active');
    });
  }

  if (btnCurrUSD && btnCurrIDR) {
    btnCurrUSD.addEventListener('click', () => {
      currentCurrency = 'usd';
      btnCurrUSD.classList.add('active');
      btnCurrIDR.classList.remove('active');
      updateViewerPricingDisplay();
    });

    btnCurrIDR.addEventListener('click', () => {
      currentCurrency = 'idr';
      btnCurrIDR.classList.add('active');
      btnCurrUSD.classList.remove('active');
      updateViewerPricingDisplay();
    });
  }

  if (tierMonthly && tierAnnual) {
    tierMonthly.addEventListener('click', () => {
      selectedPricingTier = 'monthly';
      tierMonthly.classList.add('selected');
      tierAnnual.classList.remove('selected');
      updateViewerPricingMailto();
    });

    tierAnnual.addEventListener('click', () => {
      selectedPricingTier = 'annual';
      tierAnnual.classList.add('selected');
      tierMonthly.classList.remove('selected');
      updateViewerPricingMailto();
    });
  }

  if (btnCopyFounderEmail) {
    btnCopyFounderEmail.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('support@example.com');
        btnCopyFounderEmail.textContent = '✓ Email Copied!';
        showToast('Founder email copied to clipboard!');
        setTimeout(() => {
          btnCopyFounderEmail.textContent = '📋 Copy Email Address';
        }, 2500);
      } catch (e) {
        showToast('support@example.com');
      }
    });
  }

  if (btnRedeemKey) {
    btnRedeemKey.addEventListener('click', async () => {
      const keyCode = (licenseKeyInput.value || '').trim();
      if (!keyCode) {
        if (licenseErrorBox) {
          licenseErrorBox.textContent = 'Please enter an activation code';
          licenseErrorBox.style.display = 'block';
        }
        return;
      }

      btnRedeemKey.disabled = true;
      btnRedeemKey.textContent = '...';
      if (licenseErrorBox) licenseErrorBox.style.display = 'none';

      try {
        const res = await fetch('/api/license/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyCode })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Invalid or expired key');
        }

        currentUser = data.user;
        if (pricingModal) pricingModal.classList.remove('active');
        showToast(`🎉 ${data.message}`);
        checkUserAuth();
      } catch (err) {
        if (licenseErrorBox) {
          licenseErrorBox.textContent = err.message;
          licenseErrorBox.style.display = 'block';
        }
      } finally {
        btnRedeemKey.disabled = false;
        btnRedeemKey.textContent = 'Redeem';
      }
    });
  }

  if (pricingModal) {
    pricingModal.addEventListener('click', (e) => {
      if (e.target === pricingModal) pricingModal.classList.remove('active');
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
      if (!res.ok) throw new Error('Failed to load room details');
      roomData = await res.json();

      docTitleEl.textContent = `${roomData.title} (${roomData.totalPages} pages)`;

      const hasTarget = roomData.targetPage && Number(roomData.targetPage) > 0 && Number(roomData.targetPage) <= roomData.totalPages;
      if (hasTarget) {
        jumpPageNumEl.textContent = `Page ${roomData.targetPage}`;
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
      setInterval(pollPeerSignatures, 5000);

      if (hasTarget) {
        setTimeout(() => {
          scrollToPage(roomData.targetPage, 'smooth');
        }, 500);
      }

    } catch (err) {
      console.error('Init error:', err);
      pdfContainer.innerHTML = `<div style="color: #f87171; text-align: center; margin-top: 3rem;">Error loading document: ${err.message}</div>`;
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

  function resetActionBarToDefault(buttonText = null) {
    const text = buttonText || (hasSignedOnce ? '✍️ Add Another Signature' : '✍️ Add My Signature');
    if (btnOpenSignModal) {
      btnOpenSignModal.style.display = 'inline-flex';
      btnOpenSignModal.innerHTML = `<span>${text}</span>`;
      btnOpenSignModal.disabled = false;
    }
    if (placementGuideText) placementGuideText.style.display = 'none';
    if (scaleControls) scaleControls.style.display = 'none';
    if (btnCancelPlacement) btnCancelPlacement.style.display = 'none';
    if (btnConfirmPlacement) {
      btnConfirmPlacement.style.display = 'none';
      btnConfirmPlacement.disabled = false;
      btnConfirmPlacement.textContent = '✓ Submit & Lock Signature';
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

  // Submit and lock signature
  btnConfirmPlacement.addEventListener('click', async () => {
    if (!currentPlacement) return;

    btnConfirmPlacement.disabled = true;
    btnConfirmPlacement.textContent = 'Saving signature...';

    const payload = {
      signerName: currentPlacement.name,
      signerTitle: currentPlacement.title,
      page: currentPlacement.pageNum,
      xRatio: currentPlacement.xRatio,
      yRatio: currentPlacement.yRatio,
      widthRatio: currentPlacement.widthRatio,
      heightRatio: currentPlacement.heightRatio,
      showName: Boolean(currentPlacement.showName),
      signatureData: currentPlacement.signatureDataUrl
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

      showToast('🎉 Signature successfully stamped and locked!');
      
      if (currentPlacement && currentPlacement.element) {
        currentPlacement.element.remove();
      }
      currentPlacement = null;

      hasSignedOnce = true;
      await pollPeerSignatures();

      // Reset action bar with "Add Another Signature" for continuous multi-page signing
      resetActionBarToDefault('✍️ Add Another Signature');

      // Trigger reassurance viral completion dialog with smart Pro detection
      if (completionModal) {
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
      btnConfirmPlacement.textContent = '✓ Submit & Lock Signature';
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
