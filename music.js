/* ============================================
   music.js - 音乐播放系统
   ============================================ */

var MusicPlayer = {
  currentTrack: null,
  isPlaying: false,
  volume: 0.5,
  style: 'mini',

  play: function(track) {
    if (!track || !track.url) return;
    var audio = document.getElementById('bgm-audio');
    if (!audio) return;
    if (this.currentTrack && this.currentTrack.id === track.id && this.isPlaying) return;

    this.currentTrack = track;
    audio.src = track.url;
    audio.volume = this.volume;
    audio.loop = true;
    var self = this;
    audio.play().then(function() {
      self.isPlaying = true;
      self.updateUI();
    }).catch(function() {
      showToast('🎵 点击页面任意位置开始播放');
      var playOnClick = function() {
        audio.play().then(function() {
          self.isPlaying = true;
          self.updateUI();
        }).catch(function() {});
        document.removeEventListener('click', playOnClick);
      };
      document.addEventListener('click', playOnClick, { once: true });
    });
  },

  stop: function() {
    var audio = document.getElementById('bgm-audio');
    if (audio) { audio.pause(); audio.currentTime = 0; }
    this.isPlaying = false;
    this.currentTrack = null;
    this.updateUI();
  },

  toggle: function() {
    var audio = document.getElementById('bgm-audio');
    if (!audio) return;
    if (this.isPlaying) { audio.pause(); this.isPlaying = false; }
    else { audio.play().catch(function() {}); this.isPlaying = true; }
    this.updateUI();
  },

  setVolume: function(v) {
    this.volume = v;
    var audio = document.getElementById('bgm-audio');
    if (audio) audio.volume = v;
  },

  updateUI: function() {
    var container = document.getElementById('music-player-ui');
    if (!container) return;
    if (!this.currentTrack || this.style === 'hidden') {
      container.style.display = 'none';
      return;
    }
    container.style.display = 'block';
    var t = this.currentTrack;
    var playIcon = this.isPlaying ? '⏸️' : '▶️';
    var self = this;

    container.innerHTML =
      '<div style="display:flex;align-items:center;gap:6px;padding:6px 12px;background:var(--bg-card);border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow);font-size:12px;color:var(--text-secondary);backdrop-filter:blur(8px);">' +
        '<button style="background:none;border:none;font-size:14px;cursor:pointer;" id="music-toggle">' + playIcon + '</button>' +
        '<span style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;">🎵 ' + escapeHtml(t.name || '未知') + '</span>' +
        '<input type="range" min="0" max="1" step="0.05" value="' + this.volume + '" id="music-volume" style="width:40px;height:3px;">' +
        '<button style="background:none;border:none;font-size:12px;cursor:pointer;color:var(--text-muted);" id="music-stop">✕</button>' +
      '</div>';

    document.getElementById('music-toggle').addEventListener('click', function() { self.toggle(); });
    document.getElementById('music-stop').addEventListener('click', function() { self.stop(); });
    document.getElementById('music-volume').addEventListener('input', function() { self.setVolume(parseFloat(this.value)); });
  }
};

function getMusicLibrary() {
  if (!A.appear.musicLibrary) A.appear.musicLibrary = [];
  return A.appear.musicLibrary;
}

function addMusicTrack() {
  showModal('🎵 添加音乐',
    '<div class="form-group"><label>音乐名称</label><input type="text" id="mt-name" placeholder="例：温柔的钢琴曲"/></div>' +
    '<div class="form-group"><label>艺术家/来源</label><input type="text" id="mt-artist" placeholder="例：BGM"/></div>' +
    '<div class="form-group"><label>方式一：上传本地文件</label>' +
      '<input type="file" id="mt-file" accept="audio/*" style="font-size:13px;"/>' +
      '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">支持 mp3、wav、ogg</div></div>' +
    '<div class="form-group"><label>方式二：在线链接</label>' +
      '<input type="text" id="mt-url" placeholder="https://example.com/music.mp3"/></div>' +
    '<div class="btn-group"><button class="btn btn-success" id="btn-save-music">💾 保存</button>' +
    '<button class="btn btn-secondary" id="btn-cancel-music">取消</button></div>'
  );

  setTimeout(function() {
    var fileInput = document.getElementById('mt-file');
    fileInput.addEventListener('change', function() {
      if (this.files[0] && !document.getElementById('mt-name').value) {
        document.getElementById('mt-name').value = this.files[0].name.replace(/\.[^.]+$/, '');
      }
    });

    document.getElementById('btn-save-music').addEventListener('click', function() {
      var name = document.getElementById('mt-name').value.trim();
      if (!name) { showToast('❌ 请填写名称'); return; }
      var artist = document.getElementById('mt-artist').value.trim();
      var urlInput = document.getElementById('mt-url').value.trim();
      var file = document.getElementById('mt-file').files[0];

      if (!urlInput && !file) { showToast('❌ 请上传文件或填入链接'); return; }

      var finishAdd = function(trackUrl) {
        var track = { id: generateId(), name: name, artist: artist, url: trackUrl, type: file ? 'local' : 'online' };
        getMusicLibrary().push(track);
        saveState();
        renderMusicLibrary();
        hideModal();
        showToast('✅ 已添加: ' + name);
      };

      if (file) {
        var reader = new FileReader();
        reader.onload = function(ev) { finishAdd(ev.target.result); };
        reader.readAsDataURL(file);
      } else {
        finishAdd(urlInput);
      }
    });

    document.getElementById('btn-cancel-music').addEventListener('click', hideModal);
  }, 200);
}

function renderMusicLibrary() {
  var el = document.getElementById('music-library');
  if (!el) return;
  var lib = getMusicLibrary();
  if (!lib.length) {
    el.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">无音乐</span>';
    return;
  }
  el.innerHTML = '';
  lib.forEach(function(t) {
    var isPlaying = MusicPlayer.currentTrack && MusicPlayer.currentTrack.id === t.id && MusicPlayer.isPlaying;
    var div = document.createElement('div');
    div.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--bg-input);border:1px solid ' + (isPlaying ? 'var(--accent)' : 'var(--border)') + ';border-radius:var(--radius-sm);margin-bottom:4px;font-size:12px;';
    div.innerHTML =
      '<button style="background:' + (isPlaying ? 'var(--accent)' : 'var(--bg-card)') + ';color:' + (isPlaying ? '#fff' : 'var(--text-secondary)') + ';border:1px solid var(--border);width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:12px;" data-play-track="' + t.id + '">' + (isPlaying ? '⏸' : '▶') + '</button>' +
      '<div style="flex:1;min-width:0;">' +
        '<div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + (isPlaying ? '🎵 ' : '') + escapeHtml(t.name) + '</div>' +
        '<div style="font-size:10px;color:var(--text-muted);">' + escapeHtml(t.artist || '') + ' · ' + (t.type === 'local' ? '本地' : '在线') + '</div>' +
      '</div>' +
      '<button style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:12px;" data-del-track="' + t.id + '">🗑️</button>';

    div.querySelector('[data-play-track]').addEventListener('click', function() {
      var track = getMusicLibrary().find(function(x) { return x.id === t.id; });
      if (track) {
        if (MusicPlayer.currentTrack && MusicPlayer.currentTrack.id === t.id) {
          MusicPlayer.toggle();
        } else {
          MusicPlayer.play(track);
        }
        renderMusicLibrary();
      }
    });

    div.querySelector('[data-del-track]').addEventListener('click', function() {
      var lib = getMusicLibrary();
      var idx = lib.findIndex(function(x) { return x.id === t.id; });
      if (idx >= 0) lib.splice(idx, 1);
      if (MusicPlayer.currentTrack && MusicPlayer.currentTrack.id === t.id) MusicPlayer.stop();
      saveState();
      renderMusicLibrary();
    });

    el.appendChild(div);
  });
}

function stopBGM() { MusicPlayer.stop(); }
