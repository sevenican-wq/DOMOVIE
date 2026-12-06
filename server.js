'use strict';

var http = require('http');
var https = require('https');
var fs = require('fs');
var path = require('path');
var os = require('os');
var url = require('url');

var PORT = parseInt(process.env.PORT, 10) || 3000;
var ROOT_DIR = __dirname;
var PUBLIC_DIR = path.join(ROOT_DIR, 'public');
var MOVIES_DIR = path.join(ROOT_DIR, 'movies');
var DATA_DIR = path.join(ROOT_DIR, 'data');
var CATALOG_FILE = path.join(DATA_DIR, 'catalog.json');
var SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

var IOS_COMPATIBLE_VIDEO_EXTS = {
  '.mp4': true,
  '.m4v': true,
  '.mov': true,
  '.m3u8': true
};

var INCOMPATIBLE_VIDEO_EXTS = {
  '.mkv': true,
  '.avi': true,
  '.webm': true,
  '.flv': true,
  '.wmv': true
};

var IMAGE_EXTS = {
  '.jpg': true,
  '.jpeg': true,
  '.png': true,
  '.webp': true
};

var SUBTITLE_EXTS = {
  '.vtt': true,
  '.srt': true
};

var MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.m4v': 'video/x-m4v',
  '.mov': 'video/quicktime',
  '.m3u8': 'application/vnd.apple.mpegurl',
  '.ts': 'video/mp2t',
  '.vtt': 'text/vtt; charset=utf-8',
  '.srt': 'text/vtt; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.webm': 'video/webm'
};

function ensureDirectories() {
  if (!fs.existsSync(MOVIES_DIR)) {
    fs.mkdirSync(MOVIES_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(CATALOG_FILE)) {
    fs.writeFileSync(CATALOG_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function getLanIps() {
  var interfaces = os.networkInterfaces();
  var ips = [];
  var keys = Object.keys(interfaces);
  for (var i = 0; i < keys.length; i++) {
    var list = interfaces[keys[i]] || [];
    for (var j = 0; j < list.length; j++) {
      var item = list[j];
      if (item && (item.family === 'IPv4' || item.family === 4) && !item.internal) {
        ips.push(item.address);
      }
    }
  }
  return ips;
}

function isInsideDir(baseDir, targetPath) {
  var resolvedBase = path.resolve(baseDir);
  var resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget === resolvedBase) {
    return true;
  }
  return resolvedTarget.indexOf(resolvedBase + path.sep) === 0;
}

function encodeMediaUrl(relPath) {
  var parts = relPath.split(path.sep);
  var encoded = [];
  for (var i = 0; i < parts.length; i++) {
    encoded.push(encodeURIComponent(parts[i]));
  }
  return '/media/' + encoded.join('/');
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  var units = ['B', 'KB', 'MB', 'GB'];
  var idx = 0;
  var val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val = val / 1024;
    idx++;
  }
  return (idx === 0 ? val : val.toFixed(1)) + ' ' + units[idx];
}

function convertSrtToVtt(srtContent) {
  var clean = srtContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  var blocks = clean.split(/\n{2,}/);
  var out = ['WEBVTT', ''];

  for (var i = 0; i < blocks.length; i++) {
    var lines = blocks[i].split('\n');
    if (lines.length < 2) continue;

    var lineIdx = 0;
    if (/^\d+$/.test(lines[0].trim())) {
      lineIdx = 1;
    }
    if (lineIdx >= lines.length) continue;

    var timeLine = lines[lineIdx].replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    if (timeLine.indexOf('-->') === -1) continue;

    out.push(timeLine);
    for (var j = lineIdx + 1; j < lines.length; j++) {
      out.push(lines[j]);
    }
    out.push('');
  }

  return out.join('\n');
}

function collectFiles(dirPath, depth, maxDepth, results) {
  if (depth > maxDepth) return;
  var entries;
  try {
    entries = fs.readdirSync(dirPath);
  } catch (err) {
    return;
  }

  for (var i = 0; i < entries.length; i++) {
    var name = entries[i];
    if (name.charAt(0) === '.') continue;
    var fullPath = path.join(dirPath, name);
    var stat;
    try {
      stat = fs.statSync(fullPath);
    } catch (e) {
      continue;
    }
    if (stat.isDirectory()) {
      collectFiles(fullPath, depth + 1, maxDepth, results);
    } else if (stat.isFile()) {
      results.push({
        fullPath: fullPath,
        relPath: path.relative(MOVIES_DIR, fullPath),
        dir: dirPath,
        name: name,
        size: stat.size,
        mtimeMs: stat.mtimeMs
      });
    }
  }
}

function findCompanionPoster(videoItem, allFiles) {
  var ext = path.extname(videoItem.name);
  var base = videoItem.name.slice(0, videoItem.name.length - ext.length).toLowerCase();

  for (var i = 0; i < allFiles.length; i++) {
    var f = allFiles[i];
    if (f.dir !== videoItem.dir) continue;
    var fExt = path.extname(f.name).toLowerCase();
    if (!IMAGE_EXTS[fExt]) continue;
    var fBase = f.name.slice(0, f.name.length - fExt.length).toLowerCase();
    if (fBase === base || fBase === 'poster' || fBase === 'cover' || fBase === 'folder') {
      return encodeMediaUrl(f.relPath);
    }
  }
  return '';
}

function findCompanionSubtitles(videoItem, allFiles) {
  var ext = path.extname(videoItem.name);
  var base = videoItem.name.slice(0, videoItem.name.length - ext.length).toLowerCase();
  var tracks = [];

  for (var i = 0; i < allFiles.length; i++) {
    var f = allFiles[i];
    if (f.dir !== videoItem.dir) continue;
    var fExt = path.extname(f.name).toLowerCase();
    if (!SUBTITLE_EXTS[fExt]) continue;

    var fBase = f.name.slice(0, f.name.length - fExt.length).toLowerCase();
    if (fBase === base || fBase.indexOf(base + '.') === 0) {
      var label = 'ซับไตเติ้ล';
      var srclang = 'th';
      if (fBase.indexOf('.en') !== -1 || fBase.indexOf('.eng') !== -1) {
        label = 'English';
        srclang = 'en';
      } else if (fBase.indexOf('.th') !== -1 || fBase.indexOf('.tha') !== -1) {
        label = 'ไทย';
        srclang = 'th';
      }
      tracks.push({
        url: encodeMediaUrl(f.relPath),
        label: label,
        srclang: srclang
      });
    }
  }
  return tracks;
}

function scanLocalMovies() {
  var allFiles = [];
  collectFiles(MOVIES_DIR, 0, 2, allFiles);

  var movies = [];
  for (var i = 0; i < allFiles.length; i++) {
    var f = allFiles[i];
    var ext = path.extname(f.name).toLowerCase();
    var isCompatible = !!IOS_COMPATIBLE_VIDEO_EXTS[ext];
    var isIncompatible = !!INCOMPATIBLE_VIDEO_EXTS[ext];

    if (!isCompatible && !isIncompatible) {
      continue;
    }

    var baseTitle = f.name.slice(0, f.name.length - ext.length).replace(/[._-]+/g, ' ').trim();
    var relFolder = path.dirname(f.relPath);
    var category = relFolder && relFolder !== '.' ? relFolder.split(path.sep)[0] : 'หนังในเครื่อง';

    movies.push({
      id: 'local_' + Buffer.from(f.relPath).toString('base64').replace(/[+/=]/g, ''),
      source: 'local',
      title: baseTitle || f.name,
      category: category,
      description: 'ไฟล์ในโฟลเดอร์ movies (' + ext.toUpperCase().replace('.', '') + ' • ' + formatFileSize(f.size) + ')',
      streamUrl: encodeMediaUrl(f.relPath),
      posterUrl: findCompanionPoster(f, allFiles),
      subtitles: findCompanionSubtitles(f, allFiles),
      ext: ext.replace('.', '').toUpperCase(),
      compatible: isCompatible,
      sizeLabel: formatFileSize(f.size)
    });
  }

  movies.sort(function (a, b) {
    return a.title.localeCompare(b.title);
  });

  return movies;
}

function readCatalog() {
  try {
    var raw = fs.readFileSync(CATALOG_FILE, 'utf8');
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function writeCatalog(items) {
  fs.writeFileSync(CATALOG_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function readSettings() {
  try {
    var raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
    var parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    return {};
  }
}

function writeSettings(obj) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(obj, null, 2), 'utf8');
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

function getYoutubeApiKeys() {
  var combined = [];
  if (process.env.YOUTUBE_API_KEYS) {
    combined = combined.concat(parseApiKeyList(process.env.YOUTUBE_API_KEYS));
  }
  if (process.env.YOUTUBE_API_KEY) {
    combined = combined.concat(parseApiKeyList(process.env.YOUTUBE_API_KEY));
  }
  var settings = readSettings();
  if (Array.isArray(settings.youtubeApiKeys)) {
    combined = combined.concat(parseApiKeyList(settings.youtubeApiKeys));
  }
  if (typeof settings.youtubeApiKey === 'string') {
    combined = combined.concat(parseApiKeyList(settings.youtubeApiKey));
  }
  return parseApiKeyList(combined);
}

var activeYtKeyIndex = 0;

function fetchYoutubeWithFailover(buildUrlFn, callback) {
  var keys = getYoutubeApiKeys();
  if (!keys.length) {
    callback(new Error('No API key configured'), 400, null, '');
    return;
  }
  var startIdx = activeYtKeyIndex % keys.length;
  var attempt = 0;

  function tryNext() {
    if (attempt >= keys.length) {
      callback(new Error('API Key ทั้งหมดใช้งานไม่ได้ในขณะนี้'), 400, null, '');
      return;
    }
    var idx = (startIdx + attempt) % keys.length;
    var currentKey = keys[idx];
    attempt += 1;

    fetchHttpsJson(buildUrlFn(currentKey), function (err, statusCode, data) {
      if (!err && data && statusCode >= 200 && statusCode < 300 && !data.error) {
        activeYtKeyIndex = idx;
        callback(null, statusCode, data, currentKey);
        return;
      }
      if (attempt < keys.length) {
        tryNext();
        return;
      }
      var errMsg = (data && data.error && data.error.message)
        ? data.error.message
        : (err ? err.message : 'YouTube API Error');
      callback(new Error(errMsg), statusCode || 502, data, currentKey);
    });
  }

  tryNext();
}

var ytFeedCache = {};

function mapYoutubeApiItems(items) {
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

function fetchHttpsJson(targetUrl, callback) {
  var req = https.get(targetUrl, function (resp) {
    var chunks = [];
    resp.on('data', function (chunk) {
      chunks.push(chunk);
    });
    resp.on('end', function () {
      var raw = Buffer.concat(chunks).toString('utf8');
      try {
        var parsed = JSON.parse(raw);
        callback(null, resp.statusCode, parsed);
      } catch (err) {
        callback(new Error('Invalid JSON response from upstream'), resp.statusCode, null);
      }
    });
  });

  req.setTimeout(7000, function () {
    req.destroy(new Error('Request timeout'));
  });

  req.on('error', function (err) {
    callback(err, 502, null);
  });
}

function sendJson(res, statusCode, payload) {
  var body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, callback) {
  var chunks = [];
  var totalLen = 0;
  var aborted = false;

  req.on('data', function (chunk) {
    if (aborted) return;
    totalLen += chunk.length;
    if (totalLen > 65536) {
      aborted = true;
      callback(new Error('Payload too large'));
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', function () {
    if (aborted) return;
    try {
      var raw = Buffer.concat(chunks).toString('utf8');
      var parsed = raw ? JSON.parse(raw) : {};
      callback(null, parsed);
    } catch (err) {
      callback(new Error('Invalid JSON'));
    }
  });

  req.on('error', function (err) {
    if (!aborted) {
      aborted = true;
      callback(err);
    }
  });
}

function serveFileWithRanges(req, res, filePath) {
  fs.stat(filePath, function (err, stat) {
    if (err || !stat || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    var ext = path.extname(filePath).toLowerCase();

    if (ext === '.srt') {
      fs.readFile(filePath, 'utf8', function (readErr, srtData) {
        if (readErr) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Cannot read subtitle');
          return;
        }
        var vtt = convertSrtToVtt(srtData);
        var buf = Buffer.from(vtt, 'utf8');
        res.writeHead(200, {
          'Content-Type': 'text/vtt; charset=utf-8',
          'Content-Length': buf.length,
          'Access-Control-Allow-Origin': '*'
        });
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.end(buf);
        }
      });
      return;
    }

    var contentType = MIME_TYPES[ext] || 'application/octet-stream';
    var total = stat.size;
    var rangeHeader = req.headers.range;

    if (total === 0) {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': 0,
        'Accept-Ranges': 'bytes'
      });
      res.end();
      return;
    }

    if (rangeHeader && rangeHeader.indexOf('bytes=') === 0) {
      var rangeSpec = rangeHeader.replace(/^bytes=/, '').split(',')[0].trim();
      var parts = rangeSpec.split('-');
      var start;
      var end;

      if (parts[0] === '') {
        var suffixLen = parseInt(parts[1], 10);
        if (isNaN(suffixLen) || suffixLen <= 0) {
          res.writeHead(416, { 'Content-Range': 'bytes */' + total });
          res.end();
          return;
        }
        start = Math.max(0, total - suffixLen);
        end = total - 1;
      } else {
        start = parseInt(parts[0], 10);
        end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      }

      if (isNaN(start) || isNaN(end) || start < 0 || start >= total || end < start) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + total });
        res.end();
        return;
      }

      if (end >= total) {
        end = total - 1;
      }

      var chunkSize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': ext === '.m3u8' ? 'no-cache' : 'public, max-age=3600'
      });

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      var partialStream = fs.createReadStream(filePath, { start: start, end: end });
      req.on('close', function () {
        partialStream.destroy();
      });
      partialStream.on('error', function () {
        if (!res.headersSent) {
          res.writeHead(500);
        }
        res.end();
      });
      partialStream.pipe(res);
      return;
    }

    var cacheHeader = (ext === '.m3u8' || path.basename(filePath) === 'sw.js')
      ? 'no-cache'
      : 'public, max-age=3600';

    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheHeader
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    var fullStream = fs.createReadStream(filePath);
    req.on('close', function () {
      fullStream.destroy();
    });
    fullStream.on('error', function () {
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end();
    });
    fullStream.pipe(res);
  });
}

function handleApi(req, res, parsedUrl) {
  var pathname = parsedUrl.pathname;

  if (pathname === '/api/health' && req.method === 'GET') {
    sendJson(res, 200, { ok: true, node: process.version });
    return;
  }

  if (pathname === '/api/movies' && req.method === 'GET') {
    var localMovies = scanLocalMovies();
    var catalogMovies = readCatalog();
    var combined = catalogMovies.concat(localMovies);

    sendJson(res, 200, {
      movies: combined,
      serverInfo: {
        ips: getLanIps(),
        port: PORT,
        moviesDir: MOVIES_DIR
      }
    });
    return;
  }

  if (pathname === '/api/movies' && req.method === 'POST') {
    readJsonBody(req, function (err, body) {
      if (err) {
        sendJson(res, 400, { error: err.message });
        return;
      }

      var title = typeof body.title === 'string' ? body.title.trim() : '';
      var streamUrl = typeof body.streamUrl === 'string' ? body.streamUrl.trim() : '';
      var category = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'ลิงก์ภายนอก';
      var posterUrl = typeof body.posterUrl === 'string' ? body.posterUrl.trim() : '';
      var description = typeof body.description === 'string' ? body.description.trim() : '';
      var subtitleUrl = typeof body.subtitleUrl === 'string' ? body.subtitleUrl.trim() : '';

      if (!title || !streamUrl) {
        sendJson(res, 400, { error: 'กรุณากรอกชื่อเรื่องและลิงก์วิดีโอ (.mp4 หรือ .m3u8)' });
        return;
      }

      var lowerUrl = streamUrl.toLowerCase().split('?')[0];
      var ext = 'STREAM';
      if (lowerUrl.indexOf('.m3u8') !== -1) ext = 'HLS';
      else if (lowerUrl.indexOf('.mp4') !== -1) ext = 'MP4';
      else if (lowerUrl.indexOf('.mov') !== -1) ext = 'MOV';
      else if (lowerUrl.indexOf('.m4v') !== -1) ext = 'M4V';

      var newItem = {
        id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        source: 'custom',
        title: title,
        category: category,
        description: description || 'วิดีโอจากลิงก์ภายนอก (' + ext + ')',
        streamUrl: streamUrl,
        posterUrl: posterUrl,
        subtitles: subtitleUrl ? [{ url: subtitleUrl, label: 'ซับไตเติ้ล', srclang: 'th' }] : [],
        ext: ext,
        compatible: true
      };

      var items = readCatalog();
      items.unshift(newItem);
      writeCatalog(items);

      sendJson(res, 201, { movie: newItem });
    });
    return;
  }

  if (pathname === '/api/movies' && req.method === 'DELETE') {
    var id = parsedUrl.query && parsedUrl.query.id;
    if (!id) {
      sendJson(res, 400, { error: 'Missing id' });
      return;
    }

    var items = readCatalog();
    var nextItems = [];
    var removed = false;
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) {
        removed = true;
      } else {
        nextItems.push(items[i]);
      }
    }

    if (!removed) {
      sendJson(res, 404, { error: 'ไม่พบรายการ (ลบได้เฉพาะลิงก์ที่เพิ่มเอง)' });
      return;
    }

    writeCatalog(nextItems);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/yt-config' && req.method === 'GET') {
    var cfgKeys = getYoutubeApiKeys();
    sendJson(res, 200, {
      hasApiKey: cfgKeys.length > 0,
      keyCount: cfgKeys.length,
      activeKeyNumber: cfgKeys.length > 0 ? ((activeYtKeyIndex % cfgKeys.length) + 1) : 0
    });
    return;
  }

  if (pathname === '/api/yt-config' && req.method === 'POST') {
    readJsonBody(req, function (err, body) {
      if (err) {
        sendJson(res, 400, { error: err.message });
        return;
      }
      var nextKeys = parseApiKeyList(body.apiKeys !== undefined ? body.apiKeys : body.apiKey);
      var settings = readSettings();
      settings.youtubeApiKeys = nextKeys;
      settings.youtubeApiKey = nextKeys.length > 0 ? nextKeys[0] : '';
      writeSettings(settings);
      activeYtKeyIndex = 0;
      ytFeedCache = {};
      var allKeys = getYoutubeApiKeys();
      sendJson(res, 200, {
        ok: true,
        hasApiKey: allKeys.length > 0,
        keyCount: allKeys.length,
        activeKeyNumber: allKeys.length > 0 ? 1 : 0
      });
    });
    return;
  }

  if (pathname === '/api/yt-oembed' && req.method === 'GET') {
    var vid = parsedUrl.query && typeof parsedUrl.query.id === 'string' ? parsedUrl.query.id.trim() : '';
    if (!/^[a-zA-Z0-9_-]{11}$/.test(vid)) {
      sendJson(res, 400, { error: 'รหัสวิดีโอ YouTube ไม่ถูกต้อง' });
      return;
    }
    var oembedUrl = 'https://www.youtube.com/oembed?url=' +
      encodeURIComponent('https://www.youtube.com/watch?v=' + vid) + '&format=json';
    fetchHttpsJson(oembedUrl, function (err, statusCode, data) {
      if (err || statusCode < 200 || statusCode >= 300 || !data) {
        sendJson(res, 200, {
          id: vid,
          title: 'YouTube Video (' + vid + ')',
          author: 'YouTube',
          thumbnail: 'https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg'
        });
        return;
      }
      sendJson(res, 200, {
        id: vid,
        title: data.title || ('YouTube Video (' + vid + ')'),
        author: data.author_name || 'YouTube',
        thumbnail: data.thumbnail_url || ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg')
      });
    });
    return;
  }

  if (pathname === '/api/yt-feed' && req.method === 'GET') {
    var feedKeys = getYoutubeApiKeys();
    if (!feedKeys.length) {
      sendJson(res, 200, { videos: [], needsApiKey: true });
      return;
    }
    var catId = parsedUrl.query && typeof parsedUrl.query.categoryId === 'string' ? parsedUrl.query.categoryId.trim() : '';
    if (catId && !/^\d+$/.test(catId)) {
      catId = '';
    }
    var cacheKey = catId || 'all';
    var now = Date.now();
    if (ytFeedCache[cacheKey] && ytFeedCache[cacheKey].videos.length > 0 && (now - ytFeedCache[cacheKey].ts) < 300000) {
      sendJson(res, 200, { videos: ytFeedCache[cacheKey].videos, cached: true });
      return;
    }
    fetchYoutubeWithFailover(function (key) {
      return 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=TH&maxResults=20' +
        (catId ? ('&videoCategoryId=' + encodeURIComponent(catId)) : '') +
        '&key=' + encodeURIComponent(key);
    }, function (err, statusCode, data) {
      if (err || !data) {
        var fallback = ytFeedCache[cacheKey] ? ytFeedCache[cacheKey].videos : [];
        sendJson(res, 200, { videos: fallback, error: err ? err.message : 'โหลดฟีดไม่สำเร็จ' });
        return;
      }
      var videos = mapYoutubeApiItems(data.items);
      ytFeedCache[cacheKey] = { ts: Date.now(), videos: videos };
      sendJson(res, 200, { videos: videos, activeKeyNumber: (activeYtKeyIndex % feedKeys.length) + 1 });
    });
    return;
  }

  if (pathname === '/api/yt-search' && req.method === 'GET') {
    var q = parsedUrl.query && typeof parsedUrl.query.q === 'string' ? parsedUrl.query.q.trim() : '';
    if (!q) {
      sendJson(res, 400, { error: 'กรุณาพิมพ์คำค้นหา' });
      return;
    }
    var searchKeys = getYoutubeApiKeys();
    if (!searchKeys.length) {
      sendJson(res, 400, {
        needsApiKey: true,
        error: 'ยังไม่ได้ตั้งค่า YouTube Data API v3 Key (สามารถตั้งค่าได้ในปุ่ม API หรือวางลิงก์ YouTube โดยตรง)'
      });
      return;
    }
    fetchYoutubeWithFailover(function (key) {
      return 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=16&q=' +
        encodeURIComponent(q) + '&key=' + encodeURIComponent(key);
    }, function (err, statusCode, data, workingKey) {
      if (err || !data) {
        sendJson(res, statusCode >= 400 ? 400 : 502, { error: err ? err.message : 'เชื่อมต่อ YouTube Data API ไม่สำเร็จ' });
        return;
      }
      var baseVideos = mapYoutubeApiItems(data.items);
      if (!baseVideos.length) {
        sendJson(res, 200, { videos: [] });
        return;
      }
      var ids = [];
      for (var i = 0; i < baseVideos.length; i++) {
        ids.push(baseVideos[i].id);
      }
      var detailsUrl = 'https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=' +
        encodeURIComponent(ids.join(',')) + '&key=' + encodeURIComponent(workingKey);
      fetchHttpsJson(detailsUrl, function (dErr, dStatus, dData) {
        if (!dErr && dStatus >= 200 && dStatus < 300 && dData && Array.isArray(dData.items) && dData.items.length > 0) {
          sendJson(res, 200, { videos: mapYoutubeApiItems(dData.items) });
        } else {
          sendJson(res, 200, { videos: baseVideos });
        }
      });
    });
    return;
  }

  sendJson(res, 404, { error: 'API endpoint not found' });
}

function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST' && req.method !== 'DELETE') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  var parsedUrl = url.parse(req.url, true);
  var rawPathname = parsedUrl.pathname || '/';
  var pathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (pathname.indexOf('/api/') === 0) {
    handleApi(req, res, parsedUrl);
    return;
  }

  if (pathname.indexOf('/media/') === 0) {
    var relMedia = pathname.slice('/media/'.length);
    var mediaPath = path.join(MOVIES_DIR, relMedia);
    if (!isInsideDir(MOVIES_DIR, mediaPath)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    serveFileWithRanges(req, res, mediaPath);
    return;
  }

  var safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (pathname === '/youtube' || pathname === '/youtube.html' || pathname === '/yt') {
    safeRel = 'index.html';
  }
  var staticPath = path.join(PUBLIC_DIR, safeRel);
  if (!isInsideDir(PUBLIC_DIR, staticPath)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  serveFileWithRanges(req, res, staticPath);
}

ensureDirectories();

var server = http.createServer(handleRequest);
server.listen(PORT, '0.0.0.0', function () {
  var ips = getLanIps();
  console.log('');
  console.log('======================================================');
  console.log('  Tube12 — YouTube สำหรับ iOS 12 และต่ำกว่า');
  console.log('======================================================');
  console.log('  เปิดบนเครื่องนี้ : http://localhost:' + PORT);
  for (var i = 0; i < ips.length; i++) {
    console.log('  บน iPhone/iPad   : http://' + ips[i] + ':' + PORT);
  }
  console.log('  โฟลเดอร์วิดีโอในเครื่อง (.mp4/.m4v/.mov/.m3u8):');
  console.log('  ' + MOVIES_DIR);
  console.log('======================================================');
  console.log('');
});
