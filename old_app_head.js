// =============================================
// DARK MODE
// =============================================
function toggleDarkMode() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateThemeIcon(isDark);
}

function updateThemeIcon(isDark) {
    const icon = document.getElementById('theme-icon');
    if (isDark) {
        icon.classList.remove('fa-moon');
        icon.classList.add('fa-sun');
    } else {
        icon.classList.remove('fa-sun');
        icon.classList.add('fa-moon');
    }
    // NOTA: Abbiamo rimosso ogni comando sui loghi qui. 
    // Ora se ne occupa solo il CSS in modo che siano SEMPRE bianchi.
}

if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
    updateThemeIcon(true);
} else {
    updateThemeIcon(false);
}

// =============================================
// COSTANTI
// =============================================
const MSG_NON_DISPONIBILE = '<div class="col-span-full text-center py-16"><i class="fa-solid fa-folder-open text-gray-300 dark:text-gray-600 text-5xl mb-4"></i><p class="text-gray-400 dark:text-gray-500 font-medium">Dati non ancora disponibili per questa stagione.</p></div>';
const MSG_NON_DISPONIBILE_TABLE = '<tr><td colspan="10" class="text-center p-10 text-gray-400 dark:text-gray-500"><i class="fa-solid fa-folder-open text-gray-300 dark:text-gray-600 text-4xl mb-3 block"></i>Dati non disponibili per questa stagione.</td></tr>';
const SECTION_IDS = ['dashboard', 'notizie', 'classifica', 'calendario', 'classifica-coppa', 'calendario-coppa', 'rose', 'presidenti', 'albo', 'regolamento'];

// =============================================
// UTILITÀ
// =============================================
function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function seasonToLabel(season) {
    if (!season) return '';
    const p = String(season).split('-');
    if (p.length >= 2) return p[0] + '/' + p[1].slice(-2);
    return season;
}

function updateSeasonLabels(season) {
    const label = seasonToLabel(season);
    const dash = document.getElementById('dashboard-season-label');
    const foot = document.getElementById('footer-season-badge');
    if (dash) dash.textContent = label ? 'Stagione ' + label : '';
    if (foot) foot.textContent = label ? 'Stagione ' + label : 'Stagione';
}

function normalizeTeamName(s) {
    return String(s || '').trim();
}

function parseLegScore(res) {
    if (!res || res === '-' || res === 'undefined') return null;
    const cleaned = String(res).replace(/\s+/g, ' ').trim();
    const m = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/);
    if (!m) return null;
    const left = parseFloat(m[1].replace(',', '.'));
    const right = parseFloat(m[2].replace(',', '.'));
    if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
    return { left, right };
}

function csvEscapeCell(val) {
    const s = String(val ?? '');
    if (/[;"\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
}

function showSkeleton(containerId, count = 3) {
    const container = document.getElementById(containerId);
    let html = '';
    for (let i = 0; i < count; i++) {
        html += '<div class="skeleton h-32 w-full"></div>';
    }
    container.innerHTML = html;
}

// =============================================
// DASHBOARD
// =============================================
window.lrDashClassifica = null;
window.lrDashNext = null;

function dashboardSkeletonHtml() {
    return `
        <div class="md:col-span-2 grid gap-3 md:grid-cols-3">
            <div class="skeleton h-28 w-full rounded-xl"></div>
            <div class="skeleton h-28 w-full rounded-xl"></div>
            <div class="skeleton h-28 w-full rounded-xl"></div>
        </div>
        <div class="md:col-span-2 skeleton h-48 w-full rounded-xl"></div>`;
}

function renderDashboard() {
    const wrap = document.getElementById('dashboard-container');
    if (!wrap) return;
    const c = window.lrDashClassifica;
    const n = window.lrDashNext;

    if (!c && n === undefined) {
        wrap.innerHTML = dashboardSkeletonHtml();
        return;
    }

    let topRow = '';
    if (c) {
        topRow = `
            <div class="stat-card card-hover press-scale">
                <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i> Capolista</div>
                <div class="font-heading font-bold text-base md:text-lg truncate">${escapeHtml(c.leaderName)}</div>
                <div class="text-oro text-xs md:text-sm font-semibold">${escapeHtml(String(c.leaderPts))} punti</div>
            </div>
            <div class="stat-card card-hover press-scale">
                <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-shield-halved mr-1 text-blue-300"></i> Miglior difesa</div>
                <div class="font-heading font-bold text-base md:text-lg truncate">${escapeHtml(c.bestDefenseName)}</div>
                <div class="text-blue-200 text-xs md:text-sm font-semibold">${escapeHtml(String(c.bestDefenseGs))} gol subiti</div>
            </div>
            <div class="stat-card card-hover press-scale">
                <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-chart-simple mr-1 text-white/70"></i> Numeri lega</div>
                <div class="font-heading font-bold text-lg md:text-xl">${escapeHtml(String(c.teamCount))} <span class="text-sm font-medium text-white/50">squadre</span></div>
                <div class="text-white/50 text-xs mt-1">${escapeHtml(String(c.totalGames))} partite · ${escapeHtml(String(c.totalGoals))} gol totali</div>
            </div>`;
    } else {
        topRow = `
            <div class="md:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                <i class="fa-solid fa-list-ol text-2xl mb-2 text-gray-300 dark:text-gray-600"></i><br>Classifica non disponibile per questa stagione.
            </div>`;
    }

    let calHtml = '';
    if (n === undefined) {
        calHtml = `<div class="md:col-span-2 skeleton h-40 w-full rounded-xl"></div>`;
    } else if (n === null) {
        calHtml = `
            <div class="md:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                <i class="fa-regular fa-calendar-xmark text-2xl mb-2 text-gray-300 dark:text-gray-600"></i><br>Calendario non disponibile.
            </div>`;
    } else if (n.kind === 'completed') {
        calHtml = `
            <div class="md:col-span-2 bg-gradient-to-r from-petrolio/10 to-verde/10 dark:from-petrolio/20 dark:to-verde/20 rounded-xl border border-oro/20 p-6">
                <h3 class="font-heading font-bold text-petrolio dark:text-white text-lg mb-2"><i class="fa-solid fa-flag-checkered text-oro mr-2"></i>Calendario completato</h3>
                <p class="text-sm text-gray-600 dark:text-gray-300">Tutte le giornate hanno un risultato registrato. Controlla classifica e albo d'oro per lo stato attuale.</p>
                <div class="flex flex-wrap gap-2 mt-4">
                    <button type="button" onclick="goToSectionId('classifica')" class="bg-oro text-petrolio text-xs font-bold px-4 py-2 rounded-lg press-scale">Classifica</button>
                    <button type="button" onclick="goToSectionId('calendario')" class="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-xs font-bold px-4 py-2 rounded-lg press-scale">Rivedi calendario</button>
                </div>
            </div>`;
    } else if (n.kind === 'upcoming' && n.matches && n.matches.length) {
        const rows = n.matches.slice(0, 8).map(m => {
            const res = (m.res && m.res !== '-' && m.res !== 'undefined') ? escapeHtml(m.res) : '—';
            const sub = (m.s1 && m.s2 && m.s1 !== '0' && m.s2 !== '0')
                ? `<span class="text-[10px] text-gray-400 block mt-0.5">(${escapeHtml(m.s1)} - ${escapeHtml(m.s2)})</span>` : '';
            return `<div class="flex justify-between items-center gap-2 py-2 border-b border-gray-100 dark:border-gray-700/80 text-xs md:text-sm last:border-0">
                <span class="truncate text-right font-medium text-gray-700 dark:text-gray-200 w-[40%]">${escapeHtml(m.t1)}</span>
                <span class="flex flex-col items-center w-[20%] text-center font-mono font-bold text-petrolio dark:text-white">${res}${sub}</span>
                <span class="truncate text-left font-medium text-gray-700 dark:text-gray-200 w-[40%]">${escapeHtml(m.t2)}</span>
            </div>`;
        }).join('');
        const more = n.matches.length > 8 ? `<p class="text-[10px] text-gray-400 mt-2 text-center">+ altre partite in calendario…</p>` : '';
        calHtml = `
            <div class="md:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
                <div class="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-800/90 border-b border-gray-100 dark:border-gray-700">
                    <h3 class="text-sm md:text-base font-heading font-bold text-petrolio dark:text-white"><i class="fa-solid fa-bolt text-oro mr-2"></i>${escapeHtml(n.title)}</h3>
                    <button type="button" onclick="goToSectionId('calendario')" class="text-xs font-bold text-oro hover:underline press-scale">Apri calendario</button>
                </div>
                <div class="p-3 md:p-4">${rows}${more}</div>
            </div>`;
    } else {
        calHtml = `
            <div class="md:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                Nessuna giornata da mostrare.
            </div>`;
    }

    wrap.innerHTML = topRow + calHtml;
}

// =============================================
// FILTRI
// =============================================
function filterClassificaRows(query) {
    const term = (query || '').trim().toLowerCase();
    document.querySelectorAll('#classifica-body tr').forEach(tr => {
        const t = (tr.getAttribute('data-team') || '').toLowerCase();
        tr.classList.toggle('row-hidden', !!term && !t.includes(term));
    });
}

function filterRoseCards(query) {
    const term = (query || '').trim().toLowerCase();
    document.querySelectorAll('#rose-container > div').forEach(card => {
        const needle = (card.getAttribute('data-needle') || '').toLowerCase();
        card.classList.toggle('rose-card-hidden', !!term && !needle.includes(term));
    });
}

// =============================================
// NAVIGAZIONE
// =============================================
function activateDesktopTab(sectionId) {
    const tab = document.querySelector('.tab-btn[data-section-id="' + sectionId + '"]');
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active-tab');
        btn.classList.add('text-gray-500', 'dark:text-gray-400');
        btn.classList.remove('text-oro');
    });
    if (tab) {
        tab.classList.add('active-tab', 'text-oro');
        tab.classList.remove('text-gray-500', 'dark:text-gray-400');
        tab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
}

function resolveInitialSection() {
    let id = (location.hash || '').replace(/^#/, '').trim();
    if (!SECTION_IDS.includes(id)) id = localStorage.getItem('lr_section') || 'dashboard';
    if (!SECTION_IDS.includes(id)) id = 'dashboard';
    return id;
}

function applyInitialSection() {
    const id = resolveInitialSection();
    showSection(id, document.querySelector('.tab-btn[data-section-id="' + id + '"]'));
}

function goToSectionId(sectionId) {
    const tab = document.querySelector('.tab-btn[data-section-id="' + sectionId + '"]');
    showSection(sectionId, tab);
}

function showSection(sectionId, btnElement) {
    if (!SECTION_IDS.includes(sectionId)) sectionId = 'dashboard';
    try {
        localStorage.setItem('lr_section', sectionId);
        if (history.replaceState) history.replaceState(null, '', '#' + sectionId);
    } catch (err) { /* ignore */ }

    document.querySelectorAll('main > section').forEach(sec => {
        sec.classList.add('section-hidden');
        sec.classList.remove('fade-in');
    });
    const section = document.getElementById(sectionId);
    if (!section) return;
    section.classList.remove('section-hidden');
    void section.offsetWidth;
    section.classList.add('fade-in');

    if (btnElement) {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active-tab');
            btn.classList.add('text-gray-500', 'dark:text-gray-400');
            btn.classList.remove('text-oro');
        });
        btnElement.classList.add('active-tab', 'text-oro');
        btnElement.classList.remove('text-gray-500', 'dark:text-gray-400');
        btnElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } else {
        activateDesktopTab(sectionId);
    }

    updateMobileNavActive(sectionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =============================================
// MOBILE NAVIGATION
// =============================================
function mobileNav(sectionId) {
    showSection(sectionId, null);
    updateMobileNavActive(sectionId);
}

function updateMobileNavActive(sectionId) {
    const primarySections = ['dashboard', 'classifica', 'calendario', 'rose'];
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => btn.classList.remove('active-mobile-nav'));
    if (primarySections.includes(sectionId)) {
        const btn = document.querySelector(`.mobile-nav-btn[data-section="${sectionId}"]`);
        if (btn) btn.classList.add('active-mobile-nav');
    } else {
        document.getElementById('more-nav-btn').classList.add('active-mobile-nav');
    }
}

function openMoreSheet() {
    document.getElementById('more-sheet-overlay').classList.add('open');
    document.getElementById('more-sheet').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeMoreSheet() {
    document.getElementById('more-sheet-overlay').classList.remove('open');
    document.getElementById('more-sheet').classList.remove('open');
    document.body.style.overflow = '';
}

function mobileNavFromSheet(sectionId) {
    closeMoreSheet();
    setTimeout(() => {
        showSection(sectionId, null);
        updateMobileNavActive(sectionId);
    }, 100);
}

// =============================================
// COLLAPSIBLE MATCHDAY
// =============================================
function toggleMatchday(el) {
    const content = el.nextElementSibling;
    const icon = el.querySelector('.matchday-toggle');
    content.classList.toggle('open');
    icon.classList.toggle('rotate-180');
}

// =============================================
// MODALE PRESIDENTE
// =============================================
function openPresidentModal(nome, squadre, anno, palmares, citazione) {
    const modal = document.getElementById('president-modal');
    const content = document.getElementById('president-modal-content');

    const fotoHTML = `<img src="./foto/${escapeHtml(nome)}.jpg" alt="${escapeHtml(nome)}" class="w-full h-full object-cover" onerror="this.outerHTML='<i class=\\'fa-solid fa-user-tie text-4xl text-white/50\\'></i>'">`;

    let citazioneHTML = '';
    if (citazione && citazione.trim() !== '') {
        citazioneHTML = `
            <div class="mt-4 p-4 bg-gray-50 dark:bg-gray-700/30 rounded-xl border-l-4 border-oro">
                <p class="italic text-gray-600 dark:text-gray-300 text-sm">"${escapeHtml(citazione)}"</p>
            </div>
        `;
    }

    content.innerHTML = `
        <div class="relative bg-gradient-to-br from-petrolio to-petrolio/90 p-6 flex flex-col items-center text-center">
            <button onclick="closePresidentModal()" class="absolute top-3 right-3 text-white/60 hover:text-white bg-black/20 hover:bg-black/40 rounded-full w-8 h-8 flex items-center justify-center transition">
                <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center shadow-lg overflow-hidden border-4 border-oro/50 mb-3">
                ${fotoHTML}
            </div>
            <h3 class="text-2xl font-heading font-bold text-white">${escapeHtml(nome)}</h3>
        </div>
        <div class="p-6 space-y-4">
            <div>
                <h4 class="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1">Tutte le squadre gestite</h4>
                <p class="text-sm font-semibold text-petrolio dark:text-white leading-relaxed">${escapeHtml(squadre) || '-'}</p>
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div class="bg-gray-50 dark:bg-gray-700/30 p-3 rounded-xl border border-gray-100 dark:border-gray-600 text-center">
                    <i class="fa-solid fa-calendar-check text-verde mb-1 text-lg"></i>
                    <h4 class="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Fondazione</h4>
                    <p class="text-sm font-bold text-gray-800 dark:text-gray-200">${escapeHtml(anno) || '-'}</p>
                </div>
                <div class="bg-gray-50 dark:bg-gray-700/30 p-3 rounded-xl border border-gray-100 dark:border-gray-600 text-center">
                    <i class="fa-solid fa-trophy text-oro mb-1 text-lg"></i>
                    <h4 class="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Palmarès</h4>
                    <p class="text-sm font-bold text-gray-800 dark:text-gray-200">${escapeHtml(palmares) || '-'}</p>
                </div>
            </div>
            ${citazioneHTML}
        </div>
    `;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
    }, 10);
}

function closePresidentModal(event) {
    if (event && event.target.id !== 'president-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('president-modal');
    const content = document.getElementById('president-modal-content');
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

// =============================================
// MODALE NOTIZIE
// =============================================
function apriNotiziaModal(card) {
    const titolo = card.getAttribute('data-titolo');
    const data = card.getAttribute('data-data');
    const testo = card.getAttribute('data-testo');

    // SALVA COME LETTA
    let lette = [];
    try { lette = JSON.parse(localStorage.getItem('notizie_lette')) || []; } catch(e){}
    if (!lette.includes(titolo)) {
        lette.push(titolo);
        localStorage.setItem('notizie_lette', JSON.stringify(lette));
    }

    const modal = document.getElementById('notizia-modal');
    const content = document.getElementById('notizia-modal-content');

    content.innerHTML = `
        <div class="p-4 md:p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-start bg-gray-50 dark:bg-gray-800/80">
            <div>
                <span class="text-xs text-gray-400 dark:text-gray-500 mb-2 block"><i class="fa-regular fa-calendar mr-1"></i>${escapeHtml(data)}</span>
                <h3 class="text-xl md:text-2xl font-heading font-bold text-petrolio dark:text-white">${escapeHtml(titolo)}</h3>
            </div>
            <button onclick="chiudiNotiziaModal()" class="text-gray-400 hover:text-gray-600 dark:hover:text-white bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-full w-8 h-8 flex items-center justify-center transition flex-shrink-0 shadow-sm border border-gray-100 dark:border-gray-600">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
        <div class="p-4 md:p-6 overflow-y-auto">
            <p class="text-gray-600 dark:text-gray-300 text-sm md:text-base leading-relaxed whitespace-pre-wrap">${escapeHtml(testo)}</p>
        </div>
    `;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
    }, 10);

    const badge = card.querySelector('.badge-new');
    if (badge) {
        badge.style.opacity = '0';
        setTimeout(() => badge.remove(), 300);
        const contatoreEl = document.getElementById('notizie-count');
        if (contatoreEl) {
            let match = contatoreEl.textContent.match(/\d+/);
            if (match) {
                let numeroAttuale = parseInt(match[0]);
                if (numeroAttuale > 0) {
                    let nuovoNumero = numeroAttuale - 1;
                    contatoreEl.textContent = `${nuovoNumero} da leggere`;
                }
            }
        }
    }
}

function chiudiNotiziaModal(event) {
    if (event && event.target.id !== 'notizia-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('notizia-modal');
    const content = document.getElementById('notizia-modal-content');
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

// =============================================
// SCONTRI DIRETTI (H2H)
// =============================================
window.lrAllLeagueMatches = [];

function computeScontriDiretti(teamLeft, teamRight) {
    const a = normalizeTeamName(teamLeft);
    const b = normalizeTeamName(teamRight);
    const list = [];
    let wA = 0, wB = 0, dr = 0;
    const seenMatches = new Set();

    (window.lrAllLeagueMatches || []).forEach(rec => {
        const t1 = normalizeTeamName(rec.t1);
        const t2 = normalizeTeamName(rec.t2);
        if (!t1 || !t2) return;
        const pair = (t1 === a && t2 === b) || (t1 === b && t2 === a);
        if (!pair) return;

        const matchKey = `${rec.competizione}-${rec.giornataNome}-${t1}-${t2}`;
        if (seenMatches.has(matchKey)) return;
        seenMatches.add(matchKey);

        const sc = parseLegScore(rec.res);
        if (!sc) return;
        let goalsA, goalsB;
        if (t1 === a) { goalsA = sc.left; goalsB = sc.right; }
        else { goalsA = sc.right; goalsB = sc.left; }

        let esito = 'Pareggio';
        if (goalsA > goalsB) { esito = 'Vittoria ' + a; wA++; }
        else if (goalsB > goalsA) { esito = 'Vittoria ' + b; wB++; }
        else dr++;

        list.push({
            label: rec.giornataNome || '',
            competizione: rec.competizione || 'campionato',
            res: rec.res,
            fanta: (rec.s1 && rec.s2 && rec.s1 !== '0' && rec.s2 !== '0') ? (rec.s1 + ' - ' + rec.s2) : '',
            goalsA, goalsB, esito
        });
    });
    return { a, b, list, wA, wB, dr };
}

function openScontroDirettoFromBtn(el) {
    const teamLeft = el.getAttribute('data-t1');
    const teamRight = el.getAttribute('data-t2');
    if (!teamLeft || !teamRight) return;
    const { a, b, list, wA, wB, dr } = computeScontriDiretti(teamLeft, teamRight);
    const modal = document.getElementById('h2h-modal');
    const content = document.getElementById('h2h-modal-content');

    let rowsHtml = '';
    if (list.length === 0) {
        rowsHtml = '<p class="text-sm text-gray-500 dark:text-gray-400 text-center py-6">Nessuno scontro diretto già giocato tra queste due squadre in questa stagione (o risultati non leggibili nel calendario).</p>';
    } else {
        rowsHtml = list.map(item => `
            <div class="py-3 md:py-4 border-b border-gray-100 dark:border-gray-700/80 last:border-0">
                <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div class="min-w-0 flex flex-col">
                        <span class="font-semibold text-petrolio dark:text-white">${escapeHtml(item.label)}</span>
                        <span class="text-[10px] uppercase text-gray-400 mt-0.5">${item.competizione === 'coppa' ? 'Coppa' : 'Campionato'}</span>
                    </div>
                    <div class="font-mono font-bold text-gray-800 dark:text-gray-100 text-base md:text-lg">${escapeHtml(String(item.res))}</div>
                </div>
                ${item.fanta ? `<p class="text-[11px] text-gray-500 mt-1.5 border-t border-gray-50 dark:border-gray-700/30 pt-1">Modificatori: ${escapeHtml(item.fanta)}</p>` : ''}
            </div>
        `).join('');
    }

    const riepilogo = list.length
        ? `<div class="grid grid-cols-3 gap-2 text-center mb-4">
            <div class="bg-gray-50 dark:bg-gray-700/40 rounded-lg p-2">
                <div class="text-[10px] text-gray-500 uppercase">Vittorie ${escapeHtml(a)}</div>
                <div class="text-xl font-heading font-bold text-verde">${wA}</div>
            </div>
            <div class="bg-gray-50 dark:bg-gray-700/40 rounded-lg p-2">
                <div class="text-[10px] text-gray-500 uppercase">Pareggi</div>
                <div class="text-xl font-heading font-bold text-gray-600 dark:text-gray-300">${dr}</div>
            </div>
            <div class="bg-gray-50 dark:bg-gray-700/40 rounded-lg p-2">
                <div class="text-[10px] text-gray-500 uppercase">Vittorie ${escapeHtml(b)}</div>
                <div class="text-xl font-heading font-bold text-petrolio dark:text-oro">${wB}</div>
            </div>
        </div>`
        : '';

    content.innerHTML = `
        <div class="relative bg-gradient-to-br from-petrolio to-petrolio/90 p-5 text-center">
            <button type="button" onclick="closeH2hModal()" class="absolute top-3 right-3 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full w-8 h-8 flex items-center justify-center transition">
                <i class="fa-solid fa-xmark"></i>
            </button>
            <p class="text-[10px] font-bold text-oro uppercase tracking-widest mb-1">Scontri diretti</p>
            <h3 class="text-lg md:text-xl font-heading font-bold text-white leading-snug">${escapeHtml(a)} <span class="text-white/50 font-normal">vs</span> ${escapeHtml(b)}</h3>
        </div>
        <div class="p-4 md:p-5 overflow-y-auto flex-1">
            ${riepilogo}
            <h4 class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Partite giocate</h4>
            <div>${rowsHtml}</div>
        </div>
    `;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
    }, 10);
}

function closeH2hModal(event) {
    if (event && event.target.id !== 'h2h-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('h2h-modal');
    const content = document.getElementById('h2h-modal-content');
    if (!modal || !content) return;
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

// =============================================
// BACK TO TOP
// =============================================
(function setupBackToTop() {
    const btn = document.getElementById('back-to-top');
    if (!btn) return;
    const onScroll = () => {
        const y = window.scrollY || document.documentElement.scrollTop;
        btn.classList.toggle('visible', y > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
})();

// =============================================
// KEYBOARD SHORTCUTS
// =============================================
document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMoreSheet();
    const nm = document.getElementById('notizia-modal');
    if (nm && !nm.classList.contains('hidden')) chiudiNotiziaModal();
    const pm = document.getElementById('president-modal');
    if (pm && !pm.classList.contains('hidden')) closePresidentModal();
    const h2h = document.getElementById('h2h-modal');
    if (h2h && !h2h.classList.contains('hidden')) closeH2hModal();
});

// =============================================
// TABLE SCROLL HINT
// =============================================
function setupTableScrollHint(wrapperId) {
    const wrapper = document.getElementById(wrapperId);
    if (!wrapper) return;
    wrapper.addEventListener('scroll', function () {
        const maxScroll = this.scrollWidth - this.clientWidth;
        if (this.scrollLeft >= maxScroll - 5) {
            this.classList.add('scrolled-right');
        } else {
            this.classList.remove('scrolled-right');
        }
    });
}
setupTableScrollHint('classifica-table-wrap');

// =============================================
// EXPORT CSV
// =============================================
window.lrClassificaExport = null;

function exportClassificaCsv() {
    const rows = window.lrClassificaExport;
    if (!rows || !rows.length) return;
    const season = document.getElementById('season-selector').value || 'stagione';
    const header = ['Pos', 'Squadra', 'G', 'V', 'N', 'P', 'GF', 'GS', 'Pt', 'FPt'];
    const keys = ['pos', 'squadra', 'g', 'v', 'n', 'p', 'gf', 'gs', 'pt', 'fpt'];
    const lines = [header.map(csvEscapeCell).join(';')];
    rows.forEach(r => { lines.push(keys.map(k => csvEscapeCell(r[k])).join(';')); });
    const BOM = '\uFEFF';
    const blob = new Blob([BOM + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'classifica_' + season + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// =============================================
// EXCEL PARSER
// =============================================
async function fetchAndParseExcel(url) {
    try {
        const response = await fetch(url);
        if (!response.ok) return null;
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        return XLSX.utils.sheet_to_json(sheet, { header: 1 });
    } catch (e) {
        console.error(`Errore nel parsing: ${url}`, e);
        return null;
    }
}

// =============================================
// GESTIONE ACCESSO (CLOUDFLARE)
// =============================================
function enterApp() {
    // Nasconde la copertina e mostra l'app
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-content').style.display = 'flex';
    // Carica i dati
    loadData();
    applyInitialSection();
}

function logoutApp() {
    // 1. Svuota la memoria del menu
    localStorage.removeItem('lr_section');

    // 2. Disattiva la memoria offline (Service Worker e Cache)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function(registrations) {
            for(let registration of registrations) {
                registration.unregister();
            }
        });
    }
    if ('caches' in window) {
        caches.keys().then(keys => {
            keys.forEach(key => caches.delete(key));
        });
    }

    // 3. Esegui il logout da Cloudflare e rimbalza alla home
    const sito = encodeURIComponent(window.location.origin);
    window.location.href = `/cdn-cgi/access/logout?returnTo=${sito}`;
}

// =============================================
// LOAD DATA
// =============================================
function loadData() {
    const season = document.getElementById('season-selector').value;
    updateSeasonLabels(season);
    window.lrDashClassifica = null;
    window.lrDashNext = undefined;
    window.lrAllLeagueMatches = [];
    window.lrClassificaExport = null;
    const expBtn = document.getElementById('btn-export-classifica');
    if (expBtn) expBtn.classList.add('hidden');
    renderDashboard();

    const cf = document.getElementById('classifica-filter');
    if (cf) cf.value = '';
    const rf = document.getElementById('rose-filter');
    if (rf) rf.value = '';

    document.getElementById('classifica-body').innerHTML = '<tr><td colspan="10" class="text-center p-4"><div class="skeleton h-8 w-full mb-2"></div><div class="skeleton h-8 w-full mb-2"></div><div class="skeleton h-8 w-full"></div></td></tr>';
    document.getElementById('classifica-stats').innerHTML = '';
    showSkeleton('calendario-container');
    document.getElementById('classifica-coppa-container').innerHTML = '';
    showSkeleton('calendario-coppa-container');
    showSkeleton('rose-container');
    showSkeleton('presidenti-container');

    // --- NOTIZIE ---
    // --- NOTIZIE ---
    try {
        Papa.parse('./notizie.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function (results) {
                const container = document.getElementById('notizie-container');
                container.innerHTML = '';
                if (results.data.length === 0) { container.innerHTML = MSG_NON_DISPONIBILE; return; }
                const validNews = results.data.filter(row => row.Titolo && row.Titolo.trim() !== '');

                // RECUPERO NOTIZIE LETTE DALLA MEMORIA
                let lette = [];
                try { lette = JSON.parse(localStorage.getItem('notizie_lette')) || []; } catch(e){}
                let notizieNonLetteCount = 0;

                validNews.forEach((row, index) => {
                    const isFirst = index === 0;
                    
                    // LA NOTIZIA E' NUOVA SOLO SE NON E' NELLA LISTA DELLE LETTE
                    const isNew = !lette.includes(row.Titolo);
                    if (isNew) notizieNonLetteCount++;

                    const destinatario = row.Destinatario && row.Destinatario.trim() !== '' && row.Destinatario.trim() !== 'Tutti'
                        ? `<span class="bg-petrolio/10 dark:bg-petrolio/30 text-petrolio dark:text-white/70 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"><i class="fa-solid fa-at mr-0.5"></i>${escapeHtml(row.Destinatario)}</span>`
                        : '';
                    const safeTitolo = escapeHtml(row.Titolo || '');
                    const safeTesto = escapeHtml(row.Testo || '');
                    const safeData = escapeHtml(row.Data || '');

                    container.innerHTML += `
                        <div onclick="apriNotiziaModal(this)" data-titolo="${safeTitolo}" data-data="${safeData}" data-testo="${safeTesto}"
                            class="cursor-pointer ${isFirst ? 'md:col-span-2' : ''} bg-white dark:bg-gray-800 rounded-xl shadow-sm hover:shadow-lg border ${isFirst ? 'border-oro/30 ring-1 ring-oro/10' : 'border-gray-100 dark:border-gray-700'} overflow-hidden transition-all duration-300 hover:-translate-y-1 group card-hover press-scale">
                            <div class="p-4 md:p-6">
                                <div class="flex items-center gap-2 mb-3 flex-wrap">
                                    <span class="text-xs text-gray-400 dark:text-gray-500"><i class="fa-regular fa-calendar mr-1"></i>${safeData}</span>
                                    ${isNew ? '<span class="badge-new transition-opacity duration-300">Nuovo</span>' : ''}
                                    ${destinatario}
                                </div>
                                <h3 class="text-base md:text-lg font-heading font-bold text-petrolio dark:text-white mb-2 group-hover:text-oro transition-colors">${safeTitolo}</h3>
                                <p class="notizia-testo text-gray-500 dark:text-gray-400 text-xs md:text-sm leading-relaxed line-clamp-2">${safeTesto}</p>
                            </div>
                        </div>
                    `;
                });

                document.getElementById('notizie-count').textContent = `${notizieNonLetteCount} da leggere`;
            },
            error: function () { document.getElementById('notizie-container').innerHTML = MSG_NON_DISPONIBILE; }
        });
    } catch (e) { document.getElementById('notizie-container').innerHTML = MSG_NON_DISPONIBILE; }

    // --- PRESIDENTI ---
    try {
        Papa.parse('./presidenti.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function (results) {
                const container = document.getElementById('presidenti-container');
                container.innerHTML = '';
                if (results.data.length === 0) { container.innerHTML = MSG_NON_DISPONIBILE; return; }
                results.data.forEach(row => {
                    if (row.Nome && row.Nome.trim() !== '') {
                        const cleanName = row.Nome.trim();
                        const fotoHTML = `<img src="./foto/${escapeHtml(cleanName)}.jpg" alt="${escapeHtml(cleanName)}" class="w-full h-full object-cover" onerror="this.outerHTML='<i class=\\'fa-solid fa-user-tie text-3xl\\'></i>'">`;

                        const squadre = row['Nomi Squadra'] || '-';
                        const anno = row['Anno Fondazione'] || '-';
                        const palmares = row.Palmares || '-';
                        const citazione = row.Citazione || '';

                        // Dati per il modal passati via data-attribute (già escapati)
                        const safeN = escapeHtml(cleanName);
                        const safeS = escapeHtml(squadre);
                        const safeA = escapeHtml(anno);
                        const safeP = escapeHtml(palmares);
                        const safeC = escapeHtml(citazione);

                        let citazioneCardHTML = '';
                        if (citazione && citazione.trim() !== '') {
                            citazioneCardHTML = `
                                <blockquote class="italic border-l-2 border-oro/40 pl-3 mt-4 pt-1 text-gray-400 dark:text-gray-500 text-xs leading-relaxed line-clamp-2">
                                    "${escapeHtml(citazione)}"
                                </blockquote>
                            `;
                        }

                        container.innerHTML += `
                            <div data-nome="${safeN}" data-squadre="${safeS}" data-anno="${safeA}" data-palmares="${safeP}" data-citazione="${safeC}"
                                onclick="openPresidentModal(this.dataset.nome, this.dataset.squadre, this.dataset.anno, this.dataset.palmares, this.dataset.citazione)"
                                class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col h-full group card-hover press-scale cursor-pointer relative">
                                <div class="absolute top-2 right-2 text-white/30 group-hover:text-white/80 transition-colors z-10 text-xs">
                                    <i class="fa-solid fa-expand"></i>
                                </div>
                                <div class="bg-gradient-to-r from-petrolio to-petrolio/80 p-4 flex items-center gap-4">
                                    <div class="w-14 h-14 md:w-16 md:h-16 bg-white/10 rounded-full flex items-center justify-center text-white/60 shadow overflow-hidden border-2 border-oro/30 flex-shrink-0">
                                        ${fotoHTML}
                                    </div>
                                    <div class="min-w-0 pr-4">
                                        <h3 class="text-base md:text-lg font-heading font-bold text-white truncate group-hover:text-oro transition-colors">${escapeHtml(cleanName)}</h3>
                                        <p class="text-[10px] md:text-xs font-bold text-oro/80 uppercase tracking-widest leading-snug line-clamp-2 mt-1" title="${safeS}">${escapeHtml(squadre)}</p>
                                    </div>
                                </div>
                                <div class="p-4 md:p-5 space-y-2.5 md:space-y-3 text-xs md:text-sm flex-grow">
                                    <p class="text-gray-500 dark:text-gray-400 flex items-center gap-2"><i class="fa-solid fa-calendar-check text-verde w-5 text-center"></i> <span><strong class="text-gray-700 dark:text-gray-200">Fondazione:</strong> ${escapeHtml(anno)}</span></p>
                                    <p class="text-gray-500 dark:text-gray-400 flex items-center gap-2"><i class="fa-solid fa-trophy text-oro w-5 text-center"></i> <span><strong class="text-gray-700 dark:text-gray-200">Palmarès:</strong> ${escapeHtml(palmares)}</span></p>
                                </div>
                                ${citazioneCardHTML ? `<div class="px-4 md:px-5 pb-4">${citazioneCardHTML}</div>` : ''}
                            </div>
                        `;
                    }
                });
            },
            error: function () { document.getElementById('presidenti-container').innerHTML = MSG_NON_DISPONIBILE; }
        });
    } catch (e) { document.getElementById('presidenti-container').innerHTML = MSG_NON_DISPONIBILE; }

    // --- ALBO D'ORO ---
    try {
        Papa.parse('./albo.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function (results) {
                const container = document.getElementById('albo-container');
                container.innerHTML = '';
                results.data.forEach(row => {
                    if (row.Stagione) {
                        container.innerHTML += `
                            <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300 card-hover press-scale">
                                <div class="bg-gradient-to-r from-petrolio to-petrolio/80 text-white p-4 flex items-center justify-between">
                                    <h3 class="text-lg md:text-xl font-heading font-bold">${escapeHtml(row.Stagione)}</h3>
                                    <i class="fa-solid fa-trophy text-oro text-lg"></i>
                                </div>
                                <div class="p-4 md:p-5 grid gap-4 sm:grid-cols-2">
                                    <div class="space-y-2">
                                        <h4 class="font-bold text-[10px] md:text-xs text-oro uppercase tracking-wider mb-2 md:mb-3"><i class="fa-solid fa-medal mr-1"></i> Podio Campionato</h4>
                                        <div class="flex items-center gap-2 text-xs md:text-sm">
                                            <span class="w-6 h-6 rounded-full bg-yellow-400 text-white flex items-center justify-center text-xs font-bold shadow flex-shrink-0">1</span>
                                            <span class="font-semibold text-gray-800 dark:text-gray-200 truncate">${escapeHtml(row.Campione || '-')}</span>
                                        </div>
                                        <div class="flex items-center gap-2 text-xs md:text-sm">
                                            <span class="w-6 h-6 rounded-full bg-gray-300 text-white flex items-center justify-center text-xs font-bold shadow flex-shrink-0">2</span>
                                            <span class="text-gray-600 dark:text-gray-400 truncate">${escapeHtml(row.Secondo || '-')}</span>
                                        </div>
                                        <div class="flex items-center gap-2 text-xs md:text-sm">
                                            <span class="w-6 h-6 rounded-full bg-amber-600 text-white flex items-center justify-center text-xs font-bold shadow flex-shrink-0">3</span>
                                            <span class="text-gray-600 dark:text-gray-400 truncate">${escapeHtml(row.Terzo || '-')}</span>
                                        </div>
                                    </div>
                                    <div>
                                        <h4 class="font-bold text-[10px] md:text-xs text-verde dark:text-green-400 uppercase tracking-wider mb-2 md:mb-3"><i class="fa-solid fa-trophy mr-1"></i> Coppa di Lega</h4>
                                        <div class="flex items-center gap-2 text-xs md:text-sm">
                                            <span class="w-6 h-6 rounded-full bg-verde text-white flex items-center justify-center text-xs font-bold shadow flex-shrink-0"><i class="fa-solid fa-star text-[8px]"></i></span>
                                            <span class="font-semibold text-gray-800 dark:text-gray-200 truncate">${escapeHtml(row['Vincitore Coppa'] || '-')}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }
                });
            }
        });
    } catch (e) { document.getElementById('albo-container').innerHTML = MSG_NON_DISPONIBILE; }

    // --- CLASSIFICA CAMPIONATO ---
    fetchAndParseExcel(`./classifica/classifica${season}.xlsx`).then(data => {
        const tbody = document.getElementById('classifica-body');
        const statsContainer = document.getElementById('classifica-stats');
        tbody.innerHTML = '';
        statsContainer.innerHTML = '';
        if (!data) {
            tbody.innerHTML = MSG_NON_DISPONIBILE_TABLE;
            window.lrDashClassifica = null;
            renderDashboard();
            return;
        }

        let startRow = -1; let headers = {};
        for (let i = 0; i < data.length; i++) {
            if (data[i] && data[i].some(cell => String(cell).trim() === 'Pos')) {
                startRow = i + 1;
                data[i].forEach((col, idx) => { if (col) headers[String(col).trim()] = idx; });
                break;
            }
        }
        if (startRow > -1) {
            let teams = [];
            for (let i = startRow; i < data.length; i++) {
                const row = data[i];
                if (!row || !row[headers['Pos']] || !row[headers['Squadra']]) continue;
                teams.push(row);
            }

            if (teams.length === 0) { window.lrDashClassifica = null; renderDashboard(); }

            if (teams.length > 0) {
                window.lrClassificaExport = [];
                const leader = teams[0];
                const totalGames = teams.reduce((sum, t) => sum + (Number(t[headers['G']]) || 0), 0) / 2;
                const totalGoals = teams.reduce((sum, t) => sum + (Number(t[headers['Gf']]) || 0), 0);
                const topScorer = teams.reduce((best, t) => (Number(t[headers['Gf']]) || 0) > (Number(best[headers['Gf']]) || 0) ? t : best, teams[0]);
                const bestDefense = teams.reduce((best, t) => {
                    const gs = Number(t[headers['Gs']]);
                    const bgs = Number(best[headers['Gs']]);
                    const gVal = Number.isFinite(gs) ? gs : 9999;
                    const bVal = Number.isFinite(bgs) ? bgs : 9999;
                    return gVal < bVal ? t : best;
                }, teams[0]);

                window.lrDashClassifica = {
                    leaderName: leader[headers['Squadra']],
                    leaderPts: leader[headers['Pt.']] ?? 0,
                    bestDefenseName: bestDefense[headers['Squadra']],
                    bestDefenseGs: bestDefense[headers['Gs']] ?? 0,
                    teamCount: teams.length,
                    totalGames: Math.round(totalGames),
                    totalGoals
                };
                renderDashboard();

                statsContainer.innerHTML = `
                    <div class="stat-card">
                        <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i> Capolista</div>
                        <div class="font-heading font-bold text-base md:text-lg truncate">${escapeHtml(String(leader[headers['Squadra']]))}</div>
                        <div class="text-oro text-xs md:text-sm font-semibold">${escapeHtml(String(leader[headers['Pt.']] ?? 0))} punti</div>
                    </div>
                    <div class="stat-card">
                        <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-futbol mr-1 text-verde"></i> Partite</div>
                        <div class="font-heading font-bold text-xl md:text-2xl">${escapeHtml(String(totalGames))}</div>
                        <div class="text-white/40 text-xs md:text-sm">giocate</div>
                    </div>
                    <div class="stat-card">
                        <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-fire mr-1 text-red-400"></i> Gol Totali</div>
                        <div class="font-heading font-bold text-xl md:text-2xl">${escapeHtml(String(totalGoals))}</div>
                        <div class="text-white/40 text-xs md:text-sm">reti segnate</div>
                    </div>
                    <div class="stat-card">
                        <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-bullseye mr-1 text-blue-400"></i> Miglior Attacco</div>
                        <div class="font-heading font-bold text-base md:text-lg truncate">${escapeHtml(String(topScorer[headers['Squadra']]))}</div>
                        <div class="text-blue-300 text-xs md:text-sm font-semibold">${escapeHtml(String(topScorer[headers['Gf']] ?? 0))} gol</div>
                    </div>
                `;

                teams.forEach((row) => {
                    const pos = Number(row[headers['Pos']]);
                    let posClass = '';
                    let posIcon = '';
                    if (pos === 1) { posClass = 'pos-champion'; posIcon = '<i class="fa-solid fa-crown text-oro text-[10px] ml-1"></i>'; }
                    else if (pos <= 3) { posClass = 'pos-top3'; }

                    const squadraName = String(row[headers['Squadra']] || '');
                    const squadraNeedle = squadraName.toLowerCase();
                    window.lrClassificaExport.push({
                        pos: row[headers['Pos']] ?? '',
                        squadra: squadraName,
                        g: row[headers['G']] ?? '',
                        v: row[headers['V']] ?? '',
                        n: row[headers['N']] ?? '',
                        p: row[headers['P']] ?? '',
                        gf: row[headers['Gf']] ?? '',
                        gs: row[headers['Gs']] ?? '',
                        pt: row[headers['Pt.']] ?? '',
                        fpt: row[headers['Pt. Totali']] ?? ''
                    });

                    tbody.innerHTML += `
                        <tr data-team="${escapeHtml(squadraNeedle)}" class="border-b border-gray-50 dark:border-gray-700/50 standing-row ${posClass}">
                            <td class="p-2.5 md:p-3 font-bold text-petrolio dark:text-white text-xs md:text-sm">${pos}${posIcon}</td>
                            <td class="p-2.5 md:p-3 font-semibold text-gray-800 dark:text-gray-200 text-xs md:text-sm">${escapeHtml(squadraName)}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-400 dark:text-gray-500">${escapeHtml(String(row[headers['G']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['V']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['N']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['P']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-400 dark:text-gray-500">${escapeHtml(String(row[headers['Gf']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-400 dark:text-gray-500">${escapeHtml(String(row[headers['Gs']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center font-bold text-verde dark:text-green-400 text-xs md:text-sm">${escapeHtml(String(row[headers['Pt.']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center font-bold text-oro text-xs md:text-sm">${escapeHtml(String(row[headers['Pt. Totali']] ?? '-'))}</td>
                        </tr>
                    `;
                });
                if (expBtn) {
                    expBtn.classList.toggle('hidden', !window.lrClassificaExport || window.lrClassificaExport.length === 0);
                }
            }
        } else {
            window.lrDashClassifica = null;
            renderDashboard();
        }
    });

    // --- CLASSIFICA COPPA ---
    fetchAndParseExcel(`./classificacoppa/classificacoppa${season}.xlsx`).then(data => {
        const container = document.getElementById('classifica-coppa-container');
        container.innerHTML = '';
        if (!data) { container.innerHTML = MSG_NON_DISPONIBILE; return; }

        let currentGroup = '';
        for (let i = 0; i < data.length; i++) {
            if (!data[i]) continue;
            if (data[i][0] && String(data[i][0]).includes('Classifica Gruppo')) {
                currentGroup = String(data[i][0]);
            }
            if (data[i].some(cell => String(cell).trim() === 'Pos')) {
                let headers = {};
                data[i].forEach((col, idx) => { if (col) headers[String(col).trim()] = idx; });

                let tableHTML = `
                    <h3 class="text-lg md:text-xl font-heading font-bold text-petrolio dark:text-white mt-6 mb-3 flex items-center gap-2"><i class="fa-solid fa-list-ul text-oro"></i> ${escapeHtml(currentGroup)}</h3>
                    <div class="overflow-x-auto bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 mb-6">
                        <table class="w-full text-left border-collapse mobile-compact">
                            <thead>
                                <tr class="bg-petrolio dark:bg-gray-900 text-white text-xs md:text-sm">
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700">#</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700">Squadra</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">G</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">V</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">N</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center">P</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center opacity-60">GF</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center opacity-60">GS</th>
                                    <th class="p-2.5 md:p-3 border-b dark:border-gray-700 text-center text-green-300">Pt</th>
                                </tr>
                            </thead>
                            <tbody>`;

                let r = i + 1;
                while (r < data.length) {
                    const row = data[r];
                    if (!row || !row[headers['Pos']]) break;
                    const pos = Number(row[headers['Pos']]);
                    let posClass = pos <= 2 ? 'pos-top3' : '';
                    tableHTML += `
                        <tr class="border-b border-gray-50 dark:border-gray-700/50 standing-row ${posClass}">
                            <td class="p-2.5 md:p-3 font-bold text-petrolio dark:text-white text-xs md:text-sm">${escapeHtml(String(row[headers['Pos']]))}</td>
                            <td class="p-2.5 md:p-3 font-semibold text-gray-800 dark:text-gray-200 text-xs md:text-sm">${escapeHtml(String(row[headers['Squadra']] || ''))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['G']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['V']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['N']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-700 dark:text-gray-300">${escapeHtml(String(row[headers['P']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-400 dark:text-gray-500">${escapeHtml(String(row[headers['Gf']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center text-xs md:text-sm text-gray-400 dark:text-gray-500">${escapeHtml(String(row[headers['Gs']] ?? '-'))}</td>
                            <td class="p-2.5 md:p-3 text-center font-bold text-verde dark:text-green-400 text-xs md:text-sm">${escapeHtml(String(row[headers['Pt.']] ?? '-'))}</td>
                        </tr>`;
                    r++;
                }
                tableHTML += `</tbody></table></div>`;
                container.innerHTML += tableHTML;
                i = r - 1;
            }
        }
    });

    // --- ROSE ---
    fetchAndParseExcel(`./rose/rose${season}.xlsx`).then(data => {
        const container = document.getElementById('rose-container');
        container.innerHTML = '';
        if (!data) { container.innerHTML = MSG_NON_DISPONIBILE; return; }

        const teams = {};
        for (let i = 1; i < data.length; i++) {
            if (data[i] && data[i].some(cell => String(cell).trim() === 'Ruolo')) {
                const teamRow = data[i - 1];
                data[i].forEach((col, idx) => {
                    if (String(col).trim() === 'Ruolo') {
                        const tName = String(teamRow[idx] || '').trim();
                        if (tName && !teams[tName]) {
                            teams[tName] = { name: tName, players: [] };
                            let r = i + 1;
                            while (r < data.length) {
                                if (!data[r] || String(data[r][idx] || '').includes('Crediti')) break;
                                const ruolo = String(data[r][idx] || '').trim();
                                const nome = String(data[r][idx + 1] || '').trim();
                                const squadra = String(data[r][idx + 2] || '').trim();
                                if (ruolo && nome) { teams[tName].players.push({ ruolo, nome, squadra }); }
                                r++;
                            }
                        }
                    }
                });
            }
        }
        Object.values(teams).forEach(t => {
            const roleCount = { P: 0, D: 0, C: 0, A: 0 };
            t.players.forEach(p => { if (roleCount[p.ruolo] !== undefined) roleCount[p.ruolo]++; });

            let playersHTML = '';
            t.players.forEach(p => {
                playersHTML += `<div class="flex items-center text-xs md:text-sm border-b border-gray-50 dark:border-gray-700/50 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700/30 px-1 rounded transition">
                    <span class="ruolo-${escapeHtml(p.ruolo)} mr-2">${escapeHtml(p.ruolo)}</span>
                    <span class="font-medium text-gray-700 dark:text-gray-300 truncate">${escapeHtml(p.nome)}</span>
                    <span class="ml-auto text-[10px] md:text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider flex-shrink-0 pl-2">${escapeHtml(p.squadra)}</span>
                </div>`;
            });
            const roseNeedle = (t.name + ' ' + t.players.map(p => `${p.nome} ${p.squadra}`).join(' ')).toLowerCase();
            container.innerHTML += `
                <div data-needle="${escapeHtml(roseNeedle)}" class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300 card-hover press-scale">
                    <div class="bg-gradient-to-r from-petrolio to-petrolio/80 p-3 md:p-4 text-center">
                        <h3 class="text-lg md:text-xl font-heading font-bold text-white">${escapeHtml(t.name)}</h3>
                        <div class="flex justify-center gap-2.5 md:gap-3 mt-2 text-white">
                            <span class="text-[10px] md:text-xs text-white/60">${t.players.length} giocatori</span>
                            <span class="text-[10px] md:text-xs"><span class="ruolo-P px-1" style="font-size:9px">P</span> ${roleCount.P}</span>
                            <span class="text-[10px] md:text-xs"><span class="ruolo-D px-1" style="font-size:9px">D</span> ${roleCount.D}</span>
                            <span class="text-[10px] md:text-xs"><span class="ruolo-C px-1" style="font-size:9px">C</span> ${roleCount.C}</span>
                            <span class="text-[10px] md:text-xs"><span class="ruolo-A px-1" style="font-size:9px">A</span> ${roleCount.A}</span>
                        </div>
                    </div>
                    <div class="p-2.5 md:p-3 max-h-72 md:max-h-80 overflow-y-auto">${playersHTML}</div>
                </div>`;
        });
    });

    // --- CALENDARIO CAMPIONATO ---
    fetchAndParseExcel(`./calendario/calendario${season}.xlsx`).then(data => {
        const container = document.getElementById('calendario-container');
        container.innerHTML = '';
        if (!data) {
            container.innerHTML = MSG_NON_DISPONIBILE;
            window.lrDashNext = null;
            renderDashboard();
            return;
        }

        const giornate = {};
        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            if (!row) continue;
            for (let c = 0; c < row.length; c++) {
                const cell = String(row[c] || '').trim();
                if (cell.toLowerCase().includes('giornata lega')) {
                    const numGiornata = cell.split(' ')[0];
                    if (!giornate[numGiornata]) giornate[numGiornata] = { nome: cell, match: [] };
                    let r = i + 1;
                    while (r < data.length) {
                        if (!data[r]) { r++; continue; }
                        const t1 = String(data[r][c] || '').trim();
                        if (!t1 || t1.toLowerCase().includes('giornata')) break;
                        const s1 = String(data[r][c + 1] || '').trim();
                        const s2 = String(data[r][c + 2] || '').trim();
                        const t2 = String(data[r][c + 3] || '').trim();
                        const res = String(data[r][c + 4] || '').trim();
                        if (t1 && t2) giornate[numGiornata].match.push({ t1, s1, s2, t2, res });
                        r++;
                    }
                }
            }
        }

        const sortedKeys = Object.keys(giornate).sort((a, b) => parseInt(a) - parseInt(b));
        if (sortedKeys.length === 0) {
            window.lrDashNext = null;
        } else {
            let upcoming = null;
            for (const k of sortedKeys) {
                const g = giornate[k];
                if (!g.match || !g.match.length) continue;
                const incomplete = g.match.some(m => !m.res || m.res === '-' || m.res === 'undefined');
                if (incomplete) { upcoming = { kind: 'upcoming', title: g.nome, matches: g.match }; break; }
            }
            window.lrDashNext = upcoming || { kind: 'completed' };
        }
        renderDashboard();

        sortedKeys.forEach(k => {
            const g = giornate[k];
            (g.match || []).forEach(m => {
                window.lrAllLeagueMatches.push({
                    competizione: 'campionato',
                    giornataNome: g.nome,
                    t1: m.t1, t2: m.t2, res: m.res, s1: m.s1, s2: m.s2
                });
            });
        });

        sortedKeys.forEach((k, idx) => {
            const g = giornate[k];
            const hasResults = g.match.some(m => m.res && m.res !== '-' && m.res !== 'undefined');
            let matchHTML = '';
            g.match.forEach(m => {
                let resDisplay = m.res && m.res !== '-' ? escapeHtml(m.res) : '-';
                let fantaDisplay = (m.s1 && m.s2 && m.s1 !== '0' && m.s2 !== '0') ? `(${escapeHtml(m.s1)} - ${escapeHtml(m.s2)})` : '';
                const d1 = escapeHtml(m.t1);
                const d2 = escapeHtml(m.t2);
                matchHTML += `
                    <button type="button" class="w-full flex justify-between items-center py-2 md:py-2.5 border-b border-gray-50 dark:border-gray-700/50 text-xs md:text-sm last:border-0 hover:bg-petrolio/[0.06] dark:hover:bg-gray-700/40 rounded-lg px-1 -mx-0.5 transition cursor-pointer text-left" onclick="event.stopPropagation(); openScontroDirettoFromBtn(this)" data-t1="${d1}" data-t2="${d2}">
                        <span class="w-[38%] text-right font-medium text-gray-700 dark:text-gray-300 truncate pr-2">${escapeHtml(m.t1)}</span>
                        <span class="w-[24%] text-center flex flex-col items-center pointer-events-none">
                            <span class="bg-petrolio/5 dark:bg-gray-900 rounded-lg px-2.5 md:px-3 py-1 font-bold font-mono text-petrolio dark:text-white text-sm md:text-base">${resDisplay}</span>
                            ${fantaDisplay ? `<span class="text-[9px] md:text-[10px] text-gray-400 dark:text-gray-500 mt-1 font-medium">${fantaDisplay}</span>` : ''}
                        </span>
                        <span class="w-[38%] text-left font-medium text-gray-700 dark:text-gray-300 truncate pl-2">${escapeHtml(m.t2)}</span>
                    </button>`;
            });
            const statusBadge = hasResults
                ? '<span class="text-verde text-xs"><i class="fa-solid fa-check-circle"></i></span>'
                : `<span class="text-xs text-gray-400 font-mono">${escapeHtml(k)}</span>`;
            container.innerHTML += `
                <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden self-start hover:shadow-md transition-shadow press-scale">
                    <div class="flex items-center justify-between px-3 md:px-4 py-2.5 md:py-3 cursor-pointer bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700" onclick="toggleMatchday(this)">
                        <h3 class="text-xs md:text-sm font-heading font-bold text-petrolio dark:text-white uppercase tracking-wider">${escapeHtml(g.nome)}</h3>
                        <div class="flex items-center gap-2">
                            ${statusBadge}
                            <i class="fa-solid fa-chevron-down text-gray-400 text-xs transition-transform matchday-toggle ${idx < 4 ? 'rotate-180' : ''}"></i>
                        </div>
                    </div>
                    <div class="matchday-content ${idx < 4 ? 'open' : ''} px-3 md:px-4 pb-2">
                        <div class="pt-2">${matchHTML}</div>
                    </div>
                </div>`;
        });
    });

    // --- CALENDARIO COPPA ---
    fetchAndParseExcel(`./calendariocoppa/calendariocoppa${season}.xlsx`).then(data => {
        const container = document.getElementById('calendario-coppa-container');
        container.innerHTML = '';
        if (!data) { container.innerHTML = MSG_NON_DISPONIBILE; return; }

        const fasiArray = [];
        let currentPhaseObj = null;

        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            if (!row) continue;
            const cell0 = String(row[0] || '').trim();
            if (cell0 && (cell0.toLowerCase().includes('giron') || cell0.toLowerCase().includes('semifinal') || cell0.toLowerCase().includes('final') || cell0.toLowerCase().includes('quart'))) {
                currentPhaseObj = { phase: cell0, giornate: [] };
                fasiArray.push(currentPhaseObj);
            }
            if (!currentPhaseObj && row.some(cell => String(cell).toLowerCase().includes('giornata lega'))) {
                currentPhaseObj = { phase: 'Fase a Gironi', giornate: [] };
                fasiArray.push(currentPhaseObj);
            }
            for (let c = 0; c < row.length; c++) {
                const cell = String(row[c] || '').trim();
                if (cell.toLowerCase().includes('giornata lega')) {
                    const giornataObj = { nome: cell, match: [] };
                    currentPhaseObj.giornate.push(giornataObj);
                    let r = i + 1;
                    while (r < data.length) {
                        if (!data[r]) { r++; continue; }
                        const group = String(data[r][c] || '').trim();
                        const t1 = String(data[r][c + 1] || '').trim();
                        if (!t1 || group.toLowerCase().includes('giornata') || t1.toLowerCase().includes('giornata')) break;
                        const s1 = String(data[r][c + 2] || '').trim();
                        const s2 = String(data[r][c + 3] || '').trim();
                        const t2 = String(data[r][c + 4] || '').trim();
                        const res = String(data[r][c + 5] || '').trim();
                        if (t1 && t2) giornataObj.match.push({ group, t1, s1, s2, t2, res });
                        r++;
                    }
                }
            }
        }

        fasiArray.forEach(fase => {
            container.innerHTML += `
                <div class="col-span-1 md:col-span-2 mt-4 mb-2">
                    <h3 class="text-lg md:text-xl font-heading font-bold text-petrolio dark:text-white flex items-center gap-2"><i class="fa-solid fa-calendar-week text-oro"></i>${escapeHtml(fase.phase)}</h3>
                </div>`;

            fase.giornate.sort((a, b) => parseInt(a.nome) - parseInt(b.nome)).forEach(g => {
                let matchHTML = '';
                g.match.forEach(m => {
                    window.lrAllLeagueMatches.push({
                        competizione: 'coppa',
                        giornataNome: fase.phase + ' · ' + g.nome,
                        t1: m.t1, t2: m.t2, res: m.res, s1: m.s1, s2: m.s2
                    });
                    let resDisplay = m.res && m.res !== '-' && m.res !== 'undefined' ? escapeHtml(m.res) : '-';
                    let fantaDisplay = (m.s1 && m.s2 && m.s1 !== '0' && m.s2 !== '0') ? `(${escapeHtml(m.s1)} - ${escapeHtml(m.s2)})` : '';
                    let groupBadge = m.group ? `<span class="w-5 md:w-6 text-center font-bold text-oro bg-petrolio/5 dark:bg-gray-700 rounded text-[10px] md:text-xs py-0.5 mr-1.5 md:mr-2 flex-shrink-0">${escapeHtml(m.group)}</span>` : `<span class="w-5 md:w-6 mr-1.5 md:mr-2"></span>`;
                    const d1 = escapeHtml(m.t1);
                    const d2 = escapeHtml(m.t2);
                    matchHTML += `
                        <button type="button" class="w-full flex justify-between items-center py-2 md:py-2.5 border-b border-gray-50 dark:border-gray-700/50 text-xs md:text-sm last:border-0 hover:bg-petrolio/[0.06] dark:hover:bg-gray-700/40 rounded-lg px-1 -mx-0.5 transition cursor-pointer text-left" onclick="event.stopPropagation(); openScontroDirettoFromBtn(this)" data-t1="${d1}" data-t2="${d2}">
                            ${groupBadge}
                            <span class="flex-1 text-right font-medium text-gray-700 dark:text-gray-300 truncate pr-1.5 md:pr-2">${escapeHtml(m.t1)}</span>
                            <span class="w-14 md:w-16 text-center flex flex-col items-center flex-shrink-0 pointer-events-none">
                                <span class="bg-petrolio/5 dark:bg-gray-900 rounded-lg px-1.5 md:px-2 py-1 font-bold font-mono text-petrolio dark:text-white text-xs md:text-sm">${resDisplay}</span>
                                ${fantaDisplay ? `<span class="text-[9px] md:text-[10px] text-gray-400 dark:text-gray-500 mt-1 font-medium">${fantaDisplay}</span>` : ''}
                            </span>
                            <span class="flex-1 text-left font-medium text-gray-700 dark:text-gray-300 truncate pl-1.5 md:pl-2">${escapeHtml(m.t2)}</span>
                        </button>`;
                });
                container.innerHTML += `
                    <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden self-start hover:shadow-md transition-shadow press-scale">
                        <div class="flex items-center justify-between px-3 md:px-4 py-2.5 md:py-3 cursor-pointer bg-gray-50 dark:bg-gray-800/80 border-b border-gray-100 dark:border-gray-700" onclick="toggleMatchday(this)">
                            <h4 class="text-xs md:text-sm font-heading font-bold text-petrolio dark:text-white uppercase tracking-wider">${escapeHtml(g.nome)}</h4>
                            <i class="fa-solid fa-chevron-down text-gray-400 text-xs transition-transform matchday-toggle rotate-180"></i>
                        </div>
                        <div class="matchday-content open px-3 md:px-4 pb-2">
                            <div class="pt-2">${matchHTML}</div>
                        </div>
                    </div>`;
            });
        });
    });
}
