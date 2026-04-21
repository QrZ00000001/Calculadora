document.addEventListener('DOMContentLoaded', () => {
    // Inputs Column 1 (Costs)
    const paperRollPriceInput = document.getElementById('paper-roll-price');
    const inkTotalPriceInput = document.getElementById('ink-total-price');
    const salePriceM2Input = document.getElementById('sale-price-m2');
    const finishSelect = document.getElementById('finish');
    const finishValueInput = document.getElementById('finish-value');
    const paperSelect = document.getElementById('paper');
    const paperValueInput = document.getElementById('paper-value');
    const cuttingTypeEl = document.getElementById('cutting-type');
    const cuttingValueInput = document.getElementById('cutting-value');

    // Inputs Column 2 (Quantities)
    const widthInput = document.getElementById('width');
    const heightInput = document.getElementById('height');
    const sheetSizeSelect = document.getElementById('sheet-size');
    const targetQtyInput = document.getElementById('target-qty');
    const targetM2Input = document.getElementById('target-m2');
    const modeRadios = document.querySelectorAll('input[name="mode"]');

    // Outputs
    const totalCountEl = document.getElementById('total-count');
    const neededSheetsEl = document.getElementById('needed-sheets');
    const costPerM2El = document.getElementById('cost-per-m2');
    const totalInvestmentEl = document.getElementById('total-investment');
    const estimatedProfitEl = document.getElementById('estimated-profit');
    const usedM2El = document.getElementById('used-m2');
    const calcDetails = document.getElementById('calc-details');

    // Canvas
    const canvas = document.getElementById('viz-canvas');
    const ctx = canvas.getContext('2d');
    const vizInfo = document.getElementById('viz-info');

    // --- Helper Functions ---
    
    function parseLocaleNumber(val) {
        if (!val) return 0;
        return parseFloat(val.toString().replace(/\./g, '')) || 0;
    }

    function formatLocaleNumber(val) {
        return Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function setupAutoFormat(input) {
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, ''); 
            if (value !== "") {
                e.target.value = formatLocaleNumber(parseInt(value));
            }
            saveToStorage();
            calculate();
        });
    }

    // --- Persistence (LocalStorage) ---
    function saveToStorage() {
        const mode = document.querySelector('input[name="mode"]:checked').value;
        const currentPaper = paperSelect.value;
        const currentFinish = finishSelect.value;
        
        const saved = localStorage.getItem('calpro_saved_data');
        let data = saved ? JSON.parse(saved) : {};

        // General selections
        data.paperRoll = paperRollPriceInput.value;
        data.ink = inkTotalPriceInput.value;
        data.saleM2 = salePriceM2Input.value;
        data.paper = currentPaper;
        data.finish = currentFinish;
        data.sheetSize = sheetSizeSelect.value;
        data.mode = mode;

        // Persistent Mappings (Create if they don't exist)
        if (!data.paperStore) data.paperStore = {};
        if (!data.finishStore) data.finishStore = {};
        if (!data.cuttingStore) data.cuttingStore = { unitario: '5.000', rollo: '2.000' };

        // Save current input values into their respective slots
        data.paperStore[currentPaper] = paperValueInput.value;
        data.finishStore[currentFinish] = finishValueInput.value;
        data.cuttingStore[mode] = cuttingValueInput.value;

        localStorage.setItem('calpro_saved_data', JSON.stringify(data));
    }

    function loadFromStorage() {
        const saved = localStorage.getItem('calpro_saved_data');
        if (saved) {
            const data = JSON.parse(saved);
            paperRollPriceInput.value = data.paperRoll || "";
            inkTotalPriceInput.value = data.ink || "";
            salePriceM2Input.value = data.saleM2 || "";
            
            paperSelect.value = data.paper || "blanco";
            finishSelect.value = data.finish || "barniz";
            sheetSizeSelect.value = data.sheetSize || "45x115";
            
            if (data.mode) {
                const radio = document.getElementById(data.mode);
                if (radio) radio.checked = true;
            }

            // Sync current inputs from their respective stores
            const currentMode = data.mode || 'unitario';
            const curPaper = data.paper || 'blanco';
            const curFinish = data.finish || 'barniz';

            if (data.paperStore) paperValueInput.value = data.paperStore[curPaper] || "0";
            if (data.finishStore) finishValueInput.value = data.finishStore[curFinish] || "0";
            if (data.cuttingStore) cuttingValueInput.value = data.cuttingStore[currentMode] || (currentMode === 'unitario' ? '5.000' : '2.000');
        }
    }

    // --- Business Logic ---

    function calculate() {
        const mode = document.querySelector('input[name="mode"]:checked').value;
        const currentLabel = cuttingTypeEl.textContent;
        const newLabel = mode === 'unitario' ? 'Corte Pasado' : 'Medio Corte';
        
        if (currentLabel !== newLabel) {
            cuttingTypeEl.textContent = newLabel;
        }

        // Data Extraction
        const paperRollCost = parseLocaleNumber(paperRollPriceInput.value); // Inversión
        const inkTotalCost = parseLocaleNumber(inkTotalPriceInput.value);   // Inversión
        const baseSalePriceM2 = parseLocaleNumber(salePriceM2Input.value); // Venta Base
        
        // Adicionales que INCREMENTAN el precio de Venta al cliente
        const extraFinishSale = parseLocaleNumber(finishValueInput.value);
        const extraPaperSale = parseLocaleNumber(paperValueInput.value);
        const cuttingSale = parseLocaleNumber(cuttingValueInput.value);

        const w = parseFloat(widthInput.value) || 0;
        const h = parseFloat(heightInput.value) || 0;
        const targetQty = parseInt(targetQtyInput.value) || 0;
        const targetM2 = parseFloat(targetM2Input.value) || 0;
        const [sheetW, sheetH] = sheetSizeSelect.value.split('x').map(Number);

        vizInfo.textContent = `${sheetW} x ${sheetH} cm`;

        if (w <= 0 || h <= 0) {
            resetOutputs();
            clearCanvas();
            return;
        }

        // 1. Geometry
        const margin = mode === 'unitario' ? 1.6 : 0.4;
        const adjW = w + margin;
        const adjH = h + margin;

        const fit1_W = Math.floor(sheetW / adjW);
        const fit1_H = Math.floor(sheetH / adjH);
        const total1 = Math.max(0, fit1_W * fit1_H);

        const fit2_W = Math.floor(sheetW / adjH);
        const fit2_H = Math.floor(sheetH / adjW);
        const total2 = Math.max(0, fit2_W * fit2_H);

        let unitsPerSheet, cols, rows, isRotated;
        if (total1 >= total2) {
            unitsPerSheet = total1; cols = fit1_W; rows = fit1_H; isRotated = false;
        } else {
            unitsPerSheet = total2; cols = fit2_W; rows = fit2_H; isRotated = true;
        }

        // 2. Quantity Logic (Qty vs M2)
        const sheetAreaM2 = (sheetW * sheetH) / 10000;
        let neededSheets = 0;

        if (targetM2 > 0) {
            neededSheets = Math.ceil(targetM2 / sheetAreaM2);
            const totalItemsProduced = neededSheets * unitsPerSheet;
            targetQtyInput.placeholder = `Equivale a ${totalItemsProduced} stickers`;
        } else if (targetQty > 0 && unitsPerSheet > 0) {
            neededSheets = Math.ceil(targetQty / unitsPerSheet);
            targetQtyInput.placeholder = "Ej: 500";
        }

        const finalTotalStickers = neededSheets * unitsPerSheet;

        // 3. Financial Logic
        const rollM2 = 50 * (sheetW / 100);
        
        // --- INVERSIÓN (Tus Costes) ---
        // Solo papel y tinta base
        const baseCostPerM2 = rollM2 > 0 ? (paperRollCost + inkTotalCost) / rollM2 : 0;
        
        // --- VENTA (Precio al Cliente) ---
        // Base + Extras seleccionados
        const totalSalePriceM2 = baseSalePriceM2 + extraFinishSale + extraPaperSale + cuttingSale;
        
        const totalAreaUsedM2 = neededSheets * sheetAreaM2;
        
        const totalInvestment = totalAreaUsedM2 * baseCostPerM2;
        const totalSaleValue = totalAreaUsedM2 * totalSalePriceM2;
        const estimatedProfit = totalSaleValue - totalInvestment;

        // 4. UI Updates
        animateNumber(totalCountEl, unitsPerSheet);
        animateNumber(neededSheetsEl, neededSheets);
        
        if (targetM2 > 0) {
             totalCountEl.parentElement.querySelector('.res-label').textContent = 'Stickers Totales';
             animateNumber(totalCountEl, finalTotalStickers);
        } else {
             totalCountEl.parentElement.querySelector('.res-label').textContent = 'Por Pliego';
        }

        // Mostramos el precio de venta final por M2 que se le cobra al cliente
        costPerM2El.textContent = `$ ${formatLocaleNumber(totalSalePriceM2)}`; 
        totalInvestmentEl.textContent = `$ ${formatLocaleNumber(totalInvestment)}`;
        estimatedProfitEl.textContent = `$ ${formatLocaleNumber(estimatedProfit)}`;
        usedM2El.textContent = `${totalAreaUsedM2.toFixed(2)} m²`;

        calcDetails.innerHTML = `
            ${isRotated ? 'Rotado 90° para optimizar' : 'Posición normal'}<br>
            Medida real: ${adjW.toFixed(1)} x ${adjH.toFixed(1)} cm
        `;

        drawVisualization(sheetW, sheetH, w, h, margin, cols, rows, isRotated);
    }

    function resetOutputs() {
        totalCountEl.textContent = '0';
        neededSheetsEl.textContent = '0';
        costPerM2El.textContent = '$ 0';
        totalInvestmentEl.textContent = '$ 0';
        estimatedProfitEl.textContent = '$ 0';
        usedM2El.textContent = '0.00 m²';
        calcDetails.textContent = 'Ingresa medidas para calcular';
    }

    function drawVisualization(sW, sH, itemW, itemH, margin, cols, rows, rotated) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.parentElement.getBoundingClientRect();
        const padding = 100;
        const scale = Math.min((rect.width - padding) / sW, (rect.height - padding) / sH);
        
        canvas.width = sW * scale * dpr;
        canvas.height = sH * scale * dpr;
        canvas.style.width = `${sW * scale}px`;
        canvas.style.height = `${sH * scale}px`;
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sW * scale, sH * scale);

        const drawAdjW = ((rotated ? itemH : itemW) + margin) * scale;
        const drawAdjH = ((rotated ? itemW : itemH) + margin) * scale;
        const drawItemW = itemW * scale;
        const drawItemH = itemH * scale;
        const drawMargin = (margin / 2) * scale;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = c * drawAdjW;
                const y = r * drawAdjH;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
                ctx.fillRect(x, y, drawAdjW, drawAdjH);
                ctx.fillStyle = rotated ? '#ff3b30' : '#0071e3';
                ctx.fillRect(x + drawMargin, y + drawMargin, rotated ? drawItemH : drawItemW, rotated ? drawItemW : drawItemH);
            }
        }
    }

    function animateNumber(element, target) {
        let current = parseInt(element.textContent) || 0;
        const start = current;
        const range = target - start;
        if (range === 0) { element.textContent = target; return; }
        const duration = 400;
        let startTime = null;
        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);
            element.textContent = Math.floor(start + range * progress);
            if (progress < 1) window.requestAnimationFrame(step);
        }
        window.requestAnimationFrame(step);
    }

    function clearCanvas() { ctx.clearRect(0, 0, canvas.width, canvas.height); }

    // Observers
    const allInputs = [
        paperRollPriceInput, inkTotalPriceInput, salePriceM2Input, 
        widthInput, heightInput, sheetSizeSelect, targetQtyInput, targetM2Input,
        finishValueInput, paperValueInput, cuttingValueInput
    ];

    // Clear Target M2 if Target Qty is changed
    targetQtyInput.addEventListener('input', () => {
        if (targetQtyInput.value !== "") targetM2Input.value = "";
    });

    // Clear Target Qty if Target M2 is changed
    targetM2Input.addEventListener('input', () => {
        if (targetM2Input.value !== "") targetQtyInput.value = "";
    });
    
    allInputs.forEach(input => {
        if (!input.classList.contains('auto-format')) {
            input.addEventListener('input', () => {
                saveToStorage();
                calculate();
            });
        }
    });

    // Handle selection changes safely
    paperSelect.addEventListener('change', (e) => {
        const saved = localStorage.getItem('calpro_saved_data');
        if (saved) {
            const data = JSON.parse(saved);
            const paper = e.target.value;
            paperValueInput.value = (data.paperStore && data.paperStore[paper] !== undefined) ? data.paperStore[paper] : "0";
        } else {
            paperValueInput.value = "0";
        }
        saveToStorage();
        calculate();
    });

    finishSelect.addEventListener('change', (e) => {
        const saved = localStorage.getItem('calpro_saved_data');
        if (saved) {
            const data = JSON.parse(saved);
            const finish = e.target.value;
            finishValueInput.value = (data.finishStore && data.finishStore[finish] !== undefined) ? data.finishStore[finish] : "0";
        } else {
            finishValueInput.value = "0";
        }
        saveToStorage();
        calculate();
    });

    modeRadios.forEach(radio => radio.addEventListener('change', (e) => {
        const mode = e.target.value;
        const saved = localStorage.getItem('calpro_saved_data');
        
        if (saved) {
            const data = JSON.parse(saved);
            if (data.cuttingStore && data.cuttingStore[mode] !== undefined) {
                cuttingValueInput.value = data.cuttingStore[mode];
            } else {
                cuttingValueInput.value = mode === 'unitario' ? '5.000' : '2.000';
            }
        } else {
            cuttingValueInput.value = mode === 'unitario' ? '5.000' : '2.000';
        }
        
        cuttingTypeEl.textContent = mode === 'unitario' ? 'Corte Pasado' : 'Medio Corte';

        saveToStorage();
        calculate();
    }));
    
    // Initialize
    loadFromStorage();
    document.querySelectorAll('.auto-format').forEach(setupAutoFormat);
    window.addEventListener('resize', calculate);
    calculate();
});
