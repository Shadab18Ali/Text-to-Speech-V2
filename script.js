'use strict';

const $ = (id) => document.getElementById(id);
const textInput = $('textInput');
const charCounter = $('charCounter');
const wordCount = $('wordCount');
const durationEstimate = $('durationEstimate');
const languageSelect = $('languageSelect');
const voiceSearch = $('voiceSearch');
const voiceSelect = $('voiceSelect');
const rateSlider = $('rateSlider');
const pitchSlider = $('pitchSlider');
const volSlider = $('volSlider');
const rateVal = $('rateVal');
const pitchVal = $('pitchVal');
const volVal = $('volVal');
const speakBtn = $('speakBtn');
const pauseBtn = $('pauseBtn');
const resumeBtn = $('resumeBtn');
const stopBtn = $('stopBtn');
const downloadBtn = $('downloadBtn');
const sampleBtn = $('sampleBtn');
const clearBtn = $('clearBtn');
const savePresetBtn = $('savePresetBtn');
const presetSelect = $('presetSelect');
const deletePresetBtn = $('deletePresetBtn');
const themeToggle = $('themeToggle');
const installBtn = $('installBtn');
const statusDot = $('statusDot');
const statusText = $('statusText');
const progressWrap = $('progressWrap');
const progressBar = $('progressBar');
const audioPlayerWrap = $('audioPlayerWrap');
const audioPlayer = $('audioPlayer');

let availableVoices = [];
let activeChunks = [];
let activeChunkIndex = 0;
let activeUtterance = null;
let isSpeaking = false;
let isPaused = false;
let resumeInterval = null;
let toastContainer = null;
let deferredInstallPrompt = null;

const SAMPLE_TEXT = 'Welcome to VoiceCraft, a cinematic text to speech studio that runs directly in your browser. Choose a language, pick a voice, adjust the delivery, and turn your words into polished narration.';
const PRESET_KEY = 'voicecraft.presets.v3';
const THEME_KEY = 'voicecraft.theme.v3';

window.addEventListener('DOMContentLoaded', () => {
  initToastContainer();
  initTheme();
  initSliders();
  initVoices();
  initButtons();
  initTextStats();
  initPresets();
  initPWA();
  initTilt();
  setStatus('ready', 'Ready - enter text and press Speak');
});

function initToastContainer() {
  toastContainer = document.createElement('div');
  toastContainer.className = 'toast-container';
  document.body.appendChild(toastContainer);
}

function showToast(message, type = 'info', duration = 3600) {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 220);
  }, duration);
}

function setStatus(state, message) {
  statusDot.className = `status-dot ${state}`;
  statusText.textContent = message;
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'dark';
  document.documentElement.dataset.theme = saved;
  themeToggle.textContent = saved === 'dark' ? '☾' : '☀';
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
    themeToggle.textContent = next === 'dark' ? '☾' : '☀';
  });
}

function initSliders() {
  const update = () => {
    rateVal.textContent = `${parseFloat(rateSlider.value).toFixed(1)}×`;
    pitchVal.textContent = parseFloat(pitchSlider.value).toFixed(1);
    volVal.textContent = `${Math.round(parseFloat(volSlider.value) * 100)}%`;
    updateTextStats();
  };
  [rateSlider, pitchSlider, volSlider].forEach((slider) => slider.addEventListener('input', update));
  update();
}

function initTextStats() {
  textInput.addEventListener('input', updateTextStats);
  updateTextStats();
}

function updateTextStats() {
  const text = textInput.value.trim();
  const len = textInput.value.length;
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const seconds = Math.max(0, Math.round((words / (150 * parseFloat(rateSlider.value))) * 60));
  charCounter.textContent = `${len} / 5000`;
  charCounter.className = 'char-counter';
  if (len > 4000) charCounter.classList.add('danger');
  else if (len > 3000) charCounter.classList.add('warn');
  wordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  durationEstimate.textContent = seconds < 60 ? `~${seconds} sec` : `~${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function initVoices() {
  const load = () => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length) {
      availableVoices = voices;
      populateVoiceDropdown();
    }
  };
  window.speechSynthesis.onvoiceschanged = load;
  load();
  let attempts = 0;
  const poll = setInterval(() => {
    if (availableVoices.length || attempts++ > 24) return clearInterval(poll);
    load();
  }, 250);
  languageSelect.addEventListener('change', populateVoiceDropdown);
  voiceSearch.addEventListener('input', populateVoiceDropdown);
}

function populateVoiceDropdown() {
  const langCode = languageSelect.value.toLowerCase();
  const langOnly = langCode.split('-')[0];
  const query = voiceSearch.value.trim().toLowerCase();
  let filtered = availableVoices.filter((voice) => {
    const vl = voice.lang.toLowerCase();
    const text = `${voice.name} ${voice.lang}`.toLowerCase();
    const langMatch = vl === langCode || vl.startsWith(`${langOnly}-`) || vl === langOnly;
    const queryMatch = !query || text.includes(query);
    return langMatch && queryMatch;
  });
  if (!filtered.length && query) {
    filtered = availableVoices.filter((voice) => `${voice.name} ${voice.lang}`.toLowerCase().includes(query));
  }
  if (!filtered.length) filtered = availableVoices;
  voiceSelect.innerHTML = '';
  if (!filtered.length) {
    voiceSelect.innerHTML = '<option value="">No voices found</option>';
    setStatus('warn', 'No voices found. Try Chrome or Edge.');
    return;
  }
  filtered.forEach((voice, i) => {
    const option = document.createElement('option');
    option.value = String(availableVoices.indexOf(voice));
    option.textContent = `${voice.name} (${voice.lang})${voice.default ? ' - default' : ''}`;
    option.selected = i === 0;
    voiceSelect.appendChild(option);
  });
  setStatus('ready', `${filtered.length} voice(s) available`);
}

function getSelectedVoice() {
  const index = parseInt(voiceSelect.value, 10);
  return Number.isNaN(index) ? null : availableVoices[index] || null;
}

function buildUtterance(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = getSelectedVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = languageSelect.value;
  }
  utterance.rate = parseFloat(rateSlider.value);
  utterance.pitch = parseFloat(pitchSlider.value);
  utterance.volume = parseFloat(volSlider.value);
  return utterance;
}

function initButtons() {
  speakBtn.addEventListener('click', startSpeaking);
  pauseBtn.addEventListener('click', pauseSpeaking);
  resumeBtn.addEventListener('click', resumeSpeaking);
  stopBtn.addEventListener('click', stopSpeaking);
  downloadBtn.addEventListener('click', onDownload);
  sampleBtn.addEventListener('click', () => { textInput.value = SAMPLE_TEXT; updateTextStats(); textInput.focus(); });
  clearBtn.addEventListener('click', () => { stopSpeaking(); textInput.value = ''; updateTextStats(); textInput.focus(); setStatus('ready', 'Text cleared'); });
  savePresetBtn.addEventListener('click', savePreset);
  presetSelect.addEventListener('change', loadPreset);
  deletePresetBtn.addEventListener('click', deletePreset);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      startSpeaking();
    }
  });
  [speakBtn, pauseBtn, resumeBtn, stopBtn, downloadBtn].forEach((btn) => {
    btn.addEventListener('click', (e) => addRipple(btn, e));
  });
}

function addRipple(btn, e) {
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - rect.left - size / 2}px;top:${e.clientY - rect.top - size / 2}px`;
  btn.appendChild(ripple);
  setTimeout(() => ripple.remove(), 620);
}

function splitIntoChunks(text, maxLength = 220) {
  const sentences = text.match(/[^.!?।。！？]+[.!?।。！？]?|\S+/g) || [];
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    const next = `${current} ${sentence}`.trim();
    if (next.length > maxLength && current) {
      chunks.push(current);
      current = sentence.trim();
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function startSpeaking() {
  const text = textInput.value.trim();
  if (!text) return showToast('Please enter some text first.', 'error');
  stopSpeaking(false);
  activeChunks = splitIntoChunks(text);
  activeChunkIndex = 0;
  isSpeaking = true;
  isPaused = false;
  progressWrap.hidden = false;
  progressBar.style.width = '0%';
  updatePlaybackButtons();
  setStatus('active', `Speaking chunk 1 of ${activeChunks.length}`);
  speakCurrentChunk();
  startResumePing();
}

function speakCurrentChunk() {
  if (!isSpeaking || activeChunkIndex >= activeChunks.length) return finishSpeaking();
  activeUtterance = buildUtterance(activeChunks[activeChunkIndex]);
  activeUtterance.onend = () => {
    activeChunkIndex += 1;
    updateProgress();
    if (isSpeaking && !isPaused) speakCurrentChunk();
  };
  activeUtterance.onerror = (event) => {
    if (event.error === 'interrupted' || event.error === 'canceled') return;
    setStatus('error', `Speech error: ${event.error}`);
    showToast(`Speech error: ${event.error}`, 'error');
    stopSpeaking(false);
  };
  setStatus('active', `Speaking chunk ${activeChunkIndex + 1} of ${activeChunks.length}`);
  window.speechSynthesis.speak(activeUtterance);
}

function updateProgress() {
  const percent = activeChunks.length ? Math.round((activeChunkIndex / activeChunks.length) * 100) : 0;
  progressBar.style.width = `${Math.min(percent, 100)}%`;
}

function pauseSpeaking() {
  if (!isSpeaking) return;
  window.speechSynthesis.pause();
  isPaused = true;
  setStatus('warn', 'Paused');
  updatePlaybackButtons();
}

function resumeSpeaking() {
  if (!isSpeaking) return;
  isPaused = false;
  window.speechSynthesis.resume();
  setStatus('active', `Speaking chunk ${activeChunkIndex + 1} of ${activeChunks.length}`);
  updatePlaybackButtons();
}

function stopSpeaking(showMessage = true) {
  window.speechSynthesis.cancel();
  isSpeaking = false;
  isPaused = false;
  activeUtterance = null;
  activeChunks = [];
  activeChunkIndex = 0;
  stopResumePing();
  updatePlaybackButtons();
  progressWrap.hidden = true;
  progressBar.style.width = '0%';
  if (showMessage) setStatus('ready', 'Stopped');
}

function finishSpeaking() {
  isSpeaking = false;
  isPaused = false;
  progressBar.style.width = '100%';
  stopResumePing();
  updatePlaybackButtons();
  setStatus('ready', 'Done speaking');
  setTimeout(() => {
    if (!isSpeaking) {
      progressWrap.hidden = true;
      progressBar.style.width = '0%';
    }
  }, 900);
}

function updatePlaybackButtons() {
  speakBtn.disabled = isSpeaking && !isPaused;
  pauseBtn.disabled = !isSpeaking || isPaused;
  resumeBtn.disabled = !isSpeaking || !isPaused;
  stopBtn.disabled = !isSpeaking;
  speakBtn.querySelector('.btn-label').textContent = isSpeaking ? 'Speaking...' : 'Speak';
}

function startResumePing() {
  stopResumePing();
  resumeInterval = setInterval(() => {
    if (isSpeaking && !isPaused && window.speechSynthesis.paused) window.speechSynthesis.resume();
  }, 10000);
}
function stopResumePing() { clearInterval(resumeInterval); resumeInterval = null; }

document.addEventListener('visibilitychange', () => {
  if (document.hidden && isSpeaking && !isPaused) setTimeout(() => window.speechSynthesis.resume(), 200);
});

async function onDownload() {
  const text = textInput.value.trim();
  if (!text) return showToast('Please enter text to download.', 'error');
  setLoading(downloadBtn, true);
  progressWrap.hidden = false;
  progressBar.style.width = '28%';
  setStatus('active', 'Preparing audio export...');
  try {
    const blob = await captureViaMediaRecorder(text);
    progressBar.style.width = '90%';
    if (blob && blob.size > 2000) {
      triggerDownload(blob, 'voicecraft-audio');
      showAudioPreview(blob);
      setStatus('ready', `Audio ready - ${(blob.size / 1024).toFixed(0)} KB`);
      showToast('Audio file created.', 'success');
    } else {
      throw new Error('Captured audio was empty.');
    }
  } catch (error) {
    if (text.length <= 200) {
      googleTTSDownload(text);
      setStatus('ready', 'Opened Google TTS MP3 fallback');
      showToast('Using MP3 fallback for short text.', 'info');
    } else {
      setStatus('warn', 'Direct export is limited by this browser');
      showToast('For long exports, split text into smaller chunks or use Chrome/Edge screen/system audio recording.', 'error', 6500);
    }
  } finally {
    window.speechSynthesis.cancel();
    setLoading(downloadBtn, false);
    progressBar.style.width = '100%';
    setTimeout(() => { progressWrap.hidden = true; progressBar.style.width = '0%'; }, 900);
  }
}

function captureViaMediaRecorder(text) {
  return new Promise((resolve, reject) => {
    const mimeType = getSupportedMimeType();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!mimeType || !AudioCtx) return reject(new Error('MediaRecorder or AudioContext unavailable'));
    const audioCtx = new AudioCtx({ sampleRate: 44100 });
    const destination = audioCtx.createMediaStreamDestination();
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.00001;
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start();
    const recorder = new MediaRecorder(destination.stream, { mimeType });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      oscillator.stop();
      audioCtx.close();
      resolve(new Blob(chunks, { type: mimeType }));
    };
    const utterance = buildUtterance(text.slice(0, 1200));
    let started = false;
    const timeout = setTimeout(() => {
      if (!started) {
        window.speechSynthesis.cancel();
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Speech did not start'));
      }
    }, 6000);
    utterance.onstart = () => { started = true; clearTimeout(timeout); recorder.start(100); };
    utterance.onend = () => setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), 500);
    utterance.onerror = (e) => { if (recorder.state !== 'inactive') recorder.stop(); reject(new Error(e.error)); };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

function getSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  return ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg','audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type)) || null;
}

function googleTTSDownload(text) {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text.slice(0, 200))}&tl=${encodeURIComponent(languageSelect.value)}&client=tw-ob`;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'voicecraft-audio.mp3';
  anchor.target = '_blank';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function triggerDownload(blob, basename) {
  const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'mp4' : 'webm';
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${basename}.${ext}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function showAudioPreview(blob) {
  audioPlayer.src = URL.createObjectURL(blob);
  audioPlayerWrap.hidden = false;
  audioPlayerWrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function setLoading(button, loading) {
  button.disabled = loading;
  if (loading) {
    button.dataset.oldHtml = button.innerHTML;
    button.innerHTML = '<span class="spinner"></span><span>Working...</span>';
  } else if (button.dataset.oldHtml) {
    button.innerHTML = button.dataset.oldHtml;
    delete button.dataset.oldHtml;
  }
}

function getPresets() {
  try { return JSON.parse(localStorage.getItem(PRESET_KEY)) || {}; } catch { return {}; }
}
function setPresets(presets) { localStorage.setItem(PRESET_KEY, JSON.stringify(presets)); }
function initPresets() { renderPresetOptions(); }
function savePreset() {
  const name = prompt('Preset name:', 'My Voice Preset');
  if (!name) return;
  const presets = getPresets();
  presets[name] = { language: languageSelect.value, voiceIndex: voiceSelect.value, rate: rateSlider.value, pitch: pitchSlider.value, volume: volSlider.value };
  setPresets(presets);
  renderPresetOptions(name);
  showToast('Preset saved.', 'success');
}
function renderPresetOptions(selected = '') {
  const presets = getPresets();
  presetSelect.innerHTML = '<option value="">Load preset...</option>';
  Object.keys(presets).sort().forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    option.selected = name === selected;
    presetSelect.appendChild(option);
  });
}
function loadPreset() {
  const name = presetSelect.value;
  if (!name) return;
  const preset = getPresets()[name];
  if (!preset) return;
  languageSelect.value = preset.language;
  rateSlider.value = preset.rate;
  pitchSlider.value = preset.pitch;
  volSlider.value = preset.volume;
  initSliders();
  populateVoiceDropdown();
  if ([...voiceSelect.options].some((option) => option.value === preset.voiceIndex)) voiceSelect.value = preset.voiceIndex;
  showToast(`Loaded preset: ${name}`, 'success');
}
function deletePreset() {
  const name = presetSelect.value;
  if (!name) return showToast('Choose a preset first.', 'info');
  const presets = getPresets();
  delete presets[name];
  setPresets(presets);
  renderPresetOptions();
  showToast('Preset deleted.', 'success');
}

function initPWA() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.hidden = false;
  });
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  });
}

function initTilt() {
  const card = document.querySelector('.tilt-card');
  if (!card || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(1200px) rotateX(${-y * 3}deg) rotateY(${x * 3}deg)`;
  });
  card.addEventListener('mouseleave', () => { card.style.transform = 'perspective(1200px) rotateX(0) rotateY(0)'; });
}
