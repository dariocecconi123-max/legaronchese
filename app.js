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
}

if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
    updateThemeIcon(true);
} else {
    updateThemeIcon(false);
}

const MSG_NON_DISPONIBILE = '<div class="col-span-full text-center py-16"><i class="fa-solid fa-folder-open text-gray-300 dark:text-gray-600 text-5xl mb-4"></i><p class="text-gray-400 dark:text-gray-500 font-medium">Dati non ancora disponibili per questa stagione.</p></div>';
const MSG_NON_DISPONIBILE_TABLE = '<tr><td colspan="11" class="text-center p-10 text-gray-400 dark:text-gray-500"><i class="fa-solid fa-folder-open text-gray-300 dark:text-gray-600 text-4xl mb-3 block"></i>Dati non disponibili per questa stagione.</td></tr>';
const SECTION_IDS = ['dashboard', 'notizie', 'classifica', 'calendario', 'classifica-coppa', 'calendario-coppa', 'rose', 'presidenti', 'albo', 'regolamento', 'storia'];
let deferredInstallPrompt = null;
let _swPendingWorker = null;

function setupOfflineIndicator() {
    const bar = document.createElement('div');
    bar.id = 'offline-bar';
    bar.textContent = 'Sei offline — i dati mostrati potrebbero non essere aggiornati';
    document.body.prepend(bar);
    const update = () => bar.classList.toggle('visible', !navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}
setupOfflineIndicator();

window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    showInstallBanner();
});

function showInstallBanner() {
    if (localStorage.getItem('pwa_install_dismissed')) return;
    if (document.getElementById('pwa-install-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'pwa-install-banner';
    banner.innerHTML = `
        <i class="fa-solid fa-mobile-screen text-xl flex-shrink-0"></i>
        <div class="flex-1 min-w-0">
            <div class="font-bold text-sm">Installa l'app</div>
            <div class="text-xs text-white/70">Accedi più velocemente dalla home screen</div>
        </div>
        <button onclick="installPwa()" class="bg-white text-petrolio text-xs font-bold px-3 py-1.5 rounded-lg flex-shrink-0">Installa</button>
        <button onclick="dismissInstallBanner()" class="text-white/60 hover:text-white flex-shrink-0"><i class="fa-solid fa-xmark"></i></button>
    `;
    const appContent = document.getElementById('app-content');
    if (appContent) appContent.appendChild(banner);
    else document.body.appendChild(banner);
}

async function installPwa() {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.remove();
}

function dismissInstallBanner() {
    localStorage.setItem('pwa_install_dismissed', '1');
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.remove();
}

function showUpdateToast(worker) {
    if (document.getElementById('sw-update-toast')) return;
    _swPendingWorker = worker;
    const toast = document.createElement('div');
    toast.id = 'sw-update-toast';
    toast.innerHTML = `
        <span class="flex-1">Nuova versione disponibile</span>
        <button onclick="applySwUpdate()" class="bg-white text-gray-900 text-xs font-bold px-3 py-1 rounded-lg">Ricarica</button>
        <button onclick="this.closest('#sw-update-toast').remove()" class="text-white/60 hover:text-white ml-1"><i class="fa-solid fa-xmark"></i></button>
    `;
    document.body.appendChild(toast);
}

function applySwUpdate() {
    if (_swPendingWorker) _swPendingWorker.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
}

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

function animateCounter(el, targetValue, duration) {
    duration = duration || 800;
    const start = performance.now();
    const to = Number(targetValue) || 0;
    function step(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        el.textContent = Math.round(to * progress);
        if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

window.lrDashClassifica = null;
window.lrDashNext = null;

function dashboardSkeletonHtml() {
    return `
        <div class="md:col-span-2 grid gap-3 md:grid-cols-2">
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
            <div class="md:col-span-2 grid gap-3 md:grid-cols-2">
            <div class="stat-card card-hover press-scale">
                <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i> ${!n || n.kind === 'completed' ? 'Campione' : 'Capolista'}</div>
                <div class="font-heading font-bold text-base md:text-lg truncate">${escapeHtml(c.leaderName)}</div>
                <div class="text-oro text-xs md:text-sm font-semibold"><span data-counter="${c.leaderPts}" class="counter-value">${escapeHtml(String(c.leaderPts))}</span> punti</div>
            </div>
            <div class="stat-card card-hover press-scale">
                <div class="text-[10px] md:text-xs text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-chart-simple mr-1 text-white/70"></i> Numeri lega</div>
                <div class="font-heading font-bold text-lg md:text-xl"><span data-counter="${c.teamCount}" class="counter-value">${escapeHtml(String(c.teamCount))}</span> <span class="text-sm font-medium text-white/50">squadre</span></div>
                <div class="text-white/50 text-xs mt-1"><span data-counter="${c.totalGames}" class="counter-value">${escapeHtml(String(c.totalGames))}</span> partite · <span data-counter="${c.totalGoals}" class="counter-value">${escapeHtml(String(c.totalGoals))}</span> gol totali</div>
            </div>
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
    wrap.querySelectorAll('[data-counter]').forEach(el => {
        animateCounter(el, parseInt(el.getAttribute('data-counter')) || 0, 800);
    });
}

let _filterClassificaTimer = null;
function filterClassificaRows(query) {
    clearTimeout(_filterClassificaTimer);
    _filterClassificaTimer = setTimeout(() => {
        const term = (query || '').trim().toLowerCase();
        document.querySelectorAll('#classifica-body tr').forEach(tr => {
            const t = (tr.getAttribute('data-team') || '').toLowerCase();
            tr.classList.toggle('row-hidden', !!term && !t.includes(term));
        });
    }, 120);
}

let _filterRoseTimer = null;
function filterRoseCards(query) {
    clearTimeout(_filterRoseTimer);
    _filterRoseTimer = setTimeout(() => {
        const term = (query || '').trim().toLowerCase();
        document.querySelectorAll('#rose-container > div').forEach(card => {
            const needle = (card.getAttribute('data-needle') || '').toLowerCase();
            card.classList.toggle('rose-card-hidden', !!term && !needle.includes(term));
        });
    }, 120);
}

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
    } catch (err) {  }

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
    loadSectionData(sectionId);
}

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

function toggleMatchday(el) {
    const content = el.nextElementSibling;
    const icon = el.querySelector('.matchday-toggle');
    content.classList.toggle('open');
    icon.classList.toggle('rotate-180');
    el.setAttribute('aria-expanded', content.classList.contains('open') ? 'true' : 'false');
}

function trapFocus(modalEl) {
    const focusable = Array.from(modalEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    modalEl._focusTrapHandler = function(e) {
        if (e.key !== 'Tab') return;
        if (e.shiftKey) {
            if (document.activeElement === first) { e.preventDefault(); last.focus(); }
        } else {
            if (document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    };
    modalEl.addEventListener('keydown', modalEl._focusTrapHandler);
    setTimeout(() => first.focus(), 50);
}

function releaseFocus(modalEl) {
    if (modalEl && modalEl._focusTrapHandler) {
        modalEl.removeEventListener('keydown', modalEl._focusTrapHandler);
        modalEl._focusTrapHandler = null;
    }
}

function openPresidentModal(nome, squadre, anno, palmares, citazione) {
    const modal = document.getElementById('president-modal');
    const content = document.getElementById('president-modal-content');

    const fotoHTML = `<img src="./foto/${escapeHtml(nome)}.jpg" alt="${escapeHtml(nome)}" class="w-full h-full object-cover" onerror="this.outerHTML='<i class=\\'fa-solid fa-user-tie text-4xl text-white/50\\'></i>'">`;

    // Split su virgole FUORI dalle parentesi (es. "Tottenham (2023, 2024), Eboli (2025)")
    const teamsRaw = [];
    let depth = 0, current = '';
    for (const ch of (squadre || '')) {
        if (ch === '(') { depth++; current += ch; }
        else if (ch === ')') { depth--; current += ch; }
        else if (ch === ',' && depth === 0) { const t = current.trim(); if (t) teamsRaw.push(t); current = ''; }
        else { current += ch; }
    }
    if (current.trim()) teamsRaw.push(current.trim());

    // Raggruppa per nome squadra, aggregando le stagioni di voci duplicate
    const teamsMap = new Map();
    teamsRaw.forEach(t => {
        const m = t.match(/^(.+?)\s*\(([^)]+)\)$/);
        const teamName = m ? m[1].trim() : t.trim();
        const yearsRaw = m ? m[2].split(',').map(y => y.trim()).filter(Boolean) : [];
        if (teamsMap.has(teamName)) {
            const existing = teamsMap.get(teamName);
            yearsRaw.forEach(y => { if (!existing.years.includes(y)) existing.years.push(y); });
        } else {
            teamsMap.set(teamName, { years: yearsRaw });
        }
    });
    const teamsHTML = teamsMap.size
        ? Array.from(teamsMap.entries()).map(([teamName, data]) => {
            const yearsLabel = data.years.join(', ');
            return `<div class="flex items-center gap-3 py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
                <span class="w-7 h-7 rounded-full bg-petrolio/10 dark:bg-petrolio/30 flex items-center justify-center flex-shrink-0"><i class="fa-solid fa-shirt text-petrolio dark:text-oro text-xs"></i></span>
                <div class="min-w-0">
                    <p class="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">${escapeHtml(teamName)}</p>
                    ${yearsLabel ? `<p class="text-[10px] text-gray-400 font-medium">${escapeHtml(yearsLabel)}</p>` : ''}
                </div>
            </div>`;
        }).join('')
        : `<p class="text-sm text-gray-400 italic">Nessuna squadra registrata</p>`;

    let citazioneHTML = '';
    if (citazione && citazione.trim() !== '') {
        citazioneHTML = `
            <div class="p-4 bg-gray-50 dark:bg-gray-700/30 rounded-xl border-l-4 border-oro">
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
            <div class="flex gap-4 mt-3 text-center">
                <div>
                    <p class="text-[10px] text-white/50 uppercase tracking-widest">Fondazione</p>
                    <p class="text-sm font-bold text-oro">${escapeHtml(anno) || '-'}</p>
                </div>
                ${palmares && palmares !== '-' ? `<div>
                    <p class="text-[10px] text-white/50 uppercase tracking-widest">Palmarès</p>
                    <p class="text-sm font-bold text-oro">${escapeHtml(palmares)}</p>
                </div>` : ''}
            </div>
        </div>
        <div class="p-5 space-y-4">
            <div>
                <h4 class="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2"><i class="fa-solid fa-shirt mr-1"></i>Tutte le squadre gestite</h4>
                <div class="space-y-0">${teamsHTML}</div>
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
        trapFocus(modal);
    }, 10);
}

function closePresidentModal(event) {
    if (event && event.target.id !== 'president-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('president-modal');
    const content = document.getElementById('president-modal-content');
    releaseFocus(modal);
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

function apriNotiziaModal(card) {
    const titolo = card.getAttribute('data-titolo');
    const data = card.getAttribute('data-data');
    const testo = card.getAttribute('data-testo');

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
        trapFocus(modal);
    }, 10);

    const badge = card.querySelector('.badge-new');
    if (badge) {
        badge.style.opacity = '0';
        setTimeout(() => badge.remove(), 300);
        const contatoreEl = document.getElementById('notizie-count');
        if (contatoreEl) {
            let match = contatoreEl.textContent.match(/\d+/);
            if (match) {
                let nuovoNumero = Math.max(0, parseInt(match[0]) - 1);
                contatoreEl.textContent = `${nuovoNumero} da leggere`;
                if (nuovoNumero > 0) showNavBadge(nuovoNumero);
                else clearNavBadge();
            }
        }
    }
}

function chiudiNotiziaModal(event) {
    if (event && event.target.id !== 'notizia-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('notizia-modal');
    const content = document.getElementById('notizia-modal-content');
    releaseFocus(modal);
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

window.lrAllLeagueMatches = [];
window.lrAllTimeMatches = [];
window.lrLoadedSections = {};
window.lrFormGuideReady = { classifica: false, calendario: false };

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
        list.push({ label: rec.giornataNome || '', competizione: rec.competizione || 'campionato', res: rec.res, fanta: (rec.s1 && rec.s2 && rec.s1 !== '0' && rec.s2 !== '0') ? (rec.s1 + ' - ' + rec.s2) : '', goalsA, goalsB, esito });
    });

    let atWA = 0, atWB = 0, atDr = 0;
    const seenAll = new Set();
    (window.lrAllTimeMatches || []).forEach(rec => {
        const t1 = normalizeTeamName(rec.t1);
        const t2 = normalizeTeamName(rec.t2);
        if (!t1 || !t2) return;
        const pair = (t1 === a && t2 === b) || (t1 === b && t2 === a);
        if (!pair) return;
        const key = `${rec.stagione}|${rec.competizione}|${rec.giornataNome}|${t1}|${t2}`;
        if (seenAll.has(key)) return;
        seenAll.add(key);
        const sc = parseLegScore(rec.res);
        if (!sc) return;
        const gA = t1 === a ? sc.left : sc.right;
        const gB = t1 === a ? sc.right : sc.left;
        if (gA > gB) atWA++;
        else if (gB > gA) atWB++;
        else atDr++;
    });

    return { a, b, list, wA, wB, dr, atWA, atWB, atDr };
}

function openScontroDirettoFromBtn(el) {
    const teamLeft = el.getAttribute('data-t1');
    const teamRight = el.getAttribute('data-t2');
    if (!teamLeft || !teamRight) return;
    const { a, b, list, wA, wB, dr, atWA, atWB, atDr } = computeScontriDiretti(teamLeft, teamRight);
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

    const atTotal = atWA + atWB + atDr;
    const showAllTime = atTotal > (list.length);
    const allTimeHtml = showAllTime ? `
        <div class="mt-4 p-3 bg-gray-50 dark:bg-gray-700/30 rounded-xl border border-gray-100 dark:border-gray-600">
            <div class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">All-Time (${atTotal} partite)</div>
            <div class="grid grid-cols-3 gap-2 text-center">
                <div><div class="text-[10px] text-gray-500 uppercase truncate">${escapeHtml(a)}</div><div class="text-lg font-heading font-bold text-verde">${atWA}</div></div>
                <div><div class="text-[10px] text-gray-500 uppercase">Pareggi</div><div class="text-lg font-heading font-bold text-gray-500">${atDr}</div></div>
                <div><div class="text-[10px] text-gray-500 uppercase truncate">${escapeHtml(b)}</div><div class="text-lg font-heading font-bold text-petrolio dark:text-oro">${atWB}</div></div>
            </div>
        </div>` : '';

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
            ${allTimeHtml}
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
        trapFocus(modal);
    }, 10);
}

function closeH2hModal(event) {
    if (event && event.target.id !== 'h2h-modal' && event.target.closest('button') === null) return;
    const modal = document.getElementById('h2h-modal');
    const content = document.getElementById('h2h-modal-content');
    if (!modal || !content) return;
    releaseFocus(modal);
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

function showNavBadge(n) {
    const moreBtn = document.getElementById('more-nav-btn');
    if (moreBtn) {
        const existing = moreBtn.querySelector('.nav-badge');
        if (existing) existing.remove();
        const badge = document.createElement('span');
        badge.className = 'nav-badge';
        badge.textContent = n > 9 ? '9+' : String(n);
        moreBtn.style.position = 'relative';
        moreBtn.appendChild(badge);
    }
    const desktopTab = document.querySelector('.tab-btn[data-section-id="notizie"]');
    if (desktopTab) {
        const existing = desktopTab.querySelector('.nav-badge');
        if (existing) existing.remove();
        const badge = document.createElement('span');
        badge.className = 'nav-badge';
        badge.textContent = n > 9 ? '9+' : String(n);
        desktopTab.style.position = 'relative';
        desktopTab.appendChild(badge);
    }
}

function clearNavBadge() {
    document.querySelectorAll('.nav-badge').forEach(el => el.remove());
}

function computeFormGuide(teamName, allMatches) {
    const name = normalizeTeamName(teamName);
    const results = [];
    (allMatches || []).forEach(rec => {
        const t1 = normalizeTeamName(rec.t1);
        const t2 = normalizeTeamName(rec.t2);
        if (t1 !== name && t2 !== name) return;
        const sc = parseLegScore(rec.res);
        if (!sc) return;
        let outcome;
        if (t1 === name) {
            outcome = sc.left > sc.right ? 'W' : sc.left < sc.right ? 'L' : 'D';
        } else {
            outcome = sc.right > sc.left ? 'W' : sc.right < sc.left ? 'L' : 'D';
        }
        results.push(outcome);
    });
    return results.slice(-5);
}

function tryRenderFormGuide() {
    if (!window.lrFormGuideReady.classifica || !window.lrFormGuideReady.calendario) return;
    if (!window.lrClassificaExport || !window.lrClassificaExport.length) return;
    const campMatches = (window.lrAllLeagueMatches || []).filter(m => m.competizione === 'campionato');
    document.querySelectorAll('.form-dots-cell').forEach(cell => {
        const teamName = cell.getAttribute('data-form-team');
        if (!teamName) return;
        const form = computeFormGuide(teamName, campMatches);
        cell.innerHTML = '<div class="flex gap-1 justify-center">' +
            form.map(r => `<span class="form-dot form-${r}" title="${r === 'W' ? 'Vittoria' : r === 'D' ? 'Pareggio' : 'Sconfitta'}"></span>`).join('') +
            '</div>';
    });
    renderCuriosita();
}

function computeSeasonCuriosita(allMatches) {
    let bestMatchGoals = 0, bestMatchDesc = '';
    let totalGoals = 0, totalGames = 0;
    const teamStreaks = {};
    const teamMaxStreaks = {};
    const campMatches = (allMatches || []).filter(m => m.competizione === 'campionato');
    campMatches.forEach(rec => {
        const sc = parseLegScore(rec.res);
        if (!sc) return;
        const goals = sc.left + sc.right;
        totalGoals += goals;
        totalGames++;
        if (goals > bestMatchGoals) {
            bestMatchGoals = goals;
            bestMatchDesc = rec.t1 + ' vs ' + rec.t2;
        }
        const processTeam = (team, tGoals, oGoals) => {
            if (!team) return;
            if (!teamStreaks[team]) teamStreaks[team] = 0;
            if (tGoals > oGoals) { teamStreaks[team]++; } else { teamStreaks[team] = 0; }
            if (!teamMaxStreaks[team] || teamStreaks[team] > teamMaxStreaks[team]) teamMaxStreaks[team] = teamStreaks[team];
        };
        processTeam(rec.t1, sc.left, sc.right);
        processTeam(rec.t2, sc.right, sc.left);
    });
    const avgGoals = totalGames > 0 ? (totalGoals / totalGames).toFixed(1) : 0;
    let bestStreakTeam = '', bestStreak = 0;
    Object.entries(teamMaxStreaks).forEach(([team, streak]) => {
        if (streak > bestStreak) { bestStreak = streak; bestStreakTeam = team; }
    });
    return { bestMatchGoals, bestMatchDesc, avgGoals, bestStreakTeam, bestStreak, totalGames };
}

function renderCuriosita() {
    const existing = document.getElementById('classifica-curiosita');
    if (existing) existing.remove();
    if (!window.lrAllLeagueMatches || !window.lrAllLeagueMatches.length) return;
    const stats = computeSeasonCuriosita(window.lrAllLeagueMatches);
    if (!stats.totalGames) return;
    const cs = window.lrClassificaStats || {};
    const el = document.createElement('div');
    el.id = 'classifica-curiosita';
    el.className = 'grid grid-cols-2 md:grid-cols-4 gap-2 mt-4 mb-4';
    el.innerHTML = `
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i>Capolista</div>
            <div class="font-heading font-bold text-sm truncate">${escapeHtml(cs.leaderName || '-')}</div>
            <div class="text-oro text-[10px] mt-0.5">${escapeHtml(cs.leaderPts || '0')} punti</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-bullseye mr-1 text-blue-300"></i>Miglior Attacco</div>
            <div class="font-heading font-bold text-sm truncate">${escapeHtml(cs.topScorerName || '-')}</div>
            <div class="text-blue-200 text-[10px] mt-0.5">${escapeHtml(cs.topScorerGf || '0')} gol</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-shield-halved mr-1 text-blue-300"></i>Miglior Difesa</div>
            <div class="font-heading font-bold text-sm truncate">${escapeHtml(cs.bestDefenseName || '-')}</div>
            <div class="text-blue-200 text-[10px] mt-0.5">${escapeHtml(cs.bestDefenseGs || '0')} gol subiti</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-fire mr-1 text-orange-400"></i>Striscia di vittorie pi\u00f9 lunga</div>
            <div class="font-heading font-bold text-sm truncate">${escapeHtml(stats.bestStreakTeam || '-')}</div>
            <div class="text-white/40 text-[10px] mt-0.5">${stats.bestStreak} vitt. consec.</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-futbol mr-1 text-verde"></i>Partite Giocate</div>
            <div class="font-heading font-bold text-xl">${escapeHtml(cs.totalGames || '0')}</div>
            <div class="text-white/40 text-[10px] mt-0.5">in campionato</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-fire mr-1 text-red-400"></i>Gol Totali</div>
            <div class="font-heading font-bold text-xl">${escapeHtml(cs.totalGoals || '0')}</div>
            <div class="text-white/40 text-[10px] mt-0.5">reti segnate</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-chart-line mr-1 text-verde"></i>Media Gol</div>
            <div class="font-heading font-bold text-xl">${stats.avgGoals}</div>
            <div class="text-white/40 text-[10px] mt-0.5">per partita</div>
        </div>
        <div class="stat-card text-center">
            <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-star mr-1 text-oro"></i>Partita Epica</div>
            <div class="font-heading font-bold text-sm">${stats.bestMatchGoals} gol</div>
            <div class="text-white/40 text-[10px] mt-0.5 truncate">${escapeHtml(stats.bestMatchDesc)}</div>
        </div>
    `;
    // Insert BELOW the table wrapper
    const tableWrap = document.getElementById('classifica-table-wrap');
    if (tableWrap && tableWrap.parentNode) {
        tableWrap.parentNode.insertBefore(el, tableWrap.nextSibling);
    } else {
        const statsContainer = document.getElementById('classifica-stats');
        if (statsContainer) statsContainer.insertAdjacentElement('afterend', el);
    }
}

function renderClassificaChart(teams) {
    const existing = document.getElementById('classifica-chart');
    if (existing) existing.remove();
    if (!teams || !teams.length) return;
    const maxPts = Math.max(...teams.map(r => Number(r.pt) || 0), 1);
    const chart = document.createElement('div');
    chart.id = 'classifica-chart';
    chart.className = 'mt-4 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4';
    let html = '<h4 class="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3"><i class="fa-solid fa-chart-bar mr-1"></i>Punti per squadra</h4>';
    teams.forEach(row => {
        const pts = Number(row.pt) || 0;
        const pct = (pts / maxPts) * 100;
        html += `<div class="chart-row">
            <span class="text-xs text-gray-600 dark:text-gray-400 w-28 md:w-36 truncate text-right flex-shrink-0">${escapeHtml(row.squadra)}</span>
            <div class="chart-bar-track"><div class="chart-bar" data-width="${pct.toFixed(1)}"></div></div>
            <span class="text-xs font-bold text-verde dark:text-green-400 w-6 text-right flex-shrink-0">${pts}</span>
        </div>`;
    });
    chart.innerHTML = html;
    const tableWrap = document.getElementById('classifica-table-wrap');
    if (tableWrap && tableWrap.parentNode) tableWrap.parentNode.appendChild(chart);
    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                chart.querySelectorAll('.chart-bar').forEach(bar => { bar.style.width = bar.getAttribute('data-width') + '%'; });
                observer.disconnect();
            }
        });
    }, { threshold: 0.1 });
    observer.observe(chart);
}

function computeAlboStats(rows) {
    const wins = {};
    // Conta campionati
    rows.forEach(row => {
        if (row.Campione) wins[row.Campione] = (wins[row.Campione] || 0) + 1;
    });
    // Aggiunge coppe
    rows.forEach(row => {
        const c = row['Vincitore Coppa'];
        if (c && c.trim() && c.trim() !== '-') wins[c.trim()] = (wins[c.trim()] || 0) + 1;
    });
    let topWins = 0;
    Object.entries(wins).forEach(([, n]) => { if (n > topWins) topWins = n; });
    const topChamp = Object.entries(wins).filter(([, n]) => n === topWins).map(([t]) => t).join(', ');

    // Striscia record campionato — a parita vince il piu recente (>=)
    let prevChamp = null, currentStreak = 0, maxStreak = 0, streakTeam = '';
    rows.forEach(row => {
        if (!row.Campione) return;
        if (row.Campione === prevChamp) { currentStreak++; } else { currentStreak = 1; prevChamp = row.Campione; }
        if (currentStreak >= maxStreak) { maxStreak = currentStreak; streakTeam = row.Campione; }
    });

    return { topChamp, topWins, maxStreak, streakTeam, totalSeasons: rows.length };
}

function openTeamModal(teamName) {
    const modal = document.getElementById('team-modal');
    const content = document.getElementById('team-modal-content');
    const row = (window.lrClassificaExport || []).find(r => r.squadra === teamName);
    const campMatches = (window.lrAllLeagueMatches || []).filter(m => m.competizione === 'campionato');
    const form = computeFormGuide(teamName, campMatches);
    const recentMatches = (window.lrAllLeagueMatches || [])
        .filter(m => {
            const sc = parseLegScore(m.res);
            return sc && (normalizeTeamName(m.t1) === teamName || normalizeTeamName(m.t2) === teamName);
        })
        .slice(-6)
        .reverse();

    const posText = row ? `#${escapeHtml(String(row.pos))}` : '';
    const formHtml = form.length
        ? '<div class="flex gap-1.5 justify-center mt-3">' + form.map(r => `<span class="form-dot form-${r}" title="${r === 'W' ? 'Vittoria' : r === 'D' ? 'Pareggio' : 'Sconfitta'}"></span>`).join('') + '</div>'
        : '';

    const statsHtml = row ? `
        <div class="grid grid-cols-4 gap-2 mb-3">
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">V</div><div class="font-bold text-verde text-sm">${escapeHtml(String(row.v ?? '-'))}</div></div>
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">N</div><div class="font-bold text-gray-500 text-sm">${escapeHtml(String(row.n ?? '-'))}</div></div>
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">P</div><div class="font-bold text-red-500 text-sm">${escapeHtml(String(row.p ?? '-'))}</div></div>
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">Pt</div><div class="font-bold text-petrolio dark:text-white text-sm">${escapeHtml(String(row.pt ?? '-'))}</div></div>
        </div>
        <div class="grid grid-cols-3 gap-2 mb-3">
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">GF</div><div class="font-bold text-sm">${escapeHtml(String(row.gf ?? '-'))}</div></div>
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">GS</div><div class="font-bold text-sm">${escapeHtml(String(row.gs ?? '-'))}</div></div>
            <div class="bg-gray-50 dark:bg-gray-700/30 rounded-lg p-2 text-center"><div class="text-[10px] text-gray-400 uppercase">FPt</div><div class="font-bold text-oro text-sm">${escapeHtml(String(row.fpt ?? '-'))}</div></div>
        </div>` : '';

    const matchesHtml = recentMatches.length ? `
        <h4 class="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Ultimi risultati</h4>
        <div class="space-y-1">
            ${recentMatches.map(m => {
                const sc = parseLegScore(m.res);
                const isHome = normalizeTeamName(m.t1) === teamName;
                const tGoals = isHome ? sc.left : sc.right;
                const oGoals = isHome ? sc.right : sc.left;
                const opp = isHome ? m.t2 : m.t1;
                const outcomeColor = tGoals > oGoals ? 'text-verde' : tGoals < oGoals ? 'text-red-500' : 'text-gray-400';
                return `<div class="flex justify-between items-center text-xs py-1.5 border-b border-gray-50 dark:border-gray-700/50 last:border-0">
                    <span class="text-gray-500 dark:text-gray-400 truncate flex-1">${escapeHtml(opp)}</span>
                    <span class="font-mono font-bold ${outcomeColor} ml-2">${escapeHtml(m.res)}</span>
                </div>`;
            }).join('')}
        </div>` : '';

    content.innerHTML = `
        <div class="relative bg-gradient-to-br from-petrolio to-petrolio/90 p-5 text-center">
            <button type="button" onclick="closeTeamModal()" class="absolute top-3 right-3 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full w-8 h-8 flex items-center justify-center transition">
                <i class="fa-solid fa-xmark"></i>
            </button>
            ${posText ? `<span class="inline-block bg-white/10 text-oro text-xs font-bold px-2 py-0.5 rounded-full mb-2">${posText}</span>` : ''}
            <h3 id="team-modal-title" class="text-xl font-heading font-bold text-white">${escapeHtml(teamName)}</h3>
            ${formHtml}
        </div>
        <div class="p-4 md:p-5 overflow-y-auto flex-1">
            ${statsHtml}
            ${matchesHtml}
        </div>
    `;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
        trapFocus(modal);
    }, 10);
}

function closeTeamModal(event) {
    if (event && event.target.id !== 'team-modal' && event.target.closest && event.target.closest('button') === null) return;
    const modal = document.getElementById('team-modal');
    const content = document.getElementById('team-modal-content');
    if (!modal || !content) return;
    releaseFocus(modal);
    modal.classList.add('opacity-0');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }, 300);
}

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

document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMoreSheet();
    const nm = document.getElementById('notizia-modal');
    if (nm && !nm.classList.contains('hidden')) chiudiNotiziaModal();
    const pm = document.getElementById('president-modal');
    if (pm && !pm.classList.contains('hidden')) closePresidentModal();
    const h2h = document.getElementById('h2h-modal');
    if (h2h && !h2h.classList.contains('hidden')) closeH2hModal();
    const tm = document.getElementById('team-modal');
    if (tm && !tm.classList.contains('hidden')) closeTeamModal();
});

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

function enterApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-content').style.display = 'flex';
    loadData();
    applyInitialSection();
}

function logoutApp() {
    localStorage.removeItem('lr_section');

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

    const sito = encodeURIComponent(window.location.origin);
    window.location.href = `/cdn-cgi/access/logout?returnTo=${sito}`;
}

function loadNotizie() {
    try {
        Papa.parse('./data/news.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function(results) {
                const container = document.getElementById('notizie-container');
                container.innerHTML = '';
                if (results.data.length === 0) { container.innerHTML = MSG_NON_DISPONIBILE; return; }
                const validNews = results.data.filter(row => row.Titolo && row.Titolo.trim() !== '').reverse();
                let lette = [];
                try { lette = JSON.parse(localStorage.getItem('notizie_lette')) || []; } catch(e){}
                let notizieNonLetteCount = 0;
                let html = '';
                validNews.forEach((row) => {
                    const isNew = !lette.includes(row.Titolo);
                    if (isNew) notizieNonLetteCount++;
                    const destinatario = row.Destinatario && row.Destinatario.trim() !== '' && row.Destinatario.trim() !== 'Tutti'
                        ? `<span class="bg-petrolio/10 dark:bg-petrolio/30 text-petrolio dark:text-white/70 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"><i class="fa-solid fa-at mr-0.5"></i>${escapeHtml(row.Destinatario)}</span>`
                        : '';
                    const safeTitolo = escapeHtml(row.Titolo || '');
                    const safeTesto = escapeHtml(row.Testo || '');
                    const safeData = escapeHtml(row.Data || '');
                    html += `
                        <div onclick="apriNotiziaModal(this)" data-titolo="${safeTitolo}" data-data="${safeData}" data-testo="${safeTesto}"
                            class="cursor-pointer col-span-full bg-white dark:bg-gray-800 rounded-xl shadow-sm hover:shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden transition-all duration-300 hover:-translate-y-1 group card-hover press-scale">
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
                container.innerHTML = html;
                document.getElementById('notizie-count').textContent = `${notizieNonLetteCount} da leggere`;
                if (notizieNonLetteCount > 0) showNavBadge(notizieNonLetteCount);
                else clearNavBadge();
            },
            error: function() { document.getElementById('notizie-container').innerHTML = MSG_NON_DISPONIBILE; }
        });
    } catch(e) { document.getElementById('notizie-container').innerHTML = MSG_NON_DISPONIBILE; }
}

function loadClassifica(season) {
    const expBtn = document.getElementById('btn-export-classifica');
    fetchAndParseExcel(`./classifica/classifica${season}.xlsx`).then(data => {
        const tbody = document.getElementById('classifica-body');
        const statsContainer = document.getElementById('classifica-stats');
        tbody.innerHTML = '';
        statsContainer.innerHTML = '';
        if (!data) {
            tbody.innerHTML = MSG_NON_DISPONIBILE_TABLE;
            window.lrDashClassifica = null;
            renderDashboard();
            window.lrFormGuideReady.classifica = true;
            tryRenderFormGuide();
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
                statsContainer.innerHTML = '';
                // Store classifica-level stats for renderCuriosita to use
                window.lrClassificaStats = {
                    leaderName: String(leader[headers['Squadra']]),
                    leaderPts: String(leader[headers['Pt.']] ?? 0),
                    topScorerName: String(topScorer[headers['Squadra']]),
                    topScorerGf: String(topScorer[headers['Gf']] ?? 0),
                    bestDefenseName: String(bestDefense[headers['Squadra']]),
                    bestDefenseGs: String(bestDefense[headers['Gs']] ?? 0),
                    totalGames: String(Math.round(totalGames)),
                    totalGoals: String(totalGoals)
                };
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
                            <td class="p-2.5 md:p-3 font-semibold text-gray-800 dark:text-gray-200 text-xs md:text-sm">
                                <button onclick="openTeamModal('${escapeHtml(squadraName).replace(/'/g, '&#039;')}')" class="team-name-btn">${escapeHtml(squadraName)}</button>
                            </td>
                            <td class="p-2.5 md:p-3 text-center hidden md:table-cell form-dots-cell" data-form-team="${escapeHtml(squadraName)}"></td>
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
        window.lrFormGuideReady.classifica = true;
        tryRenderFormGuide();
    });
}

function loadCalendario(season) {
    fetchAndParseExcel(`./calendario/calendario${season}.xlsx`).then(data => {
        const container = document.getElementById('calendario-container');
        container.innerHTML = '';
        if (!data) {
            container.innerHTML = MSG_NON_DISPONIBILE;
            window.lrDashNext = null;
            renderDashboard();
            window.lrFormGuideReady.calendario = true;
            tryRenderFormGuide();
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
        const seenKeys = new Set(window.lrAllTimeMatches.map(m => `${m.stagione}|${m.competizione}|${m.giornataNome}|${m.t1}|${m.t2}`));
        sortedKeys.forEach(k => {
            const g = giornate[k];
            (g.match || []).forEach(m => {
                const rec = { competizione: 'campionato', giornataNome: g.nome, t1: m.t1, t2: m.t2, res: m.res, s1: m.s1, s2: m.s2, stagione: season };
                window.lrAllLeagueMatches.push(rec);
                const key = `${season}|campionato|${g.nome}|${m.t1}|${m.t2}`;
                if (!seenKeys.has(key)) { seenKeys.add(key); window.lrAllTimeMatches.push(rec); }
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
        window.lrFormGuideReady.calendario = true;
        tryRenderFormGuide();
    });
}

function loadClassificaCoppa(season) {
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
                    <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 mb-6">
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
}

function loadCalendarioCoppa(season) {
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
        const seenKeys = new Set(window.lrAllTimeMatches.map(m => `${m.stagione}|${m.competizione}|${m.giornataNome}|${m.t1}|${m.t2}`));
        fasiArray.forEach(fase => {
            container.innerHTML += `
                <div class="col-span-1 md:col-span-2 mt-4 mb-2">
                    <h3 class="text-lg md:text-xl font-heading font-bold text-petrolio dark:text-white flex items-center gap-2"><i class="fa-solid fa-calendar-week text-oro"></i>${escapeHtml(fase.phase)}</h3>
                </div>`;
            fase.giornate.sort((a, b) => parseInt(a.nome) - parseInt(b.nome)).forEach(g => {
                let matchHTML = '';
                g.match.forEach(m => {
                    const giornataNome = fase.phase + ' \u00b7 ' + g.nome;
                    const rec = { competizione: 'coppa', giornataNome, t1: m.t1, t2: m.t2, res: m.res, s1: m.s1, s2: m.s2, stagione: season };
                    window.lrAllLeagueMatches.push(rec);
                    const key = `${season}|coppa|${giornataNome}|${m.t1}|${m.t2}`;
                    if (!seenKeys.has(key)) { seenKeys.add(key); window.lrAllTimeMatches.push(rec); }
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

function loadRose(season) {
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
            t.players.sort((a, b) => {
                const order = ['P', 'D', 'C', 'A'];
                const ia = order.indexOf(a.ruolo);
                const ib = order.indexOf(b.ruolo);
                return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
            });
            let playersHTML = '';
            t.players.forEach(p => {
                playersHTML += `<div class="flex items-center text-xs md:text-sm border-b border-gray-50 dark:border-gray-700/50 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700/30 px-1 rounded transition">
                    <span class="ruolo-${escapeHtml(p.ruolo)} mr-2">${escapeHtml(p.ruolo)}</span>
                    <span class="font-medium text-gray-700 dark:text-gray-300 truncate">${escapeHtml(p.nome)}</span>
                    <span class="ml-auto text-[10px] md:text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider flex-shrink-0 pl-2">${escapeHtml(p.squadra)}</span>
                </div>`;
            });
            const total = t.players.length;
            const roseNeedle = (t.name + ' ' + t.players.map(p => `${p.nome} ${p.squadra}`).join(' ')).toLowerCase();
            container.innerHTML += `
                <div data-needle="${escapeHtml(roseNeedle)}" class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300 card-hover press-scale">
                    <div class="bg-gradient-to-r from-petrolio to-petrolio/80 p-3 md:p-4 text-center">
                        <h3 class="text-lg md:text-xl font-heading font-bold text-white">${escapeHtml(t.name)}</h3>
                        <div class="flex justify-center gap-2 mt-2">
                            <span class="bg-white/20 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">${t.players.length} giocatori</span>
                        </div>
                        <div class="flex justify-center gap-2 mt-2 flex-wrap">
                            <span class="bg-yellow-400/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" title="Portieri">P: ${roleCount.P}</span>
                            <span class="bg-blue-400/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" title="Difensori">D: ${roleCount.D}</span>
                            <span class="bg-green-500/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" title="Centrocampisti">C: ${roleCount.C}</span>
                            <span class="bg-red-500/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-full" title="Attaccanti">A: ${roleCount.A}</span>
                        </div>
                    </div>
                    <div class="p-2.5 md:p-3 max-h-72 md:max-h-80 overflow-y-auto">${playersHTML}</div>
                </div>`;
        });
    });
}

function loadPresidenti() {
    try {
        Papa.parse('./data/presidenti.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function(results) {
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
                        const safeN = escapeHtml(cleanName);
                        const safeS = escapeHtml(squadre);
                        const safeA = escapeHtml(anno);
                        const safeP = escapeHtml(palmares);
                        const safeC = escapeHtml(citazione);
                        const hasQuote = citazione && citazione.trim() !== '';
                        container.innerHTML += `
                            <div class="card-flip-container cursor-default">
                                <div class="card-flip-inner">
                                    <div class="card-front bg-white dark:bg-gray-800 shadow-sm border border-gray-100 dark:border-gray-700 hover:shadow-lg transition-all duration-300 flex flex-col h-full group relative" style="min-height:220px">
                                        <div class="bg-gradient-to-r from-petrolio to-petrolio/80 p-4 flex items-center gap-4">
                                            <div class="w-14 h-14 md:w-16 md:h-16 bg-white/10 rounded-full flex items-center justify-center text-white/60 shadow overflow-hidden border-2 border-oro/30 flex-shrink-0">
                                                ${fotoHTML}
                                            </div>
                                            <div class="min-w-0 flex-1">
                                                <h3 class="text-base md:text-lg font-heading font-bold text-white truncate">${escapeHtml(cleanName)}</h3>
                                                <p class="text-[10px] md:text-xs font-bold text-oro/80 uppercase tracking-widest leading-snug line-clamp-2 mt-1" title="${safeS}">${escapeHtml(squadre)}</p>
                                            </div>
                                        </div>
                                        <div class="p-4 md:p-5 space-y-2.5 md:space-y-3 text-xs md:text-sm flex-grow">
                                            <p class="text-gray-500 dark:text-gray-400 flex items-center gap-2"><i class="fa-solid fa-calendar-check text-verde w-5 text-center"></i> <span><strong class="text-gray-700 dark:text-gray-200">Fondazione:</strong> ${escapeHtml(anno)}</span></p>
                                            <p class="text-gray-500 dark:text-gray-400 flex items-center gap-2"><i class="fa-solid fa-trophy text-oro w-5 text-center"></i> <span><strong class="text-gray-700 dark:text-gray-200">Palmar\u00e8s:</strong> ${escapeHtml(palmares)}</span></p>
                                        </div>
                                        <div class="px-4 pb-3 flex justify-between items-center gap-2">
                                            ${hasQuote ? `<button onclick="this.closest('.card-flip-container').classList.toggle('flipped')" title="Vedi citazione" class="flex items-center gap-1.5 bg-oro/10 dark:bg-oro/20 hover:bg-oro hover:text-petrolio text-oro dark:text-oro text-xs font-semibold px-3 py-1.5 rounded-lg transition press-scale">
                                                <i class="fa-solid fa-quote-left text-[10px]"></i> Citazione
                                            </button>` : '<span></span>'}
                                            <button class="btn-espandi-presidente flex items-center gap-1.5 bg-petrolio/10 dark:bg-petrolio/30 hover:bg-petrolio hover:text-white text-petrolio dark:text-oro text-xs font-semibold px-3 py-1.5 rounded-lg transition press-scale"
                                                title="Vedi tutte le squadre"
                                                data-nome="${cleanName.replace(/"/g, '&quot;')}"
                                                data-squadre="${squadre.replace(/"/g, '&quot;')}"
                                                data-anno="${anno.replace(/"/g, '&quot;')}"
                                                data-palmares="${palmares.replace(/"/g, '&quot;')}"
                                                data-citazione="${citazione.replace(/"/g, '&quot;')}">
                                                <i class="fa-solid fa-expand text-[10px]"></i> Espandi
                                            </button>
                                        </div>
                                    </div>
                                    ${hasQuote ? `<div class="card-back">
                                        <div class="w-full space-y-4">
                                            <p class="italic text-gray-600 dark:text-gray-300 text-sm text-center leading-relaxed">"${escapeHtml(citazione)}"</p>
                                            <div class="flex justify-center">
                                                <button onclick="this.closest('.card-flip-container').classList.remove('flipped')" class="flex items-center gap-1.5 bg-petrolio/10 dark:bg-petrolio/30 hover:bg-petrolio hover:text-white text-petrolio dark:text-oro text-xs font-semibold px-3 py-1.5 rounded-lg transition press-scale">
                                                    <i class="fa-solid fa-rotate-left text-[10px]"></i> Torna alla card
                                                </button>
                                            </div>
                                        </div>
                                    </div>` : ''}
                                </div>
                            </div>
                        `;
                    }
                });
                container.addEventListener('click', function(e) {
                    const btn = e.target.closest('.btn-espandi-presidente');
                    if (!btn) return;
                    e.stopPropagation();
                    openPresidentModal(
                        btn.dataset.nome,
                        btn.dataset.squadre,
                        btn.dataset.anno,
                        btn.dataset.palmares,
                        btn.dataset.citazione
                    );
                });
            },
            error: function() { document.getElementById('presidenti-container').innerHTML = MSG_NON_DISPONIBILE; }
        });
    } catch(e) { document.getElementById('presidenti-container').innerHTML = MSG_NON_DISPONIBILE; }
}

function loadAlbo() {
    try {
        Papa.parse('./data/albo_doro.csv', {
            download: true, header: true, skipEmptyLines: true,
            complete: function(results) {
                const container = document.getElementById('albo-container');
                container.innerHTML = '';
                const validRows = results.data.filter(row => row.Stagione);
                if (!validRows.length) { container.innerHTML = MSG_NON_DISPONIBILE; return; }
                const stats = computeAlboStats(validRows);
                const banner = document.createElement('div');
                banner.id = 'albo-stats-banner';
                banner.className = 'mb-4 grid grid-cols-3 gap-2 col-span-full';
                banner.innerHTML = `
                    <div class="stat-card text-center">
                        <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-crown mr-1 text-oro"></i>Presidente pi\u00f9 titolato</div>
                        <div class="font-heading font-bold text-sm leading-snug">${escapeHtml(stats.topChamp || '-')}</div>
                        <div class="text-oro text-xs mt-0.5">${stats.topWins} titoli</div>
                    </div>
                    <div class="stat-card text-center">
                        <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-calendar mr-1"></i>Stagioni totali</div>
                        <div class="font-heading font-bold text-xl">${stats.totalSeasons}</div>
                    </div>
                    <div class="stat-card text-center">
                        <div class="text-[10px] text-white/50 uppercase tracking-wider mb-1"><i class="fa-solid fa-fire mr-1 text-orange-400"></i>Striscia record campionato</div>
                        <div class="font-heading font-bold text-sm truncate">${escapeHtml(stats.streakTeam || '-')}</div>
                        <div class="text-verde text-xs mt-0.5">${stats.maxStreak} campionati di fila</div>
                    </div>
                `;
                container.appendChild(banner);
                validRows.forEach(row => {
                    container.innerHTML += `
                        <div class="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 border-l-4 border-oro overflow-hidden hover:shadow-lg hover:-translate-y-1 transition-all duration-300 card-hover press-scale">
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
                });
            }
        });
    } catch(e) { document.getElementById('albo-container').innerHTML = MSG_NON_DISPONIBILE; }
}

function loadSectionData(sectionId) {
    if (window.lrLoadedSections[sectionId]) return;
    window.lrLoadedSections[sectionId] = true;
    const season = document.getElementById('season-selector').value;
    switch (sectionId) {
        case 'classifica-coppa': loadClassificaCoppa(season); break;
        case 'calendario-coppa': loadCalendarioCoppa(season); break;
        case 'rose': loadRose(season); break;
        case 'presidenti': loadPresidenti(); break;
        case 'albo': loadAlbo(); break;
    }
}

function loadData() {
    const season = document.getElementById('season-selector').value;
    updateSeasonLabels(season);
    window.lrDashClassifica = null;
    window.lrDashNext = undefined;
    window.lrAllLeagueMatches = [];
    window.lrClassificaExport = null;
    window.lrClassificaStats = null;
    window.lrLoadedSections = {};
    window.lrFormGuideReady = { classifica: false, calendario: false };
    const expBtn = document.getElementById('btn-export-classifica');
    if (expBtn) expBtn.classList.add('hidden');
    renderDashboard();
    const cf = document.getElementById('classifica-filter');
    if (cf) cf.value = '';
    const rf = document.getElementById('rose-filter');
    if (rf) rf.value = '';
    const curEl = document.getElementById('classifica-curiosita');
    if (curEl) curEl.remove();
    const chartEl = document.getElementById('classifica-chart');
    if (chartEl) chartEl.remove();
    document.getElementById('classifica-body').innerHTML = '<tr><td colspan="11" class="text-center p-4"><div class="skeleton h-8 w-full mb-2"></div><div class="skeleton h-8 w-full mb-2"></div><div class="skeleton h-8 w-full"></div></td></tr>';
    document.getElementById('classifica-stats').innerHTML = '';
    showSkeleton('calendario-container');
    document.getElementById('classifica-coppa-container').innerHTML = '';
    showSkeleton('calendario-coppa-container');
    showSkeleton('rose-container');
    showSkeleton('presidenti-container');
    window.lrLoadedSections['notizie'] = true;
    window.lrLoadedSections['classifica'] = true;
    window.lrLoadedSections['calendario'] = true;
    loadNotizie();
    loadClassifica(season);
    loadCalendario(season);
}