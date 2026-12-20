document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'billetera_jesus_sim_v4';

    const generarRef = () => `${Math.floor(10000000 + Math.random() * 90000000)}`;
    const obtenerFechaActual = () => new Date().toLocaleString('es-CO', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const defaultState = {
        disponible: 1250000,
        colchon: 200000,
        bolsillos: [
            { id: 1, nombre: 'Viaje de vacaciones', saldo: 150000 },
            { id: 2, nombre: 'Arriendo', saldo: 50000 }
        ],
        metas: [
            { id: 1, nombre: 'Portátil nuevo', actual: 120000, objetivo: 2000000 }
        ],
        movimientos: [
            { id: 101, icon: '↙️', titulo: 'Transferencia recibida', sub: 'De: Juan Pérez', origen: 'Bancolombia · 300 451 2290', monto: 1500000, tipo: 'positive', fecha: '19 dic 2026, 09:15 a. m.', ref: '48291034' },
            { id: 102, icon: '↗️', titulo: 'Pago en comercio', sub: 'Supermercado Central', origen: 'Cuenta de Ahorros **** 4821', monto: 850400, tipo: 'negative', fecha: '18 dic 2026, 06:40 p. m.', ref: '73920184' },
            { id: 103, icon: '💼', titulo: 'Envío a bolsillo', sub: 'Viaje de vacaciones', origen: 'Cuenta de Ahorros **** 4821', monto: 2000000, tipo: 'negative', fecha: '17 dic 2026, 02:10 p. m.', ref: '19482756' }
        ],
        saldoOculto: false,
        activeCard: 'debito',
        cards: {
            debito: { id: 'debito', clase: 'card-debito', tag: 'DÉBITO · SIMULACIÓN', number: '4532 1094 5521 8891', masked: '4532 •••• •••• 8891', exp: '08/30', cvv: '409', network: 'MASTERCARD', frozen: false, visible: false },
            credito: { id: 'credito', clase: 'card-credito', tag: 'CRÉDITO · SIMULACIÓN', number: '5412 7590 3310 2045', masked: '5412 •••• •••• 2045', exp: '11/29', cvv: '782', network: 'MASTERCARD', frozen: false, visible: false },
            visa: { id: 'visa', clase: 'card-visa', tag: 'VISA · SIMULACIÓN', number: '4916 8022 6144 9903', masked: '4916 •••• •••• 9903', exp: '04/31', cvv: '315', network: 'VISA', frozen: false, visible: false }
        },
        readyToPay: false,
        servicioSeleccionado: null,
        filtroMov: 'all'
    };

    const loadState = () => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved ? { ...defaultState, ...JSON.parse(saved) } : structuredClone(defaultState);
        } catch {
            return structuredClone(defaultState);
        }
    };

    let state = loadState();
    let pendingAction = null;

    const saveState = () => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
    };

    const fmt = (val) => '$ ' + val.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const toast = (msg) => {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.add('show');
        setTimeout(() => el.classList.remove('show'), 2200);
    };

    // Saludo según la hora
    const hour = new Date().getHours();
    document.getElementById('greeting-text').textContent = hour < 12 ? 'Buenos días,' : hour < 18 ? 'Buenas tardes,' : 'Buenas noches,';

    const totalBolsillos = () => state.bolsillos.reduce((s, b) => s + b.saldo, 0);
    const totalMetas = () => state.metas.reduce((s, m) => s + m.actual, 0);
    const totalGeneral = () => state.disponible + state.colchon + totalBolsillos() + totalMetas();

    function agregarMovimiento(icon, titulo, sub, monto, tipo = 'negative', origen = 'Cuenta de Ahorros **** 4821') {
        const nuevo = {
            id: Date.now() + Math.floor(Math.random() * 1000),
            icon, titulo, sub, origen, monto, tipo,
            fecha: obtenerFechaActual(),
            ref: generarRef()
        };
        state.movimientos.unshift(nuevo);
        return nuevo;
    }

    // ===== COMPROBANTE ESTILO BANCOLOMBIA =====
    const sendModal = document.getElementById('send-modal');
    const modalTitle = document.getElementById('modal-title');
    const sendForm = document.getElementById('send-form');
    const feedbackMsg = document.getElementById('send-feedback');
    const receiptView = document.getElementById('receipt-view');

    function abrirComprobante(mov) {
        document.getElementById('rec-status-title').textContent = mov.tipo === 'positive' ? '¡Abono / Ingreso recibido!' : '¡Transferencia exitosa!';
        document.getElementById('rec-amount').textContent = fmt(mov.monto);
        document.getElementById('rec-origin').textContent = mov.origen || 'Cuenta de Ahorros **** 4821';
        document.getElementById('rec-recipient').textContent = mov.titulo;
        document.getElementById('rec-note').textContent = mov.sub || 'Transferencia simulada';
        document.getElementById('rec-date').textContent = mov.fecha || obtenerFechaActual();
        document.getElementById('rec-ref').textContent = mov.ref || generarRef();

        modalTitle.textContent = 'Comprobante de pago';
        sendForm.style.display = 'none';
        feedbackMsg.textContent = '';
        receiptView.style.display = 'block';
        sendModal.style.display = 'flex';
    }

    window.verComprobanteMovimiento = (id) => {
        const mov = state.movimientos.find(m => m.id === id);
        if (!mov) return toast('No se encontró el comprobante');
        abrirComprobante(mov);
    };

    // ===== SELECTOR "¿DE DÓNDE SALE EL DINERO?" =====
    function cargarOpcionesOrigen() {
        const sel = document.getElementById('source-account');
        const opciones = [
            `<option value="disponible">Saldo disponible (${fmt(state.disponible)})</option>`,
            `<option value="colchon">Colchón (${fmt(state.colchon)})</option>`,
            ...state.bolsillos.map(b => `<option value="bolsillo:${b.id}">Bolsillo: ${b.nombre} (${fmt(b.saldo)})</option>`)
        ];
        sel.innerHTML = opciones.join('');
        actualizarHintOrigen();
    }

    function obtenerOrigenSeleccionado() {
        const val = document.getElementById('source-account').value;
        if (val === 'disponible') return { tipo: 'disponible', nombre: 'Cuenta de Ahorros **** 4821', saldo: state.disponible };
        if (val === 'colchon') return { tipo: 'colchon', nombre: 'Colchón (Ahorro)', saldo: state.colchon };
        if (val.startsWith('bolsillo:')) {
            const id = Number(val.split(':')[1]);
            const b = state.bolsillos.find(x => x.id === id);
            if (b) return { tipo: 'bolsillo', id: b.id, nombre: `Bolsillo: ${b.nombre}`, saldo: b.saldo };
        }
        return { tipo: 'disponible', nombre: 'Cuenta de Ahorros **** 4821', saldo: state.disponible };
    }

    function actualizarHintOrigen() {
        const orig = obtenerOrigenSeleccionado();
        document.getElementById('source-balance-hint').textContent = `Disponible en este origen: ${fmt(orig.saldo)}`;
    }
    document.getElementById('source-account').addEventListener('change', actualizarHintOrigen);

    function abrirTransferenciaCompleta() {
        cargarOpcionesOrigen();
        modalTitle.textContent = 'Transferir dinero';
        sendForm.reset();
        actualizarHintOrigen();
        sendForm.style.display = 'flex';
        feedbackMsg.textContent = '';
        receiptView.style.display = 'none';
        sendModal.style.display = 'flex';
    }

    // ===== RENDER TARJETAS ESTILO APPLE WALLET =====
    function renderWallet() {
        const order = ['debito', 'credito', 'visa'];
        const activeIdx = order.indexOf(state.activeCard);
        const reordered = [order[activeIdx], ...order.filter(k => k !== state.activeCard)];

        const stack = document.getElementById('wallet-stack');
        stack.innerHTML = reordered.map((key, idx) => {
            const c = state.cards[key];
            const translateY = idx * 24;
            const scale = 1 - idx * 0.04;
            const zIndex = 10 - idx;
            return `
                <div class="wallet-card ${c.clase} ${c.frozen ? 'frozen' : ''}"
                     style="transform: translateY(${translateY}px) scale(${scale}); z-index: ${zIndex};"
                     onclick="seleccionarTarjeta('${c.id}')">
                    <div class="wc-top">
                        <span class="wc-tag">${c.tag}</span>
                        <span class="wc-status">${c.frozen ? 'CONGELADA' : 'ACTIVA'}</span>
                    </div>
                    <div class="wc-chip"></div>
                    <div class="wc-number">${c.visible ? c.number : c.masked}</div>
                    <div class="wc-bottom">
                        <div><small>TITULAR</small><strong>JESUS H.M</strong></div>
                        <div><small>VENCE</small><strong>${c.exp}</strong></div>
                        <div><small>CVV</small><strong>${c.visible ? c.cvv : '•••'}</strong></div>
                        <span class="wc-network">${c.network}</span>
                    </div>
                </div>
            `;
        }).join('');

        document.querySelectorAll('.wallet-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.card === state.activeCard);
        });

        const current = state.cards[state.activeCard];
        document.getElementById('lbl-card-data').textContent = current.visible ? 'Ocultar' : 'Ver datos';
        document.getElementById('lbl-card-freeze').textContent = current.frozen ? 'Activar' : 'Congelar';

        const payBtn = document.getElementById('btn-ready-pay');
        payBtn.classList.toggle('active', state.readyToPay && !current.frozen);
        document.getElementById('ready-pay-label').textContent = current.frozen
            ? 'Tarjeta congelada'
            : (state.readyToPay ? 'Acerca al datáfono (Simulación)...' : 'Listo para pagar');
    }

    window.seleccionarTarjeta = (cardId) => {
        state.activeCard = cardId;
        state.readyToPay = false;
        renderWallet();
        saveState();
    };

    document.querySelectorAll('.wallet-tab').forEach(tab => {
        tab.addEventListener('click', () => window.seleccionarTarjeta(tab.dataset.card));
    });

    document.getElementById('btn-ready-pay').addEventListener('click', () => {
        const current = state.cards[state.activeCard];
        if (current.frozen) return toast('Activa la tarjeta primero');
        state.readyToPay = !state.readyToPay;
        renderWallet();
        if (state.readyToPay) toast('Modo pago sin contacto activado (simulación)');
    });

    document.getElementById('btn-toggle-card-data').addEventListener('click', () => {
        const current = state.cards[state.activeCard];
        current.visible = !current.visible;
        renderWallet();
        saveState();
    });

    document.getElementById('btn-freeze-card').addEventListener('click', () => {
        const current = state.cards[state.activeCard];
        current.frozen = !current.frozen;
        if (current.frozen) state.readyToPay = false;
        toast(current.frozen ? 'Tarjeta congelada (simulación)' : 'Tarjeta activada (simulación)');
        renderWallet();
        saveState();
    });

    document.getElementById('btn-card-pay-sim').addEventListener('click', abrirTransferenciaCompleta);

    // ===== RENDER GENERAL =====
    function renderAll() {
        document.getElementById('home-disponible').textContent = state.saldoOculto ? '$ ••••••••' : fmt(state.disponible);
        document.getElementById('home-total').textContent = state.saldoOculto ? 'Total: $ ••••••••' : `Total: ${fmt(totalGeneral())}`;
        document.getElementById('btn-toggle-eye').textContent = state.saldoOculto ? '🙈' : '👁️';

        const tot = totalGeneral() || 1;
        const pct = (v) => `${Math.round((v / tot) * 100)}% del total`;

        document.getElementById('tp-total').textContent = fmt(totalGeneral());
        document.getElementById('tp-disponible').textContent = fmt(state.disponible);
        document.getElementById('tp-bolsillos').textContent = fmt(totalBolsillos());
        document.getElementById('tp-metas').textContent = fmt(totalMetas());
        document.getElementById('tp-colchon').textContent = fmt(state.colchon);

        document.getElementById('tp-disp-pct').textContent = pct(state.disponible);
        document.getElementById('tp-bols-pct').textContent = pct(totalBolsillos());
        document.getElementById('tp-meta-pct').textContent = pct(totalMetas());
        document.getElementById('tp-colc-pct').textContent = pct(state.colchon);

        document.getElementById('tp-bar').innerHTML = `
            <div class="dist-seg" style="width:${(state.disponible / tot) * 100}%; background:#FDDA24;"></div>
            <div class="dist-seg" style="width:${(totalBolsillos() / tot) * 100}%; background:#2C2A29;"></div>
            <div class="dist-seg" style="width:${(totalMetas() / tot) * 100}%; background:#00A859;"></div>
            <div class="dist-seg" style="width:${(state.colchon / tot) * 100}%; background:#6B7280;"></div>
        `;

        document.getElementById('colchon-amount').textContent = fmt(state.colchon);

        document.getElementById('bolsillos-total').textContent = fmt(totalBolsillos());
        document.getElementById('bolsillos-list').innerHTML = state.bolsillos.map(b => `
            <div class="item-card">
                <div class="item-card-top"><strong>💼 ${b.nombre}</strong><strong>${fmt(b.saldo)}</strong></div>
                <div class="btn-pair">
                    <button class="primary-full-btn" onclick="abrirModalBolsillo(${b.id}, 'in')">+ Meter</button>
                    <button class="outline-full-btn" onclick="abrirModalBolsillo(${b.id}, 'out')">- Sacar</button>
                </div>
            </div>
        `).join('');

        document.getElementById('metas-total').textContent = fmt(totalMetas());
        document.getElementById('metas-list').innerHTML = state.metas.map(m => {
            const p = Math.min(100, Math.round((m.actual / m.objetivo) * 100));
            return `
                <div class="item-card">
                    <div class="item-card-top"><strong>🎯 ${m.nombre}</strong><span>${p}%</span></div>
                    <div class="progress-bar"><div class="progress-fill" style="width:${p}%"></div></div>
                    <div class="item-card-top">
                        <small class="balance-label">${fmt(m.actual)} / ${fmt(m.objetivo)}</small>
                        <button class="yellow-pill-btn" onclick="abrirModalMeta(${m.id})">Abonar</button>
                    </div>
                </div>
            `;
        }).join('');

        const renderMov = (m) => `
            <li class="movement-item" onclick="verComprobanteMovimiento(${m.id})" role="button" tabindex="0">
                <div class="mov-icon">${m.icon}</div>
                <div class="mov-info"><strong>${m.titulo}</strong><span>${m.sub}</span></div>
                <div class="mov-amount ${m.tipo}">${m.tipo === 'positive' ? '+' : '-'}${fmt(m.monto)}</div>
            </li>
        `;
        document.getElementById('home-movements').innerHTML = state.movimientos.slice(0, 4).map(renderMov).join('');

        const filtrados = state.filtroMov === 'all'
            ? state.movimientos
            : state.movimientos.filter(m => m.tipo === state.filtroMov);
        document.getElementById('all-movements').innerHTML = filtrados.length
            ? filtrados.map(renderMov).join('')
            : '<li class="empty-state">No hay movimientos en esta categoría.</li>';
        document.getElementById('mov-count').textContent = filtrados.length;

        document.querySelectorAll('.filter-pill').forEach(p => {
            p.classList.toggle('active', p.dataset.filter === state.filtroMov);
        });

        renderWallet();
        saveState();
    }

    // ===== NAVEGACIÓN =====
    const titulosVista = {
        'view-tu-plata': 'Tu plata',
        'view-bolsillos': 'Bolsillos',
        'view-metas': 'Metas de ahorro',
        'view-colchon': 'Colchón',
        'view-tarjeta': 'Mis tarjetas',
        'view-servicios': 'Pagos y Servicios',
        'view-movimientos': 'Movimientos'
    };

    function irAVista(viewId) {
        document.querySelectorAll('.app-view').forEach(v => v.classList.remove('active'));
        document.getElementById(viewId).classList.add('active');

        const mainHeader = document.getElementById('main-header');
        const subHeader = document.getElementById('subpage-header');
        if (viewId === 'view-inicio') {
            mainHeader.style.display = 'block';
            subHeader.style.display = 'none';
        } else {
            mainHeader.style.display = 'none';
            subHeader.style.display = 'flex';
            document.getElementById('subpage-title').textContent = titulosVista[viewId] || 'Sección';
        }

        document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === viewId));
        document.querySelector('.scroll-content').scrollTop = 0;
        renderAll();
    }

    document.querySelectorAll('[data-view]').forEach(el => el.addEventListener('click', () => irAVista(el.dataset.view)));
    document.getElementById('btn-back').addEventListener('click', () => irAVista('view-inicio'));
    document.getElementById('btn-tp-transfer').addEventListener('click', abrirTransferenciaCompleta);
    document.getElementById('fab-send').addEventListener('click', abrirTransferenciaCompleta);

    document.querySelectorAll('.filter-pill').forEach(pill => {
        pill.addEventListener('click', () => { state.filtroMov = pill.dataset.filter; renderAll(); });
    });

    document.getElementById('btn-toggle-eye').addEventListener('click', () => { state.saldoOculto = !state.saldoOculto; renderAll(); });
    document.getElementById('btn-notifications').addEventListener('click', () => toast('Sin notificaciones nuevas'));
    document.getElementById('btn-help').addEventListener('click', () => toast('App de simulación con fines educativos'));

    document.getElementById('btn-reset-data').addEventListener('click', () => {
        if (!confirm('¿Reiniciar todos los saldos y movimientos a los valores iniciales?')) return;
        localStorage.removeItem(STORAGE_KEY);
        state = structuredClone(defaultState);
        toast('Simulación reiniciada');
        irAVista('view-inicio');
    });

    // ===== MODAL BOLSILLOS Y METAS =====
    const amountModal = document.getElementById('amount-modal');
    const amountInput = document.getElementById('amount-modal-input');
    const cerrarAmountModal = () => { amountModal.style.display = 'none'; pendingAction = null; };
    document.getElementById('close-amount-modal').addEventListener('click', cerrarAmountModal);
    amountModal.addEventListener('click', (e) => { if (e.target === amountModal) cerrarAmountModal(); });

    window.abrirModalBolsillo = (id, dir) => {
        const b = state.bolsillos.find(x => x.id === id);
        if (!b) return;
        document.getElementById('amount-modal-title').textContent = dir === 'in' ? `Meter en "${b.nombre}"` : `Sacar de "${b.nombre}"`;
        document.getElementById('amount-modal-subtitle').textContent = dir === 'in' ? `Disponible: ${fmt(state.disponible)}` : `En bolsillo: ${fmt(b.saldo)}`;
        amountInput.value = '';
        pendingAction = { type: 'bolsillo', id, dir };
        amountModal.style.display = 'flex';
        setTimeout(() => amountInput.focus(), 100);
    };

    window.abrirModalMeta = (id) => {
        const m = state.metas.find(x => x.id === id);
        if (!m) return;
        document.getElementById('amount-modal-title').textContent = `Abonar a "${m.nombre}"`;
        document.getElementById('amount-modal-subtitle').textContent = `Disponible: ${fmt(state.disponible)}`;
        amountInput.value = '';
        pendingAction = { type: 'meta', id };
        amountModal.style.display = 'flex';
        setTimeout(() => amountInput.focus(), 100);
    };

    document.getElementById('amount-modal-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const monto = parseFloat(amountInput.value);
        if (isNaN(monto) || monto <= 0 || !pendingAction) return;

        if (pendingAction.type === 'bolsillo') {
            const b = state.bolsillos.find(x => x.id === pendingAction.id);
            if (pendingAction.dir === 'in') {
                if (monto > state.disponible) return toast('Saldo disponible insuficiente');
                state.disponible -= monto; b.saldo += monto;
                agregarMovimiento('💼', 'Envío a bolsillo', b.nombre, monto, 'negative', 'Cuenta de Ahorros **** 4821');
            } else {
                if (monto > b.saldo) return toast('Saldo insuficiente en este bolsillo');
                b.saldo -= monto; state.disponible += monto;
                agregarMovimiento('💼', 'Retiro de bolsillo', b.nombre, monto, 'positive', `Bolsillo: ${b.nombre}`);
            }
            toast('Movimiento aplicado');
        } else if (pendingAction.type === 'meta') {
            const m = state.metas.find(x => x.id === pendingAction.id);
            if (monto > state.disponible) return toast('Saldo disponible insuficiente');
            state.disponible -= monto; m.actual += monto;
            agregarMovimiento('🎯', 'Abono a meta', m.nombre, monto, 'negative', 'Cuenta de Ahorros **** 4821');
            toast('Abono simulado exitoso');
        }
        cerrarAmountModal();
        renderAll();
    });

    document.getElementById('form-new-bolsillo').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('new-bolsillo-name');
        state.bolsillos.push({ id: Date.now(), nombre: input.value.trim(), saldo: 0 });
        input.value = ''; toast('Bolsillo creado'); renderAll();
    });

    document.getElementById('form-new-meta').addEventListener('submit', (e) => {
        e.preventDefault();
        state.metas.push({
            id: Date.now(),
            nombre: document.getElementById('new-meta-name').value.trim(),
            actual: 0,
            objetivo: parseFloat(document.getElementById('new-meta-target').value)
        });
        e.target.reset(); toast('Meta creada'); renderAll();
    });

    // ===== COLCHÓN =====
    document.getElementById('btn-colchon-in').addEventListener('click', () => {
        const monto = parseFloat(document.getElementById('colchon-input').value);
        if (isNaN(monto) || monto <= 0) return toast('Ingresa un monto válido');
        if (monto > state.disponible) return toast('Saldo disponible insuficiente');
        state.disponible -= monto; state.colchon += monto;
        agregarMovimiento('🛌', 'Guardado en Colchón', 'Ahorro interno', monto, 'negative', 'Cuenta de Ahorros **** 4821');
        document.getElementById('colchon-input').value = ''; toast('Plata guardada en tu Colchón'); renderAll();
    });

    document.getElementById('btn-colchon-out').addEventListener('click', () => {
        const monto = parseFloat(document.getElementById('colchon-input').value);
        if (isNaN(monto) || monto <= 0) return toast('Ingresa un monto válido');
        if (monto > state.colchon) return toast('Saldo insuficiente en el Colchón');
        state.colchon -= monto; state.disponible += monto;
        agregarMovimiento('🛌', 'Retiro de Colchón', 'Pasado a disponible', monto, 'positive', 'Colchón (Ahorro)');
        document.getElementById('colchon-input').value = ''; toast('Plata devuelta al disponible'); renderAll();
    });

    // ===== SERVICIOS =====
    const serviceForm = document.getElementById('form-service-pay');
    document.querySelectorAll('.service-tile').forEach(tile => {
        tile.addEventListener('click', () => {
            document.querySelectorAll('.service-tile').forEach(t => t.classList.remove('selected'));
            tile.classList.add('selected');
            state.servicioSeleccionado = tile.dataset.service;
            document.getElementById('service-selected-title').textContent = `Pagar ${state.servicioSeleccionado}`;
            serviceForm.style.display = 'flex';
        });
    });

    serviceForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const ref = document.getElementById('service-ref').value.trim();
        const monto = parseFloat(document.getElementById('service-amount').value);
        if (monto > state.disponible) return toast('Saldo disponible insuficiente');
        state.disponible -= monto;
        const mov = agregarMovimiento('🧾', `Pago ${state.servicioSeleccionado}`, `Ref: ${ref}`, monto, 'negative', 'Cuenta de Ahorros **** 4821');
        serviceForm.reset(); serviceForm.style.display = 'none';
        renderAll();
        abrirComprobante(mov);
    });

    // ===== ENVIAR DINERO Y COMPROBANTE =====
    const cerrarModal = () => { sendModal.style.display = 'none'; };
    document.getElementById('close-modal').addEventListener('click', cerrarModal);
    document.getElementById('btn-done-receipt').addEventListener('click', cerrarModal);

    document.getElementById('btn-copy-receipt').addEventListener('click', () => {
        const ref = document.getElementById('rec-ref').textContent;
        navigator.clipboard?.writeText(ref).then(() => toast('Comprobante copiado')).catch(() => toast(`No. ${ref}`));
    });

    sendForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const origen = obtenerOrigenSeleccionado();
        const destinatario = document.getElementById('recipient').value.trim();
        const monto = parseFloat(document.getElementById('amount').value);
        const nota = document.getElementById('note').value.trim() || 'Transferencia simulada';

        if (isNaN(monto) || monto <= 0) {
            feedbackMsg.textContent = 'Ingresa un monto válido.';
            feedbackMsg.style.color = '#DC2626';
            return;
        }
        if (monto > origen.saldo) {
            feedbackMsg.textContent = `No tienes saldo suficiente en ${origen.nombre}.`;
            feedbackMsg.style.color = '#DC2626';
            return;
        }

        // Descontar del origen seleccionado
        if (origen.tipo === 'disponible') state.disponible -= monto;
        else if (origen.tipo === 'colchon') state.colchon -= monto;
        else if (origen.tipo === 'bolsillo') {
            const b = state.bolsillos.find(x => x.id === origen.id);
            if (b) b.saldo -= monto;
        }

        const nuevoMov = agregarMovimiento('↗️', `Envío a ${destinatario}`, nota, monto, 'negative', origen.nombre);
        renderAll();
        abrirComprobante(nuevoMov);
    });
// ===== INICIO DE SESIÓN ÚNICO ANTES DE ENTRAR =====
    const AUTH_KEY = 'billetera_auth_v2';
    const authScreen = document.getElementById('auth-screen');
    const authForm = document.getElementById('auth-form');
    const authUserInput = document.getElementById('auth-user');
    const authPinInput = document.getElementById('auth-pin');
    const authSubtitle = document.getElementById('auth-subtitle');
    const authError = document.getElementById('auth-error');

    const getAuth = () => {
        try {
            const raw = localStorage.getItem(AUTH_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    };

    const mostrarAuth = () => {
        const auth = getAuth();
        authScreen.classList.remove('hidden');
        authError.textContent = '';
        authPinInput.value = '';
        if (auth) {
            authUserInput.value = auth.user;
            authSubtitle.textContent = 'Ingresa tu usuario y código para continuar';
        } else {
            authUserInput.value = '';
            authSubtitle.textContent = 'Primera vez: registra tu usuario y código de 4 dígitos';
        }
    };

    authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = authUserInput.value.trim();
        const pin = authPinInput.value.trim();

        if (!user) {
            authError.textContent = 'Ingresa tu usuario.';
            return;
        }
        if (!/^\d{4}$/.test(pin)) {
            authError.textContent = 'El código debe tener exactamente 4 números.';
            return;
        }

        const saved = getAuth();
        if (!saved) {
            // Primera vez: guarda los datos y entra directo
            localStorage.setItem(AUTH_KEY, JSON.stringify({ user, pin }));
            authScreen.classList.add('hidden');
            toast(`¡Bienvenido, ${user}!`);
            return;
        }

        if (user.toLowerCase() !== saved.user.toLowerCase() || pin !== saved.pin) {
            authError.textContent = 'Usuario o código incorrecto.';
            authPinInput.value = '';
            return;
        }

        authScreen.classList.add('hidden');
        toast(`¡Hola, ${saved.user}!`);
    });

    // Botón para bloquear/cerrar sesión desde "Tu plata" (opcional)
    document.getElementById('btn-lock-app')?.addEventListener('click', mostrarAuth);

    // Se muestra antes de entrar a la app
    mostrarAuth();
    renderAll();
});
// ===== LÓGICA OPTIMIZADA ESCÁNER QR (SOLO SIMULACIÓN) =====
let html5QrScanner = null;
let isProcessingQr = false;
let currentQrData = null;

// Función auxiliar para leer pares TLV (Tag-Length-Value) del estándar EMVCo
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

// Interpreta códigos QR bancarios/comercios EMVCo (Bancolombia, Nequi, Bre-B, etc.)
function parseEMVCoQR(data) {
    const fields = parseTLV(data);
    let merchantKey = '';

    // Buscar llave, cuenta o identificador dentro de las etiquetas 26 a 51
    for (let t = 26; t <= 51; t++) {
        const tag = String(t).padStart(2, '0');
        if (fields[tag]) {
            const sub = parseTLV(fields[tag]);
            merchantKey = sub['01'] || sub['02'] || sub['03'] || sub['04'] || fields[tag];
            if (merchantKey) break;
        }
    }

    // Revisar también etiqueta 62 (datos adicionales como referencia o terminal)
    if (!merchantKey && fields['62']) {
        const extra = parseTLV(fields['62']);
        merchantKey = extra['01'] || extra['05'] || fields['62'];
    }

    return {
        name: (fields['59'] || 'Comercio / Destinatario QR').trim(),
        key: (merchantKey || 'No visible en el QR').trim(),
        amount: fields['54'] ? fields['54'].trim() : ''
    };
}

// Detecta automáticamente el tipo de contenido del QR
function extractQrDetails(rawText) {
    const text = (rawText || '').trim();

    // 1. Formato EMVCo estándar (empieza por 000201)
    if (text.startsWith('000201')) {
        return parseEMVCoQR(text);
    }

    // 2. Formato JSON (para QR de prueba propios)
    try {
        const json = JSON.parse(text);
        return {
            name: String(json.nombre || json.name || json.destinatario || 'Destinatario QR').trim(),
            key: String(json.llave || json.usuario || json.token || json.cuenta || text).trim(),
            amount: json.monto || json.amount ? String(json.monto || json.amount) : ''
        };
    } catch (_) {
        // No es JSON, continuar
    }

    // 3. Texto plano, enlace, llave o usuario
    return {
        name: 'Titular detectado (QR)',
        key: text || 'No visible en el QR',
        amount: ''
    };
}

// Formatea valores en pesos colombianos
function formatCOP(value) {
    const num = Number(value) || 0;
    return '$ ' + num.toLocaleString('es-CO');
}

// Genera un número de comprobante aleatorio de 8 dígitos
function generarRefComprobante() {
    return Math.floor(10000000 + Math.random() * 90000000).toString();
}

// Guarda el movimiento en localStorage, descuenta saldo y actualiza la UI si existe
function guardarMovimientoQR(movimiento) {
    const claveMovs = 'movimientos';
    let lista = [];
    try {
        lista = JSON.parse(localStorage.getItem(claveMovs)) || [];
    } catch (_) {
        lista = [];
    }

    lista.unshift(movimiento);
    localStorage.setItem(claveMovs, JSON.stringify(lista));

    // Descontar primero del saldo si existe guardado en localStorage bajo 'saldo' o 'balance'
    ['saldo', 'balance'].forEach((claveSaldo) => {
        const actual = localStorage.getItem(claveSaldo);
        if (actual !== null && !isNaN(parseFloat(actual))) {
            const nuevoSaldo = Math.max(0, parseFloat(actual) - movimiento.amount);
            localStorage.setItem(claveSaldo, nuevoSaldo.toString());
        }
    });

    // Luego refrescar la interfaz si alguna de estas funciones existe en tu script.js
    if (typeof renderTransactions === 'function') renderTransactions();
    else if (typeof renderMovements === 'function') renderMovements();
    else if (typeof actualizarUI === 'function') actualizarUI();
}

// Muestra la ventana completa de pago con los datos del titular
function showQrPaymentScreen(rawText) {
    const details = extractQrDetails(rawText);
    currentQrData = details;

    const headerTitle = document.getElementById('qr-header-title');
    const readerDiv = document.getElementById('qr-reader');
    const resultBox = document.getElementById('qr-result-box');
    const receiptBox = document.getElementById('qr-receipt-box');
    const destNameEl = document.getElementById('qr-dest-name');
    const destNameInput = document.getElementById('qr-input-name');
    const destKeyEl = document.getElementById('qr-dest-key');
    const amountInput = document.getElementById('qr-input-amount');

    if (headerTitle) headerTitle.textContent = 'Confirmar transferencia';
    if (readerDiv) readerDiv.classList.add('hidden');
    if (receiptBox) receiptBox.classList.add('hidden');

    if (destNameEl) destNameEl.textContent = details.name;
    if (destNameInput) destNameInput.value = details.name;
    if (destKeyEl) destKeyEl.textContent = details.key;

    if (amountInput) {
        amountInput.value = details.amount || '';
        setTimeout(() => amountInput.focus(), 180);
    }

    if (resultBox) resultBox.classList.remove('hidden');
}

// Detiene la cámara de forma segura
async function stopQrScanner() {
    if (!html5QrScanner) return;
    try {
        if (html5QrScanner.isScanning) {
            await html5QrScanner.stop();
        }
    } catch (_) {}
    try {
        html5QrScanner.clear();
    } catch (_) {}
    html5QrScanner = null;
}

// Abre el modal e inicia la cámara
async function startQrScanner() {
    const modal = document.getElementById('qr-modal');
    const headerTitle = document.getElementById('qr-header-title');
    const readerDiv = document.getElementById('qr-reader');
    const resultBox = document.getElementById('qr-result-box');
    const receiptBox = document.getElementById('qr-receipt-box');

    if (!modal || !readerDiv) return;

    await stopQrScanner();
    isProcessingQr = false;

    if (headerTitle) headerTitle.textContent = 'Escanear código QR';
    readerDiv.classList.remove('hidden');
    if (resultBox) resultBox.classList.add('hidden');
    if (receiptBox) receiptBox.classList.add('hidden');
    modal.classList.remove('hidden');

    if (typeof Html5Qrcode === 'undefined') {
        alert('No se cargó la librería de escaneo QR. Verifica tu conexión a internet.');
        return;
    }

    html5QrScanner = new Html5Qrcode('qr-reader');

    try {
        await html5QrScanner.start(
            { facingMode: 'environment' },
            { fps: 12, qrbox: { width: 230, height: 230 } },
            async (decodedText) => {
                if (isProcessingQr) return;
                isProcessingQr = true;

                await stopQrScanner();
                showQrPaymentScreen(decodedText);
                isProcessingQr = false;
            },
            () => {}
        );
    } catch (_) {
        alert('No se pudo acceder a la cámara. Asegúrate de abrir la app en HTTPS (GitHub Pages) y conceder permiso.');
    }
}

// Cierra por completo el modal QR y apaga la cámara
async function closeQrModal() {
    await stopQrScanner();
    const modal = document.getElementById('qr-modal');
    if (modal) modal.classList.add('hidden');
}

// Conectar eventos de botones
document.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('open-qr-btn');
    const closeBtn = document.getElementById('close-qr-btn');
    const rescanBtn = document.getElementById('qr-rescan-btn');
    const payBtn = document.getElementById('qr-pay-btn');
    const doneBtn = document.getElementById('qr-done-btn');

    if (openBtn) openBtn.addEventListener('click', startQrScanner);
    if (closeBtn) closeBtn.addEventListener('click', closeQrModal);
    if (rescanBtn) rescanBtn.addEventListener('click', startQrScanner);
    if (doneBtn) doneBtn.addEventListener('click', closeQrModal);

    if (payBtn) {
        payBtn.addEventListener('click', () => {
            const amountInput = document.getElementById('qr-input-amount');
            const rawAmount = amountInput ? amountInput.value.trim() : '';
            const amount = parseFloat(rawAmount);

            if (!amount || amount <= 0) {
                alert('Por favor ingresa un valor válido mayor a $0 para simular la transferencia.');
                if (amountInput) amountInput.focus();
                return;
            }

            if (!currentQrData) return;

            const nameInput = document.getElementById('qr-input-name');
            const nombreFinal = (nameInput && nameInput.value.trim())
                ? nameInput.value.trim()
                : currentQrData.name;

            // Generar fecha, hora y referencia del comprobante
            const ahora = new Date();
            const fechaTexto = ahora.toLocaleDateString('es-CO', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            });
            const horaTexto = ahora.toLocaleTimeString('es-CO', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
            const fechaCompleta = `${fechaTexto} · ${horaTexto}`;
            const referencia = generarRefComprobante();

            // Objeto del movimiento que se guardará en el historial
            const nuevoMovimiento = {
                id: referencia,
                tipo: 'egreso',
                concepto: `Transferencia QR a ${nombreFinal}`,
                destinatario: nombreFinal,
                llave: currentQrData.key,
                amount: amount,
                valor: -amount,
                fecha: fechaCompleta,
                estado: 'Simulada'
            };

            // Guardar en movimientos
            guardarMovimientoQR(nuevoMovimiento);

            // Llenar y mostrar el comprobante de pago
            const refEl = document.getElementById('qr-receipt-ref');
            const dateEl = document.getElementById('qr-receipt-date');
            const nameEl = document.getElementById('qr-receipt-name');
            const keyEl = document.getElementById('qr-receipt-key');
            const amountEl = document.getElementById('qr-receipt-amount');

            if (refEl) refEl.textContent = referencia;
            if (dateEl) dateEl.textContent = fechaCompleta;
            if (nameEl) nameEl.textContent = nombreFinal;
            if (keyEl) keyEl.textContent = currentQrData.key;
            if (amountEl) amountEl.textContent = formatCOP(amount);

            document.getElementById('qr-result-box').classList.add('hidden');
            document.getElementById('qr-receipt-box').classList.remove('hidden');
            document.getElementById('qr-header-title').textContent = 'Comprobante de pago';
        });
    }
});