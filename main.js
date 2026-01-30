// Removed static import to prevent load blocking
// import { generatePDF } from './pdf-generator';

const STATE = {
    currentTab: 'cadastro',
    parts: [],
    photoData: null,
    reports: JSON.parse(localStorage.getItem('lc_reports') || '[]')
};

// DOM Elements
document.getElementById('js-status').style.display = 'block';
document.getElementById('js-status').style.background = 'green';
document.getElementById('js-status').textContent = 'Sistema Pronto';

const tabs = document.querySelectorAll('.tab-btn');
const tabPanes = document.querySelectorAll('.tab-pane');
const form = document.getElementById('equipmentForm');
const photoInput = document.getElementById('photoInput');
const photoPreview = document.getElementById('photoPreview');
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
    STATE.photoData = null;
    generatePdfBtn.disabled = true;
    delete generatePdfBtn.dataset.currentId;
    delete form.dataset.editingId; // Clear editing ID
    saveBtn.textContent = 'Salvar Equipamento';
    photoPreview.innerHTML = '';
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
photoInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = async (event) => {
            const original = event.target.result;
            try {
                // Compress before setting state
                const compressed = await compressImage(original);
                STATE.photoData = compressed;
                photoPreview.innerHTML = `<img src="${STATE.photoData}" alt="Preview">`;
            } catch (err) {
                console.error("Compression failed", err);
                // Fallback
                STATE.photoData = original;
                photoPreview.innerHTML = `<img src="${STATE.photoData}" alt="Preview">`;
            }
        };
        reader.readAsDataURL(file);
    }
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
        photo: STATE.photoData,
        createdAt: editingId ? (STATE.reports.find(r => r.id === editingId).createdAt) : new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    if (editingId) {
        // UPDATE Existing
        const index = STATE.reports.findIndex(r => r.id === editingId);
        if (index !== -1) {
            STATE.reports[index] = formData;
            // Move to top to show as most recent? Optional.
            // STATE.reports.splice(index, 1);
            // STATE.reports.unshift(formData);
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


        const url = URL.createObjectURL(pdfBlob);

        const a = document.createElement('a');
        a.href = url;
        const safeName = `${data.clientName}_${data.equipmentName}`.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        a.download = `relatorio_${safeName}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        const text = `*RELATÓRIO LC AUTOMAÇÃO*\n` +
            `--------------------------------\n` +
            `*Cliente:* ${data.clientName}\n` +
            `*Equipamento:* ${data.equipmentName}\n` +
            `*Defeito:* ${data.problemDescription}\n` +
            `*Serviço:* ${data.serviceExecuted || 'Em análise'}\n` +
            `*Status:* ${data.status}\n` +
            `--------------------------------\n` +
            `_O arquivo PDF detalhado foi baixado neste computador. Por favor, anexe-o a esta conversa._`;

        const waLink = `https://wa.me/?text=${encodeURIComponent(text)}`;

        // Alert user about procedure
        setTimeout(() => {
            alert("📄 PDF GERADO COM SUCESSO!\n\n1. O arquivo PDF foi baixado automaticamente.\n2. O WhatsApp abrirá agora.\n3. NÃO ESQUEÇA de clicar no clipe (Anexar) e selecionar o PDF baixado para enviar ao cliente.");
            window.open(waLink, '_blank');
        }, 500); // Small delay to let PDF download start
    } catch (err) {
        alert("Erro Crítico ao carregar módulo PDF: " + err.message);
        console.error(err);
    }
});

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

    STATE.photoData = report.photo;
    if (report.photo) {
        photoPreview.innerHTML = `<img src="${report.photo}" alt="Preview">`;
    }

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
} else {
    // If it exists, update the implementation closes over current STATE
    window.removePart = (index) => {
        STATE.parts.splice(index, 1);
        renderParts();
    };
}

