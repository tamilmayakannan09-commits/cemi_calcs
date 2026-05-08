// ── Atomic masses database (g/mol) ──
const ATOMIC_MASSES = {
    H:1.008, He:4.0026, Li:6.94, Be:9.0122, B:10.81, C:12.011,
    N:14.007, O:15.999, F:18.998, Ne:20.180, Na:22.990, Mg:24.305,
    Al:26.982, Si:28.085, P:30.974, S:32.06, Cl:35.45, K:39.098,
    Ar:39.95, Ca:40.078, Fe:55.845, Cu:63.546, Zn:65.38,
    Br:79.904, Ag:107.868, I:126.904, Ba:137.327, Au:196.967
};

// ── Chemical compounds database for pH calculation ──
const CHEMICALS = {
    // Strong acids — fully dissociate
    'HCl':      { name:'Hydrochloric Acid',    type:'strong_acid', hFactor:1 },
    'HNO3':     { name:'Nitric Acid',          type:'strong_acid', hFactor:1 },
    'H2SO4':    { name:'Sulfuric Acid',        type:'strong_acid', hFactor:2 },
    'HBr':      { name:'Hydrobromic Acid',     type:'strong_acid', hFactor:1 },
    'HI':       { name:'Hydroiodic Acid',      type:'strong_acid', hFactor:1 },
    'HClO4':    { name:'Perchloric Acid',      type:'strong_acid', hFactor:1 },
    // Weak acids — use Ka for equilibrium
    'CH3COOH':  { name:'Acetic Acid',          type:'weak_acid',   Ka:1.8e-5 },
    'HF':       { name:'Hydrofluoric Acid',    type:'weak_acid',   Ka:6.8e-4 },
    'H2CO3':    { name:'Carbonic Acid',        type:'weak_acid',   Ka:4.3e-7 },
    'H3PO4':    { name:'Phosphoric Acid',      type:'weak_acid',   Ka:7.5e-3 },
    'HCN':      { name:'Hydrocyanic Acid',     type:'weak_acid',   Ka:6.2e-10 },
    // Strong bases — fully dissociate
    'NaOH':     { name:'Sodium Hydroxide',     type:'strong_base', ohFactor:1 },
    'KOH':      { name:'Potassium Hydroxide',  type:'strong_base', ohFactor:1 },
    'Ca(OH)2':  { name:'Calcium Hydroxide',    type:'strong_base', ohFactor:2 },
    'Ba(OH)2':  { name:'Barium Hydroxide',     type:'strong_base', ohFactor:2 },
    // Weak bases — use Kb for equilibrium
    'NH3':      { name:'Ammonia',              type:'weak_base',   Kb:1.8e-5 },
    'NaHCO3':   { name:'Sodium Bicarbonate',   type:'weak_base',   Kb:2.4e-8 },
    // Neutral
    'NaCl':     { name:'Sodium Chloride',      type:'neutral' },
    'H2O':      { name:'Pure Water',           type:'neutral' }
};

// ── Quick-fill helpers ──
function setFormula(f) {
    document.getElementById('formulaInput').value = f;
    calculateMolecularWeight();
}

function quickPH(chem, conc) {
    document.getElementById('chemInput').value = chem;
    document.getElementById('concInput').value = conc;
    updateChemHint();
    calculatePH();
}

// ── Chemical formula autocomplete hints ──
function updateChemHint() {
    const input = document.getElementById('chemInput').value.trim();
    const hintDiv = document.getElementById('chemHint');

    if (!input) {
        const all = Object.entries(CHEMICALS).map(([key, val]) =>
            `<span class="match" onclick="pickChem('${key}')">${key} (${val.name})</span>`
        ).join(' ');
        hintDiv.innerHTML = `Supported: ${all}`;
        return;
    }

    const upper = input.toUpperCase();
    const matches = Object.entries(CHEMICALS).filter(([key, val]) =>
        key.toUpperCase().includes(upper) || val.name.toUpperCase().includes(upper)
    );

    if (matches.length === 0) {
        hintDiv.innerHTML = `<span style="color:var(--red)">⚠ "${input}" not found in database. Check spelling.</span>`;
    } else if (matches.length === 1 && matches[0][0].toUpperCase() === upper) {
        const [key, val] = matches[0];
        hintDiv.innerHTML = `<span style="color:var(--green)">✓ ${val.name} (${val.type.replace('_',' ')})</span>`;
    } else {
        const chips = matches.map(([key, val]) =>
            `<span class="match" onclick="pickChem('${key}')">${key}</span>`
        ).join(' ');
        hintDiv.innerHTML = `Did you mean: ${chips}`;
    }
}

function pickChem(key) {
    document.getElementById('chemInput').value = key;
    updateChemHint();
    document.getElementById('concInput').focus();
}

// ── Event listeners (guarded per page) ──
document.addEventListener('DOMContentLoaded', () => {
    // pH page listeners
    const chemInput = document.getElementById('chemInput');
    if (chemInput) {
        chemInput.addEventListener('input', updateChemHint);
        chemInput.addEventListener('focus', updateChemHint);
        chemInput.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('concInput').focus(); });
    }

    const concInput = document.getElementById('concInput');
    if (concInput) concInput.addEventListener('keydown', e => { if (e.key === 'Enter') calculatePH(); });

    // Molecular Weight page listener
    const formulaInput = document.getElementById('formulaInput');
    if (formulaInput) formulaInput.addEventListener('keydown', e => { if (e.key === 'Enter') calculateMolecularWeight(); });

    // Molarity page — lookup field
    const lookupInput = document.getElementById('molarFormulaLookup');
    if (lookupInput) lookupInput.addEventListener('keydown', e => { if (e.key === 'Enter') lookupMW(); });
});

// ═══════════════════════════════════════════════════════
// ── MOLECULAR WEIGHT CALCULATOR ──
// ═══════════════════════════════════════════════════════

function calculateMolecularWeight() {
    const formula = document.getElementById('formulaInput').value.trim();
    const resultArea = document.getElementById('molResult');
    if (!formula) return;

    const pattern = /([A-Z][a-z]*)(\d*)/g;
    const elements = [];
    let match, totalMass = 0;

    while ((match = pattern.exec(formula)) !== null) {
        const [, el, qtyStr] = match;
        if (!el) continue;
        if (!(el in ATOMIC_MASSES)) {
            resultArea.classList.remove('hidden');
            document.getElementById('molWeightValue').textContent = '—';
            document.getElementById('molBreakdown').innerHTML = `<div class="error-msg">❌ Unknown element: <strong>${el}</strong></div>`;
            return;
        }
        const qty = qtyStr ? parseInt(qtyStr) : 1;
        const mass = ATOMIC_MASSES[el] * qty;
        totalMass += mass;
        elements.push({ el, qty, atomicMass: ATOMIC_MASSES[el], mass });
    }

    if (!elements.length) {
        resultArea.classList.remove('hidden');
        document.getElementById('molWeightValue').textContent = '—';
        document.getElementById('molBreakdown').innerHTML = `<div class="error-msg">❌ Invalid formula. Use format like H2O, C6H12O6</div>`;
        return;
    }

    document.getElementById('molWeightValue').textContent = totalMass.toFixed(3);
    let rows = elements.map(e =>
        `<tr><td>${e.el}</td><td>${e.qty}</td><td>${e.atomicMass.toFixed(3)}</td><td>${e.mass.toFixed(3)}</td></tr>`
    ).join('');

    document.getElementById('molBreakdown').innerHTML = `
        <table>
            <thead><tr><th>Element</th><th>Count</th><th>Atomic Mass</th><th>Subtotal</th></tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
    resultArea.classList.remove('hidden');

    // Save to history
    addToHistory('molecular', formula, `${totalMass.toFixed(3)} g/mol`);
}

// ═══════════════════════════════════════════════════════
// ── pH CALCULATOR ──
// ═══════════════════════════════════════════════════════

function calculatePH() {
    const chemKey = document.getElementById('chemInput').value.trim();
    const input = document.getElementById('concInput').value.trim();
    const resultArea = document.getElementById('phResult');

    if (!chemKey) { showPhError('Please enter a chemical formula (e.g. HCl, NaOH, H2SO4)'); return; }
    if (!input) { showPhError('Please enter the concentration in mol/L (e.g. 0.1)'); return; }

    let chem = CHEMICALS[chemKey];
    if (!chem) {
        const found = Object.entries(CHEMICALS).find(([k]) => k.toUpperCase() === chemKey.toUpperCase());
        if (found) { chem = found[1]; }
        else { showPhError(`"${chemKey}" not found. Supported: ${Object.keys(CHEMICALS).join(', ')}`); return; }
    }

    const conc = parseFloat(input);
    if (isNaN(conc) || conc <= 0) { showPhError('Concentration must be a positive number (e.g. 0.1 or 1e-4)'); return; }

    let hPlus, ph, method;

    switch (chem.type) {
        case 'strong_acid':
            hPlus = conc * chem.hFactor;
            ph = -Math.log10(hPlus);
            method = `Strong acid: fully dissociates → [H⁺] = ${chem.hFactor > 1 ? chem.hFactor + ' × ' : ''}C = ${hPlus.toExponential(2)} M`;
            break;
        case 'weak_acid':
            hPlus = Math.sqrt(chem.Ka * conc);
            ph = -Math.log10(hPlus);
            method = `Weak acid: Ka = ${chem.Ka.toExponential(1)}, [H⁺] = √(Ka × C) = ${hPlus.toExponential(2)} M`;
            break;
        case 'strong_base':
            const ohMinus = conc * chem.ohFactor;
            const pOH = -Math.log10(ohMinus);
            ph = 14 - pOH;
            hPlus = Math.pow(10, -ph);
            method = `Strong base: fully dissociates → [OH⁻] = ${chem.ohFactor > 1 ? chem.ohFactor + ' × ' : ''}C = ${ohMinus.toExponential(2)} M, pOH = ${pOH.toFixed(2)}`;
            break;
        case 'weak_base':
            const ohFromBase = Math.sqrt(chem.Kb * conc);
            const pOHweak = -Math.log10(ohFromBase);
            ph = 14 - pOHweak;
            hPlus = Math.pow(10, -ph);
            method = `Weak base: Kb = ${chem.Kb.toExponential(1)}, [OH⁻] = √(Kb × C) = ${ohFromBase.toExponential(2)} M`;
            break;
        case 'neutral':
            ph = 7.0;
            hPlus = 1e-7;
            method = `Neutral solution: pH = 7.00`;
            break;
    }

    const phClamped = Math.max(0, Math.min(14, ph));

    let nature, natureColor;
    if (ph < 6.5) { nature = 'Acidic'; natureColor = '#ef4444'; }
    else if (ph > 7.5) { nature = 'Basic / Alkaline'; natureColor = '#6366f1'; }
    else { nature = 'Neutral'; natureColor = '#10b981'; }

    document.getElementById('phValue').textContent = ph.toFixed(2);
    document.getElementById('phValue').style.color = natureColor;
    document.getElementById('phNature').textContent = nature;
    document.getElementById('phMarker').style.left = `calc(${(phClamped / 14) * 100}% - 7px)`;

    document.getElementById('phInfo').innerHTML = `
        <table>
            <thead><tr><th>Property</th><th>Value</th></tr></thead>
            <tbody>
                <tr><td>Compound</td><td><strong>${chem.name}</strong> (${chemKey})</td></tr>
                <tr><td>Concentration</td><td>${conc.toExponential(2)} mol/L</td></tr>
                <tr><td>Method</td><td>${method}</td></tr>
                <tr><td>H⁺ Concentration</td><td>${hPlus.toExponential(2)} mol/L</td></tr>
                <tr><td>pH Value</td><td>${ph.toFixed(4)}</td></tr>
                <tr><td>pOH Value</td><td>${(14 - ph).toFixed(4)}</td></tr>
                <tr><td>OH⁻ Concentration</td><td>${Math.pow(10, -(14 - ph)).toExponential(2)} mol/L</td></tr>
                <tr><td>Nature</td><td style="color:${natureColor};font-weight:600">${nature}</td></tr>
            </tbody>
        </table>`;
    resultArea.classList.remove('hidden');

    // Save to history
    addToHistory('ph', `${chem.name} (${chemKey}) at ${conc} M`, `pH = ${ph.toFixed(2)} (${nature})`);
}

function showPhError(msg) {
    const resultArea = document.getElementById('phResult');
    resultArea.classList.remove('hidden');
    document.getElementById('phValue').textContent = '—';
    document.getElementById('phValue').style.color = '';
    document.getElementById('phNature').textContent = '—';
    document.getElementById('phInfo').innerHTML = `<div class="error-msg">❌ ${msg}</div>`;
}

// ═══════════════════════════════════════════════════════
// ── MOLARITY & DILUTION CALCULATOR ──
// ═══════════════════════════════════════════════════════

function switchMolarityMode(mode) {
    document.querySelectorAll('#molaritySubTabs .sub-tab').forEach(b => b.classList.remove('active'));
    document.querySelector(`#molaritySubTabs [data-mode="${mode}"]`).classList.add('active');
    document.querySelectorAll('.conc-mode').forEach(p => p.classList.remove('active'));
    document.getElementById('mode-' + mode).classList.add('active');
}

// Helper: compute MW from formula string
function computeMW(formula) {
    const pattern = /([A-Z][a-z]*)(\d*)/g;
    let match, total = 0;
    while ((match = pattern.exec(formula)) !== null) {
        const [, el, qtyStr] = match;
        if (!el) continue;
        if (!(el in ATOMIC_MASSES)) return null;
        const qty = qtyStr ? parseInt(qtyStr) : 1;
        total += ATOMIC_MASSES[el] * qty;
    }
    return total > 0 ? total : null;
}

function lookupMW() {
    const formula = document.getElementById('molarFormulaLookup').value.trim();
    if (!formula) return;
    const mw = computeMW(formula);
    if (mw) {
        document.getElementById('molarMWInput').value = mw.toFixed(3);
        document.getElementById('molarMWInput').style.borderColor = 'var(--green)';
        setTimeout(() => document.getElementById('molarMWInput').style.borderColor = '', 1500);
    } else {
        document.getElementById('molarMWInput').placeholder = 'Formula not recognized';
        setTimeout(() => document.getElementById('molarMWInput').placeholder = 'e.g. 58.44 (NaCl)', 2000);
    }
}

function quickMolarity(mass, mw, vol) {
    document.getElementById('molarMassInput').value = mass;
    document.getElementById('molarMWInput').value = mw;
    document.getElementById('molarVolInput').value = vol;
    calculateMolarity();
}

function calculateMolarity() {
    const mass = parseFloat(document.getElementById('molarMassInput').value);
    const mw = parseFloat(document.getElementById('molarMWInput').value);
    const vol = parseFloat(document.getElementById('molarVolInput').value);
    const resultArea = document.getElementById('molarityResult');

    if (isNaN(mass) || mass <= 0) { showMolarityError('Enter a valid solute mass (positive number).'); return; }
    if (isNaN(mw) || mw <= 0)     { showMolarityError('Enter a valid molar mass. Use the Lookup button to auto-fill.'); return; }
    if (isNaN(vol) || vol <= 0)    { showMolarityError('Enter a valid solution volume (positive number).'); return; }

    const moles = mass / mw;
    const molarity = moles / vol;

    document.getElementById('molarityValue').textContent = molarity.toFixed(4);
    document.getElementById('molarityBreakdown').innerHTML = `
        <table>
            <thead><tr><th>Step</th><th>Calculation</th><th>Result</th></tr></thead>
            <tbody>
                <tr><td>Moles of solute</td><td>n = ${mass} g ÷ ${mw} g/mol</td><td><strong>${moles.toFixed(4)} mol</strong></td></tr>
                <tr><td>Molarity</td><td>M = ${moles.toFixed(4)} mol ÷ ${vol} L</td><td><strong>${molarity.toFixed(4)} M</strong></td></tr>
            </tbody>
        </table>`;
    resultArea.classList.remove('hidden');

    // Save to history
    addToHistory('molarity', `${mass}g / ${mw} g·mol⁻¹ in ${vol}L`, `${molarity.toFixed(4)} M`);
}

function showMolarityError(msg) {
    const resultArea = document.getElementById('molarityResult');
    resultArea.classList.remove('hidden');
    document.getElementById('molarityValue').textContent = '—';
    document.getElementById('molarityBreakdown').innerHTML = `<div class="error-msg">❌ ${msg}</div>`;
}

// ── Dilution Calculator (C₁V₁ = C₂V₂) ──

function quickDilution(c1, v1, c2, v2) {
    document.getElementById('dilC1').value = c1;
    document.getElementById('dilV1').value = v1;
    document.getElementById('dilC2').value = c2;
    document.getElementById('dilV2').value = v2;
    calculateDilution();
}

function calculateDilution() {
    const fields = ['dilC1', 'dilV1', 'dilC2', 'dilV2'];
    const labels = ['C₁', 'V₁', 'C₂', 'V₂'];
    const units  = ['M', 'L', 'M', 'L'];
    const vals = fields.map(id => document.getElementById(id).value.trim());
    const resultArea = document.getElementById('dilutionResult');

    const blanks = vals.map((v, i) => v === '' ? i : -1).filter(i => i >= 0);

    if (blanks.length === 0) { showDilutionError('Leave one field blank — that\'s the value to be solved.'); return; }
    if (blanks.length > 1) { showDilutionError('Only one field should be left blank. Fill in three values.'); return; }

    const blankIdx = blanks[0];
    const nums = vals.map((v, i) => i === blankIdx ? null : parseFloat(v));

    for (let i = 0; i < 4; i++) {
        if (i !== blankIdx && (isNaN(nums[i]) || nums[i] <= 0)) {
            showDilutionError(`${labels[i]} must be a positive number.`); return;
        }
    }

    let solved;
    switch (blankIdx) {
        case 0: solved = (nums[2] * nums[3]) / nums[1]; break;
        case 1: solved = (nums[2] * nums[3]) / nums[0]; break;
        case 2: solved = (nums[0] * nums[1]) / nums[3]; break;
        case 3: solved = (nums[0] * nums[1]) / nums[2]; break;
    }

    document.getElementById('dilutionValue').textContent = solved.toFixed(4);
    document.getElementById('dilutionUnit').textContent = `${units[blankIdx]} (${labels[blankIdx]})`;

    const display = nums.map((v, i) => i === blankIdx ? `<strong style="color:var(--green)">${solved.toFixed(4)}</strong>` : v.toFixed(4));

    document.getElementById('dilutionBreakdown').innerHTML = `
        <table>
            <thead><tr><th>Variable</th><th>Value</th></tr></thead>
            <tbody>
                <tr><td>C₁ (Initial Concentration)</td><td>${display[0]} M</td></tr>
                <tr><td>V₁ (Initial Volume)</td><td>${display[1]} L</td></tr>
                <tr><td>C₂ (Final Concentration)</td><td>${display[2]} M</td></tr>
                <tr><td>V₂ (Final Volume)</td><td>${display[3]} L</td></tr>
                <tr><td>Verification</td><td>${(blankIdx <= 1 ? solved : nums[0]).toFixed(4)} × ${(blankIdx === 1 ? solved : nums[1]).toFixed(4)} = ${(blankIdx === 2 ? solved : nums[2]).toFixed(4)} × ${(blankIdx === 3 ? solved : nums[3]).toFixed(4)}</td></tr>
            </tbody>
        </table>`;
    resultArea.classList.remove('hidden');

    // Save to history
    addToHistory('dilution', `Solved ${labels[blankIdx]}`, `${labels[blankIdx]} = ${solved.toFixed(4)} ${units[blankIdx]}`);
}

function showDilutionError(msg) {
    const resultArea = document.getElementById('dilutionResult');
    resultArea.classList.remove('hidden');
    document.getElementById('dilutionValue').textContent = '—';
    document.getElementById('dilutionUnit').textContent = '';
    document.getElementById('dilutionBreakdown').innerHTML = `<div class="error-msg">❌ ${msg}</div>`;
}

// ═══════════════════════════════════════════════════════
// ── MASS-MOLE-PARTICLES CONVERTER ──
// ═══════════════════════════════════════════════════════

const AVOGADRO = 6.02214076e23;

function switchMMMode(mode) {
    document.querySelectorAll('#mmModeTabs .sub-tab').forEach(b => b.classList.remove('active'));
    document.querySelector(`#mmModeTabs [data-mode="${mode}"]`).classList.add('active');
    document.querySelectorAll('#panel-massmole .conc-mode, .conc-mode[id^="mode-mm-"]').forEach(p => p.classList.remove('active'));
    document.getElementById('mode-' + mode).classList.add('active');
}

function quickMassMole(formula, mode, value) {
    document.getElementById('mmFormulaInput').value = formula;
    switchMMMode('mm-' + mode);
    if (mode === 'mass')      document.getElementById('mmMassInput').value = value;
    if (mode === 'moles')     document.getElementById('mmMolesInput').value = value;
    if (mode === 'particles') document.getElementById('mmParticlesInput').value = value;
    calculateMassMole(mode);
}

function calculateMassMole(knownType) {
    const formula = document.getElementById('mmFormulaInput').value.trim();
    const resultArea = document.getElementById('massMoleResult');

    if (!formula) { showMassMoleError('Enter a chemical formula (e.g. H2O, NaCl).'); return; }

    const mw = computeMW(formula);
    if (!mw) { showMassMoleError(`Could not parse formula "${formula}". Check for unknown elements.`); return; }

    let mass, moles, particles;

    switch (knownType) {
        case 'mass': {
            const val = parseFloat(document.getElementById('mmMassInput').value);
            if (isNaN(val) || val <= 0) { showMassMoleError('Enter a valid mass (positive number).'); return; }
            mass = val; moles = mass / mw; particles = moles * AVOGADRO;
            break;
        }
        case 'moles': {
            const val = parseFloat(document.getElementById('mmMolesInput').value);
            if (isNaN(val) || val <= 0) { showMassMoleError('Enter a valid number of moles (positive number).'); return; }
            moles = val; mass = moles * mw; particles = moles * AVOGADRO;
            break;
        }
        case 'particles': {
            const val = parseFloat(document.getElementById('mmParticlesInput').value);
            if (isNaN(val) || val <= 0) { showMassMoleError('Enter a valid number of particles (e.g. 6.022e23).'); return; }
            particles = val; moles = particles / AVOGADRO; mass = moles * mw;
            break;
        }
    }

    document.getElementById('mmResM').textContent = mass.toFixed(4);
    document.getElementById('mmResN').textContent = moles.toFixed(6);
    document.getElementById('mmResP').textContent = particles.toExponential(4);

    document.getElementById('massMoleBreakdown').innerHTML = `
        <table>
            <thead><tr><th>Step</th><th>Calculation</th><th>Result</th></tr></thead>
            <tbody>
                <tr><td>Molecular Weight</td><td>MW of ${formula}</td><td><strong>${mw.toFixed(3)} g/mol</strong></td></tr>
                <tr><td>Mass</td><td>${knownType === 'mass' ? '<em>(given)</em>' : knownType === 'moles' ? `${moles.toFixed(6)} mol × ${mw.toFixed(3)} g/mol` : `(${particles.toExponential(3)} ÷ ${AVOGADRO.toExponential(3)}) × ${mw.toFixed(3)}`}</td><td><strong>${mass.toFixed(4)} g</strong></td></tr>
                <tr><td>Moles</td><td>${knownType === 'moles' ? '<em>(given)</em>' : knownType === 'mass' ? `${mass.toFixed(4)} g ÷ ${mw.toFixed(3)} g/mol` : `${particles.toExponential(3)} ÷ ${AVOGADRO.toExponential(3)}`}</td><td><strong>${moles.toFixed(6)} mol</strong></td></tr>
                <tr><td>Particles</td><td>${knownType === 'particles' ? '<em>(given)</em>' : `${moles.toFixed(6)} mol × ${AVOGADRO.toExponential(3)}`}</td><td><strong>${particles.toExponential(4)}</strong></td></tr>
            </tbody>
        </table>`;
    resultArea.classList.remove('hidden');

    // Save to history
    addToHistory('massmole', `${formula} — ${knownType}: ${knownType === 'mass' ? mass+'g' : knownType === 'moles' ? moles+' mol' : particles.toExponential(2)}`, `Mass: ${mass.toFixed(4)}g | Moles: ${moles.toFixed(6)} | Particles: ${particles.toExponential(3)}`);
}

function showMassMoleError(msg) {
    const resultArea = document.getElementById('massMoleResult');
    resultArea.classList.remove('hidden');
    document.getElementById('mmResM').textContent = '—';
    document.getElementById('mmResN').textContent = '—';
    document.getElementById('mmResP').textContent = '—';
    document.getElementById('massMoleBreakdown').innerHTML = `<div class="error-msg">❌ ${msg}</div>`;
}

// ═══════════════════════════════════════════════════════
// ── CALCULATION HISTORY SYSTEM ──
// ═══════════════════════════════════════════════════════

const HISTORY_KEY = 'chemcalc_history';

function getHistory() {
    try {
        return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    } catch { return []; }
}

function saveHistory(history) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function addToHistory(type, input, result) {
    const history = getHistory();
    history.unshift({
        id: Date.now(),
        type: type,
        input: input,
        result: result,
        timestamp: new Date().toISOString()
    });
    // Keep max 100 entries
    if (history.length > 100) history.pop();
    saveHistory(history);
}

// ── History Page Rendering ──

let currentFilter = 'all';

function filterHistory(filter) {
    currentFilter = filter;
    document.querySelectorAll('#historyFilterTabs .sub-tab').forEach(b => b.classList.remove('active'));
    document.querySelector(`#historyFilterTabs [data-filter="${filter}"]`).classList.add('active');
    renderHistory();
}

function renderHistory() {
    const listEl = document.getElementById('historyList');
    const emptyEl = document.getElementById('historyEmpty');
    const actionsEl = document.getElementById('historyActions');
    const statsEl = document.getElementById('historyStats');
    if (!listEl) return; // Not on history page

    const allHistory = getHistory();
    const filtered = currentFilter === 'all' ? allHistory : allHistory.filter(h => h.type === currentFilter);

    // Stats
    const counts = {};
    allHistory.forEach(h => { counts[h.type] = (counts[h.type] || 0) + 1; });
    statsEl.innerHTML = `
        <span class="stat-chip">Total: ${allHistory.length}</span>
        ${Object.entries(counts).map(([type, count]) =>
            `<span class="stat-chip">${typeLabel(type)}: ${count}</span>`
        ).join('')}
    `;

    if (filtered.length === 0) {
        listEl.innerHTML = '';
        emptyEl.classList.remove('hidden');
        if (allHistory.length === 0) actionsEl.classList.add('hidden');
        else actionsEl.classList.remove('hidden');
        return;
    }

    emptyEl.classList.add('hidden');
    actionsEl.classList.remove('hidden');

    listEl.innerHTML = filtered.map(item => `
        <div class="history-item" data-id="${item.id}">
            <span class="history-badge badge-${item.type}">${typeLabel(item.type)}</span>
            <div class="history-body">
                <div class="history-input">${escapeHTML(item.input)}</div>
                <div class="history-result">${escapeHTML(item.result)}</div>
                <div class="history-time">${formatTime(item.timestamp)}</div>
            </div>
            <button class="history-delete" title="Delete" onclick="deleteHistoryItem(${item.id})">&#10005;</button>
        </div>
    `).join('');
}

function typeLabel(type) {
    const labels = { molecular: 'Molecular Wt', ph: 'pH', molarity: 'Molarity', dilution: 'Dilution', massmole: 'Mass-Mole' };
    return labels[type] || type;
}

function formatTime(iso) {
    const d = new Date(iso);
    const date = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    return `${date} at ${time}`;
}

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function deleteHistoryItem(id) {
    const history = getHistory().filter(h => h.id !== id);
    saveHistory(history);
    renderHistory();
}

function clearHistory() {
    if (confirm('Are you sure you want to clear all calculation history?')) {
        localStorage.removeItem(HISTORY_KEY);
        renderHistory();
    }
}

function exportHistory() {
    const history = getHistory();
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chemcalc_history_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
}
