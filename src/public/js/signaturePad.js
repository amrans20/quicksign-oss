// QuickSignPDF Signature Pad Canvas & Generator with 3-Slot Saved Signature Support
class SignaturePadController {
  constructor() {
    this.canvas = document.getElementById('signatureCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.modal = document.getElementById('signatureModal');
    
    // Mode tabs
    this.tabSaved = document.getElementById('tabSaved');
    this.tabDraw = document.getElementById('tabDraw');
    this.tabType = document.getElementById('tabType');
    this.tabUpload = document.getElementById('tabUpload');
    
    // Mode sections
    this.savedSection = document.getElementById('savedSection');
    this.drawSection = document.getElementById('drawSection');
    this.typeSection = document.getElementById('typeSection');
    this.uploadSection = document.getElementById('uploadSection');
    
    // Slot UI elements
    this.saveSlotSelect = document.getElementById('saveSlotSelect');
    
    // Type mode elements
    this.typePreview = document.getElementById('typePreview');
    this.nameInput = document.getElementById('signerNameInput');
    this.titleInput = document.getElementById('signerTitleInput');
    
    // Upload mode elements
    this.uploadDropzone = document.getElementById('uploadDropzone');
    this.signFileInput = document.getElementById('signFileInput');
    this.uploadPreviewCard = document.getElementById('uploadPreviewCard');
    this.uploadPreviewImg = document.getElementById('uploadPreviewImg');
    this.chkRemoveWhiteBg = document.getElementById('chkRemoveWhiteBg');
    this.btnChangeUpload = document.getElementById('btnChangeUpload');
    this.btnRemoveUpload = document.getElementById('btnRemoveUpload');
    
    // Common modal buttons
    this.btnClear = document.getElementById('btnClearCanvas');
    this.btnCancel = document.getElementById('btnCancelModal');
    this.btnClose = document.getElementById('btnCloseModal');
    this.btnApply = document.getElementById('btnApplySignature');
    this.chkShowName = document.getElementById('chkShowNamePdf');

    this.isDrawing = false;
    this.hasDrawn = false;
    this.mode = 'draw'; // 'saved' | 'draw' | 'type' | 'upload'
    this.currentColor = '#1e3a8a';
    this.points = [];
    this.onSignatureReady = null;

    // 3-Slot Saved Signatures (Slot 1, Slot 2, Slot 3)
    this.LOCAL_STORAGE_KEY = 'quicksign_saved_signatures_v1';
    this.slots = [null, null, null];
    this.activeSlot = 1;

    // Upload state
    this.uploadedImage = null;
    this.uploadedFileName = '';
    this.currentUser = null;

    this.init();
  }

  init() {
    this.loadLocalStorageSlots();
    this.setupSlotsUI();

    this.resizeCanvas();
    window.addEventListener('resize', () => {
      if (this.mode === 'draw' && this.modal.classList.contains('active')) {
        this.resizeCanvas();
      }
    });

    // Event Listeners for Drawing
    this.canvas.addEventListener('mousedown', (e) => this.startStroke(e));
    this.canvas.addEventListener('mousemove', (e) => this.drawStroke(e));
    window.addEventListener('mouseup', () => this.endStroke());

    this.canvas.addEventListener('touchstart', (e) => this.startStrokeTouch(e), { passive: false });
    this.canvas.addEventListener('touchmove', (e) => this.drawStrokeTouch(e), { passive: false });
    window.addEventListener('touchend', () => this.endStroke());

    // Mode tabs switching
    if (this.tabSaved) this.tabSaved.addEventListener('click', () => this.switchMode('saved'));
    if (this.tabDraw) this.tabDraw.addEventListener('click', () => this.switchMode('draw'));
    if (this.tabType) this.tabType.addEventListener('click', () => this.switchMode('type'));
    if (this.tabUpload) this.tabUpload.addEventListener('click', () => this.switchMode('upload'));

    // Name input live update for type mode
    this.nameInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      this.typePreview.textContent = val || 'Your Signature';
    });

    this.btnClear.addEventListener('click', () => this.clearCanvas());
    this.btnCancel.addEventListener('click', () => this.close());
    this.btnClose.addEventListener('click', () => this.close());

    // Ink color selection
    document.querySelectorAll('.color-dot').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.color-dot').forEach(b => {
          b.style.boxShadow = 'none';
        });
        const color = btn.dataset.color;
        this.currentColor = color;
        btn.style.boxShadow = `0 0 0 2px #2563eb`;
        this.typePreview.style.color = color;
      });
    });

    // Upload mode event listeners
    if (this.uploadDropzone && this.signFileInput) {
      this.uploadDropzone.addEventListener('click', () => this.signFileInput.click());
      this.signFileInput.addEventListener('change', (e) => this.handleFileInputChange(e));

      ['dragenter', 'dragover'].forEach(eventName => {
        this.uploadDropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.uploadDropzone.classList.add('dragover');
        });
      });

      ['dragleave', 'drop'].forEach(eventName => {
        this.uploadDropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.uploadDropzone.classList.remove('dragover');
        });
      });

      this.uploadDropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer ? e.dataTransfer.files : null;
        if (files && files.length > 0) {
          this.loadSignatureFile(files[0]);
        }
      });
    }

    if (this.btnChangeUpload && this.signFileInput) {
      this.btnChangeUpload.addEventListener('click', () => this.signFileInput.click());
    }

    if (this.btnRemoveUpload) {
      this.btnRemoveUpload.addEventListener('click', () => this.clearUploadedImage());
    }

    if (this.chkRemoveWhiteBg) {
      this.chkRemoveWhiteBg.addEventListener('change', () => this.updateUploadPreview());
    }

    this.btnApply.addEventListener('click', () => this.handleApply());

    // Check user session for saved signatures
    this.fetchUserSession();
  }

  loadLocalStorageSlots() {
    try {
      const stored = localStorage.getItem(this.LOCAL_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this.slots = [parsed[0] || null, parsed[1] || null, parsed[2] || null];
        }
      }
    } catch (e) {}
  }

  saveLocalStorageSlots() {
    try {
      localStorage.setItem(this.LOCAL_STORAGE_KEY, JSON.stringify(this.slots));
    } catch (e) {}
  }

  setupSlotsUI() {
    for (let slotNum = 1; slotNum <= 3; slotNum++) {
      const card = document.getElementById(`slotCard${slotNum}`);
      const clearBtn = document.querySelector(`.btn-clear-slot[data-slot="${slotNum}"]`);

      if (card) {
        card.addEventListener('click', (e) => {
          if (e.target.closest('.btn-clear-slot')) return;
          this.selectSlot(slotNum);
        });
      }

      if (clearBtn) {
        clearBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.clearSlot(slotNum);
        });
      }
    }

    this.renderSlotsUI();
  }

  selectSlot(slotNum) {
    this.activeSlot = slotNum;
    if (this.saveSlotSelect) {
      this.saveSlotSelect.value = slotNum.toString();
    }
    this.renderSlotsUI();
  }

  async clearSlot(slotNum) {
    const idx = slotNum - 1;
    this.slots[idx] = null;
    this.saveLocalStorageSlots();

    if (this.currentUser) {
      try {
        await fetch('/api/auth/saved-signature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', slot: slotNum })
        });
      } catch (e) {}
    }

    this.renderSlotsUI();
  }

  renderSlotsUI() {
    let hasAnySaved = false;

    for (let slotNum = 1; slotNum <= 3; slotNum++) {
      const idx = slotNum - 1;
      const dataUrl = this.slots[idx];
      const card = document.getElementById(`slotCard${slotNum}`);
      const img = document.getElementById(`slotImg${slotNum}`);
      const emptyText = document.getElementById(`slotEmpty${slotNum}`);
      const clearBtn = document.querySelector(`.btn-clear-slot[data-slot="${slotNum}"]`);

      if (card) {
        if (this.activeSlot === slotNum) {
          card.classList.add('active');
        } else {
          card.classList.remove('active');
        }
      }

      if (dataUrl) {
        hasAnySaved = true;
        if (img) {
          img.src = dataUrl;
          img.style.display = 'block';
        }
        if (emptyText) emptyText.style.display = 'none';
        if (clearBtn) clearBtn.style.display = 'inline-block';
      } else {
        if (img) {
          img.src = '';
          img.style.display = 'none';
        }
        if (emptyText) emptyText.style.display = 'block';
        if (clearBtn) clearBtn.style.display = 'none';
      }
    }

    if (this.tabSaved) {
      if (hasAnySaved) {
        this.tabSaved.style.display = 'block';
      } else {
        this.tabSaved.style.display = 'none';
        if (this.mode === 'saved') {
          this.switchMode('draw');
        }
      }
    }
  }

  async fetchUserSession() {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      if (data.user) {
        this.currentUser = data.user;

        if (data.user.savedSignatures && Array.isArray(data.user.savedSignatures)) {
          // Merge server slots with local
          this.slots = [
            data.user.savedSignatures[0] || this.slots[0],
            data.user.savedSignatures[1] || this.slots[1],
            data.user.savedSignatures[2] || this.slots[2]
          ];
          this.saveLocalStorageSlots();
        } else if (data.user.savedSignatureUrl) {
          this.slots[0] = data.user.savedSignatureUrl;
          this.saveLocalStorageSlots();
        }

        this.renderSlotsUI();

        // Default to saved tab if user has a saved signature in slot 1
        if (this.slots[0] || this.slots[1] || this.slots[2]) {
          this.activeSlot = this.slots[0] ? 1 : (this.slots[1] ? 2 : 3);
          this.switchMode('saved');
        }
      }
    } catch (e) {}
  }

  resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 2;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    
    // Reset transform before scaling to prevent cumulative scale bug
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = 2.5;
  }

  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  startStroke(e) {
    this.isDrawing = true;
    this.hasDrawn = true;
    this.points = [this.getCanvasCoords(e)];
  }

  drawStroke(e) {
    if (!this.isDrawing) return;
    const pt = this.getCanvasCoords(e);
    this.points.push(pt);
    this.renderStroke();
  }

  startStrokeTouch(e) {
    e.preventDefault();
    if (e.touches.length > 0) {
      this.isDrawing = true;
      this.hasDrawn = true;
      const rect = this.canvas.getBoundingClientRect();
      this.points = [{
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      }];
    }
  }

  drawStrokeTouch(e) {
    e.preventDefault();
    if (!this.isDrawing || e.touches.length === 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const pt = {
      x: e.touches[0].clientX - rect.left,
      y: e.touches[0].clientY - rect.top
    };
    this.points.push(pt);
    this.renderStroke();
  }

  endStroke() {
    this.isDrawing = false;
    this.points = [];
  }

  renderStroke() {
    if (this.points.length < 2) return;
    this.ctx.strokeStyle = this.currentColor;
    this.ctx.beginPath();
    
    const p1 = this.points[this.points.length - 2];
    const p2 = this.points[this.points.length - 1];

    this.ctx.moveTo(p1.x, p1.y);
    this.ctx.lineTo(p2.x, p2.y);
    this.ctx.stroke();
  }

  clearCanvas() {
    const dpr = window.devicePixelRatio || 2;
    this.ctx.clearRect(0, 0, this.canvas.width / dpr, this.canvas.height / dpr);
    this.hasDrawn = false;
  }

  switchMode(mode) {
    this.mode = mode;
    
    // Update tab active states
    [this.tabSaved, this.tabDraw, this.tabType, this.tabUpload].forEach(t => {
      if (t) t.classList.remove('active');
    });
    
    // Hide all sections
    if (this.savedSection) this.savedSection.style.display = 'none';
    if (this.drawSection) this.drawSection.style.display = 'none';
    if (this.typeSection) this.typeSection.style.display = 'none';
    if (this.uploadSection) this.uploadSection.style.display = 'none';

    if (mode === 'saved' && this.tabSaved) {
      this.tabSaved.classList.add('active');
      if (this.savedSection) this.savedSection.style.display = 'block';
      this.renderSlotsUI();
    } else if (mode === 'draw') {
      if (this.tabDraw) this.tabDraw.classList.add('active');
      if (this.drawSection) this.drawSection.style.display = 'block';
      // Critical Fix for Bug #4: Ensure canvas dimensions are refreshed when revealed
      setTimeout(() => this.resizeCanvas(), 30);
    } else if (mode === 'type') {
      if (this.tabType) this.tabType.classList.add('active');
      if (this.typeSection) this.typeSection.style.display = 'block';
      if (!this.nameInput.value.trim()) {
        this.nameInput.focus();
      }
    } else if (mode === 'upload') {
      if (this.tabUpload) this.tabUpload.classList.add('active');
      if (this.uploadSection) this.uploadSection.style.display = 'block';
    }
  }

  handleFileInputChange(e) {
    const files = e.target.files;
    if (files && files.length > 0) {
      this.loadSignatureFile(files[0]);
    }
  }

  loadSignatureFile(file) {
    if (!file) return;

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const validExts = ['.png', '.jpg', '.jpeg', '.webp'];
    const isMimeValid = validTypes.includes(file.type.toLowerCase());
    const isExtValid = validExts.some(ext => file.name.toLowerCase().endsWith(ext));

    if (!isMimeValid && !isExtValid) {
      alert('Please select a valid image file (PNG, JPG, JPEG, or WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert('Image file size is too large (max 10MB). Please choose a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        this.uploadedImage = img;
        this.uploadedFileName = file.name;
        this.updateUploadPreview();
      };
      img.onerror = () => {
        alert('Failed to load the selected image. Please try another file.');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  clearUploadedImage() {
    this.uploadedImage = null;
    this.uploadedFileName = '';
    if (this.signFileInput) this.signFileInput.value = '';
    this.updateUploadPreview();
  }

  processUploadedImage(removeWhiteBg = true) {
    if (!this.uploadedImage) return null;

    const img = this.uploadedImage;
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const ctx = offscreen.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    if (removeWhiteBg) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];

        if (a === 0) continue;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        if (lum > 220 || (r > 215 && g > 215 && b > 215)) {
          data[i + 3] = 0;
        } else if (lum > 175) {
          const alphaRatio = (220 - lum) / 45;
          data[i + 3] = Math.round(a * Math.max(0, Math.min(1, alphaRatio)));
        }
      }

      ctx.putImageData(imgData, 0, 0);
    }

    return this.trimCanvas(offscreen, 6);
  }

  updateUploadPreview() {
    if (!this.uploadDropzone || !this.uploadPreviewCard) return;

    if (!this.uploadedImage) {
      this.uploadDropzone.style.display = 'flex';
      this.uploadPreviewCard.style.display = 'none';
      if (this.uploadPreviewImg) this.uploadPreviewImg.src = '';
      return;
    }

    const removeWhiteBg = this.chkRemoveWhiteBg ? this.chkRemoveWhiteBg.checked : true;
    const result = this.processUploadedImage(removeWhiteBg);

    if (result && this.uploadPreviewImg) {
      this.uploadPreviewImg.src = result.dataUrl;
      this.uploadDropzone.style.display = 'none';
      this.uploadPreviewCard.style.display = 'flex';
    }
  }

  open(onReadyCallback) {
    this.onSignatureReady = onReadyCallback;
    this.modal.classList.add('active');
    setTimeout(() => this.resizeCanvas(), 50);
  }

  close() {
    this.modal.classList.remove('active');
  }

  trimCanvas(sourceCanvas, margin = 6) {
    const ctx = sourceCanvas.getContext('2d');
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = data[(y * width + x) * 4 + 3];
        if (alpha > 10) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (!found) {
      return {
        dataUrl: sourceCanvas.toDataURL('image/png'),
        aspectRatio: width / height,
        croppedWidth: width,
        croppedHeight: height
      };
    }

    minX = Math.max(0, minX - margin);
    minY = Math.max(0, minY - margin);
    maxX = Math.min(width, maxX + margin);
    maxY = Math.min(height, maxY + margin);

    const cropW = Math.max(1, maxX - minX);
    const cropH = Math.max(1, maxY - minY);

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = cropW;
    croppedCanvas.height = cropH;
    const cropCtx = croppedCanvas.getContext('2d');
    cropCtx.drawImage(sourceCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

    return {
      dataUrl: croppedCanvas.toDataURL('image/png'),
      aspectRatio: cropW / cropH,
      croppedWidth: cropW,
      croppedHeight: cropH
    };
  }

  async handleApply() {
    const name = this.nameInput.value.trim();
    let signatureDataUrl = '';
    let aspectRatio = 2.5;

    if (this.mode === 'saved') {
      const activeData = this.slots[this.activeSlot - 1];
      if (!activeData) {
        alert(`Slot ${this.activeSlot} is empty. Please switch to Draw, Type, or Upload to create a signature.`);
        return;
      }
      signatureDataUrl = activeData;
      aspectRatio = 2.5;
    } else if (this.mode === 'draw') {
      if (!this.hasDrawn) {
        alert('Please draw your signature before submitting.');
        return;
      }
      const cropResult = this.trimCanvas(this.canvas, 8);
      signatureDataUrl = cropResult.dataUrl;
      aspectRatio = cropResult.aspectRatio;
    } else if (this.mode === 'type') {
      if (!name) {
        alert('Please enter your name to generate a cursive signature.');
        this.nameInput.focus();
        return;
      }
      const offscreen = document.createElement('canvas');
      offscreen.width = 700;
      offscreen.height = 250;
      const ctx = offscreen.getContext('2d');
      ctx.font = '76px "Caveat", cursive';
      ctx.fillStyle = this.currentColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 350, 125);

      const cropResult = this.trimCanvas(offscreen, 6);
      signatureDataUrl = cropResult.dataUrl;
      aspectRatio = cropResult.aspectRatio;
    } else if (this.mode === 'upload') {
      if (!this.uploadedImage) {
        alert('Please upload a signature image before submitting.');
        return;
      }
      const removeWhiteBg = this.chkRemoveWhiteBg ? this.chkRemoveWhiteBg.checked : true;
      const cropResult = this.processUploadedImage(removeWhiteBg);
      if (!cropResult || !cropResult.dataUrl) {
        alert('Failed to process uploaded image. Please check the file and try again.');
        return;
      }
      signatureDataUrl = cropResult.dataUrl;
      aspectRatio = cropResult.aspectRatio;
    }

    // Save to chosen slot if not in saved mode
    if (this.mode !== 'saved' && this.saveSlotSelect && signatureDataUrl) {
      const selectedSlotVal = this.saveSlotSelect.value;
      if (selectedSlotVal !== '0') {
        const slotNum = parseInt(selectedSlotVal, 10) || 1;
        this.slots[slotNum - 1] = signatureDataUrl;
        this.saveLocalStorageSlots();
        this.activeSlot = slotNum;

        if (this.currentUser) {
          try {
            await fetch('/api/auth/saved-signature', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ slot: slotNum, signatureData: signatureDataUrl })
            });
          } catch (e) {}
        }

        this.renderSlotsUI();
      }
    }

    const showName = this.chkShowName ? this.chkShowName.checked : false;

    this.close();
    if (this.onSignatureReady) {
      this.onSignatureReady({
        name,
        title: this.titleInput.value.trim(),
        signatureDataUrl,
        showName,
        aspectRatio
      });
    }
  }
}

window.SignaturePadController = SignaturePadController;
