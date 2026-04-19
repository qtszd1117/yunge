/* ============================================
   playlist.js - 歌单系统
   ============================================ */

function getPlaylists() {
  if (!A.appear.playlists) A.appear.playlists = [];
  return A.appear.playlists;
}

function createPlaylist() {
  var lib = getMusicLibrary();
  var trackChecks = '';
  if (lib.length) {
    trackChecks = lib.map(function(t) {
      return '<label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;padding:4px 6px;margin-bottom:2px;background:var(--bg-card);border-radius:4px;">' +
        '<input type="checkbox" class="pl-track-check" value="' + t.id + '"/> 🎵 ' + escapeHtml(t.name) + '</label>';
    }).join('');
  } else {
    trackChecks = '<span style="font-size:12px;color:var(--text-muted);">音乐库为空，请先添加音乐</span>';
  }

  showModal('📋 新建歌单',
    '<div class="form-group"><label>歌单名称</label><input type="text" id="pl-name" placeholder="例：武侠风BGM"/></div>' +
    '<div class="form-group"><label>播放模式</label><select id="pl-mode">' +
      '<option value="sequential">🔁 顺序循环</option>' +
      '<option value="random">🔀 随机播放</option>' +
      '<option value="single">🔂 单曲循环</option>' +
    '</select></div>' +
    '<div class="form-group"><label>选择歌曲</label>' +
      '<div style="max-height:250px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px;">' + trackChecks + '</div></div>' +
    '<div class="btn-group"><button class="btn btn-success" id="btn-save-playlist">💾 保存</button><button class="btn btn-secondary" id="btn-cancel-playlist">取消</button></div>'
  );

  setTimeout(function() {
    document.getElementById('btn-save-playlist').addEventListener('click', function() {
      var name = document.getElementById('pl-name').value.trim();
      if (!name) { showToast('❌ 请填写名称'); return; }
      var mode = document.getElementById('pl-mode').value;
      var trackIds = [];
      document.querySelectorAll('.pl-track-check:checked').forEach(function(c) { trackIds.push(c.value); });
      getPlaylists().push({ id: generateId(), name: name, trackIds: trackIds, mode: mode });
      saveState(); renderPlaylistManager(); updatePlaylistSelect(); hideModal();
      showToast('✅ 歌单已创建: ' + name);
    });
    document.getElementById('btn-cancel-playlist').addEventListener('click', hideModal);
  }, 100);
}

function deletePlaylist(plId) {
  if (!confirm('删除此歌单？')) return;
  var pls = getPlaylists();
  var idx = pls.findIndex(function(x) { return x.id === plId; });
  if (idx >= 0) pls.splice(idx, 1);
  A.chats.forEach(function(c) { if (c.playlistId === plId) c.playlistId = null; });
  saveState(); renderPlaylistManager(); updatePlaylistSelect();
  showToast('✅ 歌单已删除');
}

function renderPlaylistManager() {
  var el = document.getElementById('playlist-manager');
  if (!el) return;
  var pls = getPlaylists();
  var lib = getMusicLibrary();

  if (!pls.length) { el.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">无歌单</span>'; return; }

  el.innerHTML = '';
  pls.forEach(function(pl) {
    var modeLabels = { sequential: '🔁顺序', random: '🔀随机', single: '🔂单曲' };
    var trackCount = pl.trackIds ? pl.trackIds.length : 0;

    var div = document.createElement('div');
    div.style.cssText = 'background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius);padding:12px;margin-bottom:8px;';
    div.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
        '<span style="flex:1;font-size:14px;font-weight:600;">📋 ' + escapeHtml(pl.name) + '</span>' +
        '<span style="font-size:11px;color:var(--text-muted);background:var(--bg-card);padding:2px 8px;border-radius:10px;">' + trackCount + '首</span>' +
        '<span style="font-size:10px;padding:2px 6px;border-radius:8px;background:var(--accent-dim);color:var(--accent);">' + (modeLabels[pl.mode] || '🔁顺序') + '</span>' +
      '</div>' +
      '<div style="padding-left:8px;border-left:2px solid var(--border);margin-bottom:8px;font-size:11px;color:var(--text-secondary);">' +
        (pl.trackIds || []).map(function(tid) {
          var track = lib.find(function(t) { return t.id === tid; });
          return track ? ('🎵 ' + escapeHtml(track.name)) : '';
        }).filter(function(x) { return x; }).join('<br>') +
      '</div>' +
      '<div class="btn-group" style="margin-top:0;">' +
        '<button class="btn btn-primary" data-play-playlist="' + pl.id + '" style="font-size:11px;">▶ 播放</button>' +
        '<button class="btn btn-danger" data-del-playlist="' + pl.id + '" style="font-size:11px;">🗑️</button>' +
      '</div>';

    div.querySelector('[data-play-playlist]').addEventListener('click', function() {
      playPlaylist(pl.id);
    });
    div.querySelector('[data-del-playlist]').addEventListener('click', function() {
      deletePlaylist(pl.id);
    });

    el.appendChild(div);
  });
}

function playPlaylist(plId) {
  var pl = getPlaylists().find(function(x) { return x.id === plId; });
  if (!pl || !pl.trackIds || !pl.trackIds.length) { showToast('❌ 歌单为空'); return; }
  var lib = getMusicLibrary();

  var trackIdx = 0;
  if (pl.mode === 'random') trackIdx = Math.floor(Math.random() * pl.trackIds.length);

  var track = lib.find(function(t) { return t.id === pl.trackIds[trackIdx]; });
  if (track) {
    MusicPlayer.play(track);
    MusicPlayer._playlistId = plId;
    MusicPlayer._playlistIdx = trackIdx;
    showToast('🎵 播放歌单: ' + pl.name);
  }

  // 监听播放结束，自动下一首
  var audio = document.getElementById('bgm-audio');
  if (audio) {
    audio.onended = function() {
      var pl2 = getPlaylists().find(function(x) { return x.id === plId; });
      if (!pl2) return;
      if (pl2.mode === 'single') { audio.currentTime = 0; audio.play(); return; }
      if (pl2.mode === 'random') {
        trackIdx = Math.floor(Math.random() * pl2.trackIds.length);
      } else {
        trackIdx = (trackIdx + 1) % pl2.trackIds.length;
      }
      var nextTrack = lib.find(function(t) { return t.id === pl2.trackIds[trackIdx]; });
      if (nextTrack) MusicPlayer.play(nextTrack);
    };
  }
}

function updatePlaylistSelect() {
  var sel = document.getElementById('chat-playlist-sel');
  if (!sel) return;
  var chat = getActiveChat();
  var pls = getPlaylists();
  sel.innerHTML = '<option value="">— 不绑定歌单 —</option>';
  pls.forEach(function(pl) {
    var count = pl.trackIds ? pl.trackIds.length : 0;
    var selected = chat && chat.playlistId === pl.id ? ' selected' : '';
    sel.innerHTML += '<option value="' + pl.id + '"' + selected + '>' + escapeHtml(pl.name) + ' (' + count + '首)</option>';
  });
}

function bindChatPlaylist(playlistId) {
  var chat = getActiveChat();
  if (!chat) return;
  chat.playlistId = playlistId || null;
  saveState();
  if (playlistId) playPlaylist(playlistId);
  else MusicPlayer.stop();
}
