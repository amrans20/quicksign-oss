// Host upload handling with comprehensive debug logging & live progress tracking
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

let selectedFile = null;
let detectedTotalPages = 1;
let isSubmitting = false;

console.log('[QuickSign Host] Script loaded. Ready for document selection.');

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
  console.log('[QuickSign Host] File dropped into dropzone.');
  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
    handleFileSelected(e.dataTransfer.files[0]);
  }
});

pdfInput.addEventListener('change', (e) => {
  console.log('[QuickSign Host] File input changed.');
  if (e.target.files && e.target.files[0]) {
    handleFileSelected(e.target.files[0]);
  }
});

btnChangeFile.addEventListener('click', () => {
  console.log('[QuickSign Host] Change file clicked.');
  pdfInput.value = '';
  selectedFile = null;
  filePreview.classList.remove('active');
  dropzone.style.display = 'block';
  settingsGroup.style.display = 'none';
  targetPageGroup.style.display = 'none';
  uploadProgressContainer.style.display = 'none';
  clearError();
  btnSubmit.disabled = true;
});

async function handleFileSelected(file) {
  clearError();
  console.log('[QuickSign Host] File selected:', {
    name: file.name,
    size: file.size,
    type: file.type
  });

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

  // Set default document title based on filename
  if (!docTitleInput.value.trim()) {
    docTitleInput.value = file.name.replace(/\.pdf$/i, '');
  }

  // Extract page count using PDF.js client-side
  try {
    console.log('[QuickSign Host] Reading PDF arrayBuffer to detect total pages...');
    const arrayBuffer = await file.arrayBuffer();
    
    if (typeof pdfjsLib !== 'undefined') {
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      detectedTotalPages = pdfDoc.numPages;
      console.log(`[QuickSign Host] PDF page count detected: ${detectedTotalPages}`);

      targetPageInput.max = detectedTotalPages;
      // Default to last page (common for contracts / sign-offs)
      targetPageInput.value = detectedTotalPages;
      pageHintText.textContent = `Total pages: ${detectedTotalPages}`;
      previewDetails.textContent = `${sizeMB} MB • ${detectedTotalPages} page${detectedTotalPages > 1 ? 's' : ''}`;
    } else {
      console.warn('[QuickSign Host] PDF.js not loaded on client; fallback to server detection');
      pageHintText.textContent = 'Page count will be verified on server';
      targetPageInput.value = 1;
    }
  } catch (err) {
    console.warn('[QuickSign Host] Client-side page detection fallback:', err);
    pageHintText.textContent = 'Page count will be verified on server';
    targetPageInput.value = 1;
  }

  btnSubmit.disabled = false;
  console.log('[QuickSign Host] "Create Signing Room" button is now ENABLED.');
}

async function performRoomCreation() {
  if (isSubmitting) return;
  clearError();

  if (!selectedFile) {
    showError('No PDF document selected. Please select a PDF first.');
    return;
  }

  const targetPageVal = parseInt(targetPageInput.value, 10) || 1;
  const docTitleVal = docTitleInput.value.trim() || selectedFile.name.replace(/\.pdf$/i, '');

  console.log('[QuickSign Host] Starting room creation with payload:', {
    fileName: selectedFile.name,
    fileSize: selectedFile.size,
    title: docTitleVal,
    targetPage: targetPageVal
  });

  isSubmitting = true;
  btnSubmit.disabled = true;
  btnSubmitText.innerHTML = '<span class="spinner"></span> Creating Signing Room...';
  if (btnSubmitArrow) btnSubmitArrow.style.display = 'none';

  // Show progress bar
  uploadProgressContainer.style.display = 'block';
  progressBarFill.style.width = '0%';
  progressPercentage.textContent = '0%';
  progressStatusText.textContent = `Uploading ${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)...`;

  const formData = new FormData();
  formData.append('pdf', selectedFile);
  formData.append('title', docTitleVal);
  formData.append('targetPage', targetPageVal.toString());

  // Use XMLHttpRequest for accurate upload progress
  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/rooms', true);

  xhr.upload.onprogress = (event) => {
    if (event.lengthComputable) {
      const percent = Math.round((event.loaded / event.total) * 100);
      progressBarFill.style.width = `${percent}%`;
      progressPercentage.textContent = `${percent}%`;
      console.log(`[QuickSign Host] Upload progress: ${percent}%`);
      if (percent >= 100) {
        progressStatusText.textContent = 'Processing PDF vectors & generating room...';
      }
    }
  };

  xhr.onload = () => {
    console.log(`[QuickSign Host] Server responded with HTTP status ${xhr.status}`);
    let responseData = null;
    try {
      responseData = JSON.parse(xhr.responseText);
    } catch (e) {
      console.error('[QuickSign Host] Non-JSON server response:', xhr.responseText);
    }

    if (xhr.status >= 200 && xhr.status < 300 && responseData && responseData.success) {
      console.log('[QuickSign Host] Room created successfully:', responseData);
      progressBarFill.style.width = '100%';
      progressPercentage.textContent = '100%';
      progressStatusText.textContent = 'Room ready! Redirecting to dashboard...';

      // Redirect to manage URL
      setTimeout(() => {
        window.location.href = responseData.manageUrl;
      }, 300);
    } else {
      const errMsg = (responseData && responseData.error) ? responseData.error : `Server returned error (${xhr.status}: ${xhr.statusText || 'Unknown'})`;
      console.error('[QuickSign Host] Failed to create room:', errMsg);
      showError(errMsg);
      resetSubmitButton();
    }
  };

  xhr.onerror = () => {
    console.error('[QuickSign Host] Network error during upload');
    showError('Network error or connection lost. Please check your internet connection and try again.');
    resetSubmitButton();
  };

  xhr.ontimeout = () => {
    console.error('[QuickSign Host] Upload request timed out');
    showError('Upload request timed out. If your PDF is large, please try again.');
    resetSubmitButton();
  };

  xhr.timeout = 60000; // 60-second timeout
  xhr.send(formData);
}

function resetSubmitButton() {
  isSubmitting = false;
  btnSubmit.disabled = false;
  btnSubmitText.textContent = 'Create Signing Room';
  if (btnSubmitArrow) btnSubmitArrow.style.display = 'inline';
}

// Attach both submit and button click listeners
uploadForm.addEventListener('submit', (e) => {
  e.preventDefault();
  console.log('[QuickSign Host] Form submit event captured.');
  performRoomCreation();
});

btnSubmit.addEventListener('click', (e) => {
  console.log('[QuickSign Host] Submit button clicked directly.');
  if (!isSubmitting && !btnSubmit.disabled) {
    performRoomCreation();
  }
});
