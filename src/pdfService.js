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
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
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

        // Add signer name & role/title text underneath ONLY if explicitly enabled (default is false/clean)
        if (Boolean(sig.show_name) && sig.signer_name && sig.signer_name.trim()) {
          const centerX = drawX + (drawWidth / 2);
          const nameText = sig.signer_name.trim();
          const nameSize = 8.5;
          const nameWidth = fontBold.widthOfTextAtSize(nameText, nameSize);
          const nameX = Math.max(0, centerX - (nameWidth / 2));
          const nameY = Math.max(2, (boxTopPdf - boxHeight) - 11);

          // Line 1: Signer Name (Bold, deep slate #0f172a)
          page.drawText(nameText, {
            x: nameX,
            y: nameY,
            size: nameSize,
            font: fontBold,
            color: rgb(0.06, 0.09, 0.16)
          });

          // Line 2: Signer Role / Title (Regular weight, muted slate #475569)
          if (sig.signer_title && sig.signer_title.trim()) {
            const titleText = sig.signer_title.trim();
            const titleSize = 7.5;
            const titleWidth = fontRegular.widthOfTextAtSize(titleText, titleSize);
            const titleX = Math.max(0, centerX - (titleWidth / 2));
            const titleY = Math.max(2, nameY - 9.5);

            page.drawText(titleText, {
              x: titleX,
              y: titleY,
              size: titleSize,
              font: fontRegular,
              color: rgb(0.28, 0.33, 0.41)
            });
          }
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
  },

  /**
   * Stamps signatures directly onto an in-memory PDF buffer and returns the resulting Uint8Array bytes.
   * Useful for ephemeral direct self-signing with zero disk footprint.
   */
  async stampPdfBuffer(sourceBytes, signatures) {
    const pdfDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const totalPages = pdfDoc.getPageCount();

    for (const sig of signatures) {
      const pageNumber = Number(sig.page || sig.pageIndex || 1);
      const pageIndex = Math.max(0, Math.min(totalPages - 1, pageNumber - 1));
      const page = pdfDoc.getPage(pageIndex);
      const { width: pageWidth, height: pageHeight } = page.getSize();

      // Extract raw base64 PNG data
      let base64Data = sig.signature_data || sig.dataUrl || sig.dataURL || '';
      if (base64Data.includes(',')) {
        base64Data = base64Data.split(',')[1];
      }
      if (!base64Data) continue;
      const imageBytes = Buffer.from(base64Data, 'base64');

      try {
        const pngImage = await pdfDoc.embedPng(imageBytes);

        const imgWidth = pngImage.width;
        const imgHeight = pngImage.height;
        const imgAspect = imgWidth / imgHeight;

        // Resolve normalized coordinates
        const xRatio = sig.x_ratio !== undefined ? sig.x_ratio : (sig.xPercent !== undefined ? sig.xPercent / 100 : (sig.x !== undefined ? sig.x / 100 : 0.1));
        const yRatio = sig.y_ratio !== undefined ? sig.y_ratio : (sig.yPercent !== undefined ? sig.yPercent / 100 : (sig.y !== undefined ? sig.y / 100 : 0.1));
        const wRatio = sig.width_ratio !== undefined ? sig.width_ratio : (sig.widthPercent !== undefined ? sig.widthPercent / 100 : (sig.width !== undefined ? sig.width / 100 : 0.25));
        const hRatio = sig.height_ratio !== undefined ? sig.height_ratio : (sig.heightPercent !== undefined ? sig.heightPercent / 100 : (sig.height !== undefined ? sig.height / 100 : 0.10));

        const boxWidth = wRatio * pageWidth;
        const boxHeight = hRatio * pageHeight;
        const boxX = xRatio * pageWidth;
        const boxTopPdf = pageHeight - (yRatio * pageHeight);

        // Aspect-ratio preservation
        const boxAspect = boxWidth / boxHeight;
        let drawWidth = boxWidth;
        let drawHeight = boxHeight;

        if (imgAspect > boxAspect) {
          drawWidth = boxWidth;
          drawHeight = boxWidth / imgAspect;
        } else {
          drawHeight = boxHeight;
          drawWidth = boxHeight * imgAspect;
        }

        const offsetX = (boxWidth - drawWidth) / 2;
        const offsetY = (boxHeight - drawHeight) / 2;

        const drawX = boxX + offsetX;
        const drawY = (boxTopPdf - boxHeight) + offsetY;

        page.drawImage(pngImage, {
          x: Math.max(0, drawX),
          y: Math.max(0, drawY),
          width: drawWidth,
          height: drawHeight
        });

        // Add signer name & role text if enabled
        const signerName = (sig.signer_name || sig.signerName || '').trim();
        const showName = Boolean(sig.show_name || sig.showName || sig.printText);

        if (showName && signerName) {
          const centerX = drawX + (drawWidth / 2);
          const nameSize = 8.5;
          const nameWidth = fontBold.widthOfTextAtSize(signerName, nameSize);
          const nameX = Math.max(0, centerX - (nameWidth / 2));
          const nameY = Math.max(2, (boxTopPdf - boxHeight) - 11);

          page.drawText(signerName, {
            x: nameX,
            y: nameY,
            size: nameSize,
            font: fontBold,
            color: rgb(0.06, 0.09, 0.16)
          });

          const signerTitle = (sig.signer_title || sig.signerTitle || '').trim();
          if (signerTitle) {
            const titleSize = 7.5;
            const titleWidth = fontRegular.widthOfTextAtSize(signerTitle, titleSize);
            const titleX = Math.max(0, centerX - (titleWidth / 2));
            const titleY = Math.max(2, nameY - 9.5);

            page.drawText(signerTitle, {
              x: titleX,
              y: titleY,
              size: titleSize,
              font: fontRegular,
              color: rgb(0.28, 0.33, 0.41)
            });
          }
        }
      } catch (err) {
        console.error('Failed to embed signature in stampPdfBuffer:', err.message);
      }
    }

    return await pdfDoc.save();
  }
};
