document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('downloadForm');
  const urlInput = document.getElementById('urlInput');
  const pasteBtn = document.getElementById('pasteBtn');
  const fetchBtn = document.getElementById('fetchBtn');
  const btnText = document.getElementById('btnText');
  const alertBox = document.getElementById('alertBox');

  const resultCard = document.getElementById('resultCard');
  const videoThumb = document.getElementById('videoThumb');
  const videoTitle = document.getElementById('videoTitle');
  const videoAuthor = document.getElementById('videoAuthor').querySelector('span');
  const videoDuration = document.getElementById('videoDuration');
  const videoPlatform = document.getElementById('videoPlatform');

  const tabVideo = document.getElementById('tabVideo');
  const tabAudio = document.getElementById('tabAudio');
  const videoFormatsList = document.getElementById('videoFormatsList');
  const audioFormatsList = document.getElementById('audioFormatsList');

  const downloadModal = document.getElementById('downloadModal');
  const closeDownloadModalBtn = document.getElementById('closeDownloadModalBtn');
  const modalPreparingState = document.getElementById('modalPreparingState');
  const modalReadyState = document.getElementById('modalReadyState');
  const readyFileName = document.getElementById('readyFileName');
  const finalDownloadLink = document.getElementById('finalDownloadLink');
  const modalProgressBar = document.getElementById('modalProgressBar');
  const modalStatusMsg = document.getElementById('modalStatusMsg');
  const modalPercentText = document.getElementById('modalPercentText');
  const modalEtaText = document.getElementById('modalEtaText');
  const modalSpeedText = document.getElementById('modalSpeedText');
  const modalElapsedText = document.getElementById('modalElapsedText');
  const modalDeviceBadge = document.getElementById('modalDeviceBadge');
  const readyDeviceHint = document.getElementById('readyDeviceHint');

  function detectDevice() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }
  const currentDevice = detectDevice();

  let activePollInterval = null;
  let activeElapsedInterval = null;

  function stopDownloadPolling() {
    if (activePollInterval) { clearInterval(activePollInterval); activePollInterval = null; }
    if (activeElapsedInterval) { clearInterval(activeElapsedInterval); activeElapsedInterval = null; }
  }

  if (closeDownloadModalBtn && downloadModal) {
    closeDownloadModalBtn.addEventListener('click', () => {
      stopDownloadPolling();
      downloadModal.classList.add('hidden');
    });
  }

  const adGuideBtn = document.getElementById('adGuideBtn');
  const adGuideModal = document.getElementById('adGuideModal');
  const closeAdGuideBtn = document.getElementById('closeAdGuideBtn');
  const closeAdGuideBtn2 = document.getElementById('closeAdGuideBtn2');

  const clearBtn = document.getElementById('clearBtn');
  const newSearchBtn = document.getElementById('newSearchBtn');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const navTabs = document.querySelectorAll('.nav-tab');
  const appViews = document.querySelectorAll('.app-view');
  const platformPills = document.querySelectorAll('.platform-pill');

  let currentVideoData = null;

  // ================= NAVEGACIÓN DE VISTAS (DESCARGAR / HISTORIAL / GUÍA) =================
  function switchView(viewName) {
    appViews.forEach(v => v.classList.add('hidden'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove('hidden');

    navTabs.forEach(btn => {
      const isActive = btn.dataset.nav === viewName;
      const isDesktop = btn.closest('header') !== null;
      if (isDesktop) {
        btn.className = isActive
          ? 'nav-tab active px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white transition flex items-center gap-1.5'
          : 'nav-tab px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-400 hover:text-white transition flex items-center gap-1.5';
      } else {
        btn.className = isActive
          ? 'nav-tab active flex flex-col items-center justify-center gap-0.5 text-indigo-400 font-bold text-[11px]'
          : 'nav-tab flex flex-col items-center justify-center gap-0.5 text-slate-400 font-semibold text-[11px]';
      }
    });

    if (viewName === 'history') renderHistory();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  navTabs.forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.nav));
  });

  // ================= SELECTOR DE PLATAFORMA =================
  const platformPlaceholders = {
    all: 'Pega el enlace del video aquí...',
    youtube: 'Ej: https://www.youtube.com/watch?v=... o youtu.be/...',
    instagram: 'Ej: https://www.instagram.com/reel/... (públicos)',
    facebook: 'Ej: https://www.facebook.com/reel/... o fb.watch/...',
    x: 'Ej: https://x.com/usuario/status/... o twitter.com/...',
    tiktok: 'Ej: https://www.tiktok.com/@usuario/video/...',
  };

  platformPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const key = pill.dataset.platform || 'all';
      platformPills.forEach(p => {
        p.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-500');
        p.classList.add('bg-slate-900', 'text-slate-300', 'border-slate-800');
      });
      pill.classList.remove('bg-slate-900', 'text-slate-300', 'border-slate-800');
      pill.classList.add('bg-indigo-600', 'text-white', 'border-indigo-500');
      urlInput.placeholder = platformPlaceholders[key] || platformPlaceholders.all;
      urlInput.focus();
    });
  });

  // ================= BOTÓN LIMPIAR Y NUEVO ENLACE =================
  function updateClearBtn() {
    if (!clearBtn) return;
    if (urlInput.value.trim().length > 0) {
      clearBtn.classList.remove('hidden');
    } else {
      clearBtn.classList.add('hidden');
    }
  }
  urlInput.addEventListener('input', updateClearBtn);

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      urlInput.value = '';
      updateClearBtn();
      hideAlert();
      urlInput.focus();
    });
  }

  if (newSearchBtn) {
    newSearchBtn.addEventListener('click', () => {
      urlInput.value = '';
      updateClearBtn();
      hideAlert();
      resultCard.classList.add('hidden');
      urlInput.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ================= HISTORIAL LOCAL =================
  const HISTORY_KEY = 'omnidownloader_history_v1';
  function getHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { return []; }
  }
  function saveToHistory(data) {
    try {
      const list = getHistory().filter(item => item.url !== data.url);
      list.unshift({
        url: data.url,
        title: data.title,
        thumbnail: data.thumbnail || '',
        platform: data.platform || 'Web',
        duration: data.duration || '',
        ts: Date.now(),
      });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 12)));
    } catch (_) {}
  }
  function renderHistory() {
    if (!historyList) return;
    const list = getHistory();
    if (!list.length) {
      historyList.innerHTML = '<div class="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">Aún no has descargado ningún video en este dispositivo.</div>';
      return;
    }
    historyList.innerHTML = '';
    list.forEach(item => {
      const row = document.createElement('div');
      row.className = 'flex items-center gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-indigo-500/50 transition cursor-pointer';
      row.innerHTML = `
        <img src="${item.thumbnail || 'https://via.placeholder.com/160x90?text=Video'}" alt="" class="w-20 h-12 rounded-lg object-cover bg-slate-950 flex-shrink-0">
        <div class="min-w-0 flex-grow">
          <div class="text-xs sm:text-sm font-bold text-slate-100 truncate">${item.title}</div>
          <div class="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
            <span class="px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 font-semibold">${item.platform}</span>
            <span>${item.duration}</span>
          </div>
        </div>
        <span class="flex-shrink-0 text-xs font-bold text-indigo-400 px-2.5 py-1.5 bg-indigo-500/10 rounded-lg">Abrir</span>
      `;
      row.addEventListener('click', () => {
        switchView('home');
        urlInput.value = item.url;
        updateClearBtn();
        form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
      historyList.appendChild(row);
    });
  }
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', () => {
      localStorage.removeItem(HISTORY_KEY);
      renderHistory();
    });
  }

  // Botón pegar del portapapeles
  pasteBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text.trim();
        urlInput.focus();
      }
    } catch (err) {
      showAlert('No se pudo acceder al portapapeles. Pega el enlace manualmente.', 'error');
    }
  });

  // Alternar pestañas Video / Audio
  tabVideo.addEventListener('click', () => {
    tabVideo.classList.add('active', 'border-indigo-500', 'text-indigo-400');
    tabVideo.classList.remove('border-transparent', 'text-slate-400');
    tabAudio.classList.remove('active', 'border-indigo-500', 'text-indigo-400');
    tabAudio.classList.add('border-transparent', 'text-slate-400');

    videoFormatsList.classList.remove('hidden');
    audioFormatsList.classList.add('hidden');
  });

  tabAudio.addEventListener('click', () => {
    tabAudio.classList.add('active', 'border-indigo-500', 'text-indigo-400');
    tabAudio.classList.remove('border-transparent', 'text-slate-400');
    tabVideo.classList.remove('active', 'border-indigo-500', 'text-indigo-400');
    tabVideo.classList.add('border-transparent', 'text-slate-400');

    audioFormatsList.classList.remove('hidden');
    videoFormatsList.classList.add('hidden');
  });

  // Modales de guía de anuncios (si existen en el DOM)
  if (adGuideBtn && adGuideModal) {
    adGuideBtn.addEventListener('click', () => adGuideModal.classList.remove('hidden'));
  }
  if (closeAdGuideBtn && adGuideModal) {
    closeAdGuideBtn.addEventListener('click', () => adGuideModal.classList.add('hidden'));
  }
  if (closeAdGuideBtn2 && adGuideModal) {
    closeAdGuideBtn2.addEventListener('click', () => adGuideModal.classList.add('hidden'));
  }

  // Manejar envío del formulario (Buscar video)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let rawInput = urlInput.value.trim();
    if (!rawInput) return;

    // Extraer automáticamente la URL si el usuario pegó texto extra desde TikTok/YouTube móvil
    const urlMatch = rawInput.match(/https?:\/\/[^\s]+/i);
    const url = urlMatch ? urlMatch[0] : rawInput;
    urlInput.value = url;

    hideAlert();
    setLoading(true);
    resultCard.classList.add('hidden');

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        throw new Error('El servidor está despertando o ocupado. Espera 10 segundos y vuelve a pulsar "Obtener Enlaces".');
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Error al procesar el enlace.');
      }

      currentVideoData = data;
      saveToHistory(data);
      renderResult(data);
    } catch (err) {
      showAlert(err.message || 'Error de conexión con el servidor.', 'error');
    } finally {
      setLoading(false);
    }
  });

  function renderResult(data) {
    videoThumb.src = data.thumbnail || 'https://via.placeholder.com/640x360?text=Sin+Miniatura';
    videoTitle.textContent = data.title;
    videoAuthor.textContent = data.uploader;
    videoDuration.textContent = data.duration;
    videoPlatform.textContent = data.platform;

    // Render formatos de video
    videoFormatsList.innerHTML = '';
    if (data.video_formats && data.video_formats.length > 0) {
      data.video_formats.forEach(f => {
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between gap-2 p-2.5 sm:p-3 bg-slate-950/70 border border-slate-800 rounded-xl hover:border-indigo-500/50 transition-colors';
        item.innerHTML = `
          <div class="flex items-center gap-2 sm:gap-3 min-w-0">
            <span class="w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0 rounded-lg bg-indigo-600/10 text-indigo-400 flex items-center justify-center font-bold text-xs">
              <i class="fa-solid fa-play text-[9px] sm:text-[10px]"></i>
            </span>
            <div class="min-w-0">
              <div class="font-bold text-xs sm:text-sm text-slate-100 flex items-center gap-1.5 truncate">
                ${f.label}
                <span class="text-[9px] px-1 py-0.2 bg-slate-800 text-slate-400 rounded uppercase font-normal">${f.ext}</span>
              </div>
              <div class="text-[10px] sm:text-[11px] text-slate-400 truncate">Tamaño: <span class="font-medium text-slate-300">${f.size}</span></div>
            </div>
          </div>
          <button 
            onclick="triggerDownload('${encodeURIComponent(data.url)}', '${f.format_id}', false)"
            class="flex-shrink-0 px-3 sm:px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-md shadow-indigo-600/20 active:scale-95"
          >
            <i class="fa-solid fa-download"></i> <span>Descargar</span>
          </button>
        `;
        videoFormatsList.appendChild(item);
      });
    } else {
      videoFormatsList.innerHTML = '<p class="text-xs text-slate-500 p-2">No se encontraron formatos de video independientes.</p>';
    }

    // Render formatos de audio
    audioFormatsList.innerHTML = '';
    if (data.audio_formats && data.audio_formats.length > 0) {
      data.audio_formats.forEach(a => {
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between gap-2 p-2.5 sm:p-3 bg-slate-950/70 border border-slate-800 rounded-xl hover:border-rose-500/50 transition-colors';
        item.innerHTML = `
          <div class="flex items-center gap-2 sm:gap-3 min-w-0">
            <span class="w-7 h-7 sm:w-8 sm:h-8 flex-shrink-0 rounded-lg bg-rose-600/10 text-rose-400 flex items-center justify-center font-bold text-xs">
              <i class="fa-solid fa-music text-[9px] sm:text-[10px]"></i>
            </span>
            <div class="min-w-0">
              <div class="font-bold text-xs sm:text-sm text-slate-100 truncate">${a.label}</div>
              <div class="text-[10px] sm:text-[11px] text-slate-400 truncate">Calidad: <span class="font-medium text-slate-300">${a.quality}</span></div>
            </div>
          </div>
          <button 
            onclick="triggerDownload('${encodeURIComponent(data.url)}', '${a.format_id}', true)"
            class="flex-shrink-0 px-3 sm:px-4 py-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-md shadow-rose-600/20 active:scale-95"
          >
            <i class="fa-solid fa-download"></i> <span>Descargar MP3</span>
          </button>
        `;
        audioFormatsList.appendChild(item);
      });
    }

    resultCard.classList.remove('hidden');
    resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function formatEta(seconds) {
    if (seconds === null || seconds === undefined || isNaN(seconds)) {
      return 'Calculando tiempo...';
    }
    const s = Math.max(1, Math.round(seconds));
    if (s < 60) return `Faltan ~${s} seg`;
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `Faltan ~${mins}m ${rem}s`;
  }

  // Preparar archivo con progreso real (%, velocidad y tiempo estimado) + botón nativo para iOS Safari
  window.triggerDownload = async (encodedUrl, formatId, isAudio) => {
    const url = decodeURIComponent(encodedUrl);
    hideAlert();
    stopDownloadPolling();

    // Reiniciar UI del modal
    modalProgressBar.style.width = '3%';
    modalPercentText.textContent = '3%';
    modalStatusMsg.textContent = 'Iniciando descarga en el servidor...';
    modalEtaText.textContent = 'Calculando tiempo...';
    modalSpeedText.textContent = '';
    modalElapsedText.textContent = '0s transcurridos';

    // Mostrar insignia de dispositivo detectado
    if (modalDeviceBadge) {
      if (currentDevice === 'ios') {
        modalDeviceBadge.innerHTML = '<i class="fa-brands fa-apple text-slate-100"></i> Modo iPhone (iOS) · Compatible con Fotos';
      } else if (currentDevice === 'android') {
        modalDeviceBadge.innerHTML = '<i class="fa-brands fa-android text-emerald-400"></i> Modo Android · Descarga directa rápida';
      } else {
        modalDeviceBadge.innerHTML = '<i class="fa-solid fa-desktop text-indigo-400"></i> Modo PC · Máxima velocidad';
      }
    }

    modalPreparingState.classList.remove('hidden');
    modalReadyState.classList.add('hidden');
    downloadModal.classList.remove('hidden');

    const startTime = Date.now();
    activeElapsedInterval = setInterval(() => {
      const secs = Math.floor((Date.now() - startTime) / 1000);
      modalElapsedText.textContent = `${secs}s transcurridos`;
    }, 1000);

    try {
      const res = await fetch('/api/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, format_id: formatId, is_audio: isAudio, device: currentDevice })
      });

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !contentType.includes('application/json')) {
        let msg = 'El servidor está ocupado o reiniciándose. Intenta de nuevo en unos segundos.';
        if (contentType.includes('application/json')) {
          const errData = await res.json().catch(() => null);
          if (errData && errData.detail) msg = errData.detail;
        }
        stopDownloadPolling();
        downloadModal.classList.add('hidden');
        showAlert(msg, 'error');
        return;
      }

      const { job_id } = await res.json();

      // Consultar progreso real cada 700ms
      activePollInterval = setInterval(async () => {
        try {
          const stRes = await fetch(`/api/status/${job_id}`);
          if (!stRes.ok) return;
          const job = await stRes.json();

          const pct = Math.min(100, Math.max(3, job.percent || 3));
          modalProgressBar.style.width = `${pct}%`;
          modalPercentText.textContent = `${pct}%`;
          if (job.message) modalStatusMsg.textContent = job.message;
          modalEtaText.textContent = job.status === 'processing'
            ? 'Casi listo (~3 seg)...'
            : formatEta(job.eta);
          modalSpeedText.textContent = job.speed ? `Velocidad: ${job.speed}` : '';

          if (job.status === 'ready' && job.download_url) {
            stopDownloadPolling();
            readyFileName.textContent = job.filename || (isAudio ? 'audio.mp3' : 'video.mp4');
            finalDownloadLink.href = job.download_url;
            finalDownloadLink.setAttribute('download', readyFileName.textContent);

            modalPreparingState.classList.add('hidden');
            modalReadyState.classList.remove('hidden');

            // Adaptar botón e instrucciones según iPhone vs Android vs PC
            if (currentDevice === 'ios') {
              finalDownloadLink.innerHTML = '<i class="fa-brands fa-apple text-base"></i> Guardar en iPhone';
              if (readyDeviceHint) {
                readyDeviceHint.innerHTML = 'Pulsa <strong>Descargar</strong> en Safari → abre en <strong>Archivos</strong> → Compartir → <strong>Guardar video</strong>.';
              }
            } else if (currentDevice === 'android') {
              finalDownloadLink.innerHTML = '<i class="fa-brands fa-android text-base"></i> Descargar en Android';
              if (readyDeviceHint) {
                readyDeviceHint.innerHTML = 'Descarga iniciada automáticamente en tu carpeta <strong>Descargas / Galería</strong>.';
              }
              finalDownloadLink.click();
            } else {
              finalDownloadLink.innerHTML = '<i class="fa-solid fa-cloud-arrow-down text-base"></i> Guardar en tu PC';
              if (readyDeviceHint) {
                readyDeviceHint.innerHTML = 'Tu descarga comenzó automáticamente. Si no inició, pulsa el botón verde.';
              }
              finalDownloadLink.click();
            }
          } else if (job.status === 'error') {
            stopDownloadPolling();
            downloadModal.classList.add('hidden');
            showAlert(job.error || 'Error al procesar el archivo.', 'error');
          }
        } catch (_) {
          // Ignorar fallos momentáneos de red durante el polling
        }
      }, 700);
    } catch (err) {
      stopDownloadPolling();
      downloadModal.classList.add('hidden');
      showAlert('Error de conexión al preparar la descarga. Intenta de nuevo.', 'error');
    }
  };

  function setLoading(isLoading) {
    if (isLoading) {
      fetchBtn.disabled = true;
      btnText.textContent = 'Analizando...';
      fetchBtn.querySelector('i').className = 'fa-solid fa-circle-notch fa-spin text-sm';
    } else {
      fetchBtn.disabled = false;
      btnText.textContent = 'Obtener Enlaces';
      fetchBtn.querySelector('i').className = 'fa-solid fa-arrow-right text-sm';
    }
  }

  function showAlert(msg, type = 'error') {
    alertBox.textContent = msg;
    alertBox.className = type === 'error'
      ? 'mt-3 p-3 rounded-xl text-xs sm:text-sm font-medium border bg-rose-500/10 border-rose-500/30 text-rose-300'
      : 'mt-3 p-3 rounded-xl text-xs sm:text-sm font-medium border bg-emerald-500/10 border-emerald-500/30 text-emerald-300';
    alertBox.classList.remove('hidden');
  }

  function hideAlert() {
    alertBox.classList.add('hidden');
  }
});
