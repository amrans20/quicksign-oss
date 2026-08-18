// Host Management Client Logic & Auth Integration
const docTitleHeading = document.getElementById('docTitleHeading');
const chipFilename = document.getElementById('chipFilename');
const chipPages = document.getElementById('chipPages');
const chipTargetPage = document.getElementById('chipTargetPage');
const roomCreatedTime = document.getElementById('roomCreatedTime');
const shareUrlInput = document.getElementById('shareUrlInput');
const btnCopyLink = document.getElementById('btnCopyLink');
const copyBtnIcon = document.getElementById('copyBtnIcon');
const copyBtnText = document.getElementById('copyBtnText');
const btnPreviewDocument = document.getElementById('btnPreviewDocument');
const rosterTbody = document.getElementById('rosterTbody');
const sigCount = document.getElementById('sigCount');
const btnFinalize = document.getElementById('btnFinalize');
const btnDeleteRoom = document.getElementById('btnDeleteRoom');
const roomStatusBadge = document.getElementById('roomStatusBadge');
const toast = document.getElementById('toast');

// Header Auth & Pricing Navigation
const manageNavUser = document.getElementById('manageNavUser');
const managePlanPill = document.getElementById('managePlanPill');
const manageUserEmail = document.getElementById('manageUserEmail');
const btnManageAccount = document.getElementById('btnManageAccount');
const btnManageLogout = document.getElementById('btnManageLogout');
const btnManagePricing = document.getElementById('btnManagePricing');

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

// Account Modal Elements
const accountModal = document.getElementById('accountModal');
const btnCloseAccountModal = document.getElementById('btnCloseAccountModal');
const accountModalEmail = document.getElementById('accountModalEmail');
const accountModalPlan = document.getElementById('accountModalPlan');
const accountModalRoomsUsed = document.getElementById('accountModalRoomsUsed');
const btnAccountUpgrade = document.getElementById('btnAccountUpgrade');
const accountLicenseKeyInput = document.getElementById('accountLicenseKeyInput');
const btnAccountRedeemKey = document.getElementById('btnAccountRedeemKey');
const accountLicenseErrorBox = document.getElementById('accountLicenseErrorBox');

// Parse room ID and admin key from URL
const pathParts = window.location.pathname.split('/');
const roomId = pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2];
const urlParams = new URLSearchParams(window.location.search);
const adminKey = urlParams.get('key') || '';

let isFinalized = false;
let currentUser = null;
let currentCurrency = 'usd';
let selectedPricingTier = 'annual';
let pollIntervalId = null;

function startPolling(intervalMs = 4000) {
  stopPolling();
  if (isFinalized) return;
  pollIntervalId = setInterval(fetchRoomState, intervalMs);
}

function stopPolling() {
  if (pollIntervalId) {
    clearInterval(pollIntervalId);
    pollIntervalId = null;
  }
}

// Page Visibility API: Throttle polling when host tab is in background
document.addEventListener('visibilitychange', () => {
  if (isFinalized) return;
  if (document.hidden) {
    startPolling(25000); // 25s throttle
  } else {
    fetchRoomState();    // instant refresh on focus
    startPolling(4000);  // resume 4s active polling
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

// 1-Click Copy Link with Visual State Feedback
btnCopyLink.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrlInput.value);
    setCopySuccessState();
  } catch (err) {
    shareUrlInput.select();
    document.execCommand('copy');
    setCopySuccessState();
  }
});

function setCopySuccessState() {
  if (copyBtnIcon) copyBtnIcon.textContent = '✓';
  if (copyBtnText) copyBtnText.textContent = 'Copied!';
  btnCopyLink.style.background = '#059669';
  showToast('Signer link copied to clipboard!');
  setTimeout(() => {
    if (copyBtnIcon) copyBtnIcon.textContent = '📋';
    if (copyBtnText) copyBtnText.textContent = 'Copy Link';
    btnCopyLink.style.background = '';
  }, 2500);
}

// Check Authenticated User State
async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.user) {
      currentUser = data.user;
      if (manageNavUser) manageNavUser.style.display = 'flex';
      if (manageUserEmail) manageUserEmail.textContent = currentUser.email;
      
      const isPro = currentUser.isProActive;
      if (managePlanPill) {
        managePlanPill.textContent = isPro ? 'PRO' : 'FREE';
        managePlanPill.className = `plan-pill ${isPro ? 'pro' : 'free'}`;
      }

      // Hide or show pricing button based on tier
      if (btnManagePricing) {
        btnManagePricing.style.display = isPro ? 'none' : 'inline-flex';
      }
    } else {
      currentUser = null;
      if (manageNavUser) manageNavUser.style.display = 'none';
      if (btnManagePricing) btnManagePricing.style.display = 'inline-flex';
    }
  } catch (e) {
    console.error('Auth check error:', e);
  }
}

// Sequential Management Elements
const chipSequential = document.getElementById('chipSequential');
const sequentialBentoGrid = document.getElementById('sequentialBentoGrid');
const bentoFilename = document.getElementById('bentoFilename');
const bentoPages = document.getElementById('bentoPages');
const bentoScope = document.getElementById('bentoScope');
const bentoExpiry = document.getElementById('bentoExpiry');
const roomHeaderIcon = document.getElementById('roomHeaderIcon');
const roomTypeLabel = document.getElementById('roomTypeLabel');

const sequentialTrackerSection = document.getElementById('sequentialTrackerSection');
const currentStepPill = document.getElementById('currentStepPill');
const btnResendStepEmail = document.getElementById('btnResendStepEmail');
const sequentialStepper = document.getElementById('sequentialStepper');
const genericShareSection = document.getElementById('genericShareSection');
const sequentialSignersTableContainer = document.getElementById('sequentialSignersTableContainer');
const sequentialSignersTbody = document.getElementById('sequentialSignersTbody');
const standardSignaturesTableContainer = document.getElementById('standardSignaturesTableContainer');
const rosterTitleText = document.getElementById('rosterTitleText');

// Fetch Room State and Signatures
async function fetchRoomState() {
  try {
    const url = `/api/rooms/${roomId}${adminKey ? `?key=${encodeURIComponent(adminKey)}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load room');
    const data = await res.json();

    if (docTitleHeading) docTitleHeading.textContent = data.title;
    if (chipFilename) chipFilename.textContent = `📄 ${data.originalFilename}`;
    if (chipPages) chipPages.textContent = `📑 ${data.totalPages} Page${data.totalPages > 1 ? 's' : ''}`;
    if (chipTargetPage) {
      chipTargetPage.textContent = data.targetPage ? `🎯 Target: Page ${data.targetPage}` : '🎯 All Pages (Starts on Page 1)';
    }

    let expiryFormatted = 'Sep 1, 2026';
    if (data.expiresAt) {
      const expDate = new Date(data.expiresAt);
      expiryFormatted = expDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
      const chipExpiry = document.getElementById('chipExpiry');
      if (chipExpiry) {
        chipExpiry.textContent = `⏳ Available until ${expiryFormatted}`;
        chipExpiry.style.display = 'inline-flex';
      }
    }

    if (data.createdAt && roomCreatedTime) {
      const createdDate = new Date(data.createdAt);
      roomCreatedTime.textContent = `Created ${createdDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    
    // Resolve dynamic public URL
    const publicShareUrl = `${window.location.origin}/sign/${roomId}`;
    shareUrlInput.value = publicShareUrl;
    btnPreviewDocument.href = publicShareUrl;

    isFinalized = Boolean(data.isFinalized || data.is_finalized);
    if (isFinalized) {
      roomStatusBadge.innerHTML = `<span style="width: 8px; height: 8px; border-radius: 50%; background: #2563eb; display: inline-block;"></span><span>Document Sealed</span>`;
      btnFinalize.innerHTML = `<span>📥 Download Final Sealed PDF</span>`;
      btnFinalize.onclick = () => {
        window.location.href = `/api/rooms/${roomId}/download`;
      };
      stopPolling();
    }

    // Handle Sequential vs Standard Layouts
    if (data.isSequential) {
      if (roomHeaderIcon) roomHeaderIcon.textContent = '📄';
      if (roomTypeLabel) roomTypeLabel.textContent = 'Sequential Room';
      if (chipSequential) chipSequential.style.display = 'inline-flex';
      if (sequentialBentoGrid) {
        sequentialBentoGrid.style.display = 'grid';
        if (bentoFilename) bentoFilename.textContent = data.originalFilename || 'Document.pdf';
        if (bentoPages) bentoPages.textContent = `${data.totalPages} Page${data.totalPages > 1 ? 's' : ''}`;
        if (bentoScope) bentoScope.textContent = data.targetPage ? `Target: Page ${data.targetPage}` : 'All Pages (Starts Pg 1)';
        if (bentoExpiry) bentoExpiry.textContent = expiryFormatted;
      }
      if (sequentialTrackerSection) sequentialTrackerSection.style.display = 'flex';
      if (genericShareSection) genericShareSection.style.display = 'none';
      if (rosterTitleText) rosterTitleText.textContent = 'Sequential Routing Roster';
      if (sequentialSignersTableContainer) sequentialSignersTableContainer.style.display = 'block';
      if (standardSignaturesTableContainer) standardSignaturesTableContainer.style.display = 'none';
      
      renderSequentialWorkflow(data);
    } else {
      if (roomHeaderIcon) roomHeaderIcon.textContent = '👥';
      if (roomTypeLabel) roomTypeLabel.textContent = 'Room';
      if (chipSequential) chipSequential.style.display = 'none';
      if (sequentialBentoGrid) sequentialBentoGrid.style.display = 'none';
      if (sequentialTrackerSection) sequentialTrackerSection.style.display = 'none';
      if (genericShareSection) genericShareSection.style.display = 'block';
      if (rosterTitleText) rosterTitleText.textContent = 'Signatures Collected';
      if (sequentialSignersTableContainer) sequentialSignersTableContainer.style.display = 'none';
      if (standardSignaturesTableContainer) standardSignaturesTableContainer.style.display = 'block';

      renderRoster(data.signatures || []);
    }
  } catch (err) {
    console.error('Error fetching room:', err);
  }
}

// Render Sequential Stepper and Signer Roster
function renderSequentialWorkflow(roomData) {
  const signers = roomData.signers || [];
  const currentStep = roomData.currentStep || 1;
  const isDocFinal = Boolean(roomData.isFinalized || roomData.is_finalized);
  const signatures = roomData.signatures || [];

  if (sigCount) {
    sigCount.textContent = signatures.length;
  }

  if (currentStepPill) {
    if (isDocFinal) {
      currentStepPill.textContent = 'All Steps Complete ✅';
      currentStepPill.className = 'status-badge stamped';
    } else {
      currentStepPill.textContent = `● Step ${currentStep} of ${signers.length} Active`;
      currentStepPill.className = 'status-badge active-turn';
    }
  }

  if (btnResendStepEmail) {
    btnResendStepEmail.style.display = isDocFinal ? 'none' : 'inline-flex';
  }

  // 1. Render Stepper
  if (sequentialStepper && signers.length > 0) {
    const stepHtmls = signers.map((signer, idx) => {
      let stepClass = 'pending';
      let icon = '⏸️';
      let label = signer.signerName || signer.signer_name || (signer.signerEmail || signer.signer_email || '').split('@')[0];

      if (signer.status === 'signed' || isDocFinal) {
        stepClass = 'completed';
        icon = '✓';
      } else if ((signer.stepOrder || signer.step_order) === currentStep) {
        stepClass = 'active';
        icon = '✍️';
      }

      return `
        <div class="stepper-step ${stepClass}">
          <span>${icon}</span>
          <span>Step ${signer.stepOrder || signer.step_order}: ${escapeHtml(label)}</span>
        </div>
      `;
    });

    sequentialStepper.innerHTML = stepHtmls.join('<span class="stepper-arrow">&rarr;</span>');
  }

  // 2. Render Sequential Signers Table
  if (sequentialSignersTbody) {
    if (signers.length === 0) {
      sequentialSignersTbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 3rem 1.5rem;">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">✍️</div>
            <div style="font-weight: 800; font-size: 1.05rem; color: var(--text-primary);">No signatures collected yet</div>
            <div style="font-size: 0.84rem; margin-top: 0.25rem;">Share the link above with your signers to get started!</div>
          </td>
        </tr>
      `;
      return;
    }

    sequentialSignersTbody.innerHTML = signers.map(s => {
      const privateUrl = s.signUrl || `${window.location.origin}/sign/${roomId}?token=${s.token}`;
      const stepNum = s.stepOrder || s.step_order;
      const sName = s.signerName || s.signer_name || 'Signer';
      const sEmail = s.signerEmail || s.signer_email || '';
      const initial = (sName.trim()[0] || 'S').toUpperCase();
      let statusBadge = '';
      let avatarClass = 'signer-avatar';
      let signedTimeText = 'Awaiting signature...';

      if (s.status === 'signed' || isDocFinal) {
        statusBadge = '<span class="status-badge stamped">✓ Signed</span>';
        avatarClass = 'signer-avatar green';
        if (s.signedAt || s.signed_at) {
          const dt = new Date(s.signedAt || s.signed_at);
          signedTimeText = dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else {
          signedTimeText = 'Signed';
        }
      } else if (stepNum === currentStep) {
        statusBadge = '<span class="status-badge active-turn">✍️ Current Turn</span>';
        avatarClass = 'signer-avatar blue';
      } else {
        statusBadge = '<span class="status-badge queued">⏸️ Queued</span>';
        signedTimeText = 'Queued';
      }

      const targetPgVal = s.targetPage || s.target_page || roomData.targetPage || 1;

      return `
        <tr>
          <td style="color: var(--text-muted); font-weight: 700;">#${stepNum}</td>
          <td>
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <div class="${avatarClass}">${s.status === 'signed' ? '✓' : (stepNum === currentStep ? '✍️' : initial)}</div>
              <div>
                <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(sName)}</div>
                <div style="font-size: 0.78rem; color: var(--text-secondary);">${escapeHtml(sEmail)}</div>
              </div>
            </div>
          </td>
          <td style="color: var(--text-secondary);">${escapeHtml(s.signerTitle || s.signer_title || '—')}</td>
          <td><span class="status-badge page">Page ${targetPgVal}</span></td>
          <td style="font-size: 0.82rem; color: var(--text-secondary);">${signedTimeText}</td>
          <td>${statusBadge}</td>
          <td style="text-align: right;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="copySignerLink('${privateUrl}', this)" style="font-size: 0.78rem; padding: 0.25rem 0.55rem; white-space: nowrap;">
              <span>📋 Copy Link</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }
}

// Global copy helper for private signer links
window.copySignerLink = async function(link, btnEl) {
  try {
    await navigator.clipboard.writeText(link);
    if (btnEl) {
      const origText = btnEl.innerHTML;
      btnEl.innerHTML = '<span>✓ Copied!</span>';
      btnEl.style.background = '#059669';
      btnEl.style.color = '#ffffff';
      setTimeout(() => {
        btnEl.innerHTML = origText;
        btnEl.style.background = '';
        btnEl.style.color = '';
      }, 2000);
    }
    showToast('Signer private link copied to clipboard!');
  } catch (e) {
    prompt('Copy signer link:', link);
  }
};

// Resend Email for Current Active Step
if (btnResendStepEmail) {
  btnResendStepEmail.addEventListener('click', async () => {
    btnResendStepEmail.disabled = true;
    btnResendStepEmail.innerHTML = '<span class="spinner"></span> Sending...';

    try {
      const res = await fetch(`/api/rooms/${roomId}/resend-step-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: adminKey })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to resend email');
      }
      showToast(`✉️ ${data.message}`);
    } catch (err) {
      console.error('Resend email error:', err);
      showToast(`❌ ${err.message || 'Failed to resend email'}`);
    } finally {
      btnResendStepEmail.disabled = false;
      btnResendStepEmail.innerHTML = '<span>📧 Resend Current Signer Email</span>';
    }
  });
}

// Render Signatures Table (Standard Non-Sequential)
function renderRoster(signatures) {
  sigCount.textContent = signatures.length;

  if (signatures.length === 0) {
    rosterTbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2.5rem 1rem;">
          <div style="font-size: 1.8rem; margin-bottom: 0.5rem;">✍️</div>
          <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-primary);">No signatures collected yet</div>
          <div style="font-size: 0.825rem; margin-top: 0.25rem;">Share the link above with your signers to get started!</div>
        </td>
      </tr>
    `;
    return;
  }

  const avatarColors = ['signer-avatar', 'signer-avatar blue', 'signer-avatar green'];

  rosterTbody.innerHTML = signatures.map((sig, idx) => {
    const sName = sig.signerName || 'Signer';
    const initial = (sName.trim()[0] || 'S').toUpperCase();
    const avatarClass = avatarColors[idx % avatarColors.length];
    const dt = new Date(sig.createdAt);
    const timeFormatted = dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return `
      <tr>
        <td style="color: var(--text-muted); font-weight: 700;">${idx + 1}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.65rem;">
            <div class="${avatarClass}">${initial}</div>
            <span style="font-weight: 700; color: var(--text-primary);">${escapeHtml(sName)}</span>
          </div>
        </td>
        <td style="color: var(--text-secondary);">${escapeHtml(sig.signerTitle || '—')}</td>
        <td><span class="status-badge page">Page ${sig.page}</span></td>
        <td style="font-size: 0.82rem; color: var(--text-secondary);">${timeFormatted}</td>
        <td><span class="status-badge stamped">✓ Stamped</span></td>
      </tr>
    `;
  }).join('');
}

// Finalize and Seal Document
btnFinalize.addEventListener('click', async () => {
  if (isFinalized) {
    window.location.href = `/api/rooms/${roomId}/download`;
    return;
  }

  const confirmSeal = confirm('Are you sure you want to seal the document? This will bake all signatures permanently into the PDF.');
  if (!confirmSeal) return;

  btnFinalize.disabled = true;
  btnFinalize.innerHTML = `<span class="spinner"></span> <span>Processing PDF vectors...</span>`;

  try {
    const res = await fetch(`/api/rooms/${roomId}/finalize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: adminKey })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to finalize');
    }

    showToast('Document sealed successfully! Downloading...');
    fetchRoomState();
    window.location.href = data.downloadUrl;
  } catch (err) {
    console.error('Finalize error:', err);
    showToast(err.message || 'Error finalizing document');
    btnFinalize.disabled = false;
    btnFinalize.innerHTML = `<span>🔒 Finalize & Download Sealed PDF</span>`;
  }
});

// Delete Room
if (btnDeleteRoom) {
  btnDeleteRoom.addEventListener('click', async () => {
    const confirmDelete = confirm('Are you sure you want to permanently delete this document room?\n\nThis will scrub the original PDF, all signatures, and final sealed documents from the server disk.');
    if (!confirmDelete) return;

    try {
      const res = await fetch(`/api/rooms/${roomId}?key=${adminKey}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete room');

      alert('Room and server files have been permanently deleted.');
      window.location.href = '/';
    } catch (err) {
      alert(err.message || 'Error deleting room');
    }
  });
}

// Logout
if (btnManageLogout) {
  btnManageLogout.addEventListener('click', async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/';
    } catch (e) {
      window.location.href = '/';
    }
  });
}

// ============================================================================
// Pricing Modal & Currency Switching Logic
// ============================================================================
function updatePricingDisplay() {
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
  updatePricingMailto();
}

function updatePricingMailto() {
  if (!btnBuyProMailto) return;
  const emailToUse = currentUser ? currentUser.email : '';
  const planName = selectedPricingTier === 'annual'
    ? (currentCurrency === 'usd' ? 'Annual Pro ($20/year - Discounted from $25)' : 'Annual Pro (Rp 250.000/tahun - Diskon dari Rp 356.000)')
    : (currentCurrency === 'usd' ? 'Monthly Pass ($5/30 Days)' : 'Monthly Pass (Rp 75.000/30 Hari)');

  const subject = encodeURIComponent('[QuickSignPDF Pro] License Key Order');
  const body = encodeURIComponent(
    `Hi Amran,\n\nI would like to order QuickSignPDF Pro:\n- Selected Plan: ${planName}\n- Currency: ${currentCurrency.toUpperCase()}\n- My Account Email: ${emailToUse || '(Please specify email)'}\n- Preferred Payment: PayPal / Bank Transfer\n\nPlease reply with transfer/payment details so I can receive my activation key.\n\nThank you!`
  );

  btnBuyProMailto.href = `mailto:support@example.com?subject=${subject}&body=${body}`;
}

if (btnCurrUSD && btnCurrIDR) {
  btnCurrUSD.addEventListener('click', () => {
    currentCurrency = 'usd';
    btnCurrUSD.classList.add('active');
    btnCurrIDR.classList.remove('active');
    updatePricingDisplay();
  });

  btnCurrIDR.addEventListener('click', () => {
    currentCurrency = 'idr';
    btnCurrIDR.classList.add('active');
    btnCurrUSD.classList.remove('active');
    updatePricingDisplay();
  });
}

if (tierMonthly && tierAnnual) {
  tierMonthly.addEventListener('click', () => {
    selectedPricingTier = 'monthly';
    tierMonthly.classList.add('selected');
    tierAnnual.classList.remove('selected');
    updatePricingMailto();
  });

  tierAnnual.addEventListener('click', () => {
    selectedPricingTier = 'annual';
    tierAnnual.classList.add('selected');
    tierMonthly.classList.remove('selected');
    updatePricingMailto();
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

// License Key Redemption in Pricing Modal
if (btnRedeemKey) {
  btnRedeemKey.addEventListener('click', async () => {
    const key = (licenseKeyInput.value || '').trim();
    if (!key) {
      licenseErrorBox.textContent = 'Please enter an activation code';
      licenseErrorBox.style.display = 'block';
      return;
    }

    btnRedeemKey.disabled = true;
    licenseErrorBox.style.display = 'none';

    try {
      const res = await fetch('/api/license/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyCode: key })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid license key');

      showToast('🎉 Pro access successfully activated!');
      pricingModal.classList.remove('active');
      checkAuth();
    } catch (err) {
      licenseErrorBox.textContent = err.message || 'Error redeeming license key';
      licenseErrorBox.style.display = 'block';
    } finally {
      btnRedeemKey.disabled = false;
    }
  });
}

// Account Modal Open/Close & Redemption
if (btnManageAccount) {
  btnManageAccount.addEventListener('click', () => {
    if (!currentUser) return;
    accountModalEmail.textContent = currentUser.email;
    accountModalPlan.textContent = currentUser.isProActive ? 'PRO (Active)' : 'FREE Starter';
    accountModalRoomsUsed.textContent = currentUser.lifetimeRoomsUsed || 0;
    accountModal.classList.add('active');
  });
}

if (btnCloseAccountModal) {
  btnCloseAccountModal.addEventListener('click', () => {
    accountModal.classList.remove('active');
  });
}

if (btnAccountUpgrade) {
  btnAccountUpgrade.addEventListener('click', () => {
    accountModal.classList.remove('active');
    pricingModal.classList.add('active');
    updatePricingDisplay();
  });
}

if (btnAccountRedeemKey) {
  btnAccountRedeemKey.addEventListener('click', async () => {
    const key = (accountLicenseKeyInput.value || '').trim();
    if (!key) {
      accountLicenseErrorBox.textContent = 'Please enter an activation code';
      accountLicenseErrorBox.style.display = 'block';
      return;
    }

    btnAccountRedeemKey.disabled = true;
    accountLicenseErrorBox.style.display = 'none';

    try {
      const res = await fetch('/api/license/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyCode: key })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid license key');

      showToast('🎉 Pro access successfully activated!');
      accountModal.classList.remove('active');
      checkAuth();
    } catch (err) {
      accountLicenseErrorBox.textContent = err.message || 'Error redeeming license key';
      accountLicenseErrorBox.style.display = 'block';
    } finally {
      btnAccountRedeemKey.disabled = false;
    }
  });
}

// Open Pricing Modal Button
if (btnManagePricing) {
  btnManagePricing.addEventListener('click', () => {
    pricingModal.classList.add('active');
    updatePricingDisplay();
  });
}

if (btnClosePricingModal) {
  btnClosePricingModal.addEventListener('click', () => {
    pricingModal.classList.remove('active');
  });
}

// Close modals on backdrop click
[pricingModal, accountModal].forEach(modal => {
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  }
});

function escapeHtml(str) {
  return (str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

// Initial calls & live poll
checkAuth();
fetchRoomState();
startPolling(4000);
