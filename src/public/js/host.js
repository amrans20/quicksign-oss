// QuickSign Host Controller & Auth UI Integration
const dropzone = document.getElementById('dropzone');
const pdfInput = document.getElementById('pdfInput');
const filePreview = document.getElementById('filePreview');
const previewFilename = document.getElementById('previewFilename');
const previewDetails = document.getElementById('previewDetails');
const btnChangeFile = document.getElementById('btnChangeFile');
const settingsGroup = document.getElementById('settingsGroup');
const targetPageGroup = document.getElementById('targetPageGroup');
const targetPageInput = document.getElementById('targetPage');
const pageHintText = document.getElementById('pageHintText');
const docTitleInput = document.getElementById('docTitle');
const btnSubmit = document.getElementById('btnSubmit');
const btnSubmitText = document.getElementById('btnSubmitText');
const btnSubmitArrow = document.getElementById('btnSubmitArrow');
const uploadForm = document.getElementById('uploadForm');
const toast = document.getElementById('toast');
const uploadProgressContainer = document.getElementById('uploadProgressContainer');
const progressStatusText = document.getElementById('progressStatusText');
const progressPercentage = document.getElementById('progressPercentage');
const progressBarFill = document.getElementById('progressBarFill');
const uploadErrorBox = document.getElementById('uploadErrorBox');

// Nav & Auth Elements
const navGuest = document.getElementById('navGuest');
const navUser = document.getElementById('navUser');
const navUserEmail = document.getElementById('navUserEmail');
const navPlanPill = document.getElementById('navPlanPill');
const btnOpenLogin = document.getElementById('btnOpenLogin');
const btnOpenRegister = document.getElementById('btnOpenRegister');
const btnOpenAccount = document.getElementById('btnOpenAccount');
const btnLogout = document.getElementById('btnLogout');
const quotaBanner = document.getElementById('quotaBanner');
const quotaBannerText = document.getElementById('quotaBannerText');
const btnBannerUpgrade = document.getElementById('btnBannerUpgrade');
const btnHeaderPricing = document.getElementById('btnHeaderPricing');

// Auth Modal
const authModal = document.getElementById('authModal');
const btnCloseAuthModal = document.getElementById('btnCloseAuthModal');
const authModalMainView = document.getElementById('authModalMainView');
const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const authForm = document.getElementById('authForm');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const passwordHint = document.getElementById('passwordHint');
const btnOpenForgot = document.getElementById('btnOpenForgot');
const otpGroup = document.getElementById('otpGroup');
const authOtpCode = document.getElementById('authOtpCode');
const authErrorBox = document.getElementById('authErrorBox');
const btnAuthSubmit = document.getElementById('btnAuthSubmit');
const btnAuthSubmitText = document.getElementById('btnAuthSubmitText');
const btnGoogleAuth = document.getElementById('btnGoogleAuth');

// Forgot Password Wizard Elements
const forgotStep1 = document.getElementById('forgotStep1');
const forgotFormStep1 = document.getElementById('forgotFormStep1');
const forgotEmail = document.getElementById('forgotEmail');
const forgotErrorBox1 = document.getElementById('forgotErrorBox1');
const btnSendForgotOtp = document.getElementById('btnSendForgotOtp');
const btnSendForgotOtpText = document.getElementById('btnSendForgotOtpText');
const btnBackToLoginFromStep1 = document.getElementById('btnBackToLoginFromStep1');

const forgotStep2 = document.getElementById('forgotStep2');
const forgotFormStep2 = document.getElementById('forgotFormStep2');
const forgotTargetEmailDisplay = document.getElementById('forgotTargetEmailDisplay');
const btnChangeForgotEmail = document.getElementById('btnChangeForgotEmail');
const forgotOtpCode = document.getElementById('forgotOtpCode');
const forgotResendCountdown = document.getElementById('forgotResendCountdown');
const forgotCountdownSec = document.getElementById('forgotCountdownSec');
const btnResendForgotOtp = document.getElementById('btnResendForgotOtp');
const forgotErrorBox2 = document.getElementById('forgotErrorBox2');
const btnVerifyForgotOtp = document.getElementById('btnVerifyForgotOtp');
const btnVerifyForgotOtpText = document.getElementById('btnVerifyForgotOtpText');
const btnBackToStep1 = document.getElementById('btnBackToStep1');

const forgotStep3 = document.getElementById('forgotStep3');
const forgotFormStep3 = document.getElementById('forgotFormStep3');
const forgotNewPassword = document.getElementById('forgotNewPassword');
const forgotConfirmPassword = document.getElementById('forgotConfirmPassword');
const btnToggleNewPassword = document.getElementById('btnToggleNewPassword');
const btnToggleConfirmPassword = document.getElementById('btnToggleConfirmPassword');
const forgotPasswordMatchText = document.getElementById('forgotPasswordMatchText');
const forgotErrorBox3 = document.getElementById('forgotErrorBox3');
const btnSubmitNewPassword = document.getElementById('btnSubmitNewPassword');
const btnSubmitNewPasswordText = document.getElementById('btnSubmitNewPasswordText');
const btnCancelForgot = document.getElementById('btnCancelForgot');

// Account Modal
const accountModal = document.getElementById('accountModal');
const btnCloseAccountModal = document.getElementById('btnCloseAccountModal');
const accountModalEmail = document.getElementById('accountModalEmail');
const accountModalPlan = document.getElementById('accountModalPlan');
const accountModalRoomsUsed = document.getElementById('accountModalRoomsUsed');
const btnAccountUpgrade = document.getElementById('btnAccountUpgrade');
const accountLicenseKeyInput = document.getElementById('accountLicenseKeyInput');
const btnAccountRedeemKey = document.getElementById('btnAccountRedeemKey');
const accountLicenseErrorBox = document.getElementById('accountLicenseErrorBox');
const chkOtpEnabled = document.getElementById('chkOtpEnabled');

// Pricing Modal (Dual Currency USD / IDR)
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

let currentCurrency = 'usd';
let selectedPricingTier = 'annual';

// Free Room Email OTP Modal Elements
const roomOtpModal = document.getElementById('roomOtpModal');
const btnCloseRoomOtpModal = document.getElementById('btnCloseRoomOtpModal');
const roomOtpTargetEmail = document.getElementById('roomOtpTargetEmail');
const roomOtpForm = document.getElementById('roomOtpForm');
const roomOtpInput = document.getElementById('roomOtpInput');
const roomOtpErrorBox = document.getElementById('roomOtpErrorBox');
const btnResendRoomOtp = document.getElementById('btnResendRoomOtp');
const btnConfirmRoomOtp = document.getElementById('btnConfirmRoomOtp');

// My Rooms Dashboard
const myRoomsCard = document.getElementById('myRoomsCard');
const myRoomsList = document.getElementById('myRoomsList');
const btnRefreshRooms = document.getElementById('btnRefreshRooms');
const roomsSearchInput = document.getElementById('roomsSearchInput');

// Sequential Signing Roster Elements
const sequentialGroup = document.getElementById('sequentialGroup');
const chkSequential = document.getElementById('chkSequential');
const signerRosterContainer = document.getElementById('signerRosterContainer');
const signerRowsList = document.getElementById('signerRowsList');
const btnAddSignerRow = document.getElementById('btnAddSignerRow');
const signerCountBadge = document.getElementById('signerCountBadge');
const signerLimitHint = document.getElementById('signerLimitHint');

let signerRows = [
  { name: '', email: '', targetPage: '' },
  { name: '', email: '', targetPage: '' },
  { name: '', email: '', targetPage: '' }
];

let currentUser = null;
let currentAuthMode = 'login'; // 'login' or 'register'
let selectedFile = null;
let detectedTotalPages = 1;
let isSubmitting = false;

console.log('[QuickSign Host] Controller initialized.');

function showToast(message, duration = 3500) {
  if (!toast) return;
  toast.textContent = message;
  toast.style.display = 'block';
  setTimeout(() => {
    toast.style.display = 'none';
  }, duration);
}

function showError(message) {
  console.error('[QuickSign Host Error]', message);
  if (uploadErrorBox) {
    uploadErrorBox.textContent = `❌ ${message}`;
    uploadErrorBox.style.display = 'block';
  }
  showToast(message, 4500);
}

function clearError() {
  if (uploadErrorBox) {
    uploadErrorBox.textContent = '';
    uploadErrorBox.style.display = 'none';
  }
}

// ==========================================
// Authentication & Session Management
// ==========================================

async function checkSession() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    currentUser = data.user;
    updateUserNav();
    if (currentUser) {
      loadMyRooms();
    }
  } catch (err) {
    console.warn('[QuickSign] Session check error:', err);
  }
}

function updateUserNav() {
  if (currentUser) {
    navGuest.style.display = 'none';
    navUser.style.display = 'flex';
    navUserEmail.textContent = currentUser.email;

    if (currentUser.isProActive) {
      navPlanPill.textContent = 'PRO';
      navPlanPill.className = 'plan-pill pro';
      quotaBanner.style.display = 'flex';
      quotaBanner.className = 'quota-banner pro';
      const daysLeft = Math.max(0, Math.ceil((new Date(currentUser.expiresAt) - new Date()) / (24 * 60 * 60 * 1000)));
      quotaBannerText.textContent = `👑 Pro Plan Active — Unlimited Documents (${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining)`;
      btnBannerUpgrade.style.display = 'none';
      if (btnHeaderPricing) btnHeaderPricing.style.display = 'none';
    } else {
      navPlanPill.textContent = 'FREE';
      navPlanPill.className = 'plan-pill free';
      quotaBanner.style.display = 'flex';
      if (currentUser.lifetimeRoomsUsed >= 1) {
        quotaBanner.className = 'quota-banner warning';
        quotaBannerText.textContent = `🔒 1 Free Lifetime Room Used. Upgrade to create unlimited rooms.`;
        btnBannerUpgrade.style.display = 'inline-flex';
      } else {
        quotaBanner.className = 'quota-banner';
        quotaBannerText.textContent = `✨ 1 Free Lifetime Starter Room Available`;
        btnBannerUpgrade.style.display = 'none';
      }
      if (btnHeaderPricing) btnHeaderPricing.style.display = 'inline-flex';
    }
  } else {
    navGuest.style.display = 'flex';
    navUser.style.display = 'none';
    quotaBanner.style.display = 'none';
    myRoomsCard.style.display = 'none';
    if (btnHeaderPricing) btnHeaderPricing.style.display = 'inline-flex';
  }
}

let forgotState = 'main'; // 'main', 'step1', 'step2', 'step3'
let forgotCooldownTimer = null;
let forgotCooldownRemaining = 0;
let activeForgotEmail = '';

function setAuthModalState(state) {
  forgotState = state;
  if (authErrorBox) authErrorBox.style.display = 'none';
  if (forgotErrorBox1) forgotErrorBox1.style.display = 'none';
  if (forgotErrorBox2) forgotErrorBox2.style.display = 'none';
  if (forgotErrorBox3) forgotErrorBox3.style.display = 'none';

  if (authModalMainView) authModalMainView.style.display = state === 'main' ? 'block' : 'none';
  if (forgotStep1) forgotStep1.style.display = state === 'step1' ? 'block' : 'none';
  if (forgotStep2) forgotStep2.style.display = state === 'step2' ? 'block' : 'none';
  if (forgotStep3) forgotStep3.style.display = state === 'step3' ? 'block' : 'none';

  if (state === 'step1') {
    if (forgotEmail) {
      if (authEmail && authEmail.value.trim()) {
        forgotEmail.value = authEmail.value.trim();
      }
      setTimeout(() => forgotEmail.focus(), 50);
    }
  } else if (state === 'step2') {
    if (forgotOtpCode) {
      forgotOtpCode.value = '';
      setTimeout(() => forgotOtpCode.focus(), 50);
    }
  } else if (state === 'step3') {
    if (forgotNewPassword) {
      forgotNewPassword.value = '';
      if (forgotConfirmPassword) forgotConfirmPassword.value = '';
      if (forgotPasswordMatchText) forgotPasswordMatchText.style.display = 'none';
      setTimeout(() => forgotNewPassword.focus(), 50);
    }
  } else if (state === 'main') {
    if (authEmail) setTimeout(() => authEmail.focus(), 50);
  }
}

function startForgotCooldownTimer(seconds = 60) {
  clearInterval(forgotCooldownTimer);
  forgotCooldownRemaining = seconds;
  if (forgotResendCountdown) forgotResendCountdown.style.display = 'inline';
  if (btnResendForgotOtp) btnResendForgotOtp.style.display = 'none';
  if (forgotCountdownSec) forgotCountdownSec.textContent = forgotCooldownRemaining;

  forgotCooldownTimer = setInterval(() => {
    forgotCooldownRemaining--;
    if (forgotCooldownRemaining <= 0) {
      clearInterval(forgotCooldownTimer);
      if (forgotResendCountdown) forgotResendCountdown.style.display = 'none';
      if (btnResendForgotOtp) btnResendForgotOtp.style.display = 'inline';
    } else {
      if (forgotCountdownSec) forgotCountdownSec.textContent = forgotCooldownRemaining;
    }
  }, 1000);
}

function updatePasswordMatchFeedback() {
  if (!forgotNewPassword || !forgotConfirmPassword || !forgotPasswordMatchText) return;
  const p1 = forgotNewPassword.value;
  const p2 = forgotConfirmPassword.value;

  if (!p2) {
    forgotPasswordMatchText.style.display = 'none';
    return;
  }

  if (p1 === p2 && p1.length >= 6) {
    forgotPasswordMatchText.textContent = '✓ Passwords match';
    forgotPasswordMatchText.className = 'password-match-hint match';
    forgotPasswordMatchText.style.display = 'block';
  } else if (p1 !== p2) {
    forgotPasswordMatchText.textContent = '✗ Passwords do not match';
    forgotPasswordMatchText.className = 'password-match-hint mismatch';
    forgotPasswordMatchText.style.display = 'block';
  } else {
    forgotPasswordMatchText.style.display = 'none';
  }
}

function openAuthModal(mode = 'login') {
  currentAuthMode = mode;
  setAuthModalState('main');
  authErrorBox.style.display = 'none';
  otpGroup.style.display = 'none';
  authOtpCode.value = '';

  if (mode === 'login') {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    btnAuthSubmitText.textContent = 'Sign In';
    passwordHint.style.display = 'none';
  } else {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    btnAuthSubmitText.textContent = 'Create Free Account';
    passwordHint.style.display = 'block';
  }

  authModal.classList.add('active');
}

function closeAuthModal() {
  authModal.classList.remove('active');
  clearInterval(forgotCooldownTimer);
}

function openAccountModal() {
  if (!currentUser) return;
  accountModalEmail.textContent = currentUser.email;
  accountModalRoomsUsed.textContent = `${currentUser.lifetimeRoomsUsed} room(s)`;
  
  if (currentUser.isProActive) {
    const daysLeft = Math.max(0, Math.ceil((new Date(currentUser.expiresAt) - new Date()) / (24 * 60 * 60 * 1000)));
    accountModalPlan.textContent = `👑 Pro Plan (${daysLeft} days left)`;
    accountModalPlan.style.color = 'var(--success)';
  } else {
    accountModalPlan.textContent = '🆓 Free Tier';
    accountModalPlan.style.color = 'var(--text-secondary)';
  }

  chkOtpEnabled.checked = Boolean(currentUser.otpEnabled);
  if (accountLicenseErrorBox) accountLicenseErrorBox.style.display = 'none';
  if (accountLicenseKeyInput) accountLicenseKeyInput.value = '';
  accountModal.classList.add('active');
}

function closeAccountModal() {
  accountModal.classList.remove('active');
}

function openPricingModal() {
  pricingModal.classList.add('active');
  updatePricingDisplay();
}

function closePricingModal() {
  pricingModal.classList.remove('active');
}

// ==========================================
// Pricing Modal & Currency Switching Logic
// ==========================================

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
  updatePricingMailtoLink();
}

function updatePricingMailtoLink() {
  if (!btnBuyProMailto) return;
  const emailToUse = currentUser ? currentUser.email : '';
  const planName = selectedPricingTier === 'annual'
    ? (currentCurrency === 'usd' ? 'Annual Pro ($20/year - Discounted from $25)' : 'Annual Pro (Rp 250.000/tahun - Diskon dari Rp 356.000)')
    : (currentCurrency === 'usd' ? 'Monthly Pass ($5/30 Days)' : 'Monthly Pass (Rp 75.000/30 Hari)');

  const subject = encodeURIComponent('[QuickSignPDF Pro] License Key Order');
  const body = encodeURIComponent(
    `Hi Amran,\n\nI would like to order QuickSignPDF Pro:\n- Selected Plan: ${planName}\n- Currency: ${currentCurrency.toUpperCase()}\n- My Account Email: ${emailToUse || '(Please specify email)'}\n- Preferred Payment: PayPal / Bank Transfer\n\nPlease reply with payment/transfer details so I can receive my activation key.\n\nThank you!`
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
    updatePricingMailtoLink();
  });

  tierAnnual.addEventListener('click', () => {
    selectedPricingTier = 'annual';
    tierAnnual.classList.add('selected');
    tierMonthly.classList.remove('selected');
    updatePricingMailtoLink();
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

// Modal Event Listeners
btnOpenLogin.addEventListener('click', () => openAuthModal('login'));
btnOpenRegister.addEventListener('click', () => openAuthModal('register'));
btnCloseAuthModal.addEventListener('click', closeAuthModal);
btnOpenAccount.addEventListener('click', openAccountModal);
btnCloseAccountModal.addEventListener('click', closeAccountModal);
btnBannerUpgrade.addEventListener('click', openPricingModal);
if (btnHeaderPricing) btnHeaderPricing.addEventListener('click', openPricingModal);
if (btnClosePricingModal) btnClosePricingModal.addEventListener('click', closePricingModal);

if (btnAccountUpgrade) {
  btnAccountUpgrade.addEventListener('click', () => {
    closeAccountModal();
    openPricingModal();
  });
}

tabLogin.addEventListener('click', () => openAuthModal('login'));
tabRegister.addEventListener('click', () => openAuthModal('register'));

btnLogout.addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  currentUser = null;
  updateUserNav();
  showToast('Logged out successfully');
});

// Auth Form Submit (Login / Register)
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authErrorBox.style.display = 'none';

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const otpCode = authOtpCode.value.trim();

  btnAuthSubmit.disabled = true;
  btnAuthSubmitText.textContent = 'Processing...';

  try {
    const endpoint = currentAuthMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, otpCode: otpCode || undefined })
    });

    const data = await res.json();

    if (res.ok && data.requiresOtp) {
      // 2FA code required
      otpGroup.style.display = 'block';
      authErrorBox.textContent = 'Please enter the 6-digit code sent to your email.';
      authErrorBox.style.display = 'block';
      authErrorBox.style.background = '#eff6ff';
      authErrorBox.style.borderColor = '#bfdbfe';
      authErrorBox.style.color = '#1d4ed8';
      btnAuthSubmit.disabled = false;
      btnAuthSubmitText.textContent = 'Verify Code & Sign In';
      return;
    }

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Authentication failed');
    }

    currentUser = data.user;
    updateUserNav();
    closeAuthModal();
    loadMyRooms();
    showToast(currentAuthMode === 'login' ? 'Signed in successfully!' : 'Account created successfully!');
  } catch (err) {
    authErrorBox.textContent = err.message;
    authErrorBox.style.display = 'block';
    authErrorBox.style.background = '#fef2f2';
    authErrorBox.style.borderColor = '#fecaca';
    authErrorBox.style.color = '#b91c1c';
  } finally {
    btnAuthSubmit.disabled = false;
    btnAuthSubmitText.textContent = currentAuthMode === 'login' ? 'Sign In' : 'Create Free Account';
  }
});

// ==========================================
// In-Modal Password Recovery Event Handlers
// ==========================================

if (btnOpenForgot) {
  btnOpenForgot.addEventListener('click', () => {
    setAuthModalState('step1');
  });
}

if (btnBackToLoginFromStep1) {
  btnBackToLoginFromStep1.addEventListener('click', () => {
    setAuthModalState('main');
  });
}

if (btnChangeForgotEmail) {
  btnChangeForgotEmail.addEventListener('click', () => {
    setAuthModalState('step1');
  });
}

if (btnBackToStep1) {
  btnBackToStep1.addEventListener('click', () => {
    setAuthModalState('step1');
  });
}

if (btnCancelForgot) {
  btnCancelForgot.addEventListener('click', () => {
    setAuthModalState('main');
  });
}

// Step 1: Send Reset OTP Code
if (forgotFormStep1) {
  forgotFormStep1.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (forgotErrorBox1) forgotErrorBox1.style.display = 'none';
    const email = forgotEmail ? forgotEmail.value.trim() : '';
    if (!email) return;

    activeForgotEmail = email;
    if (btnSendForgotOtp) btnSendForgotOtp.disabled = true;
    if (btnSendForgotOtpText) btnSendForgotOtpText.textContent = 'Sending Code...';

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code');
      }

      if (forgotTargetEmailDisplay) forgotTargetEmailDisplay.textContent = email;
      startForgotCooldownTimer(60);
      setAuthModalState('step2');
    } catch (err) {
      if (forgotErrorBox1) {
        forgotErrorBox1.textContent = err.message;
        forgotErrorBox1.style.display = 'block';
      }
    } finally {
      if (btnSendForgotOtp) btnSendForgotOtp.disabled = false;
      if (btnSendForgotOtpText) btnSendForgotOtpText.textContent = 'Send Verification Code';
    }
  });
}

// Resend OTP Code in Step 2
if (btnResendForgotOtp) {
  btnResendForgotOtp.addEventListener('click', async () => {
    if (!activeForgotEmail) return;
    if (forgotErrorBox2) forgotErrorBox2.style.display = 'none';
    btnResendForgotOtp.disabled = true;

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: activeForgotEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resend code');
      startForgotCooldownTimer(60);
      showToast('A new 6-digit code has been sent to your email.');
    } catch (err) {
      if (forgotErrorBox2) {
        forgotErrorBox2.textContent = err.message;
        forgotErrorBox2.style.display = 'block';
      }
    } finally {
      btnResendForgotOtp.disabled = false;
    }
  });
}

// Step 2: Verify 6-Digit Code
if (forgotFormStep2) {
  forgotFormStep2.addEventListener('submit', (e) => {
    e.preventDefault();
    if (forgotErrorBox2) forgotErrorBox2.style.display = 'none';
    const code = forgotOtpCode ? forgotOtpCode.value.trim() : '';
    if (code.length !== 6) {
      if (forgotErrorBox2) {
        forgotErrorBox2.textContent = 'Please enter the complete 6-digit verification code.';
        forgotErrorBox2.style.display = 'block';
      }
      return;
    }
    setAuthModalState('step3');
  });
}

// Password Eye Toggles
if (btnToggleNewPassword && forgotNewPassword) {
  btnToggleNewPassword.addEventListener('click', () => {
    const isPass = forgotNewPassword.type === 'password';
    forgotNewPassword.type = isPass ? 'text' : 'password';
    btnToggleNewPassword.textContent = isPass ? '🙈' : '👁️';
  });
}

if (btnToggleConfirmPassword && forgotConfirmPassword) {
  btnToggleConfirmPassword.addEventListener('click', () => {
    const isPass = forgotConfirmPassword.type === 'password';
    forgotConfirmPassword.type = isPass ? 'text' : 'password';
    btnToggleConfirmPassword.textContent = isPass ? '🙈' : '👁️';
  });
}

// Real-time Match Validation
if (forgotNewPassword) {
  forgotNewPassword.addEventListener('input', updatePasswordMatchFeedback);
}
if (forgotConfirmPassword) {
  forgotConfirmPassword.addEventListener('input', updatePasswordMatchFeedback);
}

// Step 3: Submit New Password & Smart Auto-Login
if (forgotFormStep3) {
  forgotFormStep3.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (forgotErrorBox3) forgotErrorBox3.style.display = 'none';
    const newPassword = forgotNewPassword ? forgotNewPassword.value : '';
    const confirmPassword = forgotConfirmPassword ? forgotConfirmPassword.value : '';
    const otpCode = forgotOtpCode ? forgotOtpCode.value.trim() : '';

    if (newPassword.length < 6) {
      if (forgotErrorBox3) {
        forgotErrorBox3.textContent = 'Password must be at least 6 characters long.';
        forgotErrorBox3.style.display = 'block';
      }
      return;
    }

    if (newPassword !== confirmPassword) {
      if (forgotErrorBox3) {
        forgotErrorBox3.textContent = 'Passwords do not match. Please verify.';
        forgotErrorBox3.style.display = 'block';
      }
      return;
    }

    if (btnSubmitNewPassword) btnSubmitNewPassword.disabled = true;
    if (btnSubmitNewPasswordText) btnSubmitNewPasswordText.textContent = 'Resetting Password...';

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: activeForgotEmail,
          otpCode,
          newPassword
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      // Auto-login success!
      currentUser = data.user;
      updateUserNav();
      closeAuthModal();
      loadMyRooms();
      showToast('✓ Password reset successfully! Welcome back.');
      setAuthModalState('main');
    } catch (err) {
      if (forgotErrorBox3) {
        forgotErrorBox3.textContent = err.message;
        forgotErrorBox3.style.display = 'block';
      }
    } finally {
      if (btnSubmitNewPassword) btnSubmitNewPassword.disabled = false;
      if (btnSubmitNewPasswordText) btnSubmitNewPasswordText.textContent = 'Reset Password & Sign In';
    }
  });
}

// 1-Click Google Sign-In Simulation / Integration
btnGoogleAuth.addEventListener('click', async () => {
  const promptEmail = prompt('Enter your Google Account email for instant sign-in:');
  if (!promptEmail) return;

  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: promptEmail })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Google sign-in failed');

    currentUser = data.user;
    updateUserNav();
    closeAuthModal();
    loadMyRooms();
    showToast('Signed in with Google!');
  } catch (err) {
    alert(err.message);
  }
});

// Redeem License Key in Pricing Modal
if (btnRedeemKey) {
  btnRedeemKey.addEventListener('click', async () => {
    const keyCode = (licenseKeyInput.value || '').trim();
    if (!keyCode) {
      licenseErrorBox.textContent = 'Please enter an activation code';
      licenseErrorBox.style.display = 'block';
      return;
    }

    btnRedeemKey.disabled = true;
    btnRedeemKey.textContent = '...';
    licenseErrorBox.style.display = 'none';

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
      updateUserNav();
      closePricingModal();
      showToast(`🎉 ${data.message}`);
    } catch (err) {
      licenseErrorBox.textContent = err.message;
      licenseErrorBox.style.display = 'block';
    } finally {
      btnRedeemKey.disabled = false;
      btnRedeemKey.textContent = 'Redeem';
    }
  });
}

// Redeem License Key in Account Modal
if (btnAccountRedeemKey) {
  btnAccountRedeemKey.addEventListener('click', async () => {
    const keyCode = (accountLicenseKeyInput.value || '').trim();
    if (!keyCode) {
      accountLicenseErrorBox.textContent = 'Please enter an activation code';
      accountLicenseErrorBox.style.display = 'block';
      return;
    }

    btnAccountRedeemKey.disabled = true;
    btnAccountRedeemKey.textContent = '...';
    accountLicenseErrorBox.style.display = 'none';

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
      updateUserNav();
      closeAccountModal();
      showToast(`🎉 ${data.message}`);
    } catch (err) {
      accountLicenseErrorBox.textContent = err.message;
      accountLicenseErrorBox.style.display = 'block';
    } finally {
      btnAccountRedeemKey.disabled = false;
      btnAccountRedeemKey.textContent = 'Redeem';
    }
  });
}

// Toggle OTP Setting
chkOtpEnabled.addEventListener('change', async () => {
  try {
    const res = await fetch('/api/auth/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otpEnabled: chkOtpEnabled.checked })
    });
    const data = await res.json();
    if (res.ok && data.user) {
      currentUser = data.user;
      showToast(currentUser.otpEnabled ? '🛡️ OTP Login Security ENABLED' : 'OTP Login Security Disabled');
    }
  } catch (e) {
    console.error('Failed to update OTP setting', e);
  }
});

// Close modals on backdrop click
[authModal, accountModal, pricingModal, roomOtpModal].forEach(modal => {
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  }
});

// ==========================================
// My Document Rooms Dashboard & Deletion (v1.1.1)
// ==========================================

function formatRoomDate(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = d.getDate();
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `Created ${day} ${month} ${year}, ${hours}:${minutes}`;
  } catch (e) {
    return '';
  }
}

function applyRoomsFilter(query) {
  const q = (query || '').toLowerCase().trim();
  const items = myRoomsList.querySelectorAll('.room-card-item');
  let visibleCount = 0;

  items.forEach(item => {
    const title = (item.getAttribute('data-title') || '').toLowerCase();
    if (!q || title.includes(q)) {
      item.style.display = 'flex';
      visibleCount++;
    } else {
      item.style.display = 'none';
    }
  });

  const existingNoMatch = document.getElementById('noRoomsMatchMessage');
  if (visibleCount === 0 && items.length > 0) {
    if (!existingNoMatch) {
      const msg = document.createElement('div');
      msg.id = 'noRoomsMatchMessage';
      msg.style.textAlign = 'center';
      msg.style.padding = '2rem 1rem';
      msg.style.color = 'var(--text-secondary)';
      msg.innerHTML = `<div>🔍 No document rooms matching "<strong>${escapeHtml(q)}</strong>"</div>`;
      myRoomsList.appendChild(msg);
    } else {
      existingNoMatch.style.display = 'block';
      existingNoMatch.innerHTML = `<div>🔍 No document rooms matching "<strong>${escapeHtml(q)}</strong>"</div>`;
    }
  } else if (existingNoMatch) {
    existingNoMatch.style.display = 'none';
  }
}

if (roomsSearchInput) {
  roomsSearchInput.addEventListener('input', (e) => {
    applyRoomsFilter(e.target.value);
  });
}

window.toggleMoreOptionsDropdown = function(button) {
  const wrapper = button.closest('.more-options-wrapper');
  const card = button.closest('.room-card-item');
  const menu = wrapper ? wrapper.querySelector('.more-dropdown-menu') : null;
  if (!menu) return;

  const isCurrentlyOpen = menu.classList.contains('show');
  
  // Close all other dropdowns & reset card z-index elevations
  document.querySelectorAll('.more-dropdown-menu').forEach(m => m.classList.remove('show'));
  document.querySelectorAll('.room-card-item').forEach(c => c.classList.remove('dropdown-active'));
  
  if (!isCurrentlyOpen) {
    menu.classList.add('show');
    if (card) card.classList.add('dropdown-active');
  }
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('.more-options-wrapper')) {
    document.querySelectorAll('.more-dropdown-menu').forEach(m => m.classList.remove('show'));
    document.querySelectorAll('.room-card-item').forEach(c => c.classList.remove('dropdown-active'));
  }
});

async function loadMyRooms() {
  if (!currentUser) return;
  myRoomsCard.style.display = 'block';

  try {
    const res = await fetch('/api/rooms/my-rooms');
    const data = await res.json();

    if (!res.ok || !data.success || data.rooms.length === 0) {
      myRoomsList.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-secondary);">
          <div style="font-size: 2rem; margin-bottom: 0.5rem;">📄</div>
          <div style="font-weight: 700; font-size: 1rem; color: var(--text-primary);">No signing rooms created yet</div>
          <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">Drop a multi-page PDF above to invite signers.</div>
        </div>
      `;
      return;
    }

    myRoomsList.innerHTML = data.rooms.map(room => {
      const pageInfo = room.targetPage
        ? `Page ${room.targetPage} of ${room.totalPages}`
        : (room.totalPages === 1 ? '1 page' : `${room.totalPages} pages`);
      
      const createdDateText = formatRoomDate(room.createdAt);

      let statusBadgeHtml = '';
      let progressBarHtml = '';

      if (room.isFinalized) {
        statusBadgeHtml = `
          <span class="status-badge-pill badge-completed-blue">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            <span>${room.signatureCount} / ${room.signatureCount || 1} signatures</span>
          </span>
        `;
        progressBarHtml = `
          <div class="room-progress-row">
            <span class="progress-state-text text-completed">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="9 12 11 14 15 10"></polyline>
              </svg>
              <span>Completed</span>
            </span>
            <div class="progress-track-bar">
              <div class="progress-fill-bar fill-green" style="width: 100%;"></div>
            </div>
            <span class="progress-percent-val percent-green">100%</span>
          </div>
        `;
      } else if (room.isSequential) {
        const total = room.totalSigners || 1;
        const signed = room.signedSignersCount || 0;
        const pct = Math.min(100, Math.round((signed / total) * 100));
        statusBadgeHtml = `
          <span class="status-badge-pill badge-draft-amber">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span>Sequential (${signed} / ${total} signed)</span>
          </span>
        `;
        progressBarHtml = `
          <div class="room-progress-row">
            <span class="progress-state-text text-in-progress">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>In Progress</span>
            </span>
            <div class="progress-track-bar">
              <div class="progress-fill-bar fill-blue" style="width: ${pct}%;"></div>
            </div>
            <span class="progress-percent-val percent-gray">${pct}%</span>
          </div>
        `;
      } else {
        // Parallel non-sequential: Clean badge only, no progress bar
        if (room.signatureCount > 0) {
          statusBadgeHtml = `
            <span class="status-badge-pill badge-parallel-blue">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
              <span>${room.signatureCount} Signature(s) Recorded</span>
            </span>
          `;
        } else {
          statusBadgeHtml = `
            <span class="status-badge-pill badge-draft-amber">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>Draft (0 signed)</span>
            </span>
          `;
        }
      }

      const downloadItemHtml = room.isFinalized
        ? `<a href="${room.downloadUrl}" class="dropdown-menu-item" download><span>📥 Download PDF</span></a>`
        : '';

      return `
        <div class="room-card-item" id="card-${room.id}" data-title="${escapeHtml(room.title)} ${escapeHtml(room.originalFilename || '')}">
          <div class="room-left-layout">
            <div class="pdf-doc-badge">
              <div class="pdf-icon-graphic">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                </svg>
              </div>
              <span class="pdf-label-tag">PDF</span>
            </div>

            <div class="room-content-stack">
              <h3 class="room-item-title">${escapeHtml(room.title)}</h3>
              
              <div class="room-meta-strip">
                <span class="meta-pages-info">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>${pageInfo}</span>
                </span>

                <span class="meta-bullet">•</span>
                ${statusBadgeHtml}
                ${createdDateText ? `<span class="meta-bullet">•</span><span class="meta-date-info">${createdDateText}</span>` : ''}
              </div>

              ${progressBarHtml}
            </div>
          </div>

          <div class="room-actions-cluster">
            <button type="button" class="btn-copy-link-soft" onclick="copySignerLink('${room.shareUrl}', this)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
              </svg>
              <span>Copy Link</span>
            </button>

            <a href="${room.manageUrl}" class="btn-manage-primary">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
              <span>Manage</span>
            </a>

            <div class="more-options-wrapper">
              <button type="button" class="btn-more-options" onclick="toggleMoreOptionsDropdown(this)" title="More options">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="5" cy="12" r="2"></circle>
                  <circle cx="12" cy="12" r="2"></circle>
                  <circle cx="19" cy="12" r="2"></circle>
                </svg>
              </button>
              <div class="more-dropdown-menu">
                ${downloadItemHtml}
                <button type="button" class="dropdown-menu-item" onclick="copySignerLink('${room.id}', this)">
                  <span>📋 Copy Room ID</span>
                </button>
                <button type="button" class="dropdown-menu-item danger" onclick="confirmDeleteRoom('${room.id}', '${escapeHtml(room.title)}')">
                  <span>🗑️ Delete Room</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (roomsSearchInput && roomsSearchInput.value.trim()) {
      applyRoomsFilter(roomsSearchInput.value.trim());
    }
  } catch (err) {
    console.error('Failed to load my rooms', err);
    myRoomsList.innerHTML = '<p style="color: var(--danger); text-align: center; padding: 1.5rem 0;">Failed to load rooms.</p>';
  }
}

window.copySignerLink = function(url, btnElement) {
  navigator.clipboard.writeText(url).then(() => {
    const origText = btnElement.innerHTML;
    btnElement.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="3">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span style="color: #10b981; font-weight: 700;">Copied!</span>
    `;
    btnElement.style.borderColor = '#a7f3d0';
    btnElement.style.background = '#ecfdf5';
    setTimeout(() => {
      btnElement.innerHTML = origText;
      btnElement.style.borderColor = '';
      btnElement.style.background = '';
    }, 2000);
  });
};

window.confirmDeleteRoom = async function(roomId, roomTitle) {
  const confirmed = confirm(`Are you sure you want to permanently delete "${roomTitle}"?\n\nThis will scrub the PDF file, all placed signatures, and final documents from the server disk.`);
  if (!confirmed) return;

  try {
    const res = await fetch(`/api/rooms/${roomId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete room');

    showToast('Room and server files deleted permanently.');
    const el = document.getElementById(`card-${roomId}`);
    if (el) el.remove();
    loadMyRooms();
  } catch (err) {
    alert(err.message);
  }
};

btnRefreshRooms.addEventListener('click', loadMyRooms);

function escapeHtml(str) {
  return (str || '').replace(/[&<>'"]/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[tag] || tag));
}

// ==========================================
// Document Upload & Quota Enforcement
// ==========================================

// Drag and drop listeners
['dragenter', 'dragover'].forEach(eventName => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
});

['dragleave', 'drop'].forEach(eventName => {
  dropzone.addEventListener(eventName, (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
  });
});

dropzone.addEventListener('drop', (e) => {
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleFileSelected(e.dataTransfer.files[0]);
  }
});

pdfInput.addEventListener('change', (e) => {
  if (e.target.files && e.target.files[0]) {
    handleFileSelected(e.target.files[0]);
  }
});

btnChangeFile.addEventListener('click', () => {
  pdfInput.value = '';
  selectedFile = null;
  filePreview.classList.remove('active');
  dropzone.style.display = 'block';
  settingsGroup.style.display = 'none';
  targetPageGroup.style.display = 'none';
  if (sequentialGroup) sequentialGroup.style.display = 'none';
  if (chkSequential) chkSequential.checked = false;
  if (signerRosterContainer) signerRosterContainer.style.display = 'none';
  uploadProgressContainer.style.display = 'none';
  clearError();
  btnSubmit.disabled = true;
});

function getMaxSignersAllowed() {
  return (currentUser && currentUser.subscriptionTier === 'pro') ? 20 : 10;
}

function renderSignerRows() {
  if (!signerRowsList) return;
  signerRowsList.innerHTML = '';
  const maxSigners = getMaxSignersAllowed();
  if (signerCountBadge) {
    signerCountBadge.textContent = `${signerRows.length} / ${maxSigners} Signers`;
  }
  if (signerLimitHint) {
    signerLimitHint.textContent = (currentUser && currentUser.subscriptionTier === 'pro') 
      ? 'Pro accounts support up to 20 signers' 
      : 'Free accounts support up to 10 signers';
  }
  if (btnAddSignerRow) {
    btnAddSignerRow.disabled = signerRows.length >= maxSigners;
  }

  signerRows.forEach((signer, idx) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'signer-row';
    rowEl.innerHTML = `
      <span class="signer-step-badge">#${idx + 1}</span>
      <input type="text" class="form-input signer-input signer-input-name" placeholder="Name (Optional)" value="${escapeHtml(signer.name || '')}" style="flex: 1.2; min-width: 110px;">
      <input type="email" class="form-input signer-input signer-input-email" placeholder="signer@example.com *" required value="${escapeHtml(signer.email || '')}" style="flex: 2; min-width: 150px;">
      <input type="number" class="form-input signer-input signer-input-page" min="1" ${detectedTotalPages ? `max="${detectedTotalPages}"` : ''} placeholder="${targetPageInput?.value ? `Pg ${targetPageInput.value}` : (detectedTotalPages ? `Pg 1-${detectedTotalPages}` : 'Pg')}" value="${signer.targetPage || ''}" style="width: 85px; flex-shrink: 0;">
      <button type="button" class="signer-remove-btn" title="Remove signer" ${signerRows.length <= 1 ? 'disabled' : ''}>🗑️</button>
    `;

    const nameInput = rowEl.querySelector('.signer-input-name');
    const emailInput = rowEl.querySelector('.signer-input-email');
    const pageInput = rowEl.querySelector('.signer-input-page');
    const removeBtn = rowEl.querySelector('.signer-remove-btn');

    nameInput.addEventListener('input', (e) => { signerRows[idx].name = e.target.value; });
    emailInput.addEventListener('input', (e) => { signerRows[idx].email = e.target.value; });
    pageInput.addEventListener('input', (e) => { signerRows[idx].targetPage = e.target.value; });

    removeBtn.addEventListener('click', () => {
      if (signerRows.length > 1) {
        signerRows.splice(idx, 1);
        renderSignerRows();
      }
    });

    signerRowsList.appendChild(rowEl);
  });
}

if (chkSequential) {
  chkSequential.addEventListener('change', () => {
    if (chkSequential.checked) {
      if (signerRows.length === 0) {
        signerRows = [
          { name: '', email: '', targetPage: '' },
          { name: '', email: '', targetPage: '' },
          { name: '', email: '', targetPage: '' }
        ];
      }
      signerRosterContainer.style.display = 'block';
      renderSignerRows();
    } else {
      signerRosterContainer.style.display = 'none';
    }
  });
}

if (btnAddSignerRow) {
  btnAddSignerRow.addEventListener('click', () => {
    const maxSigners = getMaxSignersAllowed();
    if (signerRows.length < maxSigners) {
      signerRows.push({ name: '', email: '', targetPage: '' });
      renderSignerRows();
    }
  });
}

async function handleFileSelected(file) {
  clearError();

  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    showError('Please select a valid PDF file (.pdf extension).');
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    showError('File exceeds maximum supported size of 50MB.');
    return;
  }

  selectedFile = file;
  previewFilename.textContent = file.name;
  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  previewDetails.textContent = `File size: ${sizeMB} MB • Reading pages...`;

  dropzone.style.display = 'none';
  filePreview.classList.add('active');
  settingsGroup.style.display = 'block';
  targetPageGroup.style.display = 'block';
  if (sequentialGroup) sequentialGroup.style.display = 'block';

  if (!docTitleInput.value.trim()) {
    docTitleInput.value = file.name.replace(/\.pdf$/i, '');
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    if (typeof pdfjsLib !== 'undefined') {
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      detectedTotalPages = pdfDoc.numPages;

      targetPageInput.max = detectedTotalPages;
      targetPageInput.value = '';
      targetPageInput.placeholder = `e.g. ${detectedTotalPages}`;
      pageHintText.textContent = `Total pages: ${detectedTotalPages}`;
      previewDetails.textContent = `${sizeMB} MB • ${detectedTotalPages} page${detectedTotalPages > 1 ? 's' : ''}`;
    } else {
      pageHintText.textContent = 'Page count will be verified on server';
      targetPageInput.value = '';
    }
  } catch (err) {
    pageHintText.textContent = 'Page count will be verified on server';
    targetPageInput.value = '';
  }

  if (chkSequential && chkSequential.checked) {
    renderSignerRows();
  }

  btnSubmit.disabled = false;
}

function openRoomOtpModal(email) {
  if (!roomOtpModal) return;
  if (roomOtpTargetEmail) roomOtpTargetEmail.textContent = email || currentUser?.email || 'your email';
  if (roomOtpInput) roomOtpInput.value = '';
  if (roomOtpErrorBox) {
    roomOtpErrorBox.textContent = '';
    roomOtpErrorBox.style.display = 'none';
  }
  roomOtpModal.classList.add('active');
  setTimeout(() => roomOtpInput?.focus(), 100);
}

function closeRoomOtpModal() {
  if (roomOtpModal) roomOtpModal.classList.remove('active');
}

if (btnCloseRoomOtpModal) {
  btnCloseRoomOtpModal.addEventListener('click', closeRoomOtpModal);
}

if (btnResendRoomOtp) {
  btnResendRoomOtp.addEventListener('click', async () => {
    btnResendRoomOtp.disabled = true;
    btnResendRoomOtp.textContent = 'Sending...';
    try {
      const res = await fetch('/api/auth/send-room-otp', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resend code');
      showToast('✉️ 6-Digit code sent to your email!');
    } catch (e) {
      if (roomOtpErrorBox) {
        roomOtpErrorBox.textContent = e.message;
        roomOtpErrorBox.style.display = 'block';
      }
    } finally {
      btnResendRoomOtp.disabled = false;
      btnResendRoomOtp.textContent = 'Resend Code';
    }
  });
}

if (roomOtpForm) {
  roomOtpForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = roomOtpInput.value.trim();
    if (!code || code.length < 6) {
      if (roomOtpErrorBox) {
        roomOtpErrorBox.textContent = 'Please enter a valid 6-digit code.';
        roomOtpErrorBox.style.display = 'block';
      }
      return;
    }
    closeRoomOtpModal();
    performRoomCreation(code);
  });
}

async function performRoomCreation(otpCode = '') {
  if (isSubmitting) return;
  clearError();

  // If not logged in, prompt user to log in or register
  if (!currentUser) {
    openAuthModal('register');
    showToast('Please sign in or create an account to create a signing room.');
    return;
  }

  // If free quota exceeded, open account upgrade modal
  if (!currentUser.isProActive && currentUser.lifetimeRoomsUsed >= 1) {
    openPricingModal();
    showError('Free starter quota reached (1 lifetime room). Upgrade to QuickSignPDF Pro ($20/year or Rp 250.000/year).');
    return;
  }

  if (!selectedFile) {
    showError('No PDF document selected. Please select a PDF first.');
    return;
  }

  const targetPageRaw = targetPageInput.value.trim();
  const targetPageVal = targetPageRaw ? parseInt(targetPageRaw, 10) : '';
  const docTitleVal = docTitleInput.value.trim() || selectedFile.name.replace(/\.pdf$/i, '');

  if (chkSequential && chkSequential.checked) {
    const maxSigners = getMaxSignersAllowed();
    if (signerRows.length < 1) {
      showError('Please add at least one signer for sequential signing.');
      return;
    }
    if (signerRows.length > maxSigners) {
      showError(`Signer limit exceeded. Maximum ${maxSigners} signers allowed on your plan.`);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (let i = 0; i < signerRows.length; i++) {
      const s = signerRows[i];
      if (!s.email || !emailRegex.test(s.email.trim())) {
        showError(`Please enter a valid email address for Signer #${i + 1}.`);
        return;
      }
    }
  }

  isSubmitting = true;
  btnSubmit.disabled = true;
  btnSubmitText.innerHTML = '<span class="spinner"></span> Creating Signing Room...';
  if (btnSubmitArrow) btnSubmitArrow.style.display = 'none';

  uploadProgressContainer.style.display = 'block';
  progressBarFill.style.width = '0%';
  progressPercentage.textContent = '0%';
  progressStatusText.textContent = `Uploading ${selectedFile.name}...`;

  const formData = new FormData();
  formData.append('pdf', selectedFile);
  formData.append('title', docTitleVal);
  if (targetPageVal) {
    formData.append('targetPage', targetPageVal.toString());
  }
  if (otpCode) {
    formData.append('otpCode', otpCode);
  }

  if (chkSequential && chkSequential.checked) {
    formData.append('isSequential', 'true');
    formData.append('signers', JSON.stringify(signerRows.map(s => ({
      name: (s.name || '').trim(),
      email: (s.email || '').trim(),
      targetPage: s.targetPage ? parseInt(s.targetPage, 10) : ''
    }))));
  }

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/rooms', true);

  xhr.upload.onprogress = (event) => {
    if (event.lengthComputable) {
      const percent = Math.round((event.loaded / event.total) * 100);
      progressBarFill.style.width = `${percent}%`;
      progressPercentage.textContent = `${percent}%`;
      if (percent >= 100) {
        progressStatusText.textContent = 'Processing PDF vectors & generating room...';
      }
    }
  };

  xhr.onload = () => {
    let responseData = null;
    try {
      responseData = JSON.parse(xhr.responseText);
    } catch (e) {}

    if (xhr.status === 401) {
      openAuthModal('login');
      showError(responseData?.message || 'Please log in to host document rooms.');
      resetSubmitButton();
      return;
    }

    if (xhr.status === 403 && responseData?.requiresOtp) {
      uploadProgressContainer.style.display = 'none';
      openRoomOtpModal(responseData.email || currentUser?.email);
      resetSubmitButton();
      return;
    }

    if (xhr.status === 403 && responseData?.error === 'QUOTA_EXCEEDED') {
      openPricingModal();
      showError(responseData.message);
      resetSubmitButton();
      return;
    }

    if (xhr.status >= 200 && xhr.status < 300 && responseData && responseData.success) {
      progressBarFill.style.width = '100%';
      progressPercentage.textContent = '100%';
      progressStatusText.textContent = 'Room ready! Redirecting to dashboard...';

      if (currentUser) {
        currentUser.isEmailVerified = 1;
      }

      setTimeout(() => {
        window.location.href = responseData.manageUrl;
      }, 300);
    } else {
      const errMsg = (responseData && responseData.error) ? responseData.error : (responseData?.message || `Server returned error (${xhr.status})`);
      if (otpCode && roomOtpModal) {
        openRoomOtpModal();
        if (roomOtpErrorBox) {
          roomOtpErrorBox.textContent = errMsg;
          roomOtpErrorBox.style.display = 'block';
        }
      } else {
        showError(errMsg);
      }
      resetSubmitButton();
    }
  };

  xhr.onerror = () => {
    showError('Network error or connection lost. Please try again.');
    resetSubmitButton();
  };

  xhr.timeout = 60000;
  xhr.send(formData);
}

function resetSubmitButton() {
  isSubmitting = false;
  btnSubmit.disabled = false;
  btnSubmitText.textContent = 'Create Signing Room';
  if (btnSubmitArrow) btnSubmitArrow.style.display = 'inline';
}

uploadForm.addEventListener('submit', (e) => {
  e.preventDefault();
  performRoomCreation();
});

btnSubmit.addEventListener('click', () => {
  if (!isSubmitting && !btnSubmit.disabled) {
    performRoomCreation();
  }
});

// Direct Self-Sign Action
const btnDirectSelfSign = document.getElementById('btnDirectSelfSign');
const selfSignTransitionModal = document.getElementById('selfSignTransitionModal');

async function launchDirectSelfSign(file) {
  try {
    if (selfSignTransitionModal) {
      selfSignTransitionModal.classList.add('active');
    }
    if (btnDirectSelfSign) {
      btnDirectSelfSign.disabled = true;
      btnDirectSelfSign.innerHTML = '<span>⏳ Launching Signing Studio...</span>';
    }

    await saveFileToSelfSignStorage(file);
    // Smooth 1.2s transition for high perceived quality
    setTimeout(() => {
      window.location.href = '/self-sign';
    }, 1200);
  } catch (err) {
    console.warn('Direct transfer failed:', err);
    window.location.href = '/self-sign';
  }
}

if (btnDirectSelfSign) {
  btnDirectSelfSign.addEventListener('click', async () => {
    if (selectedFile) {
      launchDirectSelfSign(selectedFile);
    } else {
      // If no file selected yet, open file selection dialog
      const tempInput = document.createElement('input');
      tempInput.type = 'file';
      tempInput.accept = 'application/pdf,.pdf';
      tempInput.style.display = 'none';
      document.body.appendChild(tempInput);

      tempInput.addEventListener('change', async (e) => {
        if (e.target.files && e.target.files[0]) {
          const pickedFile = e.target.files[0];
          if (pickedFile.type !== 'application/pdf' && !pickedFile.name.toLowerCase().endsWith('.pdf')) {
            showError('Please select a valid PDF file.');
            return;
          }
          launchDirectSelfSign(pickedFile);
        }
        try { document.body.removeChild(tempInput); } catch (err) {}
      });
      tempInput.click();
    }
  });
}

function saveFileToSelfSignStorage(file) {
  return new Promise((resolve, reject) => {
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
        const tx = db.transaction('files', 'readwrite');
        const store = tx.objectStore('files');
        store.put({
          id: 'active_pdf',
          file: file,
          filename: file.name,
          title: (docTitleInput?.value || file.name.replace(/\.pdf$/i, '')).trim(),
          timestamp: Date.now()
        });
        tx.oncomplete = () => resolve();
        tx.onerror = (err) => reject(err);
      };
      req.onerror = (err) => reject(err);
    } catch (e) {
      reject(e);
    }
  });
}

// Run initial session check
checkSession();
