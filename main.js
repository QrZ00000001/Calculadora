document.addEventListener('DOMContentLoaded', () => {
    // --- Preloader Logic ---
    const preloader = document.getElementById('preloader');
    if (preloader) {
        window.addEventListener('load', () => {
            setTimeout(() => {
                preloader.classList.add('fade-out');
            }, 2000); // 2 seconds exactly
        });
    }

    // Inputs Column 1 (Costs)
    const paperRollPriceInput = document.getElementById('paper-roll-price');
    const inkBottlePriceInput = document.getElementById('ink-bottle-price');
    const salePriceM2Input = document.getElementById('sale-price-m2');
    const finishSelect = document.getElementById('finish');
    const finishValueInput = document.getElementById('finish-value');
    const paperSelect = document.getElementById('paper');
    const paperValueInput = document.getElementById('paper-value');
    const cuttingTypeEl = document.getElementById('cutting-type');
    const cuttingValueInput = document.getElementById('cutting-value');
    const ivaToggle = document.getElementById('iva-toggle');

    // Profile Elements
    const clientProfileSelect = document.getElementById('client-profile');
    const saveProfileBtn = document.getElementById('save-profile-btn');
    const deleteProfileBtn = document.getElementById('delete-profile-btn');
    let profiles = {};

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
    const totalSaleValueEl = document.getElementById('total-sale-value');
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
            debouncedCalculate();
        });
    }

    // --- Performance Optimization: Debounce ---
    let calculateTimeout;
    function debouncedCalculate() {
        clearTimeout(calculateTimeout);
        calculateTimeout = setTimeout(() => {
            calculate();
        }, 50); // 50ms delay is enough to feel instant but avoid spam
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
        data.inkBottle = inkBottlePriceInput.value;
        data.saleM2 = salePriceM2Input.value;
        data.paper = currentPaper;
        data.finish = currentFinish;
        data.sheetSize = sheetSizeSelect.value;
        data.mode = mode;
        data.iva = ivaToggle.checked;

        // Persistent Mappings (Create if they don't exist)
        if (!data.paperStore) data.paperStore = {};
        if (!data.finishStore) data.finishStore = {};
        if (!data.cuttingStore) data.cuttingStore = { unitario: '5.000', rollo: '2.000' };

        // Save current input values into their respective slots
        data.paperStore[currentPaper] = paperValueInput.value;
        data.finishStore[currentFinish] = finishValueInput.value;
        data.cuttingStore[mode] = cuttingValueInput.value;

        localStorage.setItem('calpro_saved_data', JSON.stringify(data));

        // Auto-save to 'general' profile if it's the active one
        const currentProfile = localStorage.getItem('calpro_current_profile') || 'general';
        if (currentProfile === 'general') {
            profiles['general'] = {
                paperRoll: data.paperRoll,
                inkBottle: data.inkBottle,
                saleM2: data.saleM2,
                iva: data.iva,
                paperStore: {...data.paperStore},
                finishStore: {...data.finishStore},
                cuttingStore: {...data.cuttingStore}
            };
            localStorage.setItem('calpro_profiles', JSON.stringify(profiles));
        }
    }

    // --- Profiles Logic ---
    function loadProfiles() {
        const savedProfiles = localStorage.getItem('calpro_profiles');
        if (savedProfiles) {
            profiles = JSON.parse(savedProfiles);
        } else {
            profiles = {};
        }
        const currentProfile = localStorage.getItem('calpro_current_profile') || 'general';
        updateProfileSelectUI(currentProfile);
    }

    function updateProfileSelectUI(selectedName = 'general') {
        clientProfileSelect.innerHTML = '<option value="general">General (Por defecto)</option>';
        
        for (const name in profiles) {
            if (name !== 'general') {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                clientProfileSelect.appendChild(opt);
            }
        }
        
        clientProfileSelect.value = selectedName;
        rebuildCustomSelect(clientProfileSelect);
        
        if (selectedName === 'general') {
            deleteProfileBtn.style.display = 'none';
        } else {
            deleteProfileBtn.style.display = 'flex';
        }
    }

    function saveProfile(name, updateUI = true) {
        const saved = localStorage.getItem('calpro_saved_data');
        let data = saved ? JSON.parse(saved) : {};
        
        data.paperRoll = paperRollPriceInput.value;
        data.inkBottle = inkBottlePriceInput.value;
        data.saleM2 = salePriceM2Input.value;
        data.iva = ivaToggle.checked;
        
        if (!data.paperStore) data.paperStore = {};
        if (!data.finishStore) data.finishStore = {};
        if (!data.cuttingStore) data.cuttingStore = { unitario: '5.000', rollo: '2.000' };

        data.paperStore[paperSelect.value] = paperValueInput.value;
        data.finishStore[finishSelect.value] = finishValueInput.value;
        const mode = document.querySelector('input[name="mode"]:checked').value;
        data.cuttingStore[mode] = cuttingValueInput.value;

        profiles[name] = {
            paperRoll: data.paperRoll,
            inkBottle: data.inkBottle,
            saleM2: data.saleM2,
            iva: data.iva,
            paperStore: {...data.paperStore},
            finishStore: {...data.finishStore},
            cuttingStore: {...data.cuttingStore}
        };
        
        localStorage.setItem('calpro_profiles', JSON.stringify(profiles));
        
        if (updateUI) {
            localStorage.setItem('calpro_current_profile', name);
            updateProfileSelectUI(name);
        }
    }

    function applyProfile(name) {
        const prof = profiles[name];
        if (prof) {
            paperRollPriceInput.value = prof.paperRoll || "";
            inkBottlePriceInput.value = prof.inkBottle || "";
            salePriceM2Input.value = prof.saleM2 || "";
            ivaToggle.checked = prof.iva || false;
            
            const saved = localStorage.getItem('calpro_saved_data');
            let data = saved ? JSON.parse(saved) : {};
            data.paperStore = {...prof.paperStore};
            data.finishStore = {...prof.finishStore};
            data.cuttingStore = {...prof.cuttingStore};
            localStorage.setItem('calpro_saved_data', JSON.stringify(data));
            
            paperValueInput.value = data.paperStore[paperSelect.value] || "0";
            finishValueInput.value = data.finishStore[finishSelect.value] || "0";
            const mode = document.querySelector('input[name="mode"]:checked').value;
            cuttingValueInput.value = data.cuttingStore[mode] || "0";
        }
        
        localStorage.setItem('calpro_current_profile', name);
        saveToStorage();
        calculate();
    }

    function loadFromStorage() {
        const saved = localStorage.getItem('calpro_saved_data');
        if (saved) {
            const data = JSON.parse(saved);
            paperRollPriceInput.value = data.paperRoll || "";
            inkBottlePriceInput.value = data.inkBottle || "";
            salePriceM2Input.value = data.saleM2 || "";
            
            paperSelect.value = data.paper || "blanco";
            finishSelect.value = data.finish || "ninguna";
            sheetSizeSelect.value = data.sheetSize || "45x115";
            ivaToggle.checked = data.iva || false;
            
            if (data.mode) {
                const radio = document.getElementById(data.mode);
                if (radio) radio.checked = true;
            }

            // Sync current inputs from their respective stores
            const currentMode = data.mode || 'unitario';
            const curPaper = data.paper || 'blanco';
            const curFinish = data.finish || 'ninguna';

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
        const inkBottlePrice = parseLocaleNumber(inkBottlePriceInput.value);   // Inversión (1L)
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
            drawVisualization(sheetW, sheetH, 0, 0, 0, 0, 0, false);
            return;
        }

        // 1. Geometry
        const margin = mode === 'unitario' ? 1.0 : 0.4;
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
        // Calculamos la tinta basándonos en 25ml por m2
        const inkCostPerM2 = inkBottlePrice * 0.025; // 0.025 L = 25ml
        const paperCostPerM2 = rollM2 > 0 ? (paperRollCost / rollM2) : 0;
        
        const baseCostPerM2 = paperCostPerM2 + inkCostPerM2;
        
        // --- VENTA (Precio al Cliente) ---
        // Base + Extras seleccionados
        const totalSalePriceM2 = baseSalePriceM2 + extraFinishSale + extraPaperSale + cuttingSale;
        
        const totalAreaUsedM2 = neededSheets * sheetAreaM2;
        
        let totalInvestment = totalAreaUsedM2 * baseCostPerM2;
        let totalSaleValue = totalAreaUsedM2 * totalSalePriceM2;
        let estimatedProfit = totalSaleValue - totalInvestment;

        // --- IVA Adjustment ---
        const ivaMultiplier = ivaToggle.checked ? 1.19 : 1.0;
        
        const displayTotalInvestment = totalInvestment * ivaMultiplier;
        const displayTotalSaleValue = totalSaleValue * ivaMultiplier;
        const displayEstimatedProfit = estimatedProfit * ivaMultiplier;
        const displaySalePriceM2 = totalSalePriceM2 * ivaMultiplier;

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
        costPerM2El.textContent = `$ ${formatLocaleNumber(displaySalePriceM2)}`; 
        totalInvestmentEl.textContent = `$ ${formatLocaleNumber(displayTotalInvestment)}`;
        totalSaleValueEl.textContent = `$ ${formatLocaleNumber(displayTotalSaleValue)}`;
        estimatedProfitEl.textContent = `$ ${formatLocaleNumber(displayEstimatedProfit)}`;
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
        totalSaleValueEl.textContent = '$ 0';
        estimatedProfitEl.textContent = '$ 0';
        usedM2El.textContent = '0.00 m²';
        calcDetails.textContent = 'Ingresa medidas para calcular';
    }

    let lastCanvasW = 0;
    let lastCanvasH = 0;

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

        // Batch Draw Margins
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.beginPath();
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                ctx.rect(c * drawAdjW, r * drawAdjH, drawAdjW, drawAdjH);
            }
        }
        ctx.fill();

        // Batch Draw Designs
        ctx.fillStyle = rotated ? '#ff3b30' : '#0066ff';
        ctx.beginPath();
        const rw = rotated ? drawItemH : drawItemW;
        const rh = rotated ? drawItemW : drawItemH;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                ctx.rect(c * drawAdjW + drawMargin, r * drawAdjH + drawMargin, rw, rh);
            }
        }
        ctx.fill();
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
        paperRollPriceInput, inkBottlePriceInput, salePriceM2Input, 
        widthInput, heightInput, sheetSizeSelect, targetQtyInput, targetM2Input,
        finishValueInput, paperValueInput, cuttingValueInput, ivaToggle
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
                debouncedCalculate();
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
        debouncedCalculate();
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
        debouncedCalculate();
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
        debouncedCalculate();
    }));
    
    // --- Custom Select Implementation ---
    function initCustomSelects() {
        const selects = document.querySelectorAll('select:not(.hidden-select)');
        
        selects.forEach(select => {
            const wrapper = document.createElement('div');
            wrapper.className = 'custom-select-wrapper';
            select.parentNode.insertBefore(wrapper, select);
            wrapper.appendChild(select);
            select.classList.add('hidden-select');

            const trigger = document.createElement('div');
            trigger.className = 'select-trigger';
            trigger.innerHTML = `<span>${select.options[select.selectedIndex].text}</span>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
            wrapper.appendChild(trigger);

            const optionsContainer = document.createElement('div');
            optionsContainer.className = 'select-options';
            wrapper.appendChild(optionsContainer);

            // Create options
            Array.from(select.options).forEach((opt, index) => {
                const optionDiv = document.createElement('div');
                optionDiv.className = 'select-option';
                if (index === select.selectedIndex) optionDiv.classList.add('selected');
                optionDiv.textContent = opt.text;
                optionDiv.dataset.value = opt.value;
                
                optionDiv.addEventListener('click', () => {
                    select.value = opt.value;
                    trigger.querySelector('span').textContent = opt.text;
                    
                    // Update classes
                    optionsContainer.querySelectorAll('.select-option').forEach(el => el.classList.remove('selected'));
                    optionDiv.classList.add('selected');
                    
                    optionsContainer.classList.remove('show');
                    trigger.classList.remove('active');
                    
                    // Trigger native events (both change and input to ensure all listeners fire)
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    select.dispatchEvent(new Event('input', { bubbles: true }));
                });
                optionsContainer.appendChild(optionDiv);
            });

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                // Close others
                document.querySelectorAll('.select-options').forEach(el => {
                    if (el !== optionsContainer) el.classList.remove('show');
                });
                document.querySelectorAll('.select-trigger').forEach(el => {
                    if (el !== trigger) el.classList.remove('active');
                });

                optionsContainer.classList.toggle('show');
                trigger.classList.toggle('active');
            });
        });

        // Close on click outside
        document.addEventListener('click', () => {
            document.querySelectorAll('.select-options').forEach(el => el.classList.remove('show'));
            document.querySelectorAll('.select-trigger').forEach(el => el.classList.remove('active'));
        });
    }

    function rebuildCustomSelect(select) {
        const wrapper = select.closest('.custom-select-wrapper');
        if (wrapper) {
            wrapper.parentNode.insertBefore(select, wrapper);
            wrapper.remove();
            select.classList.remove('hidden-select');
        }
        initCustomSelects(); 
    }

    function updateCustomSelectsUI() {
        const selects = document.querySelectorAll('select');
        selects.forEach(select => {
            const wrapper = select.closest('.custom-select-wrapper');
            if (wrapper) {
                const triggerSpan = wrapper.querySelector('.select-trigger span');
                const selectedOption = select.options[select.selectedIndex];
                if (triggerSpan && selectedOption) {
                    triggerSpan.textContent = selectedOption.text;
                }
                
                // Update selected class in options
                const options = wrapper.querySelectorAll('.select-option');
                options.forEach(opt => {
                    if (opt.dataset.value === select.value) {
                        opt.classList.add('selected');
                    } else {
                        opt.classList.remove('selected');
                    }
                });
            }
        });
    }

    // Profile Event Listeners
    saveProfileBtn.addEventListener('click', () => {
        const currentVal = clientProfileSelect.value;
        if (currentVal === 'general') {
            const newName = prompt("Ingresa el nombre del nuevo cliente/perfil:");
            if (newName && newName.trim() !== "" && newName.trim().toLowerCase() !== "general") {
                saveProfile(newName.trim());
                alert(`Perfil "${newName.trim()}" guardado correctamente.`);
            }
        } else {
            if (confirm(`¿Actualizar los valores guardados para el cliente "${currentVal}"?`)) {
                saveProfile(currentVal);
                alert(`Perfil "${currentVal}" actualizado.`);
            }
        }
    });

    deleteProfileBtn.addEventListener('click', () => {
        const currentVal = clientProfileSelect.value;
        if (currentVal !== 'general') {
            if (confirm(`¿Eliminar el perfil de "${currentVal}"?`)) {
                delete profiles[currentVal];
                localStorage.setItem('calpro_profiles', JSON.stringify(profiles));
                localStorage.setItem('calpro_current_profile', 'general');
                applyProfile('general');
                updateProfileSelectUI('general');
            }
        }
    });

    clientProfileSelect.addEventListener('change', (e) => {
        applyProfile(e.target.value);
        if (e.target.value === 'general') {
            deleteProfileBtn.style.display = 'none';
        } else {
            deleteProfileBtn.style.display = 'flex';
        }
    });

    // Initialize
    loadProfiles();
    initCustomSelects();
    loadFromStorage();
    updateCustomSelectsUI();
    document.querySelectorAll('.auto-format').forEach(setupAutoFormat);
    
    window.addEventListener('resize', debouncedCalculate);
    window.addEventListener('load', calculate); // Ensure final layout is correct
    
    // Delay initial calculation slightly to ensure CSS Media Queries are applied
    requestAnimationFrame(() => {
        calculate();
    });
});
