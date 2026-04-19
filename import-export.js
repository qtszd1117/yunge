/* ============================================
   import-export.js - 导入导出 + 酒馆兼容
   ============================================ */

// ============================================
// 完整导出
// ============================================
function exportFullData() {
  var totalMsgs = A.chats.reduce(function(s, c) { return s + (c.messages ? c.messages.length : 0); }, 0);
  var dateStr = new Date().toLocaleDateString('zh-CN').replace(/\//g, '-');
  var data = {
    api: A.api, params: A.params, appear: A.appear, theme: A.theme,
    chars: A.chars, personas: A.personas, worldbooks: A.worldbooks,
    regexRules: A.regexRules, presets: A.presets, saves: A.saves,
    chats: A.chats, activeChatId: A.activeChatId,
    savedAPIs: A.savedAPIs, plugins: A.plugins,
    quickReplies: A.quickReplies, chatGroups: A.chatGroups,
    _exportTime: new Date().toISOString(), _version: '2.0'
  };
  downloadFile(JSON.stringify(data, null, 2), '云歌导出_' + dateStr + '_' + A.chats.length + '对话.json');
  localStorage.setItem('yunge-last-backup', Date.now().toString());
  showToast('✅ 已导出全部数据');
}

// ============================================
// 完整导入
// ============================================
function importFullData() {
  openFileDialog('.json', function(data) {
    showImportDialog(data);
  });
}

function showImportDialog(data) {
  var counts = {
    chars: (data.chars || []).length,
    personas: (data.personas || []).length,
    worldbooks: (data.worldbooks || []).length,
    regexRules: (data.regexRules || []).length,
    presets: (data.presets || []).length,
    chats: (data.chats || []).length
  };

  showModal('📥 选择导入内容',
    '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">选择要导入的数据：</p>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="api" checked/> 🔌 API配置</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="chars" checked/> 🎭 角色卡 (' + counts.chars + ')</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="personas" checked/> 🎪 面具 (' + counts.personas + ')</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="worldbooks" checked/> 📖 世界书 (' + counts.worldbooks + ')</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="regexRules" checked/> 🔤 正则 (' + counts.regexRules + ')</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="presets" checked/> ⚙️ 预设 (' + counts.presets + ')</label>' +
    '<label style="display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;cursor:pointer;"><input type="checkbox" class="imp-check" value="chats" checked/> 💬 对话 (' + counts.chats + ')</label>' +
    '<div class="btn-group" style="margin-top:16px;">' +
      '<button class="btn btn-success" id="btn-exec-import">✅ 确认导入</button>' +
      '<button class="btn btn-secondary" id="btn-cancel-import">取消</button>' +
    '</div>'
  );

  // 存储数据引用
  window._importData = data;

  setTimeout(function() {
    document.getElementById('btn-exec-import').addEventListener('click', executeImport);
    document.getElementById('btn-cancel-import').addEventListener('click', hideModal);
  }, 100);
}

function executeImport() {
  var d = window._importData;
  if (!d) { hideModal(); return; }
  var checks = {};
  document.querySelectorAll('.imp-check').forEach(function(c) { checks[c.value] = c.checked; });

  if (checks.api && d.api) { Object.assign(A.api, d.api); if (d.params) Object.assign(A.params, d.params); if (d.appear) Object.assign(A.appear, d.appear); if (d.theme) A.theme = d.theme; }
  if (checks.chars && d.chars) A.chars = d.chars;
  if (checks.personas && d.personas) A.personas = d.personas;
  if (checks.worldbooks && d.worldbooks) A.worldbooks = d.worldbooks;
  if (checks.regexRules && d.regexRules) A.regexRules = d.regexRules;
  if (checks.presets && d.presets) A.presets = d.presets;
  if (checks.chats && d.chats) { A.chats = d.chats; A.activeChatId = d.activeChatId; }
  if (d.savedAPIs) A.savedAPIs = d.savedAPIs;
  if (d.plugins) A.plugins = d.plugins;
  if (d.quickReplies) A.quickReplies = d.quickReplies;
  if (d.chatGroups) A.chatGroups = d.chatGroups;

  normalizeChats();
  applyTheme();
  if (!A.chats.length) createChat();
  renderAllModules();
  saveState();
  window._importData = null;
  hideModal();
  showToast('✅ 导入完成');
}

// ============================================
// 手动存档
// ============================================
function manualSave() {
  var name = prompt('存档名:', '存档 ' + new Date().toLocaleString('zh-CN'));
  if (!name) return;
  var data = JSON.parse(JSON.stringify({
    api: A.api, params: A.params, appear: A.appear,
    chars: A.chars, personas: A.personas, worldbooks: A.worldbooks,
    regexRules: A.regexRules, presets: A.presets,
    chats: A.chats, activeChatId: A.activeChatId, theme: A.theme
  }));
  A.saves.push({ id: generateId(), name: name.trim(), time: Date.now(), data: data });
  saveState();
  renderSaveList();
  showToast('✅ 已存档');
}

function renderSaveList() {
  var el = document.getElementById('save-list');
  if (!el) return;
  if (!A.saves.length) { el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">无存档。</p>'; return; }
  el.innerHTML = '';
  A.saves.forEach(function(s) {
    var div = document.createElement('div');
    div.className = 'save-item';
    div.innerHTML =
      '<div class="save-info"><div class="save-name">💾 ' + escapeHtml(s.name) + '</div>' +
      '<div class="save-meta">' + new Date(s.time).toLocaleString('zh-CN') + '</div></div>' +
      '<div class="btn-group" style="margin:0;">' +
        '<button class="btn btn-primary" data-load-save="' + s.id + '" style="font-size:11px;">📥</button>' +
        '<button class="btn btn-danger" data-del-save="' + s.id + '" style="font-size:11px;">🗑️</button>' +
      '</div>';

    var loadBtn = div.querySelector('[data-load-save]');
    loadBtn.addEventListener('click', function() {
      var save = A.saves.find(function(x) { return x.id === s.id; });
      if (save) showImportDialog(save.data);
    });
    var delBtn = div.querySelector('[data-del-save]');
    delBtn.addEventListener('click', function() {
      A.saves = A.saves.filter(function(x) { return x.id !== s.id; });
      saveState();
      renderSaveList();
    });

    el.appendChild(div);
  });
}

// ============================================
// 酒馆格式导入
// ============================================
function importFromTavern() {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.multiple = true;
  input.onchange = async function(e) {
    var files = Array.from(e.target.files);
    if (!files.length) return;
    var results = { chars: 0, presets: 0, worldbooks: 0, regex: 0 };

    for (var i = 0; i < files.length; i++) {
      try {
        var text = await files[i].text();
        var data = JSON.parse(text);
        var r = convertTavernData(data, files[i].name);
        results.chars += r.chars;
        results.presets += r.presets;
        results.worldbooks += r.worldbooks;
        results.regex += r.regex;
      } catch (err) {
        showToast('❌ ' + files[i].name + ': ' + err.message);
      }
    }

    saveState();
    renderAllModules();

    var msg = '✅ 酒馆导入完成！';
    if (results.chars) msg += '\n🎭 角色卡: ' + results.chars;
    if (results.presets) msg += '\n⚙️ 预设: ' + results.presets;
    if (results.worldbooks) msg += '\n📖 世界书: ' + results.worldbooks;
    if (results.regex) msg += '\n🔤 正则: ' + results.regex;
    showToast(msg);
  };
  input.click();
}

function convertTavernData(data, fileName) {
  var result = { chars: 0, presets: 0, worldbooks: 0, regex: 0 };

  // 角色卡
  if (data.spec === 'chara_card_v2' || data.spec === 'chara_card_v3' || (data.data && data.data.name && data.data.description)) {
    var d = data.data || data;
    A.chars.push(convertTavernChar(d));
    result.chars++;
    return result;
  }

  // 简单角色卡
  if (data.name && (data.description || data.personality || data.first_mes) && !data.prompts && !data.entries) {
    A.chars.push(convertTavernChar(data));
    result.chars++;
    return result;
  }

  // 预设
  if (data.prompts && Array.isArray(data.prompts)) {
    A.presets.push({
      id: generateId(), name: data.name || '酒馆预设',
      temperature: data.temperature || 0.8, top_p: data.top_p || 0.95,
      max_tokens: data.openai_max_tokens || 0,
      frequency_penalty: data.frequency_penalty || 0,
      presence_penalty: data.presence_penalty || 0,
      promptModules: data.prompts.map(function(p) {
        return { name: p.name || '未命名', role: p.role || 'system', content: p.content || '', enabled: p.enabled !== false, marker: p.marker || false };
      })
    });
    result.presets++;
    return result;
  }

  // 世界书
  if (data.entries && typeof data.entries === 'object' && !data.prompts) {
    A.worldbooks.push(convertTavernWorldbook(data, fileName));
    WorldBookCache.invalidate();
    result.worldbooks++;
    return result;
  }

  // 正则
  if (data.findRegex || data.scriptName || data.pattern) {
    var rule = convertTavernRegex(data);
    if (rule) { A.regexRules.push(rule); result.regex++; }
    return result;
  }

  // 正则数组
  if (Array.isArray(data) && data.length && (data[0].findRegex || data[0].pattern || data[0].scriptName)) {
    data.forEach(function(r) {
      var rule = convertTavernRegex(r);
      if (rule) { A.regexRules.push(rule); result.regex++; }
    });
    return result;
  }

  // 完整备份
  if (data.chats || data.chars) {
    showImportDialog(data);
    return result;
  }

  showToast('❓ 无法识别: ' + fileName);
  return result;
}

function convertTavernChar(d) {
  var notes = [];
  if (d.description) notes.push(d.description);
  if (d.creator_notes) notes.push('[创作者备注]\n' + d.creator_notes);
  if (d.system_prompt) notes.push('[系统提示词]\n' + d.system_prompt);

  return {
    id: generateId(), type: 'single',
    name: d.name || '未命名',
    gender: d.gender || '', age: d.age || '',
    identity: d.scenario || '', appearance: '',
    personality: d.personality || '', speaking: '',
    backstory: '', likes: '', secrets: '',
    firstMessage: d.first_mes || '',
    examples: d.mes_example || '',
    notes: notes.join('\n\n')
  };
}

function convertTavernWorldbook(data, fileName) {
  var entries = [];
  var rawEntries = data.entries;
  if (Array.isArray(rawEntries)) {
    entries = rawEntries.map(convertTavernWBEntry);
  } else if (typeof rawEntries === 'object' && rawEntries !== null) {
    var keys = Object.keys(rawEntries);
    entries = keys.map(function(k) { return convertTavernWBEntry(rawEntries[k]); });
  }

  return {
    id: generateId(),
    name: data.name || fileName.replace(/\.json$/i, '') || '酒馆世界书',
    enabled: true,
    tokenBudget: data.token_budget || 2000,
    entries: entries
  };
}

function convertTavernWBEntry(e) {
  if (!e) return { name: '空', keywords: [], content: '', enabled: false, constant: false, position: 'after_char', priority: 0, depth: 4 };

  var keywords = [];
  if (Array.isArray(e.key)) keywords = e.key.filter(function(k) { return k && typeof k === 'string'; });
  else if (typeof e.key === 'string' && e.key.trim()) keywords = e.key.split(',').map(function(k) { return k.trim(); }).filter(function(k) { return k; });
  if (e.keywords) {
    var kw = Array.isArray(e.keywords) ? e.keywords : String(e.keywords).split(',').map(function(k) { return k.trim(); }).filter(function(k) { return k; });
    keywords = keywords.concat(kw);
  }
  keywords = keywords.filter(function(v, i, a) { return a.indexOf(v) === i; }); // 去重

  var position = 'after_char';
  var pos = e.position !== undefined ? e.position : e.injection_position;
  if (pos === 0) position = 'after_system';
  else if (pos === 1) position = 'after_char';
  else if (pos === 4) position = 'before_system';
  else if (pos === 5) position = 'after_jb';

  return {
    name: e.comment || e.name || (keywords.length ? keywords.slice(0, 3).join(',') : '未命名'),
    keywords: keywords, content: e.content || '',
    enabled: e.disable !== true && e.enabled !== false,
    constant: e.constant === true,
    position: position,
    priority: e.order || e.priority || 0,
    depth: e.depth || 4
  };
}

function convertTavernRegex(r) {
  var pattern = r.findRegex || r.pattern || r.find || '';
  if (!pattern) return null;
  var direction = r.placement || r.direction || 'output';
  if (direction === '1' || direction === 'OUT' || direction === 'md_display') direction = 'output';
  else if (direction === '0' || direction === 'IN') direction = 'input';
  else if (direction === '2') direction = 'both';

  return {
    id: generateId(), name: r.scriptName || r.name || '酒馆正则',
    pattern: pattern, flags: r.flags || 'gi',
    replace: r.replaceString !== undefined ? r.replaceString : (r.replace !== undefined ? r.replace : ''),
    direction: direction, enabled: r.disabled !== true
  };
}

// ============================================
// 导入单个对话
// ============================================
function importSingleChat() {
  openFileDialog('.json', function(data) {
    var chats = [];
    if (data.chats && Array.isArray(data.chats)) chats = data.chats;
    else if (data.id && data.messages) chats = [data];
    else { showToast('❌ 无法识别'); return; }

    chats.forEach(function(chat) {
      chat.id = generateId();
      if (!chat.wbIds) chat.wbIds = [];
      if (!chat.charIds) chat.charIds = [];
      if (!chat.messages) chat.messages = [];
      A.chats.push(chat);
    });

    A.activeChatId = chats[chats.length - 1].id;
    renderChatList();
    loadChat();
    saveState();
    if (window.innerWidth <= 768) document.getElementById('sidebar').classList.add('collapsed');
    showToast('✅ 已导入 ' + chats.length + ' 个对话');
  });
}


// ============================================
// 粘贴导入
// ============================================
function openPasteImport() {
  showModal('📋 粘贴导入',
    '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">把JSON内容粘贴到下方，系统会自动识别类型。</p>' +
    '<div class="form-group"><label>粘贴JSON内容</label>' +
    '<textarea id="paste-input" rows="12" placeholder="把JSON内容粘贴到这里..." style="font-size:12px;font-family:Consolas,monospace;"></textarea></div>' +
    '<div class="btn-group">' +
      '<button class="btn btn-primary" id="btn-analyze-paste">🔍 识别并导入</button>' +
      '<button class="btn btn-secondary" id="btn-cancel-paste">取消</button>' +
    '</div>' +
    '<div id="paste-result" style="margin-top:12px;"></div>'
  );

  setTimeout(function() {
    document.getElementById('btn-analyze-paste').addEventListener('click', function() {
      var raw = document.getElementById('paste-input').value.trim();
      if (!raw) { showToast('❌ 请粘贴内容'); return; }
      // 去掉BOM和代码块标记
      if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
      raw = raw.replace(/^```\w*\n?/, '').replace(/\n?```$/, '').trim();

      var data;
      try {
        data = JSON.parse(raw);
      } catch (e) {
        try { data = JSON.parse(raw.replace(/,\s*([}\]])/g, '$1')); }
        catch (e2) {
          document.getElementById('paste-result').innerHTML = '<span style="color:var(--danger);">❌ JSON格式错误: ' + escapeHtml(e.message) + '</span>';
          return;
        }
      }

      // 自动识别并导入
      var result = convertTavernData(data, '粘贴导入');
      saveState();
      renderAllModules();

      var msg = '✅ 导入完成！';
      if (result.chars) msg += ' 🎭' + result.chars + '角色卡';
      if (result.presets) msg += ' ⚙️' + result.presets + '预设';
      if (result.worldbooks) msg += ' 📖' + result.worldbooks + '世界书';
      if (result.regex) msg += ' 🔤' + result.regex + '正则';
      document.getElementById('paste-result').innerHTML = '<span style="color:var(--success);">' + msg + '</span>';
      showToast(msg);
    });
    document.getElementById('btn-cancel-paste').addEventListener('click', hideModal);
  }, 100);
}

// ============================================
// Chatbox导入
// ============================================
function importChatboxFile() {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,.json,.md';
  input.multiple = true;
  input.onchange = async function(e) {
    var files = Array.from(e.target.files);
    if (!files.length) return;
    var totalChats = 0;

    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      try {
        var text = await file.text();
        var fileName = file.name.replace(/\.[^.]+$/, '') || 'Chatbox导入';
        var messages = [];

        if (file.name.endsWith('.json')) {
          messages = parseChatboxJSON(text);
        } else {
          messages = parseChatboxTxt(text);
        }

        if (messages.length) {
          var newChat = {
            id: generateId(), name: fileName, messages: messages,
            systemPrompt: '', jailbreakPrompt: '', authorNote: '',
            anDepth: 4, ctxLimit: 0, charId: null, charIds: [],
            personaId: null, wbIds: [], arrangement: []
          };
          A.chats.push(newChat);
          A.activeChatId = newChat.id;
          totalChats++;
        }
      } catch (err) {
        showToast('❌ ' + file.name + ': ' + err.message);
      }
    }

    if (totalChats > 0) {
      renderChatList();
      loadChat();
      saveState();
      if (window.innerWidth <= 768) document.getElementById('sidebar').classList.add('collapsed');
      showToast('✅ 已导入 ' + totalChats + ' 个对话');
    } else {
      showToast('❌ 未找到可导入的对话');
    }
  };
  input.click();
}

function parseChatboxTxt(text) {
  var messages = [];
  var blocks = text.split(/[►▶]\s*/);
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i].trim();
    if (!b) continue;
    var role = '', content = '';
    if (/^USER\s*:/i.test(b)) { role = 'user'; content = b.replace(/^USER\s*:\s*/i, ''); }
    else if (/^ASSISTANT\s*:/i.test(b)) { role = 'ai'; content = b.replace(/^ASSISTANT\s*:\s*/i, ''); }
    else continue;
    content = content.trim();
    if (content) messages.push({ role: role, content: content });
  }
  return messages;
}

function parseChatboxJSON(text) {
  var data;
  try { data = JSON.parse(text); } catch (e) { return []; }
  var allMsgs = Array.isArray(data) ? data : [data];
  var messages = [];

  allMsgs.forEach(function(item) {
    if (item.role && item.contentParts) {
      var role = item.role === 'user' ? 'user' : (item.role === 'assistant' ? 'ai' : null);
      if (!role) return;
      var content = '';
      if (Array.isArray(item.contentParts)) {
        content = item.contentParts.filter(function(p) { return p.type === 'text' && p.text; }).map(function(p) { return p.text; }).join('\n');
      }
      content = content.replace(/\\n/g, '\n').trim();
      if (content) messages.push({ role: role, content: content });
    }
    if (item.messages && Array.isArray(item.messages)) {
      item.messages.forEach(function(m) {
        var role = m.role === 'user' ? 'user' : (m.role === 'assistant' ? 'ai' : null);
        if (!role) return;
        var content = '';
        if (m.contentParts && Array.isArray(m.contentParts)) {
          content = m.contentParts.filter(function(p) { return p.type === 'text'; }).map(function(p) { return p.text; }).join('\n');
        } else if (m.content) { content = m.content; }
        content = (content || '').replace(/\\n/g, '\n').trim();
        if (content) messages.push({ role: role, content: content });
      });
    }
  });

  return messages;
}
