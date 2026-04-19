/* ============================================
   storage.js - 存储引擎
   
   职责：
   - IndexedDB 分块读写
   - localStorage 保底
   - 防抖保存
   - 自动备份提醒
   - 撤销/重做系统
   ============================================ */

// ============================================
// 全局状态对象
// ============================================
const A = {
  api: { type: 'custom', url: '', key: '', model: 'gpt-4o', sessionOnly: false },
  params: { temperature: 0.8, top_p: 0.95, max_tokens: 0, stream: true, frequency_penalty: 0, presence_penalty: 0 },
  appear: {
    bgImage: '', bubbleOpacity: 0.85,
    userBubbleColor: '#5b8def', aiBubbleColor: '#ffffff',
    userTextColor: '#ffffff', aiTextColor: '#1a1a2e',
    fontSize: 14, themePack: '', bubbleStyle: '', customFont: '',
    uiAnimation: '', customCSS: '', playerStyle: 'mini',
    musicLibrary: [], playlists: [], fontLibrary: [], activeFontId: null
  },
  chars: [],
  personas: [],
  worldbooks: [],
  regexRules: [],
  presets: [],
  saves: [],
  savedAPIs: [],
  plugins: [],
  chats: [],
  chatGroups: [],
  activeChatId: null,
  quickReplies: [],  // 新增：快捷回复模板
  isGen: false,
  ctrl: null,
  theme: 'light',
  // 分页状态
  _displayedCount: 50,
  _pageSize: 50,
  // 临时编辑状态
  _editMsgIdx: null,
  _editMsgEl: null
};

// ============================================
// 工具函数
// ============================================
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message, duration) {
  duration = duration || 2200;
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  setTimeout(function() { el.classList.remove('show'); }, duration);
}

function downloadFile(data, filename) {
  var blob = new Blob([data], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function openFileDialog(accept, callback) {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.onchange = function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) {
      try {
        callback(JSON.parse(ev.target.result), file);
      } catch (err) {
        showToast('❌ 文件解析失败: ' + err.message);
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

// ============================================
// 防抖函数
// ============================================
function debounce(fn, delay) {
  var timer = null;
  return function() {
    var args = arguments;
    var self = this;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function() {
      fn.apply(self, args);
      timer = null;
    }, delay);
  };
}

// ============================================
// Token 估算（改进版）
// ============================================
function estimateTokens(text) {
  if (!text) return 0;
  var tokens = 0;
  var i = 0;
  while (i < text.length) {
    var code = text.charCodeAt(i);

    // CJK汉字
    if ((code >= 0x4E00 && code <= 0x9FFF) ||
        (code >= 0x3400 && code <= 0x4DBF) ||
        (code >= 0xF900 && code <= 0xFAFF)) {
      tokens += 1.5;
      i++;
      continue;
    }

    // 日文假名
    if ((code >= 0x3040 && code <= 0x309F) ||
        (code >= 0x30A0 && code <= 0x30FF)) {
      tokens += 1.5;
      i++;
      continue;
    }

    // ASCII字母数字：按单词计算
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || (code >= 48 && code <= 57)) {
      var wordEnd = i + 1;
      while (wordEnd < text.length) {
        var wc = text.charCodeAt(wordEnd);
        if (!((wc >= 65 && wc <= 90) || (wc >= 97 && wc <= 122) || (wc >= 48 && wc <= 57))) break;
        wordEnd++;
      }
      var wordLen = wordEnd - i;
      if (wordLen <= 3) tokens += 1;
      else if (wordLen <= 7) tokens += 1.3;
      else tokens += Math.ceil(wordLen / 4);
      i = wordEnd;
      continue;
    }

    // 空格
    if (code === 32) {
      tokens += 0.25;
      i++;
      continue;
    }

    // 其他ASCII（标点等）
    if (code < 128) {
      tokens += 0.5;
      i++;
      continue;
    }

    // 代理对（emoji等4字节字符）
    if (code >= 0xD800 && code <= 0xDBFF && i + 1 < text.length) {
      tokens += 2;
      i += 2;
    } else {
      tokens += 1;
      i++;
    }
  }
  return Math.ceil(tokens);
}

// ============================================
// IndexedDB 存储引擎
// ============================================
var DB_NAME = 'yunge-db';
var DB_VERSION = 2;
var STORE_NAME = 'appdata';
var _db = null;

function openDatabase() {
  return new Promise(function(resolve, reject) {
    if (_db) { resolve(_db); return; }
    var req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = function(e) {
      var db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = function(e) { _db = e.target.result; resolve(_db); };
    req.onerror = function(e) { reject(e.target.error); };
  });
}

// 分块写入
async function saveToDatabase() {
  var apiData = Object.assign({}, A.api);
  if (A.api.sessionOnly) {
    apiData.key = '';
  }

  try {
    var db = await openDatabase();
    var tx = db.transaction(STORE_NAME, 'readwrite');
    var store = tx.objectStore(STORE_NAME);

    // 配置数据
    store.put({
      api: apiData,
      params: A.params,
      appear: A.appear,
      theme: A.theme,
      savedAPIs: A.savedAPIs || [],
      chatGroups: A.chatGroups || [],
      quickReplies: A.quickReplies || []
    }, 'config');

    // 各模块数据
    store.put(A.chars, 'chars');
    store.put(A.personas, 'personas');
    store.put(A.worldbooks, 'worldbooks');
    store.put(A.regexRules, 'regexRules');
    store.put(A.presets, 'presets');
    store.put(A.saves, 'saves');
    store.put(A.plugins || [], 'plugins');

    // 对话索引（不含消息）
    var chatIndex = A.chats.map(function(c) {
      return {
        id: c.id, name: c.name, charId: c.charId, charIds: c.charIds,
        personaId: c.personaId, wbIds: c.wbIds,
        systemPrompt: c.systemPrompt, jailbreakPrompt: c.jailbreakPrompt,
        authorNote: c.authorNote, anDepth: c.anDepth, ctxLimit: c.ctxLimit,
        msgLimit: c.msgLimit, autoSummary: c.autoSummary,
        keepRecent: c.keepRecent, summaryText: c.summaryText,
        summaryMsgCount: c.summaryMsgCount,
        arrangement: c.arrangement,
        parentChatId: c.parentChatId, forkPoint: c.forkPoint,
        playlistId: c.playlistId, playMode: c.playMode,
        fontId: c.fontId, chatBgImage: c.chatBgImage,
        msgCount: c.messages ? c.messages.length : 0
      };
    });
    store.put(chatIndex, 'chatIndex');
    store.put(A.activeChatId, 'activeChatId');

    // 每个对话的消息单独存
    A.chats.forEach(function(c) {
      store.put(c.messages || [], 'chat_msg_' + c.id);
    });

    await new Promise(function(res, rej) {
      tx.oncomplete = res;
      tx.onerror = rej;
    });
  } catch (e) {
    console.warn('IndexedDB写入失败', e);
  }

  // localStorage保底（只存轻量数据）
  try {
    var lite = {
      api: A.api.sessionOnly ? Object.assign({}, A.api, { key: '' }) : A.api,
      params: A.params,
      appear: Object.assign({}, A.appear, { bgImage: '' }),
      theme: A.theme,
      activeChatId: A.activeChatId
    };
    localStorage.setItem('yunge-v2-lite', JSON.stringify(lite));
  } catch (e) { /* localStorage满了就算了 */ }
}

// 分块读取
async function loadFromDatabase() {
  try {
    var db = await openDatabase();
    var tx = db.transaction(STORE_NAME, 'readonly');
    var store = tx.objectStore(STORE_NAME);

    var getKey = function(key) {
      return new Promise(function(res) {
        var req = store.get(key);
        req.onsuccess = function() { res(req.result); };
        req.onerror = function() { res(null); };
      });
    };

    // 尝试新格式
    var config = await getKey('config');
    if (config) {
      if (config.api) Object.assign(A.api, config.api);
      if (config.params) Object.assign(A.params, config.params);
      if (config.appear) Object.assign(A.appear, config.appear);
      if (config.theme) A.theme = config.theme;
      A.savedAPIs = config.savedAPIs || [];
      A.chatGroups = config.chatGroups || [];
      A.quickReplies = config.quickReplies || [];

      A.chars = await getKey('chars') || [];
      A.personas = await getKey('personas') || [];
      A.worldbooks = await getKey('worldbooks') || [];
      A.regexRules = await getKey('regexRules') || [];
      A.presets = await getKey('presets') || [];
      A.saves = await getKey('saves') || [];
      A.plugins = await getKey('plugins') || [];
      A.activeChatId = await getKey('activeChatId');

      var chatIndex = await getKey('chatIndex') || [];
      A.chats = [];
      for (var i = 0; i < chatIndex.length; i++) {
        var ci = chatIndex[i];
        var msgs = await getKey('chat_msg_' + ci.id) || [];
        A.chats.push(Object.assign({}, ci, { messages: msgs }));
      }
      normalizeChats();
      return;
    }

    // 尝试旧格式（兼容v1数据）
    var oldState = await getKey('state');
    if (oldState) {
      applyLegacyData(oldState);
      return;
    }
  } catch (e) {
    console.warn('IndexedDB读取失败', e);
  }

  // 回退localStorage
  try {
    var raw = localStorage.getItem('yunge-v2-lite') ||
              localStorage.getItem('ai-engine-v11-lite') ||
              localStorage.getItem('ai-engine-v10');
    if (raw) {
      applyLegacyData(JSON.parse(raw));
    }
  } catch (e) {
    console.warn('localStorage读取失败', e);
  }
}

// 兼容旧数据
function applyLegacyData(d) {
  if (d.api) Object.assign(A.api, d.api);
  if (d.params) Object.assign(A.params, d.params);
  if (d.appear) Object.assign(A.appear, d.appear);
  A.chars = d.chars || [];
  A.personas = d.personas || [];
  A.worldbooks = d.worldbooks || [];
  A.regexRules = d.regexRules || [];
  A.presets = d.presets || [];
  A.saves = d.saves || [];
  A.savedAPIs = d.savedAPIs || [];
  A.plugins = d.plugins || [];
  if (d.chats) { A.chats = d.chats; normalizeChats(); }
  if (d.activeChatId) A.activeChatId = d.activeChatId;
  if (d.theme) A.theme = d.theme;
}

// 确保对话数据完整
function normalizeChats() {
  A.chats.forEach(function(c) {
    if (!c.wbIds) c.wbIds = [];
    if (!c.charIds) c.charIds = [];
    if (c.charId && !c.charIds.length) { c.charIds = [c.charId]; }
    if (c.authorNote === undefined) c.authorNote = '';
    if (c.anDepth === undefined) c.anDepth = 4;
    if (c.ctxLimit === undefined) c.ctxLimit = 0;
    if (c.msgLimit === undefined) c.msgLimit = 0;
    if (!c.arrangement) c.arrangement = [];
    if (!c.messages) c.messages = [];
  });
}

// ============================================
// 保存入口（三种速度）
// ============================================

// 立即保存（删除、清空等关键操作）
function saveStateNow() {
  saveToDatabase();
  updateSidebarStats();
}

// 普通保存
function saveState() {
  saveToDatabase();
  updateSidebarStats();
}

// 延迟保存（频繁操作如滑块拖动）
var debouncedSaveState = debounce(saveState, 800);

// 中等延迟（切换绑定等）
var saveStateSoon = debounce(saveState, 300);

// 提示词面板的防抖保存
var debouncedSavePrompts = debounce(function() {
  var c = getActiveChat();
  if (!c) return;
  c.systemPrompt = document.getElementById('chat-sys').value;
  c.jailbreakPrompt = document.getElementById('chat-jb').value;
  c.authorNote = document.getElementById('chat-an').value;
  c.anDepth = parseInt(document.getElementById('chat-an-depth').value) || 4;
  c.ctxLimit = parseInt(document.getElementById('chat-ctx').value) || 0;
  c.msgLimit = parseInt(document.getElementById('chat-msg-limit').value) || 0;
  var summaryCheck = document.getElementById('chat-auto-summary');
  if (summaryCheck) c.autoSummary = summaryCheck.checked;
  var keepRecent = document.getElementById('chat-keep-recent');
  if (keepRecent) c.keepRecent = parseInt(keepRecent.value) || 20;
  var summaryText = document.getElementById('chat-summary-text');
  if (summaryText) c.summaryText = summaryText.value;
  saveState();
}, 800);

// ============================================
// 获取当前对话
// ============================================
function getActiveChat() {
  return A.chats.find(function(c) { return c.id === A.activeChatId; });
}

// ============================================
// 侧边栏统计
// ============================================
function updateSidebarStats() {
  var el = document.getElementById('sidebar-stats');
  if (!el) return;
  var totalMsgs = A.chats.reduce(function(s, c) {
    return s + (c.messages ? c.messages.length : 0);
  }, 0);
  el.textContent = '💬' + A.chats.length + '对话 · 📝' + totalMsgs + '消息 · 🎭' + A.chars.length + '角色';
}

// ============================================
// 撤销/重做系统
// ============================================
var UndoManager = {
  undoStack: [],
  redoStack: [],
  maxSize: 20,

  record: function(action) {
    this.undoStack.push(action);
    if (this.undoStack.length > this.maxSize) this.undoStack.shift();
    this.redoStack = [];
    this.updateButtons();
  },

  undo: function() {
    if (!this.undoStack.length) return;
    var action = this.undoStack.pop();
    var chat = A.chats.find(function(c) { return c.id === action.chatId; });
    if (!chat) { this.updateButtons(); return; }

    switch (action.type) {
      case 'delete':
        chat.messages.splice(action.msgIdx, 0, action.oldData);
        this.redoStack.push(action);
        break;
      case 'edit':
        var editMsg = chat.messages[action.msgIdx];
        if (editMsg) {
          action.newData = editMsg.content;
          editMsg.content = action.oldData;
          if (editMsg.swipes && editMsg.swipes[editMsg.swipeIdx || 0] !== undefined) {
            editMsg.swipes[editMsg.swipeIdx || 0] = action.oldData;
          }
          this.redoStack.push(action);
        }
        break;
      case 'add':
        if (action.count) {
          action.removedMsgs = chat.messages.splice(action.msgIdx, action.count);
        } else {
          action.removedMsgs = chat.messages.splice(action.msgIdx, 1);
        }
        this.redoStack.push(action);
        break;
      case 'clear':
        chat.messages = action.oldData;
        this.redoStack.push(action);
        break;
    }

    saveStateNow();
    if (chat.id === A.activeChatId && typeof loadChat === 'function') loadChat();
    this.updateButtons();
    showToast('↩ 已撤销');
  },

  redo: function() {
    if (!this.redoStack.length) return;
    var action = this.redoStack.pop();
    var chat = A.chats.find(function(c) { return c.id === action.chatId; });
    if (!chat) { this.updateButtons(); return; }

    switch (action.type) {
      case 'delete':
        chat.messages.splice(action.msgIdx, 1);
        this.undoStack.push(action);
        break;
      case 'edit':
        var editMsg = chat.messages[action.msgIdx];
        if (editMsg) {
          action.oldData = editMsg.content;
          editMsg.content = action.newData;
          if (editMsg.swipes && editMsg.swipes[editMsg.swipeIdx || 0] !== undefined) {
            editMsg.swipes[editMsg.swipeIdx || 0] = action.newData;
          }
          this.undoStack.push(action);
        }
        break;
      case 'add':
        if (action.removedMsgs) {
          chat.messages.splice.apply(chat.messages, [action.msgIdx, 0].concat(action.removedMsgs));
        }
        this.undoStack.push(action);
        break;
      case 'clear':
        action.oldData = chat.messages.slice();
        chat.messages = [];
        this.undoStack.push(action);
        break;
    }

    saveStateNow();
    if (chat.id === A.activeChatId && typeof loadChat === 'function') loadChat();
    this.updateButtons();
    showToast('↪ 已重做');
  },

  updateButtons: function() {
    var ub = document.getElementById('undo-btn');
    var rb = document.getElementById('redo-btn');
    if (ub) ub.disabled = !this.undoStack.length;
    if (rb) rb.disabled = !this.redoStack.length;
  }
};

// ============================================
// 自动备份提醒
// ============================================
function checkBackupReminder() {
  var lastBackup = localStorage.getItem('yunge-last-backup');
  var now = Date.now();
  var threeDays = 3 * 24 * 60 * 60 * 1000;

  var totalMsgs = A.chats.reduce(function(s, c) {
    return s + (c.messages ? c.messages.length : 0);
  }, 0);

  if (!lastBackup) {
    if (totalMsgs > 20) {
      showBackupReminder('你还没有备份过数据！建议立即导出备份。');
    }
    return;
  }

  var elapsed = now - parseInt(lastBackup);
  if (elapsed > threeDays && totalMsgs > 10) {
    var days = Math.floor(elapsed / (24 * 60 * 60 * 1000));
    showBackupReminder('已经 ' + days + ' 天没有备份了（' + totalMsgs + ' 条消息）。建议导出备份。');
  }
}

function showBackupReminder(msg) {
  if (document.getElementById('backup-reminder')) return;

  var div = document.createElement('div');
  div.id = 'backup-reminder';
  div.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);background:var(--bg-card);border:1px solid var(--warning);border-radius:var(--radius);padding:12px 20px;box-shadow:var(--shadow-lg);z-index:9998;max-width:90vw;display:flex;align-items:center;gap:12px;font-size:13px;animation:msgIn .3s ease;';
  div.innerHTML =
    '<span style="font-size:20px;">💾</span>' +
    '<div style="flex:1;">' +
      '<div style="font-weight:600;color:var(--warning);margin-bottom:2px;">备份提醒</div>' +
      '<div style="color:var(--text-secondary);font-size:12px;">' + escapeHtml(msg) + '</div>' +
    '</div>' +
    '<button class="btn btn-primary" id="btn-quick-backup" style="font-size:11px;white-space:nowrap;">立即备份</button>' +
    '<button style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:16px;padding:4px;" id="btn-dismiss-backup">✕</button>';
  document.body.appendChild(div);

  document.getElementById('btn-quick-backup').addEventListener('click', doQuickBackup);
  document.getElementById('btn-dismiss-backup').addEventListener('click', dismissBackupReminder);
}

function dismissBackupReminder() {
  var el = document.getElementById('backup-reminder');
  if (el) el.remove();
}

function doQuickBackup() {
  var dateStr = new Date().toLocaleDateString('zh-CN').replace(/\//g, '-');
  var totalMsgs = A.chats.reduce(function(s, c) {
    return s + (c.messages ? c.messages.length : 0);
  }, 0);

  var data = {
    api: A.api, params: A.params, appear: A.appear, theme: A.theme,
    chars: A.chars, personas: A.personas, worldbooks: A.worldbooks,
    regexRules: A.regexRules, presets: A.presets,
    chats: A.chats, activeChatId: A.activeChatId,
    savedAPIs: A.savedAPIs || [], plugins: A.plugins || [],
    quickReplies: A.quickReplies || [],
    _backupTime: new Date().toISOString()
  };

  downloadFile(
    JSON.stringify(data),
    '云歌备份_' + dateStr + '_' + A.chats.length + '对话_' + totalMsgs + '消息.json'
  );

  localStorage.setItem('yunge-last-backup', Date.now().toString());
  dismissBackupReminder();
  showToast('✅ 备份完成！共 ' + A.chats.length + ' 个对话');
}

// ============================================
// 网络状态检测
// ============================================
window.addEventListener('online', function() {
  var el = document.getElementById('network-toast');
  el.textContent = '🟢 网络已恢复';
  el.className = 'network-toast show online';
  setTimeout(function() { el.classList.remove('show'); }, 3000);
});

window.addEventListener('offline', function() {
  var el = document.getElementById('network-toast');
  el.textContent = '🔴 网络已断开';
  el.className = 'network-toast show';
});

// 页面关闭前保存
window.addEventListener('beforeunload', function() {
  saveStateNow();
});
