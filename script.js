document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'billetera_bc_sim_v6';
    const AUTH_KEY = 'billetera_auth_v6';

   // ===== UTILIDADES SEGURAS =====
    const $ = (id) => document.getElementById(id);

    const escapeHtml = (str) =>
        String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

    const fmt = (val) =>
        '$ ' + Number(val || 0).toLocaleString('es-CO', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    const parseMonto = (raw) => {
        const clean = String(raw ?? '').replace(/[^0-9.,]/g, '').replace(',', '.');
        const num = parseFloat(clean);
        return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
    };

    const generarRef = () =>
        String(Math.floor(10000000 + Math.random() * 90000000));

    const obtenerFechaActual = () =>
        new Date().toLocaleString('es-CO', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });

    let toastTimer = null;
    const toast = (msg) => {
        const el = $('toast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
    };

    // ===== ESTADO INICIAL Y PERSISTENCIA =====
    const defaultState = {
        disponible: 1250000,
        colchon: 200000,
        bolsillos: [
            { id: 1, nombre: 'Viaje de vacaciones', saldo: 150000 },
            { id: 2, nombre: 'Arriendo', saldo: 50000 }
        ],
        movimientos: [
            {
                id: 101,
                icon: '↙️',
                titulo: 'Transferencia recibida',
                sub: 'De: Juan Pérez',
                cuenta: '300 451 2290',
                origen: 'Bancolombia · 300 451 2290',
                operacion: 'Transferencia recibida',
                monto: 1500000,
                tipo: 'positive',
                fecha: '19 dic 2026, 09:15 a. m.',
                ref: '48291034'
            },
            {
                id: 102,
                icon: '↗️',
                titulo: 'Pago en comercio',
                sub: 'Supermercado Central',
                cuenta: 'Comercio QR',
                origen: 'Cuenta de Ahorros **** 4821',
                operacion: 'Transferencia QR',
                monto: 85400,
                tipo: 'negative',
                fecha: '18 dic 2026, 06:40 p. m.',
                ref: '73920184'
            }
        ],
        saldoOculto: false,
        filtroMov: 'all'
    };

    const loadState = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return structuredClone(defaultState);
            const parsed = JSON.parse(raw);
            return {
                ...defaultState,
                ...parsed,
                bolsillos: Array.isArray(parsed.bolsillos) ? parsed.bolsillos : defaultState.bolsillos,
                movimientos: Array.isArray(parsed.movimientos) ? parsed.movimientos : defaultState.movimientos
            };
        } catch {
            return structuredClone(defaultState);
        }
    };

    let state = loadState();

    const saveState = () => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {}
    };

    const totalBolsillos = () =>
        state.bolsillos.reduce((sum, b) => sum + Number(b.saldo || 0), 0);

    const totalGeneral = () =>
        Number(state.disponible || 0) + Number(state.colchon || 0) + totalBolsillos();

    function registrarMovimiento({ icon, titulo, sub, cuenta, origen, operacion, monto, tipo = 'negative' }) {
        const mov = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            icon,
            titulo: String(titulo || 'Operación').trim(),
            sub: String(sub || 'Transferencia simulada').trim(),
            cuenta: String(cuenta || '--').trim(),
            origen: String(origen || 'Cuenta de Ahorros **** 4821').trim(),
            operacion: String(operacion || 'Transferencia').trim(),
            monto: Number(monto),
            tipo,
            fecha: obtenerFechaActual(),
            ref: generarRef()
        };
        state.movimientos.unshift(mov);
        // Mantener un historial manejable (máximo 150 movimientos)
        if (state.movimientos.length > 150) state.movimientos.length = 150;
        return mov;
    }

    // ===== 1. INICIO DE SESIÓN INTELIGENTE =====
    const authScreen = $('auth-screen');
    const authForm = $('auth-form');
    const authUserGroup = $('auth-user-group');
    const authUserInput = $('auth-user');
    const authPinInput = $('auth-pin');
    const authSubtitle = $('auth-subtitle');
    const authError = $('auth-error');
    const authSavedBox = $('auth-saved-user-box');
    const authSavedName = $('auth-saved-name');

    const getAuth = () => {
        try {
            const raw = localStorage.getItem(AUTH_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    };

    const mostrarAuth = () => {
        const saved = getAuth();
        if (!authScreen) return;

        authScreen.classList.remove('hidden');
        authScreen.style.display = 'flex';
        authError.textContent = '';
        authPinInput.value = '';

        if (saved && saved.user) {
            authUserGroup.classList.add('hidden');
            authSavedBox.classList.remove('hidden');
            authSavedName.textContent = saved.user;
            authSubtitle.textContent = 'Ingresa tu código de 4 dígitos para continuar';
            $('header-user').textContent = saved.user;
            setTimeout(() => authPinInput.focus(), 120);
        } else {
            authUserGroup.classList.remove('hidden');
            authSavedBox.classList.add('hidden');
            authUserInput.value = '';
            authSubtitle.textContent = 'Primera vez: registra tu usuario y código de 4 dígitos';
            setTimeout(() => authUserInput.focus(), 120);
        }
    };

    const ocultarAuth = () => {
        if (!authScreen) return;
        authScreen.classList.add('hidden');
        authScreen.style.display = 'none';
    };

    $('btn-change-user')?.addEventListener('click', () => {
        try { localStorage.removeItem(AUTH_KEY); } catch {}
        mostrarAuth();
    });

    authPinInput?.addEventListener('input', () => {
        authPinInput.value = authPinInput.value.replace(/\D/g, '').slice(0, 4);
    });

    authForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        const saved = getAuth();
        const pin = authPinInput.value.trim();

        if (!/^\d{4}$/.test(pin)) {
            authError.textContent = 'El código debe tener exactamente 4 números.';
            return;
        }

        if (!saved) {
            const user = authUserInput.value.trim();
            if (!user) {
                authError.textContent = 'Ingresa un nombre de usuario.';
                return;
            }
            try { localStorage.setItem(AUTH_KEY, JSON.stringify({ user, pin })); } catch {}
            $('header-user').textContent = user;
            ocultarAuth();
            toast(`¡Bienvenido, ${user}!`);
            return;
        }

        if (pin !== saved.pin) {
            authError.textContent = 'Código incorrecto. Intenta de nuevo.';
            authPinInput.value = '';
            authPinInput.focus();
            return;
        }

        $('header-user').textContent = saved.user;
        ocultarAuth();
        toast(`¡Hola, ${saved.user}!`);
    });

    $('btn-lock-app')?.addEventListener('click', mostrarAuth);

    // Simular recarga / ingreso rápido desde la campana de notificaciones
    $('btn-notifications')?.addEventListener('click', () => {
        const raw = prompt('Recarga rápida (simulación): ¿Cuánto dinero quieres abonar a tu saldo disponible?');
        if (raw === null) return;
        const monto = parseMonto(raw);
        if (!monto) return toast('Ingresa un monto válido');
        state.disponible += monto;
        const mov = registrarMovimiento({
            icon: '↙️',
            titulo: 'Recarga de saldo',
            sub: 'Abono simulado a cuenta',
            cuenta: 'Cuenta de Ahorros **** 4821',
            origen: 'Recarga PSE / Simulación',
            operacion: 'Recarga',
            monto,
            tipo: 'positive'
        });
        renderAll();
        toast(`Abono exitoso por ${fmt(monto)}`);
        abrirComprobante(mov);
    });

    const hour = new Date().getHours();
    $('greeting-text').textContent =
        hour < 12 ? 'Buenos días,' : hour < 18 ? 'Buenas tardes,' : 'Buenas noches,';

    // ===== 2. NAVEGACIÓN =====
    const titulosVista = {
        'view-transferir': 'Transferir dinero',
        'view-qr': 'Escanear código QR',
        'view-comprobante': 'Comprobante de pago',
        'view-bolsillos': 'Bolsillos',
        'view-colchon': 'Colchón',
        'view-movimientos': 'Movimientos'
    };

    let qrScanner = null;
    let isProcessingQr = false;
    let currentQrData = null;

    async function stopQrScanner() {
        if (!qrScanner) return;
        try { if (qrScanner.isScanning) await qrScanner.stop(); } catch {}
        try { qrScanner.clear(); } catch {}
        qrScanner = null;
    }

    function cargarOpcionesOrigen() {
        const sel = $('source-account');
        if (!sel) return;
        sel.innerHTML = [
            `<option value="disponible">Cuenta de Ahorros **** 4821 (${fmt(state.disponible)})</option>`,
            `<option value="colchon">Colchón (${fmt(state.colchon)})</option>`,
            ...state.bolsillos.map(
                (b) => `<option value="bolsillo:${b.id}">Bolsillo: ${escapeHtml(b.nombre)} (${fmt(b.saldo)})</option>`
            )
        ].join('');
    }

    async function irAVista(viewId) {
        if (viewId !== 'view-qr') await stopQrScanner();

        document.querySelectorAll('.app-view').forEach((v) => v.classList.remove('active'));
        $(viewId)?.classList.add('active');

        const isHome = viewId === 'view-inicio';
        $('main-header').classList.toggle('hidden', !isHome);
        $('subpage-header').classList.toggle('hidden', isHome);
        $('subpage-title').textContent = titulosVista[viewId] || 'Sección';

        document.querySelectorAll('.nav-item').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.view === viewId);
        });

        if (viewId === 'view-transferir') {
            cargarOpcionesOrigen();
            $('transfer-feedback').textContent = '';
        }

        const scroller = document.querySelector('.scroll-content');
        if (scroller) scroller.scrollTop = 0;
        renderAll();
    }

    document.querySelectorAll('[data-view]').forEach((el) => {
        el.addEventListener('click', () => irAVista(el.dataset.view));
    });
    $('btn-back')?.addEventListener('click', () => irAVista('view-inicio'));

    // ===== 3. RENDER PRINCIPAL =====
    function renderAll() {
        $('home-disponible').textContent = state.saldoOculto ? '$ ••••••••' : fmt(state.disponible);
        $('home-total').textContent = state.saldoOculto
            ? 'Total: $ ••••••••'
            : `Total: ${fmt(totalGeneral())}`;
        $('btn-toggle-eye').textContent = state.saldoOculto ? '🙈' : '👁️';

        $('colchon-amount').textContent = fmt(state.colchon);

        $('bolsillos-total').textContent = fmt(totalBolsillos());
        $('bolsillos-list').innerHTML = state.bolsillos.length
            ? state.bolsillos.map((b) => `
                <div class="card">
                    <div class="section-header-row" style="margin-top:0; margin-bottom:10px;">
                        <strong>💼 ${escapeHtml(b.nombre)}</strong>
                        <strong>${fmt(b.saldo)}</strong>
                    </div>
                    <div class="btn-pair">
                        <button class="btn-primary" type="button" onclick="moverBolsillo(${b.id}, 'in')">+ Meter</button>
                        <button class="btn-outline" type="button" onclick="moverBolsillo(${b.id}, 'out')">- Sacar</button>
                    </div>
                    <button type="button" class="link-btn" style="color:#DC2626; width:100%; margin-top:10px;" onclick="eliminarBolsillo(${b.id})">
                        Eliminar bolsillo
                    </button>
                </div>
            `).join('')
            : '<div class="card" style="text-align:center; color:#6B7280; font-size:0.86rem;">Aún no tienes bolsillos creados.</div>';

        const renderMov = (m) => `
            <li class="mov-item" onclick="verComprobante(${m.id})">
                <div class="mov-icon">${escapeHtml(m.icon)}</div>
                <div class="mov-info">
                    <strong>${escapeHtml(m.titulo)}</strong>
                    <span>${escapeHtml(m.sub)}</span>
                </div>
                <div class="mov-amount ${m.tipo}">
                    ${m.tipo === 'positive' ? '+' : '-'}${fmt(m.monto)}
                </div>
            </li>
        `;

        $('home-movements').innerHTML = state.movimientos.slice(0, 4).map(renderMov).join('');

        const filtrados =
            state.filtroMov === 'all'
                ? state.movimientos
                : state.movimientos.filter((m) => m.tipo === state.filtroMov);

        $('all-movements').innerHTML = filtrados.length
            ? filtrados.map(renderMov).join('')
            : '<li class="card" style="text-align:center; color:#6B7280; font-size:0.86rem;">No hay movimientos en esta categoría.</li>';

        document.querySelectorAll('.filter-pill').forEach((p) => {
            p.classList.toggle('active', p.dataset.filter === state.filtroMov);
        });

        saveState();
    }

    $('btn-toggle-eye')?.addEventListener('click', () => {
        state.saldoOculto = !state.saldoOculto;
        renderAll();
    });

    document.querySelectorAll('.filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            state.filtroMov = pill.dataset.filter;
            renderAll();
        });
    });

    // ===== 4. BOLSILLOS Y COLCHÓN =====
    $('form-new-bolsillo')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = $('new-bolsillo-name');
        const nombre = inp.value.trim();
        if (!nombre) return;
        state.bolsillos.push({ id: Date.now(), nombre, saldo: 0 });
        inp.value = '';
        renderAll();
        toast('Bolsillo creado');
    });

    window.moverBolsillo = (id, dir) => {
        const b = state.bolsillos.find((x) => x.id === id);
        if (!b) return;
        const raw = prompt(
            dir === 'in'
                ? `¿Cuánto dinero quieres meter en "${b.nombre}"?`
                : `¿Cuánto dinero quieres sacar de "${b.nombre}"?`
        );
        if (raw === null) return;
        const monto = parseMonto(raw);
        if (!monto) return toast('Ingresa un monto válido');

        if (dir === 'in') {
            if (monto > state.disponible) return toast('Saldo disponible insuficiente');
            state.disponible -= monto;
            b.saldo += monto;
            registrarMovimiento({
                icon: '💼',
                titulo: 'Envío a bolsillo',
                sub: b.nombre,
                cuenta: `Bolsillo: ${b.nombre}`,
                origen: 'Cuenta de Ahorros **** 4821',
                operacion: 'Movimiento interno',
                monto,
                tipo: 'negative'
            });
        } else {
            if (monto > b.saldo) return toast('Saldo insuficiente en este bolsillo');
            b.saldo -= monto;
            state.disponible += monto;
            registrarMovimiento({
                icon: '💼',
                titulo: 'Retiro de bolsillo',
                sub: b.nombre,
                cuenta: 'Cuenta de Ahorros **** 4821',
                origen: `Bolsillo: ${b.nombre}`,
                operacion: 'Movimiento interno',
                monto,
                tipo: 'positive'
            });
        }
        renderAll();
        toast('Movimiento aplicado');
    };

    window.eliminarBolsillo = (id) => {
        const idx = state.bolsillos.findIndex((x) => x.id === id);
        if (idx === -1) return;
        const b = state.bolsillos[idx];
        if (!confirm(`¿Eliminar "${b.nombre}"? Su saldo (${fmt(b.saldo)}) volverá al disponible.`)) return;

        if (b.saldo > 0) {
            state.disponible += b.saldo;
            registrarMovimiento({
                icon: '💼',
                titulo: 'Cierre de bolsillo',
                sub: b.nombre,
                cuenta: 'Cuenta de Ahorros **** 4821',
                origen: `Bolsillo: ${b.nombre}`,
                operacion: 'Devolución de saldo',
                monto: b.saldo,
                tipo: 'positive'
            });
        }
        state.bolsillos.splice(idx, 1);
        renderAll();
        toast('Bolsillo eliminado');
    };

    $('btn-colchon-in')?.addEventListener('click', () => {
        const inp = $('colchon-input');
        const monto = parseMonto(inp.value);
        if (!monto) return toast('Ingresa un monto válido');
        if (monto > state.disponible) return toast('Saldo disponible insuficiente');
        state.disponible -= monto;
        state.colchon += monto;
        registrarMovimiento({
            icon: '🛌',
            titulo: 'Guardado en Colchón',
            sub: 'Ahorro interno',
            cuenta: 'Colchón',
            origen: 'Cuenta de Ahorros **** 4821',
            operacion: 'Movimiento interno',
            monto,
            tipo: 'negative'
        });
        inp.value = '';
        renderAll();
        toast('Plata guardada en tu Colchón');
    });

    $('btn-colchon-out')?.addEventListener('click', () => {
        const inp = $('colchon-input');
        const monto = parseMonto(inp.value);
        if (!monto) return toast('Ingresa un monto válido');
        if (monto > state.colchon) return toast('Saldo insuficiente en el Colchón');
        state.colchon -= monto;
        state.disponible += monto;
        registrarMovimiento({
            icon: '🛌',
            titulo: 'Retiro de Colchón',
            sub: 'Pasado a disponible',
            cuenta: 'Cuenta de Ahorros **** 4821',
            origen: 'Colchón',
            operacion: 'Movimiento interno',
            monto,
            tipo: 'positive'
        });
        inp.value = '';
        renderAll();
        toast('Plata devuelta al disponible');
    });

    // ===== 5. COMPROBANTE ESTILO BANCOLOMBIA =====
    function abrirComprobante(mov) {
        $('rec-status-title').textContent =
            mov.tipo === 'positive' ? '¡Abono / Ingreso recibido!' : '¡Transferencia exitosa!';
        $('rec-ref').textContent = mov.ref;
        $('rec-date').textContent = mov.fecha;
        $('rec-amount').textContent = fmt(mov.monto);
        $('rec-recipient').textContent = mov.titulo;
        $('rec-account').textContent = mov.cuenta || '--';
        $('rec-origin').textContent = mov.origen || 'Cuenta de Ahorros **** 4821';
        $('rec-type').textContent = mov.operacion || 'Transferencia';
        $('rec-note').textContent = mov.sub || 'Transferencia simulada';

        irAVista('view-comprobante');
    }

    window.verComprobante = (id) => {
        const mov = state.movimientos.find((m) => m.id === id);
        if (mov) abrirComprobante(mov);
    };

    $('btn-done-receipt')?.addEventListener('click', () => irAVista('view-inicio'));

    $('btn-copy-receipt')?.addEventListener('click', async () => {
        const texto = [
            `Comprobante No. ${$('rec-ref').textContent}`,
            `Fecha: ${$('rec-date').textContent}`,
            `Valor: ${$('rec-amount').textContent}`,
            `Destino: ${$('rec-recipient').textContent}`,
            `Cuenta/Usuario: ${$('rec-account').textContent}`,
            `Origen: ${$('rec-origin').textContent}`,
            `Operación: ${$('rec-type').textContent}`,
            `Descripción: ${$('rec-note').textContent}`
        ].join('\n');

        if (navigator.share) {
            try {
                await navigator.share({ title: 'Comprobante de pago', text: texto });
                return;
            } catch {}
        }

        try {
            await navigator.clipboard.writeText(texto);
            toast('Comprobante copiado');
        } catch {
            toast(`Comprobante No. ${$('rec-ref').textContent}`);
        }
    });

    // ===== 6. TRANSFERENCIA INDEPENDIENTE =====
    $('transfer-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const originVal = $('source-account').value;
        const account = $('transfer-account').value.trim();
        const monto = parseMonto($('transfer-amount').value);
        const note = $('transfer-note').value.trim() || 'Transferencia simulada';
        const fb = $('transfer-feedback');
        fb.textContent = '';

        if (!account) {
            fb.textContent = 'Ingresa el número de cuenta o usuario.';
            return;
        }
        if (!monto) {
            fb.textContent = 'Ingresa un valor válido mayor a $0.';
            return;
        }

        let origenNombre = 'Cuenta de Ahorros **** 4821';
        if (originVal === 'disponible') {
            if (monto > state.disponible) {
                fb.textContent = 'Saldo disponible insuficiente.';
                return;
            }
            state.disponible -= monto;
        } else if (originVal === 'colchon') {
            if (monto > state.colchon) {
                fb.textContent = 'Saldo insuficiente en tu Colchón.';
                return;
            }
            state.colchon -= monto;
            origenNombre = 'Colchón';
        } else if (originVal.startsWith('bolsillo:')) {
            const b = state.bolsillos.find((x) => x.id === Number(originVal.split(':')[1]));
            if (!b || monto > b.saldo) {
                fb.textContent = 'Saldo insuficiente en el bolsillo seleccionado.';
                return;
            }
            b.saldo -= monto;
            origenNombre = `Bolsillo: ${b.nombre}`;
        }

        const mov = registrarMovimiento({
            icon: '↗️',
            titulo: account,
            sub: note,
            cuenta: account,
            origen: origenNombre,
            operacion: 'Transferencia',
            monto,
            tipo: 'negative'
        });

        e.target.reset();
        renderAll();
        abrirComprobante(mov);
    });

    // ===== 7. ESCÁNER QR (EMVCo + JSON + TEXTO) =====
    function parseTLV(str) {
        const map = {};
        let i = 0;
        while (i + 4 <= str.length) {
            const tag = str.substring(i, i + 2);
            const len = parseInt(str.substring(i + 2, i + 4), 10);
            if (isNaN(len) || len < 0 || i + 4 + len > str.length) break;
            map[tag] = str.substring(i + 4, i + 4 + len);
            i += 4 + len;
        }
        return map;
    }

    function extractQrDetails(rawText) {
        const text = String(rawText || '').trim();

        if (text.startsWith('000201')) {
            const fields = parseTLV(text);
            let merchantKey = '';
            for (let t = 26; t <= 51; t++) {
                const tag = String(t).padStart(2, '0');
                if (fields[tag]) {
                    const sub = parseTLV(fields[tag]);
                    merchantKey = sub['01'] || sub['02'] || sub['03'] || sub['04'] || fields[tag];
                    if (merchantKey) break;
                }
            }
            if (!merchantKey && fields['62']) {
                const extra = parseTLV(fields['62']);
                merchantKey = extra['01'] || extra['05'] || fields['62'];
            }
            return {
                name: (fields['59'] || 'Comercio / Titular QR').trim(),
                key: (merchantKey || 'No visible en el QR').trim(),
                amount: fields['54'] ? fields['54'].trim() : ''
            };
        }

        try {
            const json = JSON.parse(text);
            if (json && typeof json === 'object') {
                return {
                    name: String(json.nombre || json.name || json.destinatario || 'Destinatario QR').trim(),
                    key: String(json.llave || json.usuario || json.token || json.cuenta || text).trim(),
                    amount: json.monto || json.amount ? String(json.monto || json.amount) : ''
                };
            }
        } catch {}

        return {
            name: 'Titular detectado (QR)',
            key: text || 'No visible en el QR',
            amount: ''
        };
    }

    async function iniciarPantallaQR() {
        await stopQrScanner();
        isProcessingQr = false;

        $('qr-scan-panel').classList.remove('hidden');
        $('qr-confirm-panel').classList.add('hidden');
        $('qr-feedback').textContent = '';

        await irAVista('view-qr');

        if (typeof Html5Qrcode === 'undefined') {
            toast('No se cargó la librería de escaneo QR');
            return;
        }

        qrScanner = new Html5Qrcode('qr-reader');
        try {
            await qrScanner.start(
                { facingMode: 'environment' },
                { fps: 12, qrbox: { width: 220, height: 220 } },
                async (decodedText) => {
                    if (isProcessingQr) return;
                    isProcessingQr = true;
                    if (navigator.vibrate) navigator.vibrate(60);

                    await stopQrScanner();
                    currentQrData = extractQrDetails(decodedText);

                    $('qr-owner-name').textContent = currentQrData.name;
                    $('qr-owner-key').textContent = currentQrData.key;
                    $('qr-input-amount').value = currentQrData.amount || '';

                    $('qr-scan-panel').classList.add('hidden');
                    $('qr-confirm-panel').classList.remove('hidden');
                    setTimeout(() => $('qr-input-amount').focus(), 180);
                    isProcessingQr = false;
                },
                () => {}
            );
        } catch {
            toast('Permite el acceso a la cámara o abre la app en HTTPS');
        }
    }

    $('open-qr-btn')?.addEventListener('click', iniciarPantallaQR);
    $('qr-rescan-btn')?.addEventListener('click', iniciarPantallaQR);
    $('btn-cancel-qr')?.addEventListener('click', () => irAVista('view-inicio'));

    $('qr-pay-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const monto = parseMonto($('qr-input-amount').value);
        const fb = $('qr-feedback');
        fb.textContent = '';

        if (!monto) {
            fb.textContent = 'Ingresa un valor válido mayor a $0.';
            return;
        }
        if (monto > state.disponible) {
            fb.textContent = 'Saldo disponible insuficiente.';
            return;
        }

        const ownerName = currentQrData ? currentQrData.name : 'Comercio QR';
        const ownerKey = currentQrData ? currentQrData.key : 'Pago QR';

        state.disponible -= monto;

        const mov = registrarMovimiento({
            icon: '↗️',
            titulo: ownerName,
            sub: 'Pago con código QR',
            cuenta: ownerKey,
            origen: 'Cuenta de Ahorros **** 4821',
            operacion: 'Transferencia QR',
            monto,
            tipo: 'negative'
        });

        e.target.reset();
        renderAll();
        abrirComprobante(mov);
    });

    // ===== ARRANQUE INICIAL =====
    mostrarAuth();
    renderAll();
});