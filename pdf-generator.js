import { jsPDF } from 'jspdf';

export async function generatePDF(data) {
    try {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        const margin = 10;
        const usefulWidth = pageWidth - (margin * 2);

        // Compact Layout Settings
        const config = {
            baseFont: 9,      // Smaller font
            headerH: 6,       // Smaller section headers
            fieldH: 10,       // Smaller field boxes
            colors: {
                primary: [0, 74, 153],
                secondary: [100, 100, 100],
                headerBg: [240, 240, 240],
                border: [200, 200, 200]
            }
        };

        // --- HELPER FUNCTIONS ---

        const drawSectionHeader = (title, x, y, w) => {
            const h = config.headerH;
            doc.setFillColor(...config.colors.headerBg);
            doc.setDrawColor(...config.colors.border);
            doc.rect(x, y, w, h, 'FD');

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.setTextColor(...config.colors.primary);
            doc.text(title.toUpperCase(), x + 2, y + 4.5);
            return h;
        };

        const drawFieldBox = (label, value, x, y, w) => {
            const h = config.fieldH;
            doc.setDrawColor(...config.colors.border);
            doc.rect(x, y, w, h);

            // Label
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6);
            doc.setTextColor(...config.colors.secondary);
            doc.text(label.toUpperCase(), x + 2, y + 3);

            // Value
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(0);

            // Simple overflow check
            const textWidth = doc.getTextWidth(String(value || ""));
            if (textWidth > w - 4) {
                doc.setFontSize(7); // Shrink to fit
            }
            doc.text(String(value || "-"), x + 2, y + 7.5);
            return h;
        };

        const drawTextBox = (label, value, x, y, w, h) => {
            doc.setDrawColor(...config.colors.border);
            doc.rect(x, y, w, h);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(...config.colors.secondary);
            doc.text(label.toUpperCase(), x + 2, y + 4);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(0);

            const splitText = doc.splitTextToSize(String(value || "-"), w - 4);
            doc.text(splitText, x + 2, y + 8);
            return h;
        };

        let currentY = margin;

        // --- 1. HEADER ---
        doc.setDrawColor(...config.colors.primary);
        doc.setLineWidth(0.5);
        doc.rect(margin, currentY, usefulWidth, 20); // Compact header box

        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.setTextColor(...config.colors.primary);
        doc.text("LC AUTOMAÇÃO INDUSTRIAL", margin + 5, currentY + 10);

        doc.setFontSize(9);
        doc.setTextColor(...config.colors.secondary);
        doc.text("Controle de Equipamentos", margin + 5, currentY + 16);

        doc.setFontSize(8);
        doc.setTextColor(0);
        const reportDate = new Date().toLocaleDateString('pt-BR');
        doc.text(`Data: ${reportDate}`, pageWidth - margin - 5, currentY + 8, { align: 'right' });
        doc.text(`ID: #${data.id || 'N/A'}`, pageWidth - margin - 5, currentY + 14, { align: 'right' });

        currentY += 24; // Margin after header

        // --- 2. CLIENT ---
        drawSectionHeader("Dados do Cliente", margin, currentY, usefulWidth);
        currentY += config.headerH;

        drawFieldBox("Cliente", data.clientName, margin, currentY, usefulWidth);
        currentY += config.fieldH;

        // --- 3. EQUIPMENT ---
        currentY += 4;
        drawSectionHeader("Dados do Equipamento", margin, currentY, usefulWidth);
        currentY += config.headerH;

        const col3 = usefulWidth / 3;
        drawFieldBox("Equipamento", data.equipmentName, margin, currentY, col3);
        drawFieldBox("Nº de Série", data.serialNumber, margin + col3, currentY, col3);
        drawFieldBox("Modelo", data.model, margin + (col3 * 2), currentY, col3);
        currentY += config.fieldH;

        const col4 = usefulWidth / 4;
        const formatDate = (d) => d ? d.split('-').reverse().join('/') : '-';

        drawFieldBox("Retirada", formatDate(data.withdrawalDate), margin, currentY, col4);
        drawFieldBox("Devolução", formatDate(data.returnDate), margin + col4, currentY, col4);
        drawFieldBox("Status", data.status, margin + (col4 * 2), currentY, col4);
        drawFieldBox("Local", data.locationStatus, margin + (col4 * 3), currentY, col4);
        currentY += config.fieldH;

        // --- Responsibles ---
        const col3Resp = usefulWidth / 3;
        drawFieldBox("Retirado por", data.withdrawnBy, margin, currentY, col3Resp);
        drawFieldBox("Consertado Por", data.repairedBy, margin + col3Resp, currentY, col3Resp);
        drawFieldBox("Devolvido por", data.returnedBy, margin + (col3Resp * 2), currentY, col3Resp);
        currentY += config.fieldH;

        // --- 4. DETAILS ---
        currentY += 4;
        drawSectionHeader("Detalhes Técnicos", margin, currentY, usefulWidth);
        currentY += config.headerH;

        // Compact text boxes
        drawTextBox("Problema Relatado", data.problemDescription, margin, currentY, usefulWidth, 15);
        currentY += 15;

        drawTextBox("Serviço Executado", data.serviceExecuted, margin, currentY, usefulWidth, 20);
        currentY += 20;

        drawTextBox("Observações", data.observations, margin, currentY, usefulWidth, 10);
        currentY += 10;

        // --- 5. PARTS ---
        currentY += 4;
        drawSectionHeader("Peças Solicitadas", margin, currentY, usefulWidth);
        currentY += config.headerH;

        // Table Header
        doc.setFillColor(230);
        doc.rect(margin, currentY, usefulWidth, 6, 'F');
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.text("Item", margin + 2, currentY + 4);
        doc.text("Qtd", pageWidth - margin - 10, currentY + 4);
        currentY += 6;

        if (data.parts && data.parts.length > 0) {
            doc.setFont("helvetica", "normal");
            data.parts.forEach((part) => {
                doc.setDrawColor(220);
                doc.rect(margin, currentY, usefulWidth, 6);
                doc.text(part.name, margin + 2, currentY + 4);
                doc.text(String(part.quantity), pageWidth - margin - 10, currentY + 4);
                currentY += 6;
            });
        } else {
            // Empty state row
            doc.setDrawColor(220);
            doc.rect(margin, currentY, usefulWidth, 6);
            doc.setFont("helvetica", "italic");
            doc.setTextColor(150);
            doc.text("Nenhuma peça registrada neste relatorio.", margin + 2, currentY + 4);
            doc.setTextColor(0);
            currentY += 6;
        }

        // --- 6. PHOTOS (Multiple) ---
        // Gather all photos (new array or backward compatibility single photo)
        let photosToRender = [];
        if (data.photos && Array.isArray(data.photos) && data.photos.length > 0) {
            photosToRender = data.photos;
        } else if (data.photo) {
            photosToRender = [data.photo];
        }

        if (photosToRender.length > 0) {
            // Check if we need a new page or have space
            // 70mm is a rough estimate for a row of photos
            if (currentY > pageHeight - 60) {
                doc.addPage();
                currentY = margin;
                // Redraw Basic Header on new page? (Optional, maybe just title)
                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);
                doc.text("FOTOS DO EQUIPAMENTO", margin, currentY + 5);
                currentY += 10;
            } else {
                currentY += 4;
                drawSectionHeader("Fotos do Equipamento", margin, currentY, usefulWidth);
                currentY += config.headerH + 2;
            }

            // Grid Config
            const photoW = 45; // Width of each photo
            const photoH = 45; // Height
            const gap = 5;
            const photosPerRow = 3;

            let xOffset = margin;

            photosToRender.forEach((photoBase64, index) => {
                // Check if we need new line for photo
                if (index > 0 && index % photosPerRow === 0) {
                    currentY += photoH + gap;
                    xOffset = margin; // Reset X

                    // Page check inside loop
                    if (currentY + photoH > pageHeight - margin) {
                        doc.addPage();
                        currentY = margin + 10;
                        xOffset = margin;
                    }
                }

                try {
                    doc.addImage(photoBase64, "JPEG", xOffset, currentY, photoW, photoH, undefined, 'FAST');
                    // Draw border around photo
                    doc.setDrawColor(200);
                    doc.rect(xOffset, currentY, photoW, photoH);
                } catch (e) {
                    console.error("Error adding image index " + index, e);
                    doc.rect(xOffset, currentY, photoW, photoH);
                    doc.text("Erro img", xOffset + 5, currentY + 20);
                }

                xOffset += photoW + gap;
            });

            // Advance Y after last row
            currentY += photoH + 5;
        }



        return doc;
    } catch (err) {
        alert("Erro ao gerar PDF: " + err.message);
        console.error(err);
        throw err;
    }
}
