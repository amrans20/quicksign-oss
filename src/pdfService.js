import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { UPLOADS_DIR } from './config.js';

export const PdfService = {
  /**
   * Reads PDF bytes and returns page count.
   */
  async getPageCount(pdfBuffer) {
    const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
    return pdfDoc.getPageCount();
  },

  /**
   * Stamps all collected signatures onto their designated pages in the PDF.
   */
  async stampAndFinalizePdf(room, signatures) {
    const sourceFilePath = room.file_path;
    const sourceBytes = fs.readFileSync(sourceFilePath);
    const pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const totalPages = pdfDoc.getPageCount();

    for (const sig of signatures) {
      const pageIndex = Math.max(0, Math.min(totalPages - 1, sig.page - 1));
      const page = pdfDoc.getPage(pageIndex);
      const { width: pageWidth, height: pageHeight } = page.getSize();

      // Parse PNG base64 signature
      let base64Data = sig.signature_data;
      if (base64Data.includes(',')) {
        base64Data = base64Data.split(',')[1];
      }
      const imageBytes = Buffer.from(base64Data, 'base64');
      
      try {
        const pngImage = await pdfDoc.embedPng(imageBytes);

        // Natural image dimensions and aspect ratio
        const imgWidth = pngImage.width;
        const imgHeight = pngImage.height;
        const imgAspect = imgWidth / imgHeight;

        // Convert normalized ratios to PDF point units
        const boxWidth = sig.width_ratio * pageWidth;
        const boxHeight = sig.height_ratio * pageHeight;
        const boxX = sig.x_ratio * pageWidth;
        // In PDF coordinates, origin (0,0) is bottom-left, whereas web is top-left
        const boxTopPdf = pageHeight - (sig.y_ratio * pageHeight);

        // Aspect-ratio preservation (object-fit: contain within the designated placement box)
        const boxAspect = boxWidth / boxHeight;
        let drawWidth = boxWidth;
        let drawHeight = boxHeight;

        if (imgAspect > boxAspect) {
          // Signature is wider than the placement box -> fit width, scale height
          drawWidth = boxWidth;
          drawHeight = boxWidth / imgAspect;
        } else {
          // Signature is taller than the placement box -> fit height, scale width
          drawHeight = boxHeight;
          drawWidth = boxHeight * imgAspect;
        }

        // Center image within the placement bounding box
        const offsetX = (boxWidth - drawWidth) / 2;
        const offsetY = (boxHeight - drawHeight) / 2;

        const drawX = boxX + offsetX;
        const drawY = (boxTopPdf - boxHeight) + offsetY;

        // Draw signature image with strict aspect-ratio fidelity
        page.drawImage(pngImage, {
          x: Math.max(0, drawX),
          y: Math.max(0, drawY),
          width: drawWidth,
          height: drawHeight
        });

        // Add signer name & audit stamp text underneath ONLY if explicitly enabled (default is false/clean)
        if (Boolean(sig.show_name) && sig.signer_name && sig.signer_name.trim()) {
          const auditText = `${sig.signer_name.trim()}${sig.signer_title ? ` (${sig.signer_title.trim()})` : ''}`;
          page.drawText(auditText, {
            x: Math.max(0, boxX),
            y: Math.max(2, (boxTopPdf - boxHeight) - 10),
            size: 8,
            font: font,
            color: rgb(0.2, 0.2, 0.2)
          });
        }
      } catch (err) {
        console.error(`Failed to embed signature ${sig.id}:`, err.message);
      }
    }

    const roomDir = path.dirname(sourceFilePath);
    const finalFilePath = path.join(roomDir, 'final_signed.pdf');
    const finalBytes = await pdfDoc.save();
    fs.writeFileSync(finalFilePath, finalBytes);

    return finalFilePath;
  }
};
