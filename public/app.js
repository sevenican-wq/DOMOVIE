(function () {
  'use strict';

  var SAVED_YT_KEY = 'tube12_saved_yt';
  var LATER_KEY = 'tube12_watch_later';
  var HISTORY_KEY = 'tube12_history';
  var SEARCH_HIST_KEY = 'tube12_search_history';
  var BROWSER_API_KEY = 'tube12_browser_api_key';

  var TOPIC_CHIPS = [
    { label: 'ทั้งหมด', catId: '' },
    { label: 'เพลง', catId: '10' },
    { label: 'เกม', catId: '20' },
    { label: 'บันเทิง', catId: '24' },
    { label: 'กีฬา', catId: '17' },
    { label: 'ข่าวสาร', catId: '25' },
    { label: 'เทคโนโลยี', catId: '28' },
    { label: 'ภาพยนตร์', catId: '1' }
  ];

  var AVATAR_COLORS = [
    '#c62828', '#ad1457', '#6a1b9a', '#283593',
    '#1565c0', '#00695c', '#2e7d32', '#ef6c00'
  ];

  var state = {
    staticMode: false,
    hasApiKey: false,
    apiKeyCount: 0,
    browserApiKeys: [],
    activeBrowserKeyIndex: 0,
    activeTab: 'ทั้งหมด',
    activeTopicCatId: '',
    topicCache: {},
    feedVideos: [],
    localVideos: [],
    searchResults: [],
    searchQuery: '',
    currentVideo: null,
    deferredPrompt: null,
    ytApiLoading: false,
    ytApiCallbacks: [],
    ytPlayer: null,
    htmlVideo: null,
    isPlaying: false,
    ytStarted: false,
    isExpanded: false,
    isTheater: false,
    playToken: 0,
    autoplayTimer: null,
    autoplaySeconds: 0,
    bufferFreezeTimer: null,
    timelineTimer: null,
    isScrubbing: false,
    lastDuration: 0,
    toastTimer: null
  };

  var el = {
    shell: document.getElementById('ytShell'),
    sidebarToggleBtn: document.getElementById('ytSidebarToggleBtn'),
    sidebarNav: document.getElementById('ytSidebarNav'),
    bottomNav: document.getElementById('ytBottomNav'),
    brandHome: document.getElementById('ytBrandHome'),
    searchForm: document.getElementById('ytSearchForm'),
    searchInput: document.getElementById('ytSearchInput'),
    searchClearBtn: document.getElementById('ytSearchClearBtn'),
    searchSubmitBtn: document.getElementById('ytSearchSubmitBtn'),
    searchDropdown: document.getElementById('ytSearchDropdown'),
    installAppBtn: document.getElementById('installAppBtn'),
    openApiModalBtn: document.getElementById('openApiModalBtn'),
    apiDot: document.getElementById('ytApiDot'),
    serverWarning: document.getElementById('ytServerWarning'),
    correctPortLink: document.getElementById('ytCorrectPortLink'),
    watchSection: document.getElementById('ytWatchSection'),
    playerStage: document.getElementById('ytPlayerStage'),
    playerBox: document.getElementById('ytPlayerBox'),
    centerTapLayer: document.getElementById('ytCenterTapLayer'),
    centerToggleBtn: document.getElementById('ytCenterToggleBtn'),
    exitExpandBtn: document.getElementById('ytExitExpandBtn'),
    timelineBuffer: document.getElementById('ytTimelineBuffer'),
    timelineFill: document.getElementById('ytTimelineFill'),
    timelineRange: document.getElementById('ytTimelineRange'),
    timeCurrent: document.getElementById('ytTimeCurrent'),
    timeDuration: document.getElementById('ytTimeDuration'),
    autoplayBanner: document.getElementById('ytAutoplayBanner'),
    autoplayMsg: document.getElementById('ytAutoplayMsg'),
    autoplayNowBtn: document.getElementById('ytAutoplayNowBtn'),
    autoplayCancelBtn: document.getElementById('ytAutoplayCancelBtn'),
    playPauseBtn: document.getElementById('ytPlayPauseBtn'),
    seekBackBtn: document.getElementById('ytSeekBackBtn'),
    seekFwdBtn: document.getElementById('ytSeekFwdBtn'),
    nextVideoBtn: document.getElementById('ytNextVideoBtn'),
    speedSelect: document.getElementById('ytSpeedSelect'),
    theaterBtn: document.getElementById('ytTheaterBtn'),
    pipBtn: document.getElementById('ytPipBtn'),
    fullscreenBtn: document.getElementById('ytFullscreenBtn'),
    watchTitle: document.getElementById('ytWatchTitle'),
    channelAvatar: document.getElementById('ytChannelAvatar'),
    channelName: document.getElementById('ytChannelName'),
    videoTypeLabel: document.getElementById('ytVideoTypeLabel'),
    saveLaterBtn: document.getElementById('ytSaveLaterBtn'),
    shareBtn: document.getElementById('ytShareBtn'),
    openOriginalLink: document.getElementById('ytOpenOriginalLink'),
    closeWatchBtn: document.getElementById('ytCloseWatchBtn'),
    descCard: document.getElementById('ytDescCard'),
    descStats: document.getElementById('ytDescStats'),
    descText: document.getElementById('ytDescText'),
    descToggleBtn: document.getElementById('ytDescToggleBtn'),
    iosNotice: document.getElementById('ytIosNotice'),
    autoplayCheck: document.getElementById('ytAutoplayCheck'),
    upNextList: document.getElementById('ytUpNextList'),
    topicChips: document.getElementById('ytTopicChips'),
    feedStatusText: document.getElementById('ytFeedStatusText'),
    clearHistoryBtn: document.getElementById('ytClearHistoryBtn'),
    videoGrid: document.getElementById('ytVideoGrid'),
    emptyState: document.getElementById('ytEmptyState'),
    toast: document.getElementById('ytToast'),
    apiModal: document.getElementById('ytApiModal'),
    closeApiModalBtn: document.getElementById('closeApiModalBtn'),
    cancelApiModalBtn: document.getElementById('cancelApiModalBtn'),
    apiForm: document.getElementById('ytApiForm'),
    apiKeyInput: document.getElementById('ytApiKeyInput'),
    apiCountBadge: document.getElementById('ytApiCountBadge'),
    apiFormError: document.getElementById('ytApiFormError'),
    saveApiKeyBtn: document.getElementById('saveApiKeyBtn'),
    installModal: document.getElementById('ytInstallModal'),
    closeInstallModalBtn: document.getElementById('closeInstallModalBtn'),
    okInstallModalBtn: document.getElementById('okInstallModalBtn')
  };

  function xhrJson(method, requestUrl, bodyObj, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, requestUrl, true);
    if (bodyObj !== null) {
      xhr.setRequestHeader('Content-Type', 'application/json; charset=utf-8');
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;
      var parsed = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch (e) {
        parsed = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        callback(null, parsed);
      } else {
        var msg = 'HTTP ' + xhr.status;
        if (parsed && parsed.error) {
          msg = (typeof parsed.error === 'string') ? parsed.error : (parsed.error.message || msg);
        }
        callback(new Error(msg), parsed);
      }
    };
    xhr.onerror = function () {
      callback(new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ'), null);
    };
    xhr.send(bodyObj !== null ? JSON.stringify(bodyObj) : null);
  }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function storageSet(key, val) {
    try { window.localStorage.setItem(key, val); } catch (e) {}
  }

  function readList(key) {
    var raw = storageGet(key);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeList(key, list) {
    storageSet(key, JSON.stringify(list));
  }

  function upsertVideoInList(key, video, maxLen) {
    var list = readList(key);
    var next = [video];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== video.id) next.push(list[i]);
      if (maxLen && next.length >= maxLen) break;
    }
    writeList(key, next);
  }

  function removeVideoFromList(key, videoId) {
    var list = readList(key);
    var next = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id !== videoId) next.push(list[i]);
    }
    writeList(key, next);
  }

  function isVideoInList(key, videoId) {
    var list = readList(key);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === videoId) return true;
    }
    return false;
  }

  function showToast(msg) {
    if (!el.toast) return;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    el.toast.textContent = msg;
    el.toast.style.display = 'block';
    state.toastTimer = setTimeout(function () {
      el.toast.style.display = 'none';
    }, 2400);
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function getAvatarColor(name) {
    var str = name || 'T';
    var sum = 0;
    for (var i = 0; i < str.length; i++) {
      sum += str.charCodeAt(i);
    }
    return AVATAR_COLORS[sum % AVATAR_COLORS.length];
  }

  function formatIsoDuration(iso) {
    if (!iso || typeof iso !== 'string') return '';
    if (iso === 'P0D') return 'LIVE';
    var m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    if (!m) return '';
    var h = parseInt(m[1] || '0', 10);
    var min = parseInt(m[2] || '0', 10);
    var sec = parseInt(m[3] || '0', 10);
    var ss = sec < 10 ? '0' + sec : '' + sec;
    if (h > 0) {
      var mm = min < 10 ? '0' + min : '' + min;
      return h + ':' + mm + ':' + ss;
    }
    return min + ':' + ss;
  }

  function formatViewCount(raw) {
    var n = parseInt(raw, 10);
    if (isNaN(n) || n <= 0) return '';
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M การดู';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K การดู';
    return n + ' การดู';
  }

  function formatTimeAgo(dateStr) {
    if (!dateStr) return '';
    var ts = Date.parse(dateStr);
    if (isNaN(ts)) return '';
    var diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 3600) return Math.max(1, Math.floor(diffSec / 60)) + ' นาทีที่แล้ว';
    if (diffSec < 86400) return Math.floor(diffSec / 3600) + ' ชั่วโมงที่แล้ว';
    var days = Math.floor(diffSec / 86400);
    if (days < 30) return days + ' วันที่แล้ว';
    var months = Math.floor(days / 30);
    if (months < 12) return months + ' เดือนที่แล้ว';
    return Math.floor(months / 12) + ' ปีที่แล้ว';
  }

  function extractYoutubeId(text) {
    var s = (text || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    var patterns = [
      /[?&]v=([a-zA-Z0-9_-]{11})/,
      /youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/
    ];
    for (var i = 0; i < patterns.length; i++) {
      var m = s.match(patterns[i]);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function getSavedYoutubeSeed() {
    var saved = readList(SAVED_YT_KEY);
    if (saved.length > 0) return saved;
    return [
      {
        id: 'aqz-KE-bpKQ',
        source: 'youtube',
        title: 'Big Buck Bunny 60fps 4K - Blender Open Movie',
        channelTitle: 'Blender Foundation',
        thumbnail: 'https://i.ytimg.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
        durationIso: 'PT10M35S'
      },
      {
        id: 'YE7VzlLtp-4',
        source: 'youtube',
        title: 'Big Buck Bunny (Classic)',
        channelTitle: 'Blender',
        thumbnail: 'https://i.ytimg.com/vi/YE7VzlLtp-4/hqdefault.jpg',
        durationIso: 'PT9M56S'
      }
    ];
  }

  function getAllFeedVideos() {
    var combined = [];
    var seen = {};
    var i;
    for (i = 0; i < state.feedVideos.length; i++) {
      if (!seen[state.feedVideos[i].id]) {
        seen[state.feedVideos[i].id] = true;
        combined.push(state.feedVideos[i]);
      }
    }
    var saved = getSavedYoutubeSeed();
    for (i = 0; i < saved.length; i++) {
      if (!seen[saved[i].id]) {
        seen[saved[i].id] = true;
        combined.push(saved[i]);
      }
    }
    for (i = 0; i < state.localVideos.length; i++) {
      if (!seen[state.localVideos[i].id]) {
        seen[state.localVideos[i].id] = true;
        combined.push(state.localVideos[i]);
      }
    }
    return combined;
  }

  function parseApiKeyList(input) {
    var rawList = [];
    if (Array.isArray(input)) {
      rawList = input;
    } else if (typeof input === 'string') {
      rawList = input.split(/[\r\n,;]+/);
    }
    var seen = {};
    var out = [];
    for (var i = 0; i < rawList.length; i++) {
      var k = String(rawList[i] || '').trim();
      if (k && !seen[k]) {
        seen[k] = true;
        out.push(k);
      }
    }
    return out;
  }

  function xhrYoutubeStaticWithFailover(buildUrlFn, callback) {
    var keys = state.browserApiKeys || [];
    if (!keys.length) {
      callback(new Error('ยังไม่ได้ตั้งค่า API Key'), null, '');
      return;
    }
    var startIdx = state.activeBrowserKeyIndex % keys.length;
    var attempt = 0;

    function tryNext() {
      if (attempt >= keys.length) {
        callback(new Error('API Key ทั้งหมดใช้งานไม่ได้ในขณะนี้'), null, '');
        return;
      }
      var idx = (startIdx + attempt) % keys.length;
      var currentKey = keys[idx];
      attempt += 1;

      xhrJson('GET', buildUrlFn(currentKey), null, function (err, data) {
        if (!err && data && !data.error) {
          state.activeBrowserKeyIndex = idx;
          callback(null, data, currentKey);
          return;
        }
        if (attempt < keys.length) {
          tryNext();
          return;
        }
        callback(err || new Error('YouTube API Error'), data, currentKey);
      });
    }

    tryNext();
  }

  function renderApiStatus() {
    if (el.apiDot) {
      el.apiDot.className = 'yt-status-dot' + (state.hasApiKey ? ' ready' : '');
    }
    if (el.apiCountBadge) {
      el.apiCountBadge.textContent = state.hasApiKey
        ? ('พร้อมใช้งาน ' + (state.apiKeyCount || 1) + ' คีย์')
        : 'ยังไม่ได้ตั้งค่า';
    }
  }

  function syncNavHighlight() {
    var containers = [el.sidebarNav, el.bottomNav];
    for (var c = 0; c < containers.length; c++) {
      var nav = containers[c];
      if (!nav) continue;
      var btns = nav.getElementsByTagName('button');
      for (var i = 0; i < btns.length; i++) {
        var target = btns[i].getAttribute('data-nav');
        var base = btns[i].className.replace(/\s*active/g, '');
        btns[i].className = base + (target === state.activeTab ? ' active' : '');
      }
    }
  }

  function renderTopicChips() {
    clearNode(el.topicChips);
    var showTopics = (state.activeTab === 'ทั้งหมด' || state.activeTab === 'กำลังมาแรง');
    if (!showTopics) {
      el.topicChips.style.display = 'none';
      return;
    }
    el.topicChips.style.display = 'flex';

    for (var i = 0; i < TOPIC_CHIPS.length; i++) {
      (function (chip) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'yt-chip' + (state.activeTopicCatId === chip.catId ? ' active' : '');
        btn.appendChild(document.createTextNode(chip.label));
        btn.onclick = function () {
          state.activeTopicCatId = chip.catId;
          state.searchQuery = '';
          el.searchInput.value = '';
          updateSearchClearBtn();
          renderTopicChips();
          if (state.hasApiKey) {
            loadYoutubeHomeFeed(chip.catId);
          } else {
            renderFeed();
          }
        };
        el.topicChips.appendChild(btn);
      })(TOPIC_CHIPS[i]);
    }
  }

  function renderSkeletonGrid() {
    clearNode(el.videoGrid);
    el.emptyState.style.display = 'none';
    for (var i = 0; i < 8; i++) {
      var col = document.createElement('div');
      col.className = 'yt-col';
      var skThumb = document.createElement('div');
      skThumb.className = 'yt-skel-thumb';
      var meta = document.createElement('div');
      meta.className = 'yt-card-meta';
      var av = document.createElement('div');
      av.className = 'yt-skel-avatar';
      var txt = document.createElement('div');
      txt.className = 'yt-card-text';
      var l1 = document.createElement('div');
      l1.className = 'yt-skel-line';
      l1.style.width = '90%';
      var l2 = document.createElement('div');
      l2.className = 'yt-skel-line';
      l2.style.width = '60%';
      txt.appendChild(l1);
      txt.appendChild(l2);
      meta.appendChild(av);
      meta.appendChild(txt);
      col.appendChild(skThumb);
      col.appendChild(meta);
      el.videoGrid.appendChild(col);
    }
  }

  function getVideosForActiveTab() {
    var list;
    if (state.activeTab === 'ผลการค้นหา') {
      list = state.searchResults;
    } else if (state.activeTab === 'กำลังมาแรง') {
      list = state.feedVideos.length > 0 ? state.feedVideos : getSavedYoutubeSeed();
    } else if (state.activeTab === 'YouTube ของฉัน') {
      list = getSavedYoutubeSeed();
    } else if (state.activeTab === 'ดูภายหลัง') {
      list = readList(LATER_KEY);
    } else if (state.activeTab === 'ดูย้อนหลัง') {
      list = readList(HISTORY_KEY);
    } else if (state.activeTab === 'ไฟล์ในเครื่อง') {
      list = state.localVideos;
    } else {
      list = getAllFeedVideos();
    }

    var q = (state.searchQuery || '').toLowerCase().trim();
    if (!q || state.activeTab === 'ผลการค้นหา') return list;

    var filtered = [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      var hay = ((v.title || '') + ' ' + (v.channelTitle || '')).toLowerCase();
      if (hay.indexOf(q) !== -1) filtered.push(v);
    }
    return filtered;
  }

  function getNextVideoCandidate() {
    var pool = state.searchResults.length > 0 ? state.searchResults : getAllFeedVideos();
    for (var i = 0; i < pool.length; i++) {
      if (!state.currentVideo || pool[i].id !== state.currentVideo.id) {
        return pool[i];
      }
    }
    return null;
  }

  function cancelAutoplayCountdown() {
    if (state.autoplayTimer) {
      clearInterval(state.autoplayTimer);
      state.autoplayTimer = null;
    }
    if (el.autoplayBanner) el.autoplayBanner.style.display = 'none';
  }

  function startAutoplayCountdown() {
    if (!el.autoplayCheck || !el.autoplayCheck.checked) return;
    var nextVid = getNextVideoCandidate();
    if (!nextVid) return;

    cancelAutoplayCountdown();
    state.autoplaySeconds = 4;
    el.autoplayMsg.textContent = 'กำลังเล่น "' + nextVid.title + '" ใน ' + state.autoplaySeconds + ' วินาที';
    el.autoplayBanner.style.display = 'flex';

    state.autoplayTimer = setInterval(function () {
      state.autoplaySeconds -= 1;
      if (state.autoplaySeconds <= 0) {
        cancelAutoplayCountdown();
        playVideo(nextVid, true);
      } else {
        el.autoplayMsg.textContent = 'กำลังเล่น "' + nextVid.title + '" ใน ' + state.autoplaySeconds + ' วินาที';
      }
    }, 1000);
  }

  function clearBufferFreezeTimer() {
    if (state.bufferFreezeTimer) {
      clearTimeout(state.bufferFreezeTimer);
      state.bufferFreezeTimer = null;
    }
  }

  function scheduleAdFreezeCheck(token, videoId) {
    clearBufferFreezeTimer();
    var isIOS = /iPad|iPhone|iPod/.test(window.navigator.userAgent || '');
    if (!isIOS) return;

    state.bufferFreezeTimer = setTimeout(function () {
      if (token !== state.playToken || !state.ytPlayer) return;
      try {
        var st = typeof state.ytPlayer.getPlayerState === 'function' ? state.ytPlayer.getPlayerState() : -1;
        if (st !== 1 && st !== 2) {
          if (typeof state.ytPlayer.cueVideoById === 'function') {
            state.ytPlayer.cueVideoById(videoId);
          }
          setPlaybackUiState(false, false);
          showToast('Safari พักโฆษณา/เล่นอัตโนมัติ — แตะ ▶ บนจอเพื่อเล่นต่อ');
        }
      } catch (e) {}
    }, 4500);
  }

  function setPlaybackUiState(isPlaying, showCenter) {
    state.isPlaying = !!isPlaying;
    if (el.playerStage) {
      el.playerStage.className = 'yt-player-stage' +
        (state.isExpanded ? ' yt-player-expanded' : '') +
        (state.isPlaying ? ' is-playing' : ' is-paused');
    }
    if (el.centerToggleBtn) {
      el.centerToggleBtn.innerHTML = state.isPlaying ? '&#10074;&#10074;' : '&#9654;';
      el.centerToggleBtn.style.display = showCenter ? 'block' : 'none';
    }
    if (el.playPauseBtn) {
      el.playPauseBtn.innerHTML = state.isPlaying ? '&#10074;&#10074; หยุด' : '&#9654; เล่น';
    }
  }

  function setExpandedMode(expanded) {
    state.isExpanded = !!expanded;
    if (el.exitExpandBtn) {
      el.exitExpandBtn.style.display = state.isExpanded ? 'block' : 'none';
    }
    setPlaybackUiState(state.isPlaying, el.centerToggleBtn && el.centerToggleBtn.style.display !== 'none');
  }

  function destroyActivePlayers() {
    cancelAutoplayCountdown();
    clearBufferFreezeTimer();
    stopTimelinePolling();
    if (state.ytPlayer) {
      try {
        if (typeof state.ytPlayer.destroy === 'function') state.ytPlayer.destroy();
      } catch (e) {}
      state.ytPlayer = null;
    }
    if (state.htmlVideo) {
      try {
        state.htmlVideo.pause();
        state.htmlVideo.removeAttribute('src');
        state.htmlVideo.load();
      } catch (e) {}
      state.htmlVideo = null;
    }
    clearNode(el.playerBox);
  }

  function ensureYoutubeIframeApi(callback) {
    if (window.YT && typeof window.YT.Player === 'function') {
      callback(true);
      return;
    }
    state.ytApiCallbacks.push(callback);
    if (state.ytApiLoading) return;
    state.ytApiLoading = true;

    var prevReady = window.onYouTubeIframeAPIReady;
    var done = false;
    var flushCallbacks = function (ok) {
      if (done) return;
      done = true;
      var list = state.ytApiCallbacks.slice();
      state.ytApiCallbacks = [];
      for (var i = 0; i < list.length; i++) {
        try { list[i](ok); } catch (e) {}
      }
    };

    window.onYouTubeIframeAPIReady = function () {
      if (typeof prevReady === 'function') {
        try { prevReady(); } catch (e) {}
      }
      flushCallbacks(true);
    };

    var script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = function () { flushCallbacks(false); };
    var first = document.getElementsByTagName('script')[0];
    if (first && first.parentNode) first.parentNode.insertBefore(script, first);
    else document.head.appendChild(script);

    setTimeout(function () {
      if (!done && !(window.YT && typeof window.YT.Player === 'function')) {
        flushCallbacks(false);
      }
    }, 3000);
  }

  function applyPlaybackSpeed() {
    var rate = parseFloat(el.speedSelect ? el.speedSelect.value : '1') || 1;
    if (state.htmlVideo) {
      try { state.htmlVideo.playbackRate = rate; } catch (e) {}
    }
    if (state.ytPlayer && typeof state.ytPlayer.setPlaybackRate === 'function') {
      try { state.ytPlayer.setPlaybackRate(rate); } catch (e) {}
    }
  }

  function togglePlayPause() {
    if (state.htmlVideo) {
      try {
        if (state.htmlVideo.paused) {
          var pr = state.htmlVideo.play();
          if (pr && typeof pr.catch === 'function') pr.catch(function () {});
        } else {
          state.htmlVideo.pause();
        }
      } catch (e) {}
      return;
    }
    if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === 'function') {
      try {
        if (state.ytPlayer.getPlayerState() === 1) {
          state.ytPlayer.pauseVideo();
          setPlaybackUiState(false, true);
        } else {
          state.ytPlayer.playVideo();
          setPlaybackUiState(true, true);
        }
      } catch (e) {}
    }
  }

  function seekBy(seconds) {
    if (state.htmlVideo && !isNaN(state.htmlVideo.duration)) {
      var next = state.htmlVideo.currentTime + seconds;
      if (next < 0) next = 0;
      if (next > state.htmlVideo.duration) next = state.htmlVideo.duration;
      state.htmlVideo.currentTime = next;
      return;
    }
    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      try {
        var target = (state.ytPlayer.getCurrentTime() || 0) + seconds;
        if (target < 0) target = 0;
        state.ytPlayer.seekTo(target, true);
      } catch (e) {}
    }
  }

  function toggleFullscreen() {
    if (state.htmlVideo && typeof state.htmlVideo.webkitEnterFullscreen === 'function') {
      try { state.htmlVideo.webkitEnterFullscreen(); return; } catch (e) {}
    }
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
    if (fsEl) {
      if (typeof document.exitFullscreen === 'function') document.exitFullscreen();
      else if (typeof document.webkitExitFullscreen === 'function') document.webkitExitFullscreen();
      else if (typeof document.mozCancelFullScreen === 'function') document.mozCancelFullScreen();
      else if (typeof document.msExitFullscreen === 'function') document.msExitFullscreen();
      return;
    }
    var stage = el.playerStage;
    if (stage) {
      if (typeof stage.requestFullscreen === 'function') { try { stage.requestFullscreen(); return; } catch (e) {} }
      else if (typeof stage.webkitRequestFullscreen === 'function') { try { stage.webkitRequestFullscreen(); return; } catch (e) {} }
      else if (typeof stage.mozRequestFullScreen === 'function') { try { stage.mozRequestFullScreen(); return; } catch (e) {} }
      else if (typeof stage.msRequestFullscreen === 'function') { try { stage.msRequestFullscreen(); return; } catch (e) {} }
    }
    setExpandedMode(!state.isExpanded);
  }

  function togglePictureInPicture() {
    if (state.htmlVideo) {
      if (typeof state.htmlVideo.webkitSetPresentationMode === 'function') {
        try {
          var nextMode = state.htmlVideo.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture';
          state.htmlVideo.webkitSetPresentationMode(nextMode);
          return;
        } catch (e) {}
      }
      if (typeof state.htmlVideo.requestPictureInPicture === 'function') {
        try {
          if (document.pictureInPictureElement) {
            document.exitPictureInPicture();
          } else {
            state.htmlVideo.requestPictureInPicture();
          }
          return;
        } catch (e) {}
      }
      showToast('iPhone iOS 12 ยังไม่รองรับจอเล็ก PiP (รองรับบน iPad หรือ iOS 14+)');
      return;
    }

    if (state.currentVideo && state.currentVideo.source === 'youtube') {
      showToast('YouTube แบบฝังไม่รองรับสั่งเปิด PiP จากหน้าเว็บ — บน iPad แนะนำใช้ Split View หรือเปิดใน Safari โหมด Desktop');
    }
  }

  function updateWatchButtons() {
    if (!state.currentVideo) return;
    var saved = isVideoInList(LATER_KEY, state.currentVideo.id);
    el.saveLaterBtn.textContent = saved ? 'บันทึกแล้ว ✓' : '+ ดูภายหลัง';
    el.saveLaterBtn.className = 'yt-btn yt-btn-dark' + (saved ? ' is-active' : '');
  }

  function renderUpNext() {
    clearNode(el.upNextList);
    var pool = state.searchResults.length > 0 ? state.searchResults : getAllFeedVideos();
    var count = 0;
    for (var i = 0; i < pool.length; i++) {
      var item = pool[i];
      if (state.currentVideo && item.id === state.currentVideo.id) continue;
      (function (video) {
        var row = document.createElement('div');
        row.className = 'yt-upnext-item';
        row.onclick = function () { playVideo(video); };

        var thumbWrap = document.createElement('div');
        thumbWrap.className = 'yt-upnext-thumb-wrap';
        var thumbBox = document.createElement('div');
        thumbBox.className = 'yt-upnext-thumb';
        if (video.thumbnail) {
          var img = document.createElement('img');
          img.src = video.thumbnail;
          img.alt = video.title;
          thumbBox.appendChild(img);
        }
        var dur = formatIsoDuration(video.durationIso);
        if (dur) {
          var durEl = document.createElement('span');
          durEl.className = 'yt-duration-badge';
          durEl.appendChild(document.createTextNode(dur));
          thumbBox.appendChild(durEl);
        }
        thumbWrap.appendChild(thumbBox);

        var info = document.createElement('div');
        info.className = 'yt-upnext-info';
        var t = document.createElement('div');
        t.className = 'yt-upnext-title';
        t.appendChild(document.createTextNode(video.title));
        var ch = document.createElement('div');
        ch.className = 'yt-upnext-channel';
        var views = formatViewCount(video.viewCount);
        ch.appendChild(document.createTextNode((video.channelTitle || 'YouTube') + (views ? ' • ' + views : '')));
        info.appendChild(t);
        info.appendChild(ch);

        row.appendChild(thumbWrap);
        row.appendChild(info);
        el.upNextList.appendChild(row);
      })(item);
      count++;
      if (count >= 12) break;
    }
  }

  function formatClockTime(seconds) {
    var total = Math.max(0, Math.floor(seconds || 0));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var ss = s < 10 ? '0' + s : '' + s;
    if (h > 0) {
      var mm = m < 10 ? '0' + m : '' + m;
      return h + ':' + mm + ':' + ss;
    }
    return m + ':' + ss;
  }

  function updateTimelineDisplay(current, duration, bufferPct) {
    var dur = (duration && !isNaN(duration) && duration > 0) ? duration : 0;
    var cur = (current && !isNaN(current) && current >= 0) ? current : 0;
    if (dur > 0 && cur > dur) cur = dur;
    state.lastDuration = dur;

    var pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
    var buf = (bufferPct && !isNaN(bufferPct)) ? Math.min(100, Math.max(0, bufferPct)) : 0;

    if (el.timelineBuffer) el.timelineBuffer.style.width = buf.toFixed(1) + '%';
    if (!state.isScrubbing) {
      if (el.timelineFill) el.timelineFill.style.width = pct.toFixed(2) + '%';
      if (el.timelineRange) el.timelineRange.value = dur > 0 ? Math.round((cur / dur) * 1000) : 0;
      if (el.timeCurrent) el.timeCurrent.textContent = formatClockTime(cur);
    }
    if (el.timeDuration) el.timeDuration.textContent = formatClockTime(dur);
  }

  function resetTimeline() {
    state.isScrubbing = false;
    state.lastDuration = 0;
    updateTimelineDisplay(0, 0, 0);
  }

  function stopTimelinePolling() {
    if (state.timelineTimer) {
      clearInterval(state.timelineTimer);
      state.timelineTimer = null;
    }
  }

  function pollTimelineOnce() {
    if (state.htmlVideo) {
      var v = state.htmlVideo;
      var bufPct = 0;
      if (v.duration > 0 && v.buffered && v.buffered.length > 0) {
        try {
          bufPct = (v.buffered.end(v.buffered.length - 1) / v.duration) * 100;
        } catch (e) {}
      }
      updateTimelineDisplay(v.currentTime, v.duration, bufPct);
      return;
    }

    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      try {
        var cur = state.ytPlayer.getCurrentTime() || 0;
        var dur = typeof state.ytPlayer.getDuration === 'function' ? (state.ytPlayer.getDuration() || 0) : 0;
        var frac = typeof state.ytPlayer.getVideoLoadedFraction === 'function' ? (state.ytPlayer.getVideoLoadedFraction() || 0) : 0;
        updateTimelineDisplay(cur, dur, frac * 100);
      } catch (e) {}
    }
  }

  function startTimelinePolling() {
    stopTimelinePolling();
    pollTimelineOnce();
    state.timelineTimer = setInterval(pollTimelineOnce, 300);
  }

  function commitTimelineSeek() {
    if (!el.timelineRange) return;
    var ratio = (parseInt(el.timelineRange.value, 10) || 0) / 1000;
    var dur = state.lastDuration || 0;
    if (dur <= 0) {
      if (state.htmlVideo && state.htmlVideo.duration > 0) dur = state.htmlVideo.duration;
      else if (state.ytPlayer && typeof state.ytPlayer.getDuration === 'function') dur = state.ytPlayer.getDuration() || 0;
    }
    state.isScrubbing = false;
    if (dur <= 0) return;

    var target = Math.max(0, Math.min(dur, ratio * dur));
    if (state.htmlVideo) {
      state.htmlVideo.currentTime = target;
    } else if (state.ytPlayer && typeof state.ytPlayer.seekTo === 'function') {
      try { state.ytPlayer.seekTo(target, true); } catch (e) {}
    }
    updateTimelineDisplay(target, dur, 0);
  }

  function playVideo(video, fromAutoplay) {
    state.currentVideo = video;
    state.playToken += 1;
    var token = state.playToken;
    state.ytStarted = false;
    setExpandedMode(false);
    cancelAutoplayCountdown();
    clearBufferFreezeTimer();
    resetTimeline();
    upsertVideoInList(HISTORY_KEY, video, 40);

    el.watchTitle.textContent = video.title || 'วิดีโอ';
    el.channelName.textContent = video.channelTitle || 'Tube12';
    el.channelAvatar.textContent = (video.channelTitle || 'T').charAt(0).toUpperCase();
    el.channelAvatar.style.backgroundColor = getAvatarColor(video.channelTitle);

    var viewsText = formatViewCount(video.viewCount);
    var agoText = formatTimeAgo(video.publishedAt);
    var statParts = [];
    if (viewsText) statParts.push(viewsText);
    if (agoText) statParts.push(agoText);
    el.descStats.textContent = statParts.length > 0 ? statParts.join(' • ') : (video.source === 'youtube' ? 'YouTube Video' : 'วิดีโอในเครื่อง');

    var desc = (video.description || '').trim();
    el.descText.textContent = desc || 'ไม่มีคำอธิบายเพิ่มเติม';
    el.descCard.className = 'yt-desc-card';
    el.descToggleBtn.style.display = desc.length > 100 ? 'inline-block' : 'none';
    el.descToggleBtn.textContent = 'เพิ่มเติม';

    if (video.source === 'youtube') {
      el.videoTypeLabel.textContent = 'YouTube';
      el.openOriginalLink.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(video.id);
      el.openOriginalLink.style.display = 'inline-block';
      el.iosNotice.innerHTML = '<strong>ทิปส์ iOS 12 และต่ำกว่า:</strong> ถ้าตัวเล่น YouTube ยังไม่เริ่มเล่น ให้แตะปุ่มเล่นสีแดงบนจอ 1 ครั้ง หรือกด <em>เปิดใน YouTube</em> ด้านบนครับ';
      el.iosNotice.style.display = 'block';
      if (el.centerTapLayer) el.centerTapLayer.style.display = 'none';
      setPlaybackUiState(false, false);

      var isIOS = /iPad|iPhone|iPod/.test(window.navigator.userAgent || '');

      // Clean up HTML5 video if switching from local/direct video to YouTube
      if (state.htmlVideo) {
        destroyActivePlayers();
      }

      // Reuse existing YT.Player iframe when switching YouTube -> YouTube so iOS keeps user gesture & avoids ad-freeze
      if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === 'function') {
        try {
          state.ytPlayer.loadVideoById(video.id);
          applyPlaybackSpeed();
          startTimelinePolling();
          if (fromAutoplay || isIOS) {
            scheduleAdFreezeCheck(token, video.id);
          }
          el.watchSection.style.display = '';
          updateWatchButtons();
          renderUpNext();
          window.scrollTo(0, 0);
          return;
        } catch (e) {}
      }

      destroyActivePlayers();
      var targetDiv = document.createElement('div');
      targetDiv.id = 'ytApiPlayerHost';
      el.playerBox.appendChild(targetDiv);

      ensureYoutubeIframeApi(function (available) {
        if (token !== state.playToken) return;
        if (available && window.YT && typeof window.YT.Player === 'function') {
          try {
            var playerVars = { playsinline: 1, rel: 0, enablejsapi: 1 };
            if (window.location && window.location.origin && window.location.origin.indexOf('http') === 0) {
              playerVars.origin = window.location.origin;
            }
            state.ytPlayer = new window.YT.Player('ytApiPlayerHost', {
              width: '100%',
              height: '100%',
              videoId: video.id,
              playerVars: playerVars,
              events: {
                onReady: function () {
                  if (token !== state.playToken) return;
                  applyPlaybackSpeed();
                  startTimelinePolling();
                  if (!isIOS) {
                    try { state.ytPlayer.playVideo(); } catch (e) {}
                  }
                },
                onStateChange: function (ev) {
                  if (token !== state.playToken || !ev) return;
                  if (ev.data === 1) {
                    clearBufferFreezeTimer();
                    cancelAutoplayCountdown();
                    state.ytStarted = true;
                    setPlaybackUiState(true, true);
                    applyPlaybackSpeed();
                  } else if (ev.data === 3) {
                    scheduleAdFreezeCheck(token, state.currentVideo ? state.currentVideo.id : video.id);
                  } else if (ev.data === 2) {
                    clearBufferFreezeTimer();
                    state.ytStarted = true;
                    setPlaybackUiState(false, true);
                  } else if (ev.data === 0) {
                    clearBufferFreezeTimer();
                    state.ytStarted = true;
                    setPlaybackUiState(false, true);
                    startAutoplayCountdown();
                  }
                },
                onError: function (ev) {
                  if (token !== state.playToken) return;
                  clearBufferFreezeTimer();
                  setPlaybackUiState(false, false);
                  var code = ev && ev.data;
                  var msg = 'ตัวเล่น YouTube ขัดข้อง (Error ' + code + ') — ลองกด "เปิดใน YouTube" ด้านบน';
                  if (code === 101 || code === 150) {
                    msg = 'เจ้าของคลิปนี้ไม่อนุญาตให้เล่นฝังนอกเว็บ YouTube (Error ' + code + ') — กรุณากดปุ่ม "เปิดใน YouTube" ด้านบนแทนครับ';
                  } else if (code === 153) {
                    msg = 'Safari บล็อกคุกกี้ข้ามเว็บไซต์สำหรับตัวเล่นฝัง (Error 153) — ลองปิด "Prevent Cross-Site Tracking" ใน Settings > Safari หรือกด "เปิดใน YouTube"';
                  } else if (code === 5) {
                    msg = 'Safari รุ่นนี้ไม่สามารถรันตัวเล่นฝังของคลิปนี้ได้ (Error 5) — กรุณากด "เปิดใน YouTube"';
                  }
                  el.iosNotice.innerHTML = '<strong>ไม่สามารถเล่นในหน้านี้ได้:</strong> ' + msg;
                  el.iosNotice.style.display = 'block';
                }
              }
            });
            return;
          } catch (e) {}
        }

        clearNode(el.playerBox);
        var iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube.com/embed/' + encodeURIComponent(video.id) + '?playsinline=1&rel=0&enablejsapi=1';
        iframe.title = video.title || 'YouTube video player';
        iframe.setAttribute('allowfullscreen', 'true');
        iframe.setAttribute('allow', 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture');
        el.playerBox.appendChild(iframe);
      });
    } else {
      destroyActivePlayers();
      el.videoTypeLabel.textContent = (video.ext || 'MP4') + ' HTML5 Player';
      el.openOriginalLink.style.display = 'none';
      el.iosNotice.style.display = 'none';
      if (el.centerTapLayer) el.centerTapLayer.style.display = 'block';
      setPlaybackUiState(false, true);

      var vidEl = document.createElement('video');
      vidEl.controls = true;
      vidEl.setAttribute('playsinline', '');
      vidEl.setAttribute('webkit-playsinline', '');
      vidEl.setAttribute('preload', 'metadata');
      vidEl.setAttribute('x-webkit-airplay', 'allow');
      vidEl.src = video.streamUrl;

      vidEl.addEventListener('play', function () {
        cancelAutoplayCountdown();
        setPlaybackUiState(true, true);
        applyPlaybackSpeed();
      });
      vidEl.addEventListener('pause', function () { setPlaybackUiState(false, true); });
      vidEl.addEventListener('ended', function () {
        setPlaybackUiState(false, true);
        startAutoplayCountdown();
      });

      if (video.subtitles && video.subtitles.length > 0) {
        for (var i = 0; i < video.subtitles.length; i++) {
          var sub = video.subtitles[i];
          var track = document.createElement('track');
          track.kind = 'subtitles';
          track.label = sub.label || 'ซับไตเติ้ล';
          track.srclang = sub.srclang || 'th';
          track.src = sub.url;
          if (i === 0) track.default = true;
          vidEl.appendChild(track);
        }
      }

      state.htmlVideo = vidEl;
      el.playerBox.appendChild(vidEl);
      startTimelinePolling();
      try {
        var pr = vidEl.play();
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      } catch (e) {}
    }

    el.watchSection.style.display = '';
    updateWatchButtons();
    renderUpNext();
    window.scrollTo(0, 0);
  }

  function closeWatch() {
    state.playToken += 1;
    setExpandedMode(false);
    destroyActivePlayers();
    state.currentVideo = null;
    if (el.centerTapLayer) el.centerTapLayer.style.display = 'none';
    if (el.centerToggleBtn) el.centerToggleBtn.style.display = 'none';
    el.watchSection.style.display = 'none';
  }

  function renderFeed() {
    var list = getVideosForActiveTab();
    clearNode(el.videoGrid);

    el.clearHistoryBtn.style.display = (state.activeTab === 'ดูย้อนหลัง' && list.length > 0) ? 'inline-block' : 'none';
    el.feedStatusText.textContent = state.activeTab + ' (' + list.length + ' วิดีโอ)';

    if (!list.length) {
      el.emptyState.style.display = 'block';
      return;
    }
    el.emptyState.style.display = 'none';

    for (var i = 0; i < list.length; i++) {
      (function (video) {
        var col = document.createElement('div');
        col.className = 'yt-col';

        var card = document.createElement('div');
        card.className = 'yt-card';
        card.onclick = function () { playVideo(video); };

        var thumbBox = document.createElement('div');
        thumbBox.className = 'yt-thumb-box';

        if (video.thumbnail) {
          var img = document.createElement('img');
          img.className = 'yt-thumb-img';
          img.src = video.thumbnail;
          img.alt = video.title;
          thumbBox.appendChild(img);
        } else {
          var fb = document.createElement('div');
          fb.className = 'yt-thumb-fallback';
          fb.appendChild(document.createTextNode('\u25B6'));
          thumbBox.appendChild(fb);
        }

        var dur = formatIsoDuration(video.durationIso);
        var badgeText = dur || (video.source === 'youtube' ? 'YouTube' : (video.ext || 'VIDEO'));
        var badge = document.createElement('span');
        badge.className = 'yt-duration-badge';
        badge.appendChild(document.createTextNode(badgeText));
        thumbBox.appendChild(badge);

        var meta = document.createElement('div');
        meta.className = 'yt-card-meta';

        var avatar = document.createElement('div');
        avatar.className = 'yt-card-avatar';
        avatar.style.backgroundColor = getAvatarColor(video.channelTitle);
        avatar.appendChild(document.createTextNode((video.channelTitle || 'T').charAt(0).toUpperCase()));

        var textBox = document.createElement('div');
        textBox.className = 'yt-card-text';

        var title = document.createElement('h3');
        title.className = 'yt-card-title';
        title.appendChild(document.createTextNode(video.title));

        var ch = document.createElement('div');
        ch.className = 'yt-card-channel';
        ch.appendChild(document.createTextNode(video.channelTitle || 'Tube12'));

        var statsRow = document.createElement('div');
        statsRow.className = 'yt-card-stats-row';
        var statParts = [];
        var views = formatViewCount(video.viewCount);
        var ago = formatTimeAgo(video.publishedAt);
        if (views) statParts.push(views);
        if (ago) statParts.push(ago);
        var statsSpan = document.createElement('span');
        statsSpan.appendChild(document.createTextNode(statParts.join(' • ') || (video.source === 'youtube' ? 'YouTube' : (video.ext || 'MP4'))));
        statsRow.appendChild(statsSpan);

        var actions = document.createElement('div');
        actions.className = 'yt-card-actions';

        var laterBtn = document.createElement('button');
        laterBtn.type = 'button';
        laterBtn.className = 'yt-card-action-btn';
        var inLater = isVideoInList(LATER_KEY, video.id);
        laterBtn.appendChild(document.createTextNode(inLater ? '✓' : '+ ดูภายหลัง'));
        laterBtn.onclick = function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          if (isVideoInList(LATER_KEY, video.id)) {
            removeVideoFromList(LATER_KEY, video.id);
            showToast('นำออกจากดูภายหลังแล้ว');
          } else {
            upsertVideoInList(LATER_KEY, video, 50);
            showToast('บันทึกใน "ดูภายหลัง" แล้ว');
          }
          renderFeed();
          if (state.currentVideo && state.currentVideo.id === video.id) updateWatchButtons();
        };
        actions.appendChild(laterBtn);

        if (state.activeTab === 'YouTube ของฉัน' || state.activeTab === 'ดูภายหลัง') {
          var delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'yt-card-action-btn danger';
          delBtn.appendChild(document.createTextNode('ลบ'));
          delBtn.onclick = function (e) {
            if (e && e.stopPropagation) e.stopPropagation();
            if (state.activeTab === 'ดูภายหลัง') removeVideoFromList(LATER_KEY, video.id);
            else removeVideoFromList(SAVED_YT_KEY, video.id);
            showToast('ลบรายการแล้ว');
            renderFeed();
          };
          actions.appendChild(delBtn);
        }

        statsRow.appendChild(actions);
        textBox.appendChild(title);
        textBox.appendChild(ch);
        textBox.appendChild(statsRow);
        meta.appendChild(avatar);
        meta.appendChild(textBox);

        card.appendChild(thumbBox);
        card.appendChild(meta);
        col.appendChild(card);
        el.videoGrid.appendChild(col);
      })(list[i]);
    }
  }

  function mapGoogleApiItems(items) {
    var list = Array.isArray(items) ? items : [];
    var videos = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var videoId = typeof item.id === 'string' ? item.id : (item.id && item.id.videoId);
      var snip = item.snippet || {};
      var details = item.contentDetails || {};
      var stats = item.statistics || {};
      if (!videoId) continue;
      var thumb = (snip.thumbnails && (snip.thumbnails.high || snip.thumbnails.medium || snip.thumbnails.default)) || {};
      videos.push({
        id: videoId,
        source: 'youtube',
        title: snip.title || videoId,
        channelTitle: snip.channelTitle || 'YouTube',
        thumbnail: thumb.url || ('https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg'),
        description: snip.description || '',
        publishedAt: snip.publishedAt || '',
        durationIso: details.duration || '',
        viewCount: stats.viewCount || ''
      });
    }
    return videos;
  }

  function saveSearchTerm(term) {
    if (!term) return;
    var list = readList(SEARCH_HIST_KEY);
    var next = [term];
    for (var i = 0; i < list.length; i++) {
      if (list[i] !== term) next.push(list[i]);
      if (next.length >= 8) break;
    }
    writeList(SEARCH_HIST_KEY, next);
  }

  function renderSearchDropdown() {
    var hist = readList(SEARCH_HIST_KEY);
    if (!hist.length) {
      el.searchDropdown.style.display = 'none';
      return;
    }
    clearNode(el.searchDropdown);
    for (var i = 0; i < hist.length; i++) {
      (function (term) {
        var row = document.createElement('div');
        row.className = 'yt-sugg-item';
        var txt = document.createElement('span');
        txt.className = 'yt-sugg-text';
        txt.appendChild(document.createTextNode('🕒 ' + term));
        txt.onclick = function () {
          el.searchInput.value = term;
          updateSearchClearBtn();
          el.searchDropdown.style.display = 'none';
          handleSearchSubmit();
        };
        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'yt-sugg-del';
        del.appendChild(document.createTextNode('×'));
        del.onclick = function (e) {
          if (e && e.stopPropagation) e.stopPropagation();
          var cur = readList(SEARCH_HIST_KEY);
          var next = [];
          for (var j = 0; j < cur.length; j++) {
            if (cur[j] !== term) next.push(cur[j]);
          }
          writeList(SEARCH_HIST_KEY, next);
          renderSearchDropdown();
        };
        row.appendChild(txt);
        row.appendChild(del);
        el.searchDropdown.appendChild(row);
      })(hist[i]);
    }
    el.searchDropdown.style.display = 'block';
  }

  function updateSearchClearBtn() {
    if (el.searchClearBtn) {
      el.searchClearBtn.style.display = (el.searchInput.value && el.searchInput.value.length > 0) ? 'block' : 'none';
    }
  }

  function handlePastedYoutubeId(videoId) {
    el.feedStatusText.textContent = 'กำลังดึงข้อมูลคลิป YouTube...';
    var finishPlay = function (v) {
      upsertVideoInList(SAVED_YT_KEY, v, 50);
      renderFeed();
      playVideo(v);
    };

    if (state.staticMode) {
      if (state.browserApiKeys.length > 0) {
        xhrYoutubeStaticWithFailover(function (key) {
          return 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=' +
            encodeURIComponent(videoId) + '&key=' + encodeURIComponent(key);
        }, function (err, data) {
          var mapped = (!err && data && data.items) ? mapGoogleApiItems(data.items) : [];
          if (mapped.length > 0) finishPlay(mapped[0]);
          else finishPlay({ id: videoId, source: 'youtube', title: 'YouTube (' + videoId + ')', channelTitle: 'YouTube', thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg' });
        });
      } else {
        finishPlay({ id: videoId, source: 'youtube', title: 'YouTube (' + videoId + ')', channelTitle: 'YouTube', thumbnail: 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg' });
      }
      return;
    }

    xhrJson('GET', '/api/yt-oembed?id=' + encodeURIComponent(videoId), null, function (err, data) {
      finishPlay({
        id: videoId,
        source: 'youtube',
        title: (data && data.title) ? data.title : ('YouTube (' + videoId + ')'),
        channelTitle: (data && data.author) ? data.author : 'YouTube',
        thumbnail: (data && data.thumbnail) ? data.thumbnail : ('https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg')
      });
    });
  }

  function handleSearchSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    el.searchDropdown.style.display = 'none';
    var raw = (el.searchInput.value || '').trim();
    if (!raw) {
      state.searchQuery = '';
      renderFeed();
      return;
    }

    var ytId = extractYoutubeId(raw);
    if (ytId) {
      handlePastedYoutubeId(ytId);
      return;
    }

    var lower = raw.toLowerCase();
    if (lower.indexOf('http://') === 0 || lower.indexOf('https://') === 0) {
      playVideo({
        id: 'url_' + Date.now(),
        source: 'direct',
        title: raw.split('/').pop().split('?')[0] || 'วิดีโอจากลิงก์',
        channelTitle: 'ลิงก์วิดีโอตรง',
        streamUrl: raw,
        ext: lower.indexOf('.m3u8') !== -1 ? 'HLS' : 'MP4',
        thumbnail: ''
      });
      return;
    }

    saveSearchTerm(raw);
    state.searchQuery = raw;
    if (state.hasApiKey) {
      el.searchSubmitBtn.disabled = true;
      renderSkeletonGrid();
      el.feedStatusText.textContent = 'กำลังค้นหา "' + raw + '"...';

      if (state.staticMode) {
        xhrYoutubeStaticWithFailover(function (key) {
          return 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=16&q=' +
            encodeURIComponent(raw) + '&key=' + encodeURIComponent(key);
        }, function (err, data, workingKey) {
          el.searchSubmitBtn.disabled = false;
          if (err || !data) {
            el.feedStatusText.textContent = (err && err.message) ? err.message : 'ค้นหาไม่สำเร็จ';
            renderFeed();
            return;
          }
          var base = mapGoogleApiItems(data.items);
          if (!base.length) {
            state.searchResults = [];
            state.activeTab = 'ผลการค้นหา';
            syncNavHighlight();
            renderTopicChips();
            renderFeed();
            return;
          }
          var ids = [];
          for (var i = 0; i < base.length; i++) ids.push(base[i].id);
          var dUrl = 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=' +
            encodeURIComponent(ids.join(',')) + '&key=' + encodeURIComponent(workingKey);
          xhrJson('GET', dUrl, null, function (dErr, dData) {
            state.searchResults = (!dErr && dData && dData.items && dData.items.length > 0) ? mapGoogleApiItems(dData.items) : base;
            state.activeTab = 'ผลการค้นหา';
            syncNavHighlight();
            renderTopicChips();
            renderFeed();
          });
        });
      } else {
        xhrJson('GET', '/api/yt-search?q=' + encodeURIComponent(raw), null, function (err, data) {
          el.searchSubmitBtn.disabled = false;
          if (err || !data) {
            el.feedStatusText.textContent = (err && err.message) ? err.message : 'ค้นหาไม่สำเร็จ';
            renderFeed();
            return;
          }
          state.searchResults = data.videos || [];
          state.activeTab = 'ผลการค้นหา';
          syncNavHighlight();
          renderTopicChips();
          renderFeed();
        });
      }
    } else {
      renderFeed();
      if (getVideosForActiveTab().length === 0) {
        el.feedStatusText.textContent = 'ไม่พบ "' + raw + '" ในรายการ — ลองวางลิงก์ YouTube ได้เลย';
      }
    }
  }

  function loadYoutubeHomeFeed(categoryId) {
    var cat = categoryId || '';
    var cacheKey = cat || 'all';
    if (state.topicCache[cacheKey]) {
      state.feedVideos = state.topicCache[cacheKey];
      renderFeed();
      return;
    }

    renderSkeletonGrid();
    if (state.staticMode) {
      xhrYoutubeStaticWithFailover(function (key) {
        return 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=TH&maxResults=20' +
          (cat ? '&videoCategoryId=' + encodeURIComponent(cat) : '') +
          '&key=' + encodeURIComponent(key);
      }, function (err, data) {
        if (err || !data) {
          if (err && err.message) el.feedStatusText.textContent = 'โหลดฟีดไม่สำเร็จ: ' + err.message;
          renderFeed();
          return;
        }
        var videos = mapGoogleApiItems(data.items);
        state.topicCache[cacheKey] = videos;
        state.feedVideos = videos;
        renderFeed();
      });
      return;
    }

    var feedEndpoint = '/api/yt-feed' + (cat ? '?categoryId=' + encodeURIComponent(cat) : '');
    xhrJson('GET', feedEndpoint, null, function (err, data) {
      if (err || !data) {
        renderFeed();
        return;
      }
      var videos = data.videos || [];
      state.topicCache[cacheKey] = videos;
      state.feedVideos = videos;
      renderFeed();
    });
  }

  function switchNavigationTab(tabName) {
    state.activeTab = tabName;
    state.searchQuery = '';
    if (tabName === 'ทั้งหมด' || tabName === 'กำลังมาแรง') {
      state.activeTopicCatId = '';
    }
    syncNavHighlight();
    renderTopicChips();
    renderFeed();
    window.scrollTo(0, 0);
  }

  function loadInitialData() {
    xhrJson('GET', '/api/yt-config', null, function (err, cfg) {
      if (err || !cfg) {
        state.staticMode = true;
        var host = (window.location && window.location.hostname) ? window.location.hostname : '';
        var isLocalHost = host === 'localhost' || host === '127.0.0.1';
        if (el.serverWarning && isLocalHost) {
          if (el.correctPortLink) {
            el.correctPortLink.href = 'http://' + host + ':3000';
            el.correctPortLink.textContent = 'http://' + host + ':3000';
          }
          el.serverWarning.style.display = 'block';
        }
        state.browserApiKeys = parseApiKeyList(storageGet(BROWSER_API_KEY) || '');
        state.apiKeyCount = state.browserApiKeys.length;
        state.hasApiKey = state.apiKeyCount > 0;
        renderApiStatus();
        if (state.hasApiKey) {
          loadYoutubeHomeFeed(state.activeTopicCatId);
        } else {
          xhrJson('GET', '../data/settings.json', null, function (sErr, sData) {
            if (!sErr && sData) {
              var fileKeys = parseApiKeyList(
                (Array.isArray(sData.youtubeApiKeys) ? sData.youtubeApiKeys : []).concat(
                  parseApiKeyList(sData.youtubeApiKey || '')
                )
              );
              if (fileKeys.length > 0) {
                state.browserApiKeys = fileKeys;
                state.apiKeyCount = fileKeys.length;
                state.hasApiKey = true;
                renderApiStatus();
                loadYoutubeHomeFeed(state.activeTopicCatId);
              }
            }
          });
        }
        return;
      }
      state.staticMode = false;
      if (el.serverWarning) el.serverWarning.style.display = 'none';
      state.hasApiKey = !!cfg.hasApiKey;
      state.apiKeyCount = cfg.keyCount || (cfg.hasApiKey ? 1 : 0);
      renderApiStatus();
      if (state.hasApiKey) {
        loadYoutubeHomeFeed(state.activeTopicCatId);
      }
    });

    xhrJson('GET', '/api/movies', null, function (err, data) {
      if (err || !data) return;
      var movies = data.movies || [];
      var mapped = [];
      for (var i = 0; i < movies.length; i++) {
        var m = movies[i];
        if (m.compatible === false) continue;
        mapped.push({
          id: m.id,
          source: 'direct',
          title: m.title,
          channelTitle: m.category || 'วิดีโอในเครื่อง',
          streamUrl: m.streamUrl,
          thumbnail: m.posterUrl || '',
          subtitles: m.subtitles || [],
          ext: m.ext || 'MP4'
        });
      }
      state.localVideos = mapped;
      renderFeed();
    });
  }

  function bindNavButtons(container) {
    if (!container) return;
    var btns = container.getElementsByTagName('button');
    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.onclick = function () {
          var target = btn.getAttribute('data-nav');
          if (target) switchNavigationTab(target);
        };
      })(btns[i]);
    }
  }

  function copyShareLink() {
    if (!state.currentVideo) return;
    var shareUrl = state.currentVideo.source === 'youtube'
      ? ('https://www.youtube.com/watch?v=' + state.currentVideo.id)
      : state.currentVideo.streamUrl;

    if (navigator.share) {
      try {
        navigator.share({ title: state.currentVideo.title, url: shareUrl });
        return;
      } catch (e) {}
    }

    var temp = document.createElement('input');
    temp.value = shareUrl;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand('copy');
      showToast('คัดลอกลิงก์วิดีโอแล้ว');
    } catch (e) {
      showToast('คัดลอกไม่สำเร็จ');
    }
    document.body.removeChild(temp);
  }

  // Event Bindings
  bindNavButtons(el.sidebarNav);
  bindNavButtons(el.bottomNav);

  if (el.sidebarToggleBtn) {
    el.sidebarToggleBtn.onclick = function () {
      var collapsed = el.shell.className.indexOf('sidebar-collapsed') !== -1;
      el.shell.className = collapsed ? 'yt-shell' : 'yt-shell sidebar-collapsed';
    };
  }

  el.brandHome.onclick = function () {
    el.searchInput.value = '';
    updateSearchClearBtn();
    switchNavigationTab('ทั้งหมด');
  };

  el.searchForm.onsubmit = handleSearchSubmit;
  el.searchInput.oninput = updateSearchClearBtn;
  el.searchInput.onfocus = function () {
    if (!el.searchInput.value) renderSearchDropdown();
  };
  document.addEventListener('click', function (e) {
    if (el.searchDropdown && e.target !== el.searchInput && el.searchDropdown.style.display === 'block') {
      if (!el.searchDropdown.contains(e.target)) {
        el.searchDropdown.style.display = 'none';
      }
    }
  });

  if (el.searchClearBtn) {
    el.searchClearBtn.onclick = function () {
      el.searchInput.value = '';
      state.searchQuery = '';
      updateSearchClearBtn();
      el.searchInput.focus();
      renderFeed();
    };
  }

  el.closeWatchBtn.onclick = closeWatch;
  if (el.centerTapLayer) el.centerTapLayer.onclick = togglePlayPause;
  if (el.centerToggleBtn) el.centerToggleBtn.onclick = togglePlayPause;
  if (el.playPauseBtn) el.playPauseBtn.onclick = togglePlayPause;
  if (el.seekBackBtn) el.seekBackBtn.onclick = function () { seekBy(-10); pollTimelineOnce(); };
  if (el.seekFwdBtn) el.seekFwdBtn.onclick = function () { seekBy(10); pollTimelineOnce(); };
  if (el.timelineRange) {
    el.timelineRange.addEventListener('mousedown', function () { state.isScrubbing = true; });
    el.timelineRange.addEventListener('touchstart', function () { state.isScrubbing = true; });
    el.timelineRange.addEventListener('input', function () {
      state.isScrubbing = true;
      var ratio = (parseInt(el.timelineRange.value, 10) || 0) / 1000;
      if (el.timelineFill) el.timelineFill.style.width = (ratio * 100).toFixed(2) + '%';
      if (el.timeCurrent && state.lastDuration > 0) {
        el.timeCurrent.textContent = formatClockTime(ratio * state.lastDuration);
      }
    });
    el.timelineRange.addEventListener('change', commitTimelineSeek);
    el.timelineRange.addEventListener('mouseup', function () {
      if (state.isScrubbing) commitTimelineSeek();
    });
    el.timelineRange.addEventListener('touchend', function () {
      if (state.isScrubbing) commitTimelineSeek();
    });
  }
  if (el.nextVideoBtn) {
    el.nextVideoBtn.onclick = function () {
      var nxt = getNextVideoCandidate();
      if (nxt) playVideo(nxt);
      else showToast('ไม่มีวิดีโอถัดไป');
    };
  }
  if (el.speedSelect) el.speedSelect.onchange = applyPlaybackSpeed;
  if (el.pipBtn) el.pipBtn.onclick = togglePictureInPicture;
  if (el.fullscreenBtn) el.fullscreenBtn.onclick = toggleFullscreen;
  if (el.exitExpandBtn) el.exitExpandBtn.onclick = function () { setExpandedMode(false); };
  if (el.theaterBtn) {
    el.theaterBtn.onclick = function () {
      state.isTheater = !state.isTheater;
      el.watchSection.className = 'yt-watch-layout' + (state.isTheater ? ' theater-mode' : '');
      el.theaterBtn.className = 'yt-btn yt-btn-dark yt-btn-sm' + (state.isTheater ? ' is-active' : '');
    };
  }
  if (el.autoplayNowBtn) {
    el.autoplayNowBtn.onclick = function () {
      var nxt = getNextVideoCandidate();
      cancelAutoplayCountdown();
      if (nxt) playVideo(nxt);
    };
  }
  if (el.autoplayCancelBtn) el.autoplayCancelBtn.onclick = cancelAutoplayCountdown;

  if (el.descToggleBtn) {
    el.descToggleBtn.onclick = function () {
      var expanded = el.descCard.className.indexOf('expanded') !== -1;
      el.descCard.className = expanded ? 'yt-desc-card' : 'yt-desc-card expanded';
      el.descToggleBtn.textContent = expanded ? 'เพิ่มเติม' : 'แสดงน้อยลง';
    };
  }

  if (el.shareBtn) el.shareBtn.onclick = copyShareLink;

  el.saveLaterBtn.onclick = function () {
    if (!state.currentVideo) return;
    if (isVideoInList(LATER_KEY, state.currentVideo.id)) {
      removeVideoFromList(LATER_KEY, state.currentVideo.id);
      showToast('นำออกจากดูภายหลังแล้ว');
    } else {
      upsertVideoInList(LATER_KEY, state.currentVideo, 50);
      showToast('บันทึกใน "ดูภายหลัง" แล้ว');
    }
    updateWatchButtons();
    if (state.activeTab === 'ดูภายหลัง') renderFeed();
  };

  el.clearHistoryBtn.onclick = function () {
    writeList(HISTORY_KEY, []);
    showToast('ล้างประวัติการดูแล้ว');
    renderFeed();
  };

  if (el.openApiModalBtn) {
    el.openApiModalBtn.onclick = function () {
      el.apiFormError.style.display = 'none';
      if (state.staticMode) el.apiKeyInput.value = state.browserApiKeys.join('\n');
      el.apiModal.style.display = 'block';
    };
  }
  el.closeApiModalBtn.onclick = function () { el.apiModal.style.display = 'none'; };
  el.cancelApiModalBtn.onclick = function () { el.apiModal.style.display = 'none'; };
  el.apiModal.onclick = function (e) { if (e.target === el.apiModal) el.apiModal.style.display = 'none'; };

  el.apiForm.onsubmit = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    el.apiFormError.style.display = 'none';

    if (state.staticMode) {
      var list = parseApiKeyList(el.apiKeyInput.value || '');
      storageSet(BROWSER_API_KEY, list.join('\n'));
      state.browserApiKeys = list;
      state.activeBrowserKeyIndex = 0;
      state.apiKeyCount = list.length;
      state.hasApiKey = list.length > 0;
      state.topicCache = {};
      renderApiStatus();
      el.apiModal.style.display = 'none';
      if (state.hasApiKey) {
        showToast('บันทึก ' + list.length + ' API Key แล้ว');
        loadYoutubeHomeFeed(state.activeTopicCatId);
      } else {
        state.feedVideos = [];
        renderFeed();
      }
      return;
    }

    el.saveApiKeyBtn.disabled = true;
    xhrJson('POST', '/api/yt-config', { apiKeys: el.apiKeyInput.value }, function (err, data) {
      el.saveApiKeyBtn.disabled = false;
      if (err) {
        el.apiFormError.textContent = err.message;
        el.apiFormError.style.display = 'block';
        return;
      }
      state.hasApiKey = !!(data && data.hasApiKey);
      state.apiKeyCount = (data && data.keyCount) ? data.keyCount : 0;
      state.topicCache = {};
      renderApiStatus();
      el.apiModal.style.display = 'none';
      if (state.hasApiKey) {
        showToast('บันทึก ' + state.apiKeyCount + ' API Key แล้ว');
        loadYoutubeHomeFeed(state.activeTopicCatId);
      }
    });
  };

  function isStandaloneMode() {
    if (window.navigator && window.navigator.standalone === true) return true;
    if (window.matchMedia) {
      try { return window.matchMedia('(display-mode: standalone)').matches; } catch (e) {}
    }
    return false;
  }

  function initInstallSupport() {
    if (isStandaloneMode() && el.installAppBtn) el.installAppBtn.style.display = 'none';
    window.addEventListener('beforeinstallprompt', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      state.deferredPrompt = e;
      if (el.installAppBtn) el.installAppBtn.style.display = 'inline-block';
    });
    window.addEventListener('appinstalled', function () {
      state.deferredPrompt = null;
      if (el.installAppBtn) el.installAppBtn.style.display = 'none';
    });
    if (window.navigator && 'serviceWorker' in window.navigator) {
      window.addEventListener('load', function () {
        try { window.navigator.serviceWorker.register('sw.js'); } catch (e) {}
      });
    }
  }

  if (el.installAppBtn) {
    el.installAppBtn.onclick = function () {
      if (state.deferredPrompt && typeof state.deferredPrompt.prompt === 'function') {
        state.deferredPrompt.prompt();
        if (state.deferredPrompt.userChoice && typeof state.deferredPrompt.userChoice.then === 'function') {
          state.deferredPrompt.userChoice.then(function () { state.deferredPrompt = null; });
        }
        return;
      }
      el.installModal.style.display = 'block';
    };
  }
  if (el.closeInstallModalBtn) el.closeInstallModalBtn.onclick = function () { el.installModal.style.display = 'none'; };
  if (el.okInstallModalBtn) el.okInstallModalBtn.onclick = function () { el.installModal.style.display = 'none'; };
  if (el.installModal) {
    el.installModal.onclick = function (e) {
      if (e.target === el.installModal) el.installModal.style.display = 'none';
    };
  }

  syncNavHighlight();
  renderTopicChips();
  renderFeed();
  initInstallSupport();
  loadInitialData();
})();
