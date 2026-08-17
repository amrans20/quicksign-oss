// Host Management Client Logic
const docTitleHeading = document.getElementById('docTitleHeading');
const docSubInfo = document.getElementById('docSubInfo');
const shareUrlInput = document.getElementById('shareUrlInput');
const btnCopyLink = document.getElementById('btnCopyLink');
const btnPreviewDocument = document.getElementById('btnPreviewDocument');
const rosterTbody = document.getElementById('rosterTbody');
const sigCount = document.getElementById('sigCount');
const btnFinalize = document.getElementById('btnFinalize');
const roomStatusBadge = document.getElementById('roomStatusBadge');
const toast = document.getElementById('toast');

// Parse room ID from pathname e.g. /manage/room_xyz
const pathParts = window.location.pathname.split('/');
const roomId = pathParts[pathParts.length - 1] || pathParts[pathParts.length - 2];
const urlParams = new URLSearchParams(window.location.search);
const adminKey = urlParams.get('key') || '';

let isFinalized = false;

function showToast(message, duration = 3000) {
  toast.textContent = message;
  toast.style.display = 'block';
  setTimeout(() => {
    toast.style.display = 'none';
  }, duration);
}

btnCopyLink.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(shareUrlInput.value);
    showToast('Signer link copied to clipboard!');
  } catch (err) {
    shareUrlInput.select();
    document.execCommand('copy');
    showToast('Link copied!');
  }
});

async function fetchRoomState() {
  try {
    const res = await fetch(`/api/rooms/${roomId}`);
    if (!res.ok) throw new Error('Failed to load room');
    const data = await res.json();

    docTitleHeading.textContent = data.title;
    docSubInfo.textContent = `File: ${data.originalFilename} • Total Pages: ${data.totalPages}${data.targetPage ? ` • Designated Signature Page: Page ${data.targetPage}` : ''}`;
    
    // Resolve dynamic public URL
    const publicShareUrl = `${window.location.origin}/sign/${roomId}`;
    shareUrlInput.value = publicShareUrl;
    btnPreviewDocument.href = publicShareUrl;

    isFinalized = data.isFinalized;
    if (isFinalized) {
      roomStatusBadge.innerHTML = `<span style="width: 8px; height: 8px; border-radius: 50%; background: #2563eb; display: inline-block;"></span><span>Document Sealed</span>`;
      btnFinalize.innerHTML = `<span>📥 Download Final Sealed PDF</span>`;
      btnFinalize.onclick = () => {
        window.location.href = `/api/rooms/${roomId}/download`;
      };
    }

    renderRoster(data.signatures || []);
  } catch (err) {
    console.error('Error fetching room:', err);
  }
}

function renderRoster(signatures) {
  sigCount.textContent = signatures.length;

  if (signatures.length === 0) {
    rosterTbody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">
          No signatures collected yet. Share the link above to get started!
        </td>
      </tr>
    `;
    return;
  }

  rosterTbody.innerHTML = signatures.map((sig, idx) => {
    const timeFormatted = new Date(sig.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td><strong style="color: var(--text-primary);">${escapeHtml(sig.signerName)}</strong></td>
        <td>${escapeHtml(sig.signerTitle || '—')}</td>
        <td><span class="status-chip" style="background: #eff6ff; color: #1d4ed8;">Page ${sig.page}</span></td>
        <td style="font-size: 0.85rem; color: var(--text-secondary);">${timeFormatted}</td>
        <td><span class="status-chip">✓ Stamped</span></td>
      </tr>
    `;
  }).join('');
}

btnFinalize.addEventListener('click', async () => {
  if (isFinalized) {
    window.location.href = `/api/rooms/${roomId}/download`;
    return;
  }

  const confirmSeal = confirm('Are you sure you want to seal the document? This will bake all signatures permanently into the PDF.');
  if (!confirmSeal) return;

  btnFinalize.disabled = true;
  btnFinalize.textContent = 'Processing PDF vectors...';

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
    btnFinalize.textContent = '🔒 Finalize & Download Sealed PDF';
  }
});

const btnDeleteRoom = document.getElementById('btnDeleteRoom');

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

function escapeHtml(str) {
  return (str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

// Initial load & 4-second live poll
fetchRoomState();
setInterval(fetchRoomState, 4000);
