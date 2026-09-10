// Removed static import to prevent load blocking
// import { generatePDF } from './pdf-generator';

const STATE = {
    currentTab: 'cadastro',
    parts: [],
    photos: [], // New: Store array of base64 images
    reports: JSON.parse(localStorage.getItem('lc_reports') || '[]')
};

// DOM Elements
const tabs = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');
const form = document.getElementById('equipmentForm');
const photoInput = document.getElementById('photoInput');
const photoPreview = document.getElementById('photoPreview');
const photoCounter = document.getElementById('photoCounter'); // New
const partsList = document.getElementById('partsList');
const addPartBtn = document.getElementById('addPartBtn');
const generatePdfBtn = document.getElementById('generatePdfBtn');
const reportsList = document.getElementById('reportsList');
const searchInput = document.getElementById('searchInput');

// --- TABS LOGIC ---
const newReportBtn = document.getElementById('newReportBtn');
const saveBtn = document.getElementById('saveBtn');

// --- TABS LOGIC ---
tabs.forEach(btn => {
    btn.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tabPanes.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');

        if (btn.dataset.tab === 'busca') {
            renderReports();
        }
    });
});

// --- NEW REPORT / CLEAR FORM ---
newReportBtn.addEventListener('click', () => {
    resetForm();
    alert('Formulário limpo para novo relatório.');
});

function resetForm() {
    form.reset();
    STATE.parts = [];
    STATE.photos = []; // Clear photos
    generatePdfBtn.disabled = true;
    delete generatePdfBtn.dataset.currentId;
    delete form.dataset.editingId; // Clear editing ID
    saveBtn.textContent = 'Salvar Equipamento';
    renderPhotos(); // Clear preview grid
    renderParts();
    document.querySelector('input[name="locationStatus"][value="Na Base"]').checked = true;
}

// --- HELPER: Image Compression ---
function compressImage(base64Str, maxWidth = 800, quality = 0.7) {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = base64Str;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let w = img.width;
            let h = img.height;

            if (w > maxWidth) {
                h = Math.round(h * (maxWidth / w));
                w = maxWidth;
            }

            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve(base64Str); // Fallback
    });
}

// --- PHOTO HANDLER ---
function renderPhotos() {
    photoPreview.innerHTML = STATE.photos.map((photo, index) => `
        <div class="photo-item">
            <img src="${photo}" alt="Foto ${index + 1}">
            <button type="button" class="photo-remove" onclick="window.removePhoto(${index})">×</button>
        </div>
    `).join('');

    photoCounter.textContent = `${STATE.photos.length}/5`;

    // Disable input if max reached
    if (STATE.photos.length >= 5) {
        photoInput.disabled = true;
    } else {
        photoInput.disabled = false;
    }
}

window.removePhoto = (index) => {
    STATE.photos.splice(index, 1);
    renderPhotos();
};

photoInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // Filter for only images since we removed the HTML check (to avoid forcing camera)
    // Note: some devices might not give 'type' on initial selection if it's from camera? 
    // Usually they do. If type is empty, we risk it and try to process.
    const imageFiles = files.filter(f => !f.type || f.type.startsWith('image/'));

    if (imageFiles.length === 0) {
        alert("Por favor, selecione apenas arquivos de imagem.");
        photoInput.value = '';
        return;
    }

    const remainingSlots = 5 - STATE.photos.length;
    if (imageFiles.length > remainingSlots) {
        alert(`Você só pode adicionar mais ${remainingSlots} fotos. O excesso será ignorado.`);
    }

    const filesToProcess = imageFiles.slice(0, remainingSlots);

    for (const file of filesToProcess) {
        // Double check extension if type was empty, just sanity check
        if (file.type && !file.type.startsWith('image/')) continue;

        await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = async (event) => {
                const original = event.target.result;
                try {
                    const compressed = await compressImage(original);
                    STATE.photos.push(compressed);
                } catch (err) {
                    console.error("Compression failed", err);
                    STATE.photos.push(original);
                }
                resolve();
            };
            reader.readAsDataURL(file);
        });
    }

    renderPhotos();
    photoInput.value = '';
});

// --- PARTS LOGIC ---
addPartBtn.addEventListener('click', () => {
    const nameInput = document.getElementById('partName');
    const qtyInput = document.getElementById('partQuantity');
    const name = nameInput.value;
    const qty = qtyInput.value;

    if (name && qty) {
        STATE.parts.push({ name, quantity: qty });
        renderParts();
        nameInput.value = '';
        qtyInput.value = 1;
    } else {
        alert('Preencha o nome e quantidade da peça.');
    }
});

function renderParts() {
    partsList.innerHTML = STATE.parts.map((p, index) => `
    <li>${p.name} - Qtd: ${p.quantity} <button type="button" onclick="window.removePart(${index})" style="color:red;margin-left:10px;">X</button></li>
  `).join('');
}

window.removePart = (index) => {
    STATE.parts.splice(index, 1);
    renderParts();
}

// --- FORM SUBMISSION (CREATE/UPDATE) ---
form.addEventListener('submit', (e) => {
    e.preventDefault();

    const editingId = form.dataset.editingId ? parseInt(form.dataset.editingId) : null;
    const locationStatus = document.querySelector('input[name="locationStatus"]:checked').value;

    const formData = {
        id: editingId || Date.now(), // Keep ID if editing, else new
        clientName: document.getElementById('clientName').value,
        equipmentName: document.getElementById('equipmentName').value,
        serialNumber: document.getElementById('serialNumber').value,
        model: document.getElementById('model').value,
        withdrawalDate: document.getElementById('withdrawalDate').value,
        returnDate: document.getElementById('returnDate').value,
        withdrawnBy: document.getElementById('withdrawnBy').value,
        repairedBy: document.getElementById('repairedBy').value,
        returnedBy: document.getElementById('returnedBy').value,
        status: document.getElementById('status').value,
        problemDescription: document.getElementById('problemDescription').value,
        serviceExecuted: document.getElementById('serviceExecuted').value,
        observations: document.getElementById('observations').value,
        locationStatus: locationStatus,
        parts: [...STATE.parts],
        photos: [...STATE.photos], // Store array
        createdAt: editingId ? (STATE.reports.find(r => r.id === editingId).createdAt) : new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    if (editingId) {
        // UPDATE Existing
        const index = STATE.reports.findIndex(r => r.id === editingId);
        if (index !== -1) {
            STATE.reports[index] = formData;
        }
        alert('Equipamento atualizado com sucesso!');
    } else {
        // CREATE New
        STATE.reports.unshift(formData);
        alert('Equipamento salvo com sucesso!');
    }

    // Persist
    localStorage.setItem('lc_reports', JSON.stringify(STATE.reports));

    // Enable PDF
    generatePdfBtn.disabled = false;
    generatePdfBtn.dataset.currentId = formData.id;

    // Set editing mode ON after save (so subsequent saves are updates)
    form.dataset.editingId = formData.id;
    saveBtn.textContent = 'Atualizar Equipamento';
});

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 1500);
}

// --- PDF & WHATSAPP ---
generatePdfBtn.addEventListener('click', async () => {
    const id = parseInt(generatePdfBtn.dataset.currentId);
    const data = STATE.reports.find(r => r.id === id);

    if (!data) return;

    try {
        // Dynamic import to isolate module errors
        const module = await import('./pdf-generator.js');
        const generatePDF = module.generatePDF;

        const doc = await generatePDF(data);
        const pdfBlob = doc.output('blob');

        const safeName = `${data.clientName}_${data.equipmentName}`.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        const dateStr = new Date().toISOString().slice(0, 10);
        const filename = `relatorio_${safeName}_${dateStr}.pdf`;
        const file = new File([pdfBlob], filename, { type: 'application/pdf' });

        // 1. Sempre salva automaticamente o PDF na memória do celular/computador
        downloadBlob(pdfBlob, filename);

        // Detect Mobile Device
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

        // 2. Tenta compartilhar diretamente via WhatsApp/Sistema
        if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: 'Relatório Técnico - LC Automação',
                    text: `Relatório de Manutenção: ${data.equipmentName} - ${data.clientName}`
                });
                console.log('Compartilhado e salvo na memória com sucesso');
            } catch (shareErr) {
                if (shareErr.name === 'AbortError') {
                    console.log('Usuário cancelou compartilhamento, mas o PDF já está salvo no aparelho');
                } else {
                    console.error('Erro no compartilhamento nativo:', shareErr);
                    fallbackWhatsappLink(data);
                }
            }
        } else {
            // Desktop fallback
            fallbackWhatsappLink(data);
        }

    } catch (err) {
        alert("Erro Crítico ao gerar PDF: " + err.message);
        console.error(err);
    }
});

function fallbackWhatsappLink(data) {
    const text = `*RELATÓRIO LC AUTOMAÇÃO*\n` +
        `--------------------------------\n` +
        `*Cliente:* ${data.clientName}\n` +
        `*Equipamento:* ${data.equipmentName}\n` +
        `*Defeito:* ${data.problemDescription}\n` +
        `*Serviço:* ${data.serviceExecuted || 'Em análise'}\n` +
        `*Status:* ${data.status}\n` +
        `--------------------------------\n` +
        `_O arquivo PDF detalhado foi salvo no seu dispositivo._`;

    const waLink = `https://wa.me/?text=${encodeURIComponent(text)}`;

    setTimeout(() => {
        if (confirm("📄 PDF Salvo com sucesso no seu dispositivo!\n\nDeseja abrir o WhatsApp para enviar os detalhes ao cliente?")) {
            window.open(waLink, '_blank');
        }
    }, 500);
}

// --- BACKUP SYSTEM ---
const btnBackup = document.getElementById('btnBackup');
const btnRestoreTrigger = document.getElementById('btnRestoreTrigger');
const fileRestore = document.getElementById('fileRestore');

// 1. Export (Backup)
if (btnBackup) {
    btnBackup.addEventListener('click', () => {
        const dataStr = JSON.stringify(STATE.reports, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);

        const date = new Date().toISOString().slice(0, 10);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_lc_automacao_${date}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        alert("Backup baixado! Guarde este arquivo em segurança (Google Drive, Pendrive, etc).");
    });
}

// 2. Import (Restore) Trigger
if (btnRestoreTrigger) {
    btnRestoreTrigger.addEventListener('click', () => {
        if (confirm("ATENÇÃO: Restaurar um backup vai SUBSTITUIR todos os relatórios atuais pelos do arquivo.\n\nTem certeza?")) {
            fileRestore.click();
        }
    });
}

// 3. File Handler
if (fileRestore) {
    fileRestore.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedData = JSON.parse(event.target.result);
                if (Array.isArray(importedData)) {
                    // Restore
                    STATE.reports = importedData;
                    localStorage.setItem('lc_reports', JSON.stringify(STATE.reports));
                    renderReports();
                    alert(`Sucesso! ${importedData.length} relatórios foram restaurados.`);
                } else {
                    alert("Arquivo inválido. O formato deve ser uma lista de relatórios.");
                }
            } catch (err) {
                alert("Erro ao ler o arquivo de backup: " + err.message);
            }
        };
        reader.readAsText(file);
        // Reset input so same file can be selected again if needed
        fileRestore.value = '';
    });
}

// --- SEARCH & REPORTS ---
const searchBtn = document.getElementById('searchBtn');

function renderReports() {
    const filter = searchInput.value.toLowerCase();
    const filtered = STATE.reports.filter(r =>
        r.clientName.toLowerCase().includes(filter) ||
        r.equipmentName.toLowerCase().includes(filter) ||
        (r.serialNumber && r.serialNumber.toLowerCase().includes(filter)) // Added serial search
    );

    if (filtered.length === 0) {
        reportsList.innerHTML = '<p class="empty-state">Nenhum relatório encontrado.</p>';
        return;
    }

    reportsList.innerHTML = filtered.map(r => `
    <div class="report-card" onclick="window.loadReport(${r.id})">
      <h4>${r.clientName} - ${r.equipmentName}</h4>
      <span>Status: ${r.status}</span>
      <span style="font-size: 0.75rem; color: #888;">Local: ${r.locationStatus}</span>
    </div>
  `).join('');
}

window.loadReport = (id) => {
    const report = STATE.reports.find(r => r.id === id);
    if (!report) return;

    resetForm(); // Clear first

    // Set Edit Mode
    form.dataset.editingId = report.id;
    saveBtn.textContent = 'Atualizar Equipamento';

    document.querySelector('[data-tab="cadastro"]').click();

    document.getElementById('clientName').value = report.clientName;
    document.getElementById('equipmentName').value = report.equipmentName;
    document.getElementById('serialNumber').value = report.serialNumber;
    document.getElementById('model').value = report.model;
    document.getElementById('withdrawalDate').value = report.withdrawalDate;
    document.getElementById('returnDate').value = report.returnDate;
    document.getElementById('withdrawnBy').value = report.withdrawnBy;
    document.getElementById('repairedBy').value = report.repairedBy;
    document.getElementById('returnedBy').value = report.returnedBy;
    document.getElementById('status').value = report.status;
    document.getElementById('problemDescription').value = report.problemDescription;
    document.getElementById('serviceExecuted').value = report.serviceExecuted;
    document.getElementById('observations').value = report.observations;

    // Radio Button Location
    const radios = document.getElementsByName('locationStatus');
    for (const radio of radios) {
        if (radio.value === report.locationStatus) {
            radio.checked = true;
        }
    }

    STATE.parts = report.parts || [];
    renderParts();

    // MIGRATION: Handle old 'photo' (single) vs new 'photos' (array)
    // If 'photos' exists, use it. If not, but 'photo' exists, wrap it.
    if (report.photos && Array.isArray(report.photos)) {
        STATE.photos = [...report.photos];
    } else if (report.photo) {
        STATE.photos = [report.photo];
    } else {
        STATE.photos = [];
    }
    renderPhotos();

    generatePdfBtn.disabled = false;
    generatePdfBtn.dataset.currentId = report.id;
};

searchInput.addEventListener('input', renderReports);
if (searchBtn) searchBtn.addEventListener('click', renderReports);

// Ensure globals are set only once
if (!window.removePart) {
    window.removePart = (index) => {
        STATE.parts.splice(index, 1);
        renderParts();
    };
}
// Ensure removePhoto global
if (!window.removePhoto) {
    window.removePhoto = (index) => {
        STATE.photos.splice(index, 1);
        renderPhotos();
    };
}

