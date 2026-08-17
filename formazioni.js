// =============================================
// LEGA RONCHESE — Storico Classifica & Statistiche
// =============================================

// Aggiunge 'stats' a SECTION_IDS se non presente
if (typeof SECTION_IDS !== 'undefined' && !SECTION_IDS.includes('stats')) {
    const idx = SECTION_IDS.indexOf('regolamento');
    if (idx !== -1) SECTION_IDS.splice(idx, 0, 'stats');
    else SECTION_IDS.push('stats');
}

// ---- CACHE ----
window.lrStatsCache    = {};  // { season: [players] }
window.lrStoricoCache  = {};  // { season: { allPartite, maxGiornata } }

// =============================================
// PERCORSO FILE STATISTICHE
// ./statistiche/2025-26/Statistiche_Fantacalcio_Stagione_2025_26.xlsx
// =============================================
function statisticheUrl(season) {
    // season es: "2025-26"
    // cartella: statistiche/2025-26/
    // file: Statistiche_Fantacalcio_Stagione_2025_26.xlsx
    const s = season.replace(/-/g, '_');
    const url = `./statistiche/${season}/Statistiche_Fantacalcio_Stagione_${s}.xlsx`;
    console.log('[Stats] URL:', url);
    return url;
}

// =============================================
// PARSER STATISTICHE
// Usa colonna R (ruolo classico: P/D/C/T/A)
// =============================================
function parseStatistiche(arrayBuffer) {
    const wb = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = wb.SheetNames.includes('Tutti') ? 'Tutti' : wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1 });

    let headerRow = -1, headers = {};
    for (let i = 0; i < rows.length; i++) {
        if (rows[i] && rows[i].some(c => String(c || '').trim() === 'Nome')) {
            headerRow = i;
            rows[i].forEach((c, idx) => { if (c != null) headers[String(c).trim()] = idx; });
            break;
        }
    }
    if (headerRow === -1) return [];

    const players = [];
    for (let i = headerRow + 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r) continue;
        const nome = String(r[headers['Nome']] ?? '').trim();
        if (!nome) continue;

        // Ruolo classico dalla colonna R (P, D, C, T, A)
        const ruoloRaw = String(r[headers['R']] ?? '').trim();
        // Normalizza: Por→P, Dif→D, Cen→C, Tor→T, Att→A
        // Ma dal file vedo che R contiene già P/D/C/A — usiamolo direttamente
        let ruolo = ruoloRaw;
        if (/^p/i.test(ruolo) && ruolo.length > 1) ruolo = 'P';
        else if (/^d/i.test(ruolo) && ruolo.length > 1) ruolo = 'D';
        else if (/^c/i.test(ruolo) && ruolo.length > 1) ruolo = 'C';
        else if (/^a/i.test(ruolo) && ruolo.length > 1) ruolo = 'A';

        players.push({
            nome,
            squadra: String(r[headers['Squadra']] ?? '').trim(),
            ruolo,
            pv:  Number(r[headers['Pv']]  ?? 0),
            mv:  Number(r[headers['Mv']]  ?? 0),
            fm:  Number(r[headers['Fm']]  ?? 0),
            gf:  Number(r[headers['Gf']]  ?? 0),
            gs:  Number(r[headers['Gs']]  ?? 0),
            ass: Number(r[headers['Ass']] ?? 0),
            amm: Number(r[headers['Amm']] ?? 0),
            esp: Number(r[headers['Esp']] ?? 0),
            au:  Number(r[headers['Au']]  ?? 0),
            rp:  Number(r[headers['Rp']]  ?? 0),
        });
    }
    return players;
}

// =============================================
// CARICA STATISTICHE (con cache)
// =============================================
async function loadStatistiche(season) {
    if (window.lrStatsCache[season]) return window.lrStatsCache[season];
    try {
        const resp = await fetch(statisticheUrl(season));
        if (!resp.ok) return null;
        const buf = await resp.arrayBuffer();
        const players = parseStatistiche(buf);
        window.lrStatsCache[season] = players;
        return players;
    } catch (e) {
        console.error('Errore statistiche:', e);
        return null;
    }
}

// =============================================
// STORICO CLASSIFICA — usa il calendario Excel
// già caricato da app.js in window.lrAllLeagueMatches
// =============================================
function buildStoricoClassifica(upToGiornata) {
    // Usa i dati già caricati dal calendario campionato
    const matches = (window.lrAllLeagueMatches || []).filter(m => m.competizione === 'campionato');

    const table = {};
    const get = nome => {
        if (!table[nome]) table[nome] = { squadra: nome, g:0, v:0, n:0, p:0, gf:0, gs:0, pt:0, fpt:0 };
        return table[nome];
    };

    // Raggruppa per giornata per sapere l'indice
    const giornateMap = {};
    matches.forEach(m => {
        const g = m.giornataNome || '';
        if (!giornateMap[g]) giornateMap[g] = [];
        giornateMap[g].push(m);
    });

    const giornateKeys = Object.keys(giornateMap).sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || 0);
        const nb = parseInt(b.match(/\d+/)?.[0] || 0);
        return na - nb;
    });

    // Prendi solo fino alla giornata N
    const giornateToProcess = giornateKeys.slice(0, upToGiornata);

    giornateToProcess.forEach(gKey => {
        giornateMap[gKey].forEach(m => {
            const sc = parseLegScore(m.res);
            if (!sc) return;
            const [gA, gB] = [sc.left, sc.right];
            const a = get(normalizeTeamName(m.t1));
            const b = get(normalizeTeamName(m.t2));
            a.g++; b.g++;
            a.gf += gA; a.gs += gB;
            b.gf += gB; b.gs += gA;
            // Fantapunti dal campo s1/s2 se disponibili
            if (m.s1 && m.s2 && m.s1 !== '0' && m.s2 !== '0') {
                a.fpt = +(a.fpt + parseFloat(m.s1)).toFixed(2);
                b.fpt = +(b.fpt + parseFloat(m.s2)).toFixed(2);
            }
            if (gA > gB)      { a.v++; a.pt += 3; b.p++; }
            else if (gB > gA) { b.v++; b.pt += 3; a.p++; }
            else              { a.n++; b.n++; a.pt++; b.pt++; }
        });
    });

    return Object.values(table).sort((a, b) =>
        b.pt - a.pt || b.fpt - a.fpt || (b.gf - b.gs) - (a.gf - a.gs)
    );
}

function getGiornateFromCalendario() {
    const matches = (window.lrAllLeagueMatches || []).filter(m => m.competizione === 'campionato');
    const giornateSet = new Set();
    matches.forEach(m => { if (m.giornataNome) giornateSet.add(m.giornataNome); });
    // Ordina per numero
    return [...giornateSet].sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || 0);
        const nb = parseInt(b.match(/\d+/)?.[0] || 0);
        return na - nb;
    });
}

// =============================================
// SWITCH TAB CLASSIFICA
// =============================================
function switchClassificaTab(tab) {
    const panelA = document.getElementById('classifica-panel-attuale');
    const panelS = document.getElementById('classifica-panel-storico');
    const btnA   = document.getElementById('classifica-tab-attuale');
    const btnS   = document.getElementById('classifica-tab-storico');
    const srch   = document.getElementById('classifica-search-wrap');
    const expBtn = document.getElementById('btn-export-classifica');

    if (tab === 'storico') {
        panelA.classList.add('hidden');
        panelS.classList.remove('hidden');
        btnS.classList.add('active-classifica-tab');
        btnS.classList.remove('text-gray-500', 'dark:text-gray-400');
        btnA.classList.remove('active-classifica-tab');
        btnA.classList.add('text-gray-500', 'dark:text-gray-400');
        if (srch) srch.classList.add('hidden');
        if (expBtn) expBtn.classList.add('hidden');
        const cont = document.getElementById('storico-container');
        if (cont && !cont.dataset.loaded) renderStoricoTab();
    } else {
        panelA.classList.remove('hidden');
        panelS.classList.add('hidden');
        btnA.classList.add('active-classifica-tab');
        btnA.classList.remove('text-gray-500', 'dark:text-gray-400');
        btnS.classList.remove('active-classifica-tab');
        btnS.classList.add('text-gray-500', 'dark:text-gray-400');
        if (srch) srch.classList.remove('hidden');
        if (expBtn && window.lrClassificaExport?.length) expBtn.classList.remove('hidden');
    }
}

// =============================================
// RENDER STORICO (dal calendario già caricato)
// =============================================
function renderStoricoTab() {
    const container = document.getElementById('storico-container');
    if (!container) return;
    container.dataset.loaded = '1';

    const giornate = getGiornateFromCalendario();

    if (giornate.length === 0) {
        container.innerHTML = `<div class="text-center py-16 text-gray-400">
            <i class="fa-solid fa-folder-open text-5xl mb-4 block text-gray-300 dark:text-gray-600"></i>
            <p class="font-medium">Calendario non ancora caricato.</p>
            <p class="text-xs mt-1">Torna alla sezione Classifica e riprova.</p>
        </div>`;
        return;
    }

    // Conta solo giornate con almeno un risultato
    const matchesCamp = (window.lrAllLeagueMatches || []).filter(m => m.competizione === 'campionato');
    const giornateConRisultato = giornate.filter(g => {
        const ms = matchesCamp.filter(m => m.giornataNome === g);
        return ms.some(m => parseLegScore(m.res));
    });

    const max = giornateConRisultato.length;

    if (max === 0) {
        container.innerHTML = `<div class="text-center py-16 text-gray-400">
            <i class="fa-solid fa-folder-open text-5xl mb-4 block text-gray-300 dark:text-gray-600"></i>
            <p class="font-medium">Nessun risultato ancora disponibile.</p>
        </div>`;
        return;
    }

    let options = '';
    giornateConRisultato.forEach((g, idx) => {
        const label = g.match(/\d+/)?.[0] || (idx + 1);
        options += `<option value="${idx}">Giornata ${label}</option>`;
    });

    window._lrStoricoGiornate = giornateConRisultato;

    container.innerHTML = `
        <div class="mb-4 flex items-center gap-3">
            <label class="text-xs text-gray-400 whitespace-nowrap">Classifica dopo:</label>
            <select id="storico-select" onchange="showStoricoGiornata(parseInt(this.value))"
                class="league-search-input !w-auto !max-w-none px-3 py-2 text-sm font-semibold cursor-pointer">
                ${options}
            </select>
        </div>
        <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            <table class="w-full text-left border-collapse mobile-compact">
                <thead>
                    <tr class="bg-petrolio dark:bg-gray-900 text-white text-xs md:text-sm">
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 rounded-tl-xl">#</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700">Squadra</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">G</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">V</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">N</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">P</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center opacity-60">GF</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center opacity-60">GS</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center text-green-300">Pt</th>
                        <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center text-oro rounded-tr-xl">FPt</th>
                    </tr>
                </thead>
                <tbody id="storico-body"></tbody>
            </table>
        </div>`;

    // aggiunge valore di default all'ultima giornata
    const sel = document.getElementById('storico-select');
    if (sel) sel.value = max - 1;
    showStoricoGiornata(max - 1);
}

function showStoricoGiornata(idx) {
    const sel = document.getElementById('storico-select');
    if (sel && parseInt(sel.value) !== idx) sel.value = idx;

    const rows = buildStoricoClassifica(idx + 1);
    const tbody = document.getElementById('storico-body');
    if (!tbody) return;

    tbody.innerHTML = rows.map((row, i) => {
        const pos = i + 1;
        const icon = pos === 1 ? '<i class="fa-solid fa-crown text-oro text-[10px] ml-1"></i>' : '';
        const cls  = pos === 1 ? 'pos-champion' : pos <= 3 ? 'pos-top3' : '';
        const fptDisplay = row.fpt > 0 ? row.fpt.toFixed(1) : '-';
        return `<tr class="border-b border-gray-50 dark:border-gray-700/50 standing-row ${cls}">
            <td class="p-2.5 md:p-3 font-bold text-petrolio dark:text-white text-xs md:text-sm">${pos}${icon}</td>
            <td class="p-2.5 md:p-3 font-semibold text-gray-800 dark:text-gray-200 text-xs md:text-sm">${escapeHtml(row.squadra)}</td>
            <td class="p-2.5 md:p-3 text-center text-xs text-gray-400">${row.g}</td>
            <td class="p-2.5 md:p-3 text-center text-xs">${row.v}</td>
            <td class="p-2.5 md:p-3 text-center text-xs">${row.n}</td>
            <td class="p-2.5 md:p-3 text-center text-xs">${row.p}</td>
            <td class="p-2.5 md:p-3 text-center text-xs text-gray-400">${row.gf}</td>
            <td class="p-2.5 md:p-3 text-center text-xs text-gray-400">${row.gs}</td>
            <td class="p-2.5 md:p-3 text-center font-bold text-verde dark:text-green-400 text-xs md:text-sm">${row.pt}</td>
            <td class="p-2.5 md:p-3 text-center font-bold text-oro text-xs md:text-sm">${fptDisplay}</td>
        </tr>`;
    }).join('');
}

// =============================================
// RENDER STATISTICHE GIOCATORI
// =============================================
function renderStatsSection(season) {
    const container = document.getElementById('stats-container');
    if (!container) return;
    container.innerHTML = `
        <div class="flex items-center justify-center py-12 gap-3 text-gray-400">
            <i class="fa-solid fa-spinner fa-spin text-petrolio text-xl"></i>
            <span class="text-sm">Caricamento statistiche…</span>
        </div>`;

    loadStatistiche(season).then(players => {
        if (!players || players.length === 0) {
            container.innerHTML = `<div class="text-center py-16 text-gray-400">
                <i class="fa-solid fa-folder-open text-5xl mb-4 block text-gray-300 dark:text-gray-600"></i>
                <p class="font-medium">Statistiche non disponibili per questa stagione.</p>
                <p class="text-xs mt-1">Assicurati che il file sia in <code>./statistiche/${season}/</code></p>
            </div>`;
            return;
        }

        window._lrStatsPlayers = players;
        window._lrStatsSeason  = season;
        renderStatsGrid(players);
    });
}

function buildStatsCards(pl, activeRole) {
    const min = pl.length >= 10 ? 5 : pl.length >= 5 ? 3 : 1;
    const TOP = 20;

    const marcatori   = [...pl].filter(p => p.gf  > 0).sort((a,b) => b.gf  - a.gf  || b.mv - a.mv).slice(0, TOP);
    const assistman   = [...pl].filter(p => p.ass > 0).sort((a,b) => b.ass - a.ass || b.mv - a.mv).slice(0, TOP);
    const migMv       = [...pl].filter(p => p.pv >= min).sort((a,b) => b.mv - a.mv).slice(0, TOP);
    const migFm       = [...pl].filter(p => p.pv >= min).sort((a,b) => b.fm - a.fm).slice(0, TOP);
    const piuPresenti = [...pl].sort((a,b) => b.pv - a.pv).slice(0, TOP);
    const peggAmm     = [...pl].filter(p => p.amm > 0).sort((a,b) => b.amm - a.amm).slice(0, TOP);

    const allPlayers = window._lrStatsPlayers || pl;
    const migPort = [...allPlayers]
        .filter(p => p.ruolo === 'P' && p.pv >= 5)
        .sort((a,b) => b.mv - a.mv).slice(0, TOP);

    const ruoloBadge = p => {
        const colors = { P:'bg-yellow-400', D:'bg-green-500', C:'bg-blue-500', T:'bg-blue-400', A:'bg-red-500' };
        return `<span class="inline-flex items-center justify-center w-5 h-5 rounded text-white text-[9px] font-bold flex-shrink-0 ${colors[p.ruolo] || 'bg-gray-400'}">${p.ruolo}</span>`;
    };

    const rankCard = (title, icon, color, list, valueFn, extraFn = null) => `
        <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div class="flex items-center gap-2 px-4 py-3 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700">
                <i class="${icon} ${color}"></i>
                <h3 class="font-heading font-bold text-sm text-petrolio dark:text-white">${title}</h3>
                <span class="ml-auto text-[10px] text-gray-400">${list.length} giocatori</span>
            </div>
            <div class="divide-y divide-gray-50 dark:divide-gray-700/50 max-h-[520px] overflow-y-auto">
                ${list.map((p, i) => `
                    <div class="flex items-center gap-2 px-4 py-2.5">
                        <span class="w-5 text-center text-xs font-bold flex-shrink-0 ${
                            i===0?'text-oro':i===1?'text-gray-400':i===2?'text-amber-600':'text-gray-300 dark:text-gray-600'
                        }">${i+1}</span>
                        ${ruoloBadge(p)}
                        <div class="flex-1 min-w-0">
                            <div class="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">${escapeHtml(p.nome)}</div>
                            <div class="text-[10px] text-gray-400 truncate">${escapeHtml(p.squadra)}</div>
                        </div>
                        <div class="text-right flex-shrink-0">
                            <div class="font-bold text-sm ${color}">${valueFn(p)}</div>
                            ${extraFn ? `<div class="text-[10px] text-gray-400">${extraFn(p)}</div>` : ''}
                        </div>
                    </div>`).join('')}
                ${list.length === 0 ? '<div class="px-4 py-6 text-center text-sm text-gray-400">Nessun dato</div>' : ''}
            </div>
        </div>`;

    return (
        rankCard('Marcatori', 'fa-solid fa-futbol', 'text-verde', marcatori,
            p => `${p.gf} gol`, p => `${p.pv} pres. · Mv ${p.mv.toFixed(2)}`) +
        rankCard('Top Assistman', 'fa-solid fa-shoe-prints', 'text-blue-400', assistman,
            p => `${p.ass} ass.`, p => `${p.pv} pres. · Mv ${p.mv.toFixed(2)}`) +
        rankCard(`Media Voto (min. ${min} pres.)`, 'fa-solid fa-star', 'text-oro', migMv,
            p => p.mv.toFixed(2), p => `${p.pv} presenze`) +
        rankCard(`Fantamedia (min. ${min} pres.)`, 'fa-solid fa-trophy', 'text-petrolio dark:text-oro', migFm,
            p => p.fm.toFixed(2), p => `${p.pv} presenze`) +
        rankCard('Più Presenti', 'fa-solid fa-shirt', 'text-purple-400', piuPresenti,
            p => `${p.pv} pres.`, p => `Mv ${p.mv.toFixed(2)}`) +
        (activeRole !== 'A' && activeRole !== 'C' ?
            rankCard('Top Portieri (min. 5 pres.)', 'fa-solid fa-hands', 'text-yellow-500', migPort,
                p => `Mv ${p.mv.toFixed(2)}`, p => `${p.pv} pres. · ${p.gs} gs`) : '') +
        rankCard('Più Ammoniti', 'fa-solid fa-rectangle-xmark', 'text-yellow-400', peggAmm,
            p => `${p.amm} amm.`, p => `${p.esp > 0 ? p.esp + ' esp.' : ''}`)
    );
}

function renderStatsGrid(players) {
    const container = document.getElementById('stats-container');
    if (!container) return;

    const totGol  = players.reduce((s,p) => s + p.gf, 0);
    const totAss  = players.reduce((s,p) => s + p.ass, 0);
    const top1    = [...players].filter(p=>p.gf>0).sort((a,b)=>b.gf-a.gf)[0];
    const top2    = [...players].filter(p=>p.ass>0).sort((a,b)=>b.ass-a.ass)[0];

    container.innerHTML = `
        <!-- Riepilogo -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div class="stat-card text-center">
                <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-futbol mr-1 text-verde"></i>Gol Totali</div>
                <div class="font-heading font-bold text-2xl">${totGol}</div>
                <div class="text-white/40 text-[10px]">in Serie A</div>
            </div>
            <div class="stat-card text-center">
                <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-shoe-prints mr-1 text-blue-300"></i>Assist Totali</div>
                <div class="font-heading font-bold text-2xl">${totAss}</div>
                <div class="text-white/40 text-[10px]">passaggi decisivi</div>
            </div>
            <div class="stat-card text-center">
                <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i>Capocannoniere</div>
                <div class="font-heading font-bold text-sm truncate">${top1 ? escapeHtml(top1.nome) : '-'}</div>
                <div class="text-oro text-[10px]">${top1 ? top1.gf + ' gol' : ''}</div>
            </div>
            <div class="stat-card text-center">
                <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-star mr-1 text-yellow-300"></i>Re degli Assist</div>
                <div class="font-heading font-bold text-sm truncate">${top2 ? escapeHtml(top2.nome) : '-'}</div>
                <div class="text-yellow-300 text-[10px]">${top2 ? top2.ass + ' assist' : ''}</div>
            </div>
        </div>

        <!-- Filtro ruolo -->
        <div class="flex gap-1.5 mb-5 flex-wrap">
            ${[
                { r: 'Tutti', label: '<i class="fa-solid fa-users mr-1"></i>Tutti' },
                { r: 'P',     label: '<i class="fa-solid fa-hands mr-1"></i>Portieri' },
                { r: 'D',     label: '<i class="fa-solid fa-shield mr-1"></i>Difensori' },
                { r: 'C',     label: '<i class="fa-solid fa-arrows-left-right mr-1"></i>Centrocampisti' },
                { r: 'A',     label: '<i class="fa-solid fa-bolt mr-1"></i>Attaccanti' },
            ].map(({r, label}, i) => `
                <button type="button" onclick="filterStatsRole('${r}')"
                    class="stats-role-btn px-3 py-1.5 text-xs font-bold rounded-lg border transition flex-shrink-0
                    ${i===0 ? 'bg-petrolio text-white border-petrolio' : 'border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-petrolio hover:text-petrolio dark:hover:text-white'}"
                    data-role="${r}">${label}
                </button>`).join('')}
        </div>

        <!-- Cards -->
        <div class="grid gap-4 md:gap-5 md:grid-cols-2" id="stats-cards-grid">
            ${buildStatsCards(players, 'Tutti')}
        </div>`;
}

// =============================================
// FILTRO RUOLO
// =============================================
function filterStatsRole(role) {
    document.querySelectorAll('.stats-role-btn').forEach(b => {
        const active = b.dataset.role === role;
        b.classList.toggle('bg-petrolio', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('border-petrolio', active);
        b.classList.toggle('text-gray-500', !active);
        b.classList.toggle('dark:text-gray-400', !active);
    });

    const all = window._lrStatsPlayers || [];
    const pl  = role === 'Tutti' ? all : all.filter(p => p.ruolo === role);
    const grid = document.getElementById('stats-cards-grid');
    if (grid) grid.innerHTML = buildStatsCards(pl, role);
}

// =============================================
// INTEGRAZIONE CON app.js
// Patch eseguita dopo il caricamento completo
// =============================================
window.addEventListener('load', function() {
    // Patch loadSectionData
    const origSection = window.loadSectionData;
    window.loadSectionData = function(sectionId) {
        if (sectionId === 'stats') {
            if (!window.lrLoadedSections || !window.lrLoadedSections['stats']) {
                if (!window.lrLoadedSections) window.lrLoadedSections = {};
                window.lrLoadedSections['stats'] = true;
                renderStatsSection(document.getElementById('season-selector').value);
            }
            return;
        }
        if (origSection) origSection(sectionId);
    };

    // Patch loadData — reset cache al cambio stagione
    const origLoad = window.loadData;
    window.loadData = function() {
        if (origLoad) origLoad();
        // Reset completo stats e storico
        if (window.lrLoadedSections) window.lrLoadedSections['stats'] = false;
        window.lrStatsCache = {};
        window._lrStatsPlayers = null;
        window._lrStatsSeason = null;
        const cont = document.getElementById('storico-container');
        if (cont) { cont.innerHTML = ''; delete cont.dataset.loaded; }
        // Se la sezione stats è visibile, ricaricala subito
        const statsSection = document.getElementById('stats');
        if (statsSection && !statsSection.classList.contains('section-hidden')) {
            window.lrLoadedSections['stats'] = true;
            renderStatsSection(document.getElementById('season-selector').value);
        }
    };

    console.log('[Formazioni.js] Patch applicata correttamente');
});

// Esponi globalmente
window.switchClassificaTab = switchClassificaTab;
window.showStoricoGiornata = showStoricoGiornata;
window.filterStatsRole     = filterStatsRole;