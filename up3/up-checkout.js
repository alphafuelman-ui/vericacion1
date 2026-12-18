/* ===================================================================
   TTKPay México — Modal Universal de Checkout SPEI para Páginas UP y Back
   Integración Oficial XPAG Global (México)
   - Todas las órdenes y consultas pasan por /api/spei y /api/spei-status
   - Soporte automático a CLABE Interbancaria de 18 dígitos + QR CoDi/SPEI
   - Preservación íntegra de UTMs y parámetros de tracking
   =================================================================== */
(function() {
  'use strict';

  // Inyectar estilos modernos del Modal SPEI
  if (!document.getElementById('ttk-checkout-styles')) {
    var styles = document.createElement('style');
    styles.id = 'ttk-checkout-styles';
    styles.textContent = `
      .ttk-modal-overlay {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(0,0,0,0.72);
        display: flex; align-items: flex-end; justify-content: center;
        z-index: 999999;
        opacity: 0; pointer-events: none;
        transition: opacity 0.25s ease;
        -webkit-overflow-scrolling: touch;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, 'Inter', sans-serif;
      }
      .ttk-modal-overlay.active { opacity: 1; pointer-events: all; }
      .ttk-modal {
        background: #ffffff;
        border-radius: 24px 24px 0 0;
        padding: 20px 18px 28px;
        width: 100%; max-width: 480px;
        position: relative; text-align: center;
        transform: translateY(100%);
        transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
        overflow-y: auto; max-height: 92vh;
        -webkit-overflow-scrolling: touch;
        box-shadow: 0 -10px 40px rgba(0,0,0,0.25);
      }
      .ttk-modal-overlay.active .ttk-modal { transform: translateY(0); }
      body.ttk-modal-open { overflow: hidden !important; }
      
      .ttk-modal-handle {
        width: 44px; height: 4px; background: #e2e8f0; border-radius: 4px; margin: 0 auto 12px;
      }
      .ttk-modal-close {
        position: absolute; top: 16px; right: 16px;
        width: 32px; height: 32px; background: #f1f5f9; border: none; border-radius: 50%;
        cursor: pointer; display: flex; align-items: center; justify-content: center;
        font-size: 16px; color: #64748b; line-height: 1; transition: all 0.15s;
      }
      .ttk-modal-close:hover { background: #e2e8f0; color: #0f172a; }
      
      .ttk-flag-badge {
        display: inline-flex; align-items: center; gap: 5px;
        background: #f1f5f9; border: 1px solid #e2e8f0;
        padding: 4px 10px; border-radius: 99px;
        font-size: 11px; font-weight: 700; color: #334155; margin-bottom: 8px;
      }
      .ttk-modal-title { font-size: 18px; font-weight: 800; color: #0f172a; margin-bottom: 2px; }
      .ttk-modal-subtitle { font-size: 12.5px; color: #64748b; margin-bottom: 10px; }
      
      .ttk-amount-card {
        background: #f0fdf4; border: 1.5px solid #86efac;
        border-radius: 14px; padding: 12px 14px; margin-bottom: 12px;
        text-align: center;
      }
      .ttk-amount-lbl { font-size: 11px; text-transform: uppercase; font-weight: 700; color: #15803d; letter-spacing: 0.5px; }
      .ttk-amount-val { font-size: 28px; font-weight: 900; color: #166534; line-height: 1.1; margin-top: 2px; }
      .ttk-amount-sub { font-size: 11.5px; color: #15803d; margin-top: 3px; font-weight: 600; }
      
      .ttk-timer-wrap {
        display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 8px;
      }
      .ttk-timer-label { font-size: 12px; color: #64748b; font-weight: 500; }
      .ttk-timer-count { font-size: 17px; font-weight: 800; color: #059669; font-variant-numeric: tabular-nums; }
      .ttk-timer-count.urgent { color: #dc2626; }
      
      .ttk-timer-bar-wrap {
        width: 100%; height: 4px; background: #f1f5f9; border-radius: 4px; margin-bottom: 14px; overflow: hidden;
      }
      .ttk-timer-bar { height: 100%; background: #059669; border-radius: 4px; transition: width 1s linear, background 0.3s; }
      .ttk-timer-bar.urgent { background: #dc2626; }
      
      .ttk-data-row {
        display: flex; justify-content: space-between; align-items: center;
        padding: 9px 12px; background: #f8fafc; border: 1px solid #e2e8f0;
        border-radius: 10px; margin-bottom: 8px; font-size: 12.5px; text-align: left;
      }
      .ttk-data-lbl { color: #64748b; font-weight: 600; }
      .ttk-data-val { color: #0f172a; font-weight: 800; font-family: -apple-system, sans-serif; }
      
      .ttk-clabe-box {
        background: #f8fafc; border: 2px dashed #059669; border-radius: 14px;
        padding: 14px 12px; margin: 12px 0; text-align: center;
      }
      .ttk-clabe-title { font-size: 11px; font-weight: 800; color: #059669; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 6px; }
      .ttk-clabe-num {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 17px; font-weight: 800; color: #0f172a; letter-spacing: 1.5px;
        word-break: break-all; margin-bottom: 10px; user-select: all;
      }
      .ttk-copy-btn {
        width: 100%; padding: 13px; background: #059669; color: white;
        border: none; border-radius: 10px; font-size: 14px; font-weight: 800;
        cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
        transition: background 0.2s, transform 0.1s;
      }
      .ttk-copy-btn:active { transform: scale(0.98); }
      .ttk-copy-btn.copied { background: #166534; }
      
      .ttk-subcopy-btn {
        background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px;
        color: #0f172a; font-size: 11px; font-weight: 700; padding: 3px 8px;
        cursor: pointer; display: inline-flex; align-items: center; gap: 4px;
        margin-left: 6px; transition: all 0.15s;
      }
      .ttk-subcopy-btn:hover { background: #e2e8f0; }
      .ttk-subcopy-btn.copied { background: #dcfce7; border-color: #86efac; color: #166534; }

      .ttk-btn-ja-paguei {
        width: 100%; padding: 14px; margin-top: 14px;
        background: linear-gradient(135deg, #2563eb, #1d4ed8);
        color: #ffffff; border: none; border-radius: 12px;
        font-size: 14px; font-weight: 800; cursor: pointer;
        display: flex; align-items: center; justify-content: center; gap: 8px;
        box-shadow: 0 4px 14px rgba(37,99,235,0.3);
        transition: transform 0.15s, box-shadow 0.15s;
      }
      .ttk-btn-ja-paguei:active { transform: scale(0.98); }

      .ttk-verifying-box {
        display: none; background: #f0fdf4; border: 1.5px solid #86efac;
        border-radius: 14px; padding: 20px 14px; margin: 14px 0; text-align: center;
      }
      .ttk-spinner {
        width: 32px; height: 32px; border: 3px solid #bbf7d0; border-top-color: #16a34a;
        border-radius: 50%; margin: 0 auto 12px; animation: ttkSpin 0.8s linear infinite;
      }
      @keyframes ttkSpin { to { transform: rotate(360deg); } }

      .ttk-steps-box {
        background: #f8fafc; border-radius: 12px; padding: 12px 14px;
        margin-top: 10px; text-align: left;
      }
      .ttk-step-item {
        display: flex; align-items: flex-start; gap: 10px; margin-bottom: 8px;
        font-size: 12px; color: #475569; line-height: 1.4;
      }
      .ttk-step-item:last-child { margin-bottom: 0; }
      .ttk-step-num {
        width: 18px; height: 18px; border-radius: 50%; background: #e2e8f0;
        font-size: 10px; font-weight: 800; color: #0f172a;
        display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px;
      }
      
      .ttk-success-box {
        padding: 30px 10px; text-align: center; display: none;
      }
      .ttk-success-icon {
        width: 68px; height: 68px; border-radius: 50%;
        background: #dcfce7; border: 3px solid #16a34a;
        display: flex; align-items: center; justify-content: center;
        margin: 0 auto 16px; color: #16a34a;
      }
      
      #ttk-toast {
        position: fixed; top: 20px; left: 50%;
        transform: translateX(-50%) translateY(-120px);
        background: #0f172a; color: white; padding: 12px 20px;
        border-radius: 12px; font-size: 13.5px; font-weight: 700;
        z-index: 1000000; transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 30px rgba(0,0,0,0.3);
        width: calc(100% - 32px); max-width: 400px;
      }
      #ttk-toast.show { transform: translateX(-50%) translateY(0); }
    `;
    document.head.appendChild(styles);
  }

  // Crear DOM Toast
  if (!document.getElementById('ttk-toast')) {
    var toast = document.createElement('div');
    toast.id = 'ttk-toast';
    toast.innerHTML = '<span id="ttkToastMsg"></span>';
    document.body.appendChild(toast);
  }

  function showToast(msg) {
    var t = document.getElementById('ttk-toast');
    var m = document.getElementById('ttkToastMsg');
    if (!t || !m) return;
    m.textContent = msg;
    t.classList.add('show');
    clearTimeout(window.__ttkToastTimer);
    window.__ttkToastTimer = setTimeout(function() { t.classList.remove('show'); }, 3000);
  }

  // Estructura del Modal SPEI
  function createModalDOM() {
    if (document.getElementById('ttkCheckoutModal')) return;

    var overlay = document.createElement('div');
    overlay.className = 'ttk-modal-overlay';
    overlay.id = 'ttkCheckoutModal';
    overlay.innerHTML = `
      <div class="ttk-modal">
        <div class="ttk-modal-handle"></div>
        <button class="ttk-modal-close" id="ttkModalClose" type="button" aria-label="Cerrar">&times;</button>
        
        <div id="ttkModalContent">
          <div class="ttk-flag-badge">
            <span>🇲🇽</span>
            <span>TRANSFERENCIA SPEI BANXICO</span>
          </div>
          <h2 class="ttk-modal-title" id="ttkModalTitle">Confirmación de Recompensa</h2>
          <p class="ttk-modal-subtitle" id="ttkModalSub">Transfiere desde cualquier banco de México para liberar tus fondos</p>
          
          <div class="ttk-amount-card">
            <div class="ttk-amount-lbl">Monto exacto a transferir</div>
            <div class="ttk-amount-val" id="ttkModalAmount">$ 49.00 MXN</div>
            <div class="ttk-amount-sub">✓ Liberación automática e inmediata</div>
          </div>
          
          <div class="ttk-timer-wrap">
            <span class="ttk-timer-label">Tiempo para completar:</span>
            <span class="ttk-timer-count" id="ttkTimerCount">15:00</span>
          </div>
          <div class="ttk-timer-bar-wrap">
            <div class="ttk-timer-bar" id="ttkTimerBar" style="width: 100%;"></div>
          </div>

          <div class="ttk-data-row">
            <span class="ttk-data-lbl">Banco Destino:</span>
            <span class="ttk-data-val" id="ttkBankName">STP (Sistema de Transferencias)</span>
          </div>
          <div class="ttk-data-row">
            <span class="ttk-data-lbl">Beneficiario:</span>
            <span class="ttk-data-val">
              <span id="ttkBeneficiary">TikTok Rewards México</span>
              <button class="ttk-subcopy-btn" id="ttkCopyBeneficiary" type="button">Copiar</button>
            </span>
          </div>
          <div class="ttk-data-row">
            <span class="ttk-data-lbl">Concepto:</span>
            <span class="ttk-data-val">
              <span>Verificación</span>
              <button class="ttk-subcopy-btn" id="ttkCopyConcepto" type="button">Copiar</button>
            </span>
          </div>

          <div class="ttk-clabe-box">
            <div class="ttk-clabe-title">CLABE Interbancaria SPEI (18 dígitos)</div>
            <div class="ttk-clabe-num" id="ttkClabeNum">Generando CLABE...</div>
            <button class="ttk-copy-btn" id="ttkCopyBtn" type="button">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              <span>Copiar CLABE Interbancaria</span>
            </button>
          </div>

          <button class="ttk-btn-ja-paguei" id="ttkBtnJaPaguei" type="button">
            🔄 YA REALICÉ MI TRANSFERENCIA · VERIFICAR PAGO
          </button>

          <div class="ttk-steps-box">
            <div class="ttk-step-item">
              <div class="ttk-step-num">1</div>
              <div>Abre tu app bancaria (<strong>BBVA, Nu, Banamex, Banorte, Santander, Hey Banco</strong>, etc.).</div>
            </div>
            <div class="ttk-step-item">
              <div class="ttk-step-num">2</div>
              <div>Selecciona <strong>Transferir</strong> e ingresa la <strong>CLABE de 18 dígitos</strong> arriba.</div>
            </div>
            <div class="ttk-step-item">
              <div class="ttk-step-num">3</div>
              <div>Envía el <strong>monto exacto</strong> mostrado. El sistema detecta y libera tu pago al instante.</div>
            </div>
          </div>
        </div>

        <div class="ttk-verifying-box" id="ttkVerifyingBox">
          <div class="ttk-spinner"></div>
          <div style="font-size:15px;font-weight:900;color:#166534;margin-bottom:6px;">Verificando acreditación en Banco de México...</div>
          <div style="font-size:12.5px;color:#15803d;line-height:1.4;margin-bottom:12px;">Tu banco está enviando la confirmación de la transferencia interbancaria SPEI. No cierres esta ventana.</div>
          <button type="button" id="ttkBtnVolverClabe" style="background:transparent;border:none;color:#15803d;text-decoration:underline;font-size:11.5px;cursor:pointer;font-weight:700;">Ver CLABE de nuevo</button>
        </div>

        <div class="ttk-success-box" id="ttkSuccessBox">
          <div class="ttk-success-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <h2 style="font-size:21px;font-weight:900;color:#166534;margin-bottom:6px;">¡Transferencia SPEI Confirmada!</h2>
          <p style="font-size:13.5px;color:#475569;margin-bottom:8px;">Pago acreditado con éxito en Banco de México.</p>
          <p style="font-size:12px;color:#94a3b8;">Redirigiendo a la siguiente etapa...</p>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Eventos
    document.getElementById('ttkModalClose').addEventListener('click', closeModal);
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay && !window.__ttkPollingInterval) closeModal();
    });

    document.getElementById('ttkCopyBtn').addEventListener('click', copiarClabe);

    var btnCopyBen = document.getElementById('ttkCopyBeneficiary');
    if (btnCopyBen) {
      btnCopyBen.addEventListener('click', function() {
        var benText = (document.getElementById('ttkBeneficiary') && document.getElementById('ttkBeneficiary').textContent) || 'TikTok Rewards México';
        copiarTextoGenerico(benText, 'ttkCopyBeneficiary', '✓ Beneficiario copiado');
      });
    }

    var btnCopyConc = document.getElementById('ttkCopyConcepto');
    if (btnCopyConc) {
      btnCopyConc.addEventListener('click', function() {
        copiarTextoGenerico('Verificación', 'ttkCopyConcepto', '✓ Concepto copiado');
      });
    }

    var btnJaPaguei = document.getElementById('ttkBtnJaPaguei');
    if (btnJaPaguei) {
      btnJaPaguei.addEventListener('click', function() {
        document.getElementById('ttkModalContent').style.display = 'none';
        document.getElementById('ttkVerifyingBox').style.display = 'block';
        if (window.__currentPollingTx) {
          checkImmediateFocus();
          startPolling(window.__currentPollingTx, window.__currentPollingValor, window.__currentPollingNextUrl, window.__currentPollingCustData, 1500);
        }
      });
    }

    var btnVolver = document.getElementById('ttkBtnVolverClabe');
    if (btnVolver) {
      btnVolver.addEventListener('click', function() {
        document.getElementById('ttkVerifyingBox').style.display = 'none';
        document.getElementById('ttkModalContent').style.display = 'block';
      });
    }
  }

  function copyFallback(texto, onSuccess) {
    try {
      var inp = document.createElement('textarea');
      inp.value = texto;
      inp.setAttribute('readonly', '');
      inp.style.position = 'fixed';
      inp.style.opacity = '0';
      document.body.appendChild(inp);
      inp.select();
      inp.setSelectionRange(0, 99999);
      document.execCommand('copy');
      document.body.removeChild(inp);
      onSuccess();
    } catch (e) {}
  }

  function copiarTextoGenerico(texto, btnId, msgSucesso) {
    if (!texto) return;
    var done = function() {
      var btn = document.getElementById(btnId);
      if (btn) {
        btn.classList.add('copied');
        btn.textContent = '¡Copiado!';
        setTimeout(function() {
          btn.classList.remove('copied');
          btn.textContent = 'Copiar';
        }, 2000);
      }
      showToast(msgSucesso || '✓ Copiado al portapapeles');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(done).catch(function() { copyFallback(texto, done); });
    } else {
      copyFallback(texto, done);
    }
  }

  function closeModal() {
    var overlay = document.getElementById('ttkCheckoutModal');
    if (!overlay) return;
    if (window.__ttkPollingInterval) {
      if (!confirm('¿Seguro que deseas salir? Tu orden SPEI está pendiente de confirmación bancaria.')) return;
      clearInterval(window.__ttkPollingInterval);
      window.__ttkPollingInterval = null;
    }
    overlay.classList.remove('active');
    document.body.classList.remove('ttk-modal-open');
    if (window.__ttkTimerInterval) {
      clearInterval(window.__ttkTimerInterval);
      window.__ttkTimerInterval = null;
    }
  }

  function copiarClabe() {
    var clabe = window.__currentSpeiClabe || (document.getElementById('ttkClabeNum') && document.getElementById('ttkClabeNum').textContent);
    if (!clabe || clabe.includes('...')) return;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clabe).then(onCopied).catch(function() { copyFallback(clabe, onCopied); });
    } else {
      copyFallback(clabe, onCopied);
    }
  }

  function onCopied() {
    var btn = document.getElementById('ttkCopyBtn');
    if (!btn) return;
    btn.classList.add('copied');
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> <span>¡CLABE Copiada! Pégala en tu Banco</span>';
    showToast('✓ CLABE copiada al portapapeles');
    setTimeout(function() {
      btn.classList.remove('copied');
      btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> <span>Copiar CLABE Interbancaria</span>';
    }, 3000);
  }

  function startTimer(durationSecs) {
    if (window.__ttkTimerInterval) clearInterval(window.__ttkTimerInterval);
    var remaining = durationSecs;
    var elCount = document.getElementById('ttkTimerCount');
    var elBar = document.getElementById('ttkTimerBar');

    function tick() {
      if (remaining <= 0) {
        clearInterval(window.__ttkTimerInterval);
        if (elCount) { elCount.textContent = '00:00'; elCount.classList.add('urgent'); }
        if (elBar) { elBar.style.width = '0%'; elBar.classList.add('urgent'); }
        return;
      }
      remaining--;
      var m = String(Math.floor(remaining / 60)).padStart(2, '0');
      var s = String(remaining % 60).padStart(2, '0');
      if (elCount) {
        elCount.textContent = m + ':' + s;
        if (remaining <= 120) elCount.classList.add('urgent');
      }
      if (elBar) {
        var pct = (remaining / durationSecs) * 100;
        elBar.style.width = pct + '%';
        if (remaining <= 120) elBar.classList.add('urgent');
      }
    }
    tick();
    window.__ttkTimerInterval = setInterval(tick, 1000);
  }

  function startPolling(txId, valor, nextUrl, custData, intervalMs) {
    if (window.__ttkPollingInterval) clearInterval(window.__ttkPollingInterval);
    window.__currentPollingTx = txId;
    window.__currentPollingValor = valor;
    window.__currentPollingNextUrl = nextUrl;
    window.__currentPollingCustData = custData;

    var leadData = {};
    try {
      var raw = localStorage.getItem('lead_data') || localStorage.getItem('ttk_customer') || sessionStorage.getItem('lead_data') || '{}';
      leadData = JSON.parse(raw);
    } catch(e) {}

    var cName = (custData && (custData.name || custData.nome)) || leadData.nome || leadData.name || '';
    var cEmail = (custData && custData.email) || leadData.email || '';
    var cPhone = (custData && custData.phone) || leadData.phone || '';

    var interval = intervalMs || 2500;

    var checkPayment = function() {
      fetch('/api/spei-status?id=' + encodeURIComponent(txId))
        .then(function(r) { return r.json(); })
        .then(function(res) {
          if (res && res.paid) {
            clearInterval(window.__ttkPollingInterval);
            window.__ttkPollingInterval = null;
            try { if (window.__currentActiveOfferKey) sessionStorage.removeItem(window.__currentActiveOfferKey); } catch(e) {}

            // No disparar TikTok Sale en Upsells para no descalibrar el pixel del Front
            document.getElementById('ttkModalContent').style.display = 'none';
            if (document.getElementById('ttkVerifyingBox')) document.getElementById('ttkVerifyingBox').style.display = 'none';
            document.getElementById('ttkSuccessBox').style.display = 'block';

            setTimeout(function() {
              var dest = new URL(nextUrl, window.location.href);
              new URLSearchParams(window.location.search).forEach(function(v, k) {
                dest.searchParams.set(k, v);
              });
              if (cName) dest.searchParams.set('name', cName);
              if (cEmail) dest.searchParams.set('email', cEmail);
              if (cPhone) dest.searchParams.set('phone', cPhone);
              window.location.href = dest.toString();
            }, 1200);
          }
        })
        .catch(function() {});
    };

    window.__ttkPollingInterval = setInterval(checkPayment, interval);
  }

  // Comprobación instantánea al volver de la banca móvil
  function checkImmediateFocus() {
    if (window.__currentPollingTx && window.__ttkPollingInterval) {
      fetch('/api/spei-status?id=' + encodeURIComponent(window.__currentPollingTx))
        .then(function(r) { return r.json(); })
        .then(function(res) {
          if (res && res.paid) {
            startPolling(window.__currentPollingTx, window.__currentPollingValor, window.__currentPollingNextUrl, window.__currentPollingCustData, 1000);
          }
        }).catch(function() {});
    }
  }

  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible') checkImmediateFocus();
  });
  window.addEventListener('focus', checkImmediateFocus);

  // Función Principal universal
  function abrirCheckout(opts) {
    opts = opts || {};
    createModalDOM();

    var valor = parseFloat(opts.valor || opts.amount || 49.00);
    var titulo = opts.titulo || opts.title || 'Tarifa de Confirmación';
    var nextUrl = opts.proximoUrl || opts.nextUrl || '../up2/index.html';

    var leadData = {};
    try {
      var raw = localStorage.getItem('lead_data') || localStorage.getItem('ttk_customer') || sessionStorage.getItem('lead_data') || '{}';
      leadData = JSON.parse(raw);
    } catch (e) {}

    var params = new URLSearchParams(window.location.search);
    var nombre = opts.nome || opts.name || leadData.nome || leadData.name || localStorage.getItem('ttk_name') || params.get('name') || 'Cliente Verificado TikTok';
    var email = opts.email || leadData.email || params.get('email') || ('cliente' + Date.now() + '@gmail.com');
    var phone = opts.phone || leadData.phone || localStorage.getItem('ttk_phone') || params.get('phone') || '';
    var savedBank = leadData.bank || localStorage.getItem('ttk_bank') || sessionStorage.getItem('bank_destino') || '';
    var savedKey = leadData.key || localStorage.getItem('ttk_key') || sessionStorage.getItem('spei_cuenta') || '';

    var custObj = { name: nombre, email: email, phone: phone };

    document.getElementById('ttkModalTitle').textContent = titulo;
    var subEl = document.getElementById('ttkModalSub');
    if (subEl) {
      var bMap = { bbva:'BBVA México', nu:'Nu México', banamex:'Citibanamex', santander:'Santander México', banorte:'Banorte', azteca:'Banco Azteca', heybanco:'Hey Banco', mercadopago:'Mercado Pago', hsbc:'HSBC México', scotiabank:'Scotiabank', otro:'Banco SPEI' };
      var bankPretty = bMap[String(savedBank).toLowerCase()] || savedBank;
      if (nombre && nombre !== 'Cliente Verificado TikTok' && bankPretty) {
        var maskK = savedKey ? (' (•••• ' + savedKey.slice(-4) + ')') : '';
        subEl.innerHTML = 'Hola <strong>' + nombre.split(' ')[0] + '</strong> · Cuenta destino: <strong>' + bankPretty + maskK + '</strong>';
      } else {
        subEl.textContent = 'Transfiere desde cualquier banco de México para liberar tus fondos';
      }
    }
    document.getElementById('ttkModalAmount').textContent = '$ ' + valor.toFixed(2) + ' MXN';
    document.getElementById('ttkClabeNum').textContent = 'Generando CLABE...';
    document.getElementById('ttkModalContent').style.display = 'block';
    if (document.getElementById('ttkVerifyingBox')) document.getElementById('ttkVerifyingBox').style.display = 'none';
    document.getElementById('ttkSuccessBox').style.display = 'none';

    var overlay = document.getElementById('ttkCheckoutModal');
    overlay.classList.add('active');
    document.body.classList.add('ttk-modal-open');

    startTimer(15 * 60);

    // Evitar generar múltiples órdenes duplicadas si ya existe una orden activa no expirada
    var offerKey = 'spei_active_' + Math.round(valor) + '_' + String(titulo).replace(/\W+/g, '_').toLowerCase();
    window.__currentActiveOfferKey = offerKey;

    try {
      var cachedRaw = sessionStorage.getItem(offerKey);
      if (cachedRaw) {
        var cached = JSON.parse(cachedRaw);
        if (cached && cached.clabe && cached.transaction_id && (Date.now() - (cached.created_at || 0) < 14 * 60 * 1000) && cached.amount === valor) {
          console.log('[SPEI Upsell] Reutilizando orden activa pendiente (evitando duplicado):', cached.transaction_id);
          window.__currentSpeiClabe = cached.clabe;
          document.getElementById('ttkClabeNum').textContent = cached.clabe;
          if (cached.bank_name) document.getElementById('ttkBankName').textContent = cached.bank_name;
          if (cached.beneficiary) document.getElementById('ttkBeneficiary').textContent = cached.beneficiary;
          startPolling(cached.transaction_id, valor, nextUrl, custObj);
          return;
        }
      }
    } catch(e) {}

    // Llamada al backend SPEI
    fetch('/api/spei', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: valor,
        name: nombre,
        email: email,
        phone: phone,
        offer: titulo,
        description: titulo,
        src: params.get('src') || params.get('utm_source') || '',
        utm_source: params.get('utm_source') || '',
        utm_medium: params.get('utm_medium') || '',
        utm_campaign: params.get('utm_campaign') || ''
      })
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data || !data.success || !data.clabe) {
        var errTxt = (data && data.error) || 'Error al generar la CLABE SPEI';
        document.getElementById('ttkClabeNum').textContent = 'Error: ' + errTxt;
        showToast('❌ ' + errTxt);
        return;
      }

      window.__currentSpeiClabe = data.clabe;
      document.getElementById('ttkClabeNum').textContent = data.clabe;
      if (data.bank_name) document.getElementById('ttkBankName').textContent = data.bank_name;
      if (data.beneficiary) document.getElementById('ttkBeneficiary').textContent = data.beneficiary;

      var tx = data.transaction_id || data.payment_code || data.transactionKey;

      try {
        sessionStorage.setItem(offerKey, JSON.stringify({
          clabe: data.clabe,
          transaction_id: tx,
          bank_name: data.bank_name,
          beneficiary: data.beneficiary,
          amount: valor,
          created_at: Date.now()
        }));
      } catch(e) {}

      startPolling(tx, valor, nextUrl, custObj);
    })
    .catch(function(err) {
      console.error('[SPEI Modal Error]:', err);
      document.getElementById('ttkClabeNum').textContent = 'Error de conexión. Reintenta.';
      showToast('❌ Error de conexión al generar SPEI');
    });
  }

  // Exportar con ambos nombres para 100% de retrocompatibilidad
  window.abrirCheckoutSpei = abrirCheckout;
  window.abrirCheckoutPix = abrirCheckout;
  window.closeSpeiModal = closeModal;
  window.closePixModal = closeModal;
})();
