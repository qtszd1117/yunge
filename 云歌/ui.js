/* ============================================
   ui.js - 界面交互
   
   职责：
   - 所有按钮事件绑定
   - 页面切换
   - 主题切换
   - 快捷键
   - 右键菜单
   - 弹窗管理
   - 外观设置
   ============================================ */

// ============================================
// 弹窗管理（统一的弹窗系统）
// ============================================
function showModal(title, bodyHTML) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  document.getElementById('modal-main').classList.add('show');
}

function hideModal() {
  document.getElementById('modal-main').classList.remove('show');
}

// ============================================
// 页面切换
// ============================================
function switchPage(pageName) {
  document.querySelectorAll('.page').forEach(function(p) { p.classList.remove('active'); });
  document.querySelectorAll('.nav-item[data-page]').forEach(function(n) { n.classList.remove('active'); });

  var page = document.getElementById('page-' + pageName);
  var nav = document.querySelector('.nav-item[data-page="' + pageName + '"]');
  if (page) page.classList.add('active');
  if (nav) nav.classList.add('active');

  var titles = {
    chat: '💬 ' + (getActiveChat() ? getActiveChat().name : '对话'),
    characters: '🎭 角色卡', persona: '🎪 面具', worldbook: '📖 世界书',
    preset: '⚙️ 预设', regex: '🔤 正则', api: '🔌 API设置', arranger: '🎼 编排器',
    appearance: '🎨 外观', saves: '💾 存档', plugins: '🧩 插件', guide: '📚 使用指南'
  };
  document.getElementById('page-title').textContent = titles[pageName] || pageName;

  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.add('collapsed');
  }
}

// ============================================
// 主题
// ============================================
function applyTheme() {
  document.documentElement.setAttribute('data-theme', A.theme);
}

function toggleTheme() {
  A.theme = A.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveState();
  showToast(A.theme === 'dark' ? '🌙 暗色模式' : '☀️ 亮色模式');
}

// ============================================
// 侧边栏
// ============================================
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
}

// ============================================
// 搜索栏
// ============================================
function toggleSearch() {
  var bar = document.getElementById('search-bar');
  bar.classList.toggle('show');
  if (bar.classList.contains('show')) {
    document.getElementById('search-input').focus();
  } else {
    clearSearchHighlights();
  }
}

// ============================================
// 外观设置
// ============================================
function applyAppearance() {
  var a = A.appear;
  var bg = document.getElementById('chat-bg');
  bg.style.backgroundImage = a.bgImage ? 'url(' + a.bgImage + ')' : 'none';
  bg.style.opacity = a.bgImage ? '1' : '0';

  var hexToRGBA = function(hex, alpha) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  };

  document.documentElement.style.setProperty('--user-bubble', hexToRGBA(a.userBubbleColor, a.bubbleOpacity));
  document.documentElement.style.setProperty('--ai-bubble', hexToRGBA(a.aiBubbleColor, a.bubbleOpacity));
  document.documentElement.style.setProperty('--user-text-color', a.userTextColor || '#ffffff');
  document.documentElement.style.setProperty('--ai-text-color', a.aiTextColor || '#1a1a2e');
  document.querySelectorAll('.msg-bubble').forEach(function(b) { b.style.fontSize = a.fontSize + 'px'; });
}

function restoreAppearanceUI() {
  var a = A.appear;
  var setVal = function(id, val) { var el = document.getElementById(id); if (el) el.value = val; };
  setVal('bubble-opacity', a.bubbleOpacity);
  setVal('user-bubble-color', a.userBubbleColor);
  setVal('ai-bubble-color', a.aiBubbleColor);
  setVal('user-text-color', a.userTextColor || '#ffffff');
  setVal('ai-text-color', a.aiTextColor || '#1a1a2e');
  setVal('font-size', a.fontSize);
  document.querySelectorAll('#page-appearance input[type="range"]').forEach(updateSliderDisplay);
  var utp = document.getElementById('utp');
  var atp = document.getElementById('atp');
  if (utp) utp.style.color = a.userTextColor || '#ffffff';
  if (atp) atp.style.color = a.aiTextColor || '#1a1a2e';
}

function updateBubbleSettings() {
  var a = A.appear;
  a.bubbleOpacity = parseFloat(document.getElementById('bubble-opacity').value);
  a.userBubbleColor = document.getElementById('user-bubble-color').value;
  a.aiBubbleColor = document.getElementById('ai-bubble-color').value;
  a.fontSize = parseFloat(document.getElementById('font-size').value);

  var utc = document.getElementById('user-text-color');
  var atc = document.getElementById('ai-text-color');
  if (utc) a.userTextColor = utc.value;
  if (atc) a.aiTextColor = atc.value;

  var utp = document.getElementById('utp');
  var atp = document.getElementById('atp');
  if (utp) utp.style.color = a.userTextColor;
  if (atp) atp.style.color = a.aiTextColor;

  document.querySelector('#bubble-opacity').parentElement.querySelector('.slider-value').textContent = a.bubbleOpacity.toFixed(2);
  document.querySelector('#font-size').parentElement.querySelector('.slider-value').textContent = a.fontSize + 'px';
  applyAppearance();
  debouncedSaveState();
}

// ============================================
// 快捷设置面板
// ============================================
function openQuickSettings() {
  document.getElementById('quick-settings').classList.add('open');
  document.getElementById('q-model').value = A.api.model;
  document.getElementById('q-temp').value = A.params.temperature;
  document.getElementById('q-topp').value = A.params.top_p;
  document.getElementById('q-maxt').value = A.params.max_tokens;
  var qStream = document.getElementById('q-stream');
  if (qStream) qStream.checked = A.params.stream !== false;
  document.querySelectorAll('#quick-settings input[type="range"]').forEach(updateSliderDisplay);
}

function closeQuickSettings() {
  document.getElementById('quick-settings').classList.remove('open');
}

function syncQuickSettings() {
  A.api.model = document.getElementById('q-model').value.trim();
  A.params.temperature = parseFloat(document.getElementById('q-temp').value);
  A.params.top_p = parseFloat(document.getElementById('q-topp').value);
  A.params.max_tokens = parseInt(document.getElementById('q-maxt').value);
  var qStream = document.getElementById('q-stream');
  if (qStream) A.params.stream = qStream.checked;
  saveState();
}

// ============================================
// 渲染所有模块
// ============================================
function renderAllModules() {
  renderChatList();
  loadChat();
  renderCharGrid();
  renderPersonaGrid();
  renderWorldBookList();
  renderPresetGrid();
  renderRegexList();
  renderArranger();
  renderSaveList();
  renderSavedAPIs();
  renderPluginList();
  renderThemePackButtons();
  renderMusicLibrary();
  renderFontLibrary();
  renderPlaylistManager();
  updatePlaylistSelect();
  updateFontSelect();
  updateSidebarStats();
}

// ============================================
// 恢复UI状态
// ============================================
function restoreUIState() {
  var setVal = function(id, val) { var el = document.getElementById(id); if (el) el.value = val; };
  setVal('api-type', A.api.type || 'custom');
  setVal('api-url', A.api.url);
  setVal('api-key', A.api.key);
  setVal('api-model', A.api.model);
  setVal('p-temp', A.params.temperature);
  setVal('p-topp', A.params.top_p);
  setVal('p-maxt', A.params.max_tokens);
  setVal('p-freqp', A.params.frequency_penalty);
  setVal('p-presp', A.params.presence_penalty);
  var streamCheck = document.getElementById('p-stream');
  if (streamCheck) streamCheck.checked = A.params.stream !== false;
  document.querySelectorAll('#page-api input[type="range"]').forEach(updateSliderDisplay);
  restoreAppearanceUI();
  if (A.appear.themePack) applyThemePack(A.appear.themePack);
}

// ============================================
// 右键菜单
// ============================================
var _contextMenu = null;

function showContextMenu(x, y, items) {
  hideContextMenu();
  var menu = document.createElement('div');
  menu.className = 'context-menu';

  items.forEach(function(item) {
    if (item === '---') {
      menu.innerHTML += '<div class="context-menu-divider"></div>';
      return;
    }
    var div = document.createElement('div');
    div.className = 'context-menu-item';
    div.textContent = item.icon + ' ' + item.label;
    div.addEventListener('click', function() { hideContextMenu(); item.action(); });
    menu.appendChild(div);
  });

  document.body.appendChild(menu);
  var rect = menu.getBoundingClientRect();
  if (x + rect.width > window.innerWidth) x = window.innerWidth - rect.width - 8;
  if (y + rect.height > window.innerHeight) y = window.innerHeight - rect.height - 8;
  menu.style.left = Math.max(8, x) + 'px';
  menu.style.top = Math.max(8, y) + 'px';
  _contextMenu = menu;

  setTimeout(function() {
    document.addEventListener('click', hideContextMenu, { once: true });
  }, 10);
}

function hideContextMenu() {
  if (_contextMenu) { _contextMenu.remove(); _contextMenu = null; }
}


// ============================================
// 对话专属背景
// ============================================
function applyChatBg(chat) {
  var bg = document.getElementById('chat-bg');
  var preview = document.getElementById('chat-bg-preview');

  if (chat && chat.chatBgImage) {
    bg.style.backgroundImage = 'url(' + chat.chatBgImage + ')';
    bg.style.opacity = '1';
    if (preview) { preview.style.display = 'block'; preview.style.backgroundImage = 'url(' + chat.chatBgImage + ')'; }
  } else {
    // 使用全局背景
    var globalBg = A.appear.bgImage;
    if (globalBg) {
      bg.style.backgroundImage = 'url(' + globalBg + ')';
      bg.style.opacity = '1';
    } else {
      bg.style.backgroundImage = 'none';
      bg.style.opacity = '0';
    }
    if (preview) preview.style.display = 'none';
  }
}

// ============================================
// 绑定所有事件（核心！）
// ============================================
function bindAllEvents() {

  // --- 侧边栏 ---
  document.getElementById('sidebar-close-btn').addEventListener('click', toggleSidebar);
  document.getElementById('sidebar-open-btn').addEventListener('click', toggleSidebar);

  // 导航项
  document.querySelectorAll('.nav-item[data-page]').forEach(function(item) {
    item.addEventListener('click', function() { switchPage(this.dataset.page); });
  });

  // 对话操作
  document.getElementById('btn-new-chat').addEventListener('click', createChat);
  document.getElementById('btn-import-chat').addEventListener('click', importSingleChat);
  document.getElementById('btn-new-group').addEventListener('click', createChatGroup);
  document.getElementById('chat-search').addEventListener('input', function() { renderChatList(); });

  // 主题切换
  document.getElementById('btn-toggle-theme').addEventListener('click', toggleTheme);

  // 酒馆导入
  document.getElementById('btn-tavern-import').addEventListener('click', importFromTavern);

  // --- 顶栏 ---
  document.getElementById('btn-search').addEventListener('click', toggleSearch);
  document.getElementById('btn-quick-settings').addEventListener('click', openQuickSettings);
  document.getElementById('btn-prompt-preview').addEventListener('click', showPromptPreview);
  document.getElementById('btn-chat-stats').addEventListener('click', showChatStats);
  document.getElementById('btn-clear-chat').addEventListener('click', clearChat);
  document.getElementById('btn-export-novel').addEventListener('click', exportNovel);

  // --- 提示词面板 ---
  document.getElementById('prompt-toggle').addEventListener('click', togglePromptPanel);

  // 提示词输入防抖保存
  ['chat-sys', 'chat-jb', 'chat-an'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', debouncedSavePrompts);
  });

  // 滑块
  ['chat-an-depth', 'chat-ctx', 'chat-msg-limit', 'chat-keep-recent'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', function() { updateSliderDisplay(this); debouncedSavePrompts(); });
    }
  });

  // 自动总结开关
  document.getElementById('chat-auto-summary').addEventListener('change', function() {
    document.getElementById('summary-settings').style.display = this.checked ? 'block' : 'none';
    debouncedSavePrompts();
  });

  document.getElementById('btn-gen-summary').addEventListener('click', generateSummary);
  document.getElementById('btn-clear-summary').addEventListener('click', function() {
    var c = getActiveChat();
    if (c) { c.summaryText = ''; document.getElementById('chat-summary-text').value = ''; saveState(); showToast('✅ 已清除'); }
  });

  // 面具选择
  document.getElementById('chat-persona-sel').addEventListener('change', function() {
    var c = getActiveChat();
    if (c) { c.personaId = this.value || null; saveStateSoon(); }
  });

  // 模板按钮
  document.querySelectorAll('.tpl-btn').forEach(function(btn) {
    btn.addEventListener('click', function() { loadTemplate(this.dataset.tpl); });
  });

  // --- 搜索栏 ---
  document.getElementById('btn-do-search').addEventListener('click', searchMessages);
  document.getElementById('btn-clear-search').addEventListener('click', function() { clearSearchHighlights(); toggleSearch(); });
  document.getElementById('search-input').addEventListener('keydown', function(e) { if (e.key === 'Enter') searchMessages(); });

  // --- 加载更多 ---
  document.getElementById('btn-load-more').addEventListener('click', loadMoreMessages);

  // --- 聊天导航 ---
  document.getElementById('btn-go-top').addEventListener('click', scrollToTop);
  document.getElementById('btn-go-bottom').addEventListener('click', scrollToBottom);
  document.getElementById('btn-go-prev').addEventListener('click', function() {
    var msgs = document.querySelectorAll('#chat-messages .message');
    var container = document.getElementById('chat-messages');
    var st = container.scrollTop;
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].offsetTop - container.offsetTop < st - 10) { msgs[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    }
    container.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.getElementById('btn-go-next').addEventListener('click', function() {
    var msgs = document.querySelectorAll('#chat-messages .message');
    var container = document.getElementById('chat-messages');
    var st = container.scrollTop;
    for (var i = 0; i < msgs.length; i++) {
      if (msgs[i].offsetTop - container.offsetTop > st + 50) { msgs[i].scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    }
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  });

  // --- 输入区域 ---
  var userInput = document.getElementById('user-input');
  userInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); sendMessage(); }
  });
  userInput.addEventListener('input', function() {
    autoResizeInput(this);
    // 更新字数统计
    var info = document.getElementById('input-info');
    if (info) {
      if (this.value.length > 0) {
        info.textContent = this.value.length + '字 ~' + estimateTokens(this.value) + 'tok';
        info.style.opacity = '1';
      } else {
        info.style.opacity = '0';
      }
    }
  });

  document.getElementById('send-btn').addEventListener('click', function() { sendMessage(); });
  document.getElementById('stop-btn').addEventListener('click', stopGenerating);

  // --- 角色卡页 ---
  document.getElementById('btn-char-single').addEventListener('click', function() { openCharEditor('single'); });
  document.getElementById('btn-char-group').addEventListener('click', function() { openCharEditor('group'); });
  document.getElementById('btn-char-import-json').addEventListener('click', importCharJSON);
  document.getElementById('btn-char-import-png').addEventListener('click', importPNGChar);
  document.getElementById('btn-char-export-all').addEventListener('click', exportAllChars);

  // --- 面具页 ---
  document.getElementById('btn-persona-new').addEventListener('click', function() { openPersonaEditor(); });
  document.getElementById('btn-persona-import').addEventListener('click', importPersonaJSON);
  document.getElementById('btn-persona-export').addEventListener('click', exportAllPersonas);

  // --- 世界书页 ---
  document.getElementById('btn-wb-new').addEventListener('click', createWorldBook);
  document.getElementById('btn-wb-import').addEventListener('click', importWorldBook);
  document.getElementById('btn-wb-export').addEventListener('click', exportAllWorldBooks);

  // --- 预设页 ---
  document.getElementById('btn-save-preset').addEventListener('click', saveCurrentPreset);

  // --- 编排器页 ---
  var arrPickBtn = document.getElementById('btn-arr-pick');
  if (arrPickBtn) arrPickBtn.addEventListener('click', openModulePicker);
  var arrApplyBtn = document.getElementById('btn-arr-apply');
  if (arrApplyBtn) arrApplyBtn.addEventListener('click', applyArrangement);
  var arrExportBtn = document.getElementById('btn-arr-export');
  if (arrExportBtn) arrExportBtn.addEventListener('click', exportArrangement);
  var arrImportBtn = document.getElementById('btn-arr-import');
  if (arrImportBtn) arrImportBtn.addEventListener('click', importArrangement);

  // --- 正则页 ---
  document.getElementById('btn-regex-new').addEventListener('click', function() { openRegexEditor(); });
  document.getElementById('btn-regex-import').addEventListener('click', importRegex);
  document.getElementById('btn-regex-export').addEventListener('click', exportRegex);

  // --- API页 ---
  document.getElementById('api-type').addEventListener('change', function() { selectAPIType(this.value); });
  document.getElementById('btn-toggle-key').addEventListener('click', function() {
    var inp = document.getElementById('api-key');
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });
  document.getElementById('btn-fetch-models').addEventListener('click', fetchModelList);
  document.getElementById('model-list').addEventListener('change', function() {
    if (this.value) document.getElementById('api-model').value = this.value;
  });
  document.getElementById('btn-test-api').addEventListener('click', testAPIConnection);
  document.getElementById('btn-save-api').addEventListener('click', saveAPIConfig);
  document.getElementById('btn-save-api-config').addEventListener('click', saveCurrentAPIAsPreset);

  // API参数滑块
  ['p-temp', 'p-topp', 'p-maxt', 'p-freqp', 'p-presp'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', function() { updateSliderDisplay(this); });
  });

  // --- 外观页 ---
  document.getElementById('bg-upload').addEventListener('change', function(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(ev) { A.appear.bgImage = ev.target.result; applyAppearance(); saveState(); showToast('✅'); };
    reader.readAsDataURL(file);
  });
  document.getElementById('btn-apply-bg').addEventListener('click', function() {
    var url = document.getElementById('bg-url').value.trim();
    if (url) { A.appear.bgImage = url; applyAppearance(); saveState(); showToast('✅'); }
  });
  document.getElementById('btn-remove-bg').addEventListener('click', function() {
    A.appear.bgImage = '';
    applyAppearance();
    saveState();
    showToast('✅ 已清除背景');
  });

  ['bubble-opacity', 'font-size'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', updateBubbleSettings);
  });
  ['user-bubble-color', 'ai-bubble-color', 'user-text-color', 'ai-text-color'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('change', updateBubbleSettings);
  });

  // --- 对话背景图 ---
  var chatBgUpload = document.getElementById('chat-bg-upload');
  if (chatBgUpload) chatBgUpload.addEventListener('change', function(e) {
    var file = e.target.files[0]; if (!file) return;
    var chat = getActiveChat(); if (!chat) return;
    var reader = new FileReader();
    reader.onload = function(ev) {
      chat.chatBgImage = ev.target.result;
      applyChatBg(chat);
      saveState();
      showToast('✅ 对话背景已设置');
    };
    reader.readAsDataURL(file);
  });
  var applyChatBgBtn = document.getElementById('btn-apply-chat-bg');
  if (applyChatBgBtn) applyChatBgBtn.addEventListener('click', function() {
    var url = document.getElementById('chat-bg-url').value.trim();
    if (!url) { showToast('❌ 请填写URL'); return; }
    var chat = getActiveChat(); if (!chat) return;
    chat.chatBgImage = url;
    applyChatBg(chat);
    saveState();
    showToast('✅ 对话背景已设置');
  });
  var clearChatBgBtn = document.getElementById('btn-clear-chat-bg');
  if (clearChatBgBtn) clearChatBgBtn.addEventListener('click', function() {
    var chat = getActiveChat(); if (!chat) return;
    chat.chatBgImage = '';
    applyChatBg(chat);
    saveState();
    showToast('✅ 已清除，将使用全局背景');
  });

  // --- 字体 ---
  var customFontSel = document.getElementById('custom-font');
  if (customFontSel) customFontSel.addEventListener('change', function() { applyBuiltinFont(this.value); });
  var addFontBtn = document.getElementById('btn-add-font');
  if (addFontBtn) addFontBtn.addEventListener('click', addFontToLibrary);
  var chatFontSel = document.getElementById('chat-font-sel');
  if (chatFontSel) chatFontSel.addEventListener('change', function() { bindChatFont(this.value); });

  // --- 存档页 ---
  document.getElementById('btn-manual-save').addEventListener('click', manualSave);
  document.getElementById('btn-export-full').addEventListener('click', exportFullData);
  document.getElementById('btn-import-full').addEventListener('click', importFullData);

    // --- 音乐 + 歌单 ---
  var addMusicBtn = document.getElementById('btn-add-music');
  if (addMusicBtn) addMusicBtn.addEventListener('click', addMusicTrack);
  var stopBgmBtn = document.getElementById('btn-stop-bgm');
  if (stopBgmBtn) stopBgmBtn.addEventListener('click', stopBGM);
  var createPlaylistBtn = document.getElementById('btn-create-playlist');
  if (createPlaylistBtn) createPlaylistBtn.addEventListener('click', createPlaylist);
  var chatPlaylistSel = document.getElementById('chat-playlist-sel');
  if (chatPlaylistSel) chatPlaylistSel.addEventListener('change', function() { bindChatPlaylist(this.value); });

  // --- 快捷回复 ---
  var qrBtn = document.getElementById('btn-quick-reply');
  if (qrBtn) qrBtn.addEventListener('click', showQuickReplies);

  // --- 粘贴导入 ---
  var pasteBtn = document.getElementById('btn-paste-import');
  if (pasteBtn) pasteBtn.addEventListener('click', openPasteImport);

  // --- Chatbox导入 ---
  var chatboxBtn = document.getElementById('btn-chatbox-import');
  if (chatboxBtn) chatboxBtn.addEventListener('click', importChatboxFile);

  // --- 插件页 ---
  document.getElementById('btn-plugin-new').addEventListener('click', function() { openPluginEditor(); });
  document.getElementById('btn-plugin-import').addEventListener('click', importPlugin);

  // --- 快捷设置面板 ---
  document.getElementById('qs-close-btn').addEventListener('click', closeQuickSettings);
  ['q-temp', 'q-topp', 'q-maxt'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', function() { updateSliderDisplay(this); syncQuickSettings(); });
  });
    var qStreamCheck = document.getElementById('q-stream');
  if (qStreamCheck) qStreamCheck.addEventListener('change', syncQuickSettings);

  // --- Prompt预览关闭 ---
  document.getElementById('pp-close-btn').addEventListener('click', function() {
    document.getElementById('pp-modal').classList.remove('show');
  });

  // --- 弹窗关闭 ---
  document.getElementById('modal-close-btn').addEventListener('click', hideModal);
  document.getElementById('modal-main').addEventListener('click', function(e) {
    if (e.target === this) hideModal();
  });

  // --- 撤销/重做 ---
  document.getElementById('undo-btn').addEventListener('click', function() { UndoManager.undo(); });
  document.getElementById('redo-btn').addEventListener('click', function() { UndoManager.redo(); });

  // --- 消息操作代理（事件委托）---
  document.getElementById('chat-messages').addEventListener('click', function(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var msgEl = btn.closest('.message');
    if (!msgEl) return;
    var action = btn.dataset.action;

    switch (action) {
      case 'copy': copyMessage(msgEl); break;
      case 'edit': editMessage(msgEl); break;
      case 'delete': deleteMessage(msgEl); break;
      case 'bookmark': toggleBookmark(msgEl); break;
      case 'collapse': toggleCollapse(msgEl); break;
      case 'regenerate': regenerateMessage(msgEl); break;
      case 'fork': forkAtMessage(msgEl); break;
      case 'swipe-left': swipeLeft(parseInt(btn.dataset.idx)); break;
      case 'swipe-right': swipeRight(parseInt(btn.dataset.idx)); break;
    }
  });

  // --- 右键菜单 ---
  document.addEventListener('contextmenu', function(e) {
    var msgEl = e.target.closest('.message:not(.system)');
    if (!msgEl) return;
    e.preventDefault();
    var msg = getActiveChat() ? getActiveChat().messages[getDisplayMsgIdx(msgEl)] : null;
    if (!msg) return;

    var items = [
      { icon: '📋', label: '复制', action: function() { copyMessage(msgEl); } },
      { icon: '✏️', label: '编辑', action: function() { editMessage(msgEl); } },
      '---',
      { icon: '🔖', label: msg.bookmarked ? '取消书签' : '添加书签', action: function() { toggleBookmark(msgEl); } },
      { icon: '🔀', label: '从此分支', action: function() { forkAtMessage(msgEl); } }
    ];
    if (msg.role === 'ai') {
      items.push({ icon: '🔄', label: '重新生成', action: function() { regenerateMessage(msgEl); } });
    }
    items.push('---');
    items.push({ icon: '🗑️', label: '删除', action: function() { deleteMessage(msgEl); } });

    showContextMenu(e.clientX, e.clientY, items);
  });

  // 移动端长按
  var longPressTimer = null;
  document.addEventListener('touchstart', function(e) {
    var msgEl = e.target.closest('.message:not(.system)');
    if (!msgEl) return;
    longPressTimer = setTimeout(function() {
      var touch = e.touches[0];
      var event = new MouseEvent('contextmenu', { clientX: touch.clientX, clientY: touch.clientY, bubbles: true });
      msgEl.dispatchEvent(event);
    }, 500);
  }, { passive: true });
  document.addEventListener('touchmove', function() { if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; } }, { passive: true });
  document.addEventListener('touchend', function() { if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; } }, { passive: true });

  // --- 全局快捷键 ---
  document.addEventListener('keydown', function(e) {
    var tag = e.target.tagName;
    var inInput = (tag === 'TEXTAREA' || tag === 'INPUT');

    // 不在输入框中的快捷键
    if (!inInput) {
      if (e.ctrlKey && e.key === 'z') { e.preventDefault(); UndoManager.undo(); return; }
      if (e.ctrlKey && e.key === 'y') { e.preventDefault(); UndoManager.redo(); return; }
      if (e.ctrlKey && e.key === 'n') { e.preventDefault(); createChat(); return; }
      if (e.ctrlKey && e.key === 'f') { e.preventDefault(); toggleSearch(); return; }
      if (e.ctrlKey && e.key === 'b') { e.preventDefault(); toggleSidebar(); return; }
      if (e.key === '/') { e.preventDefault(); document.getElementById('user-input').focus(); return; }
    }

    // Escape 关闭
    if (e.key === 'Escape') {
      if (document.getElementById('quick-settings').classList.contains('open')) { closeQuickSettings(); return; }
      if (document.getElementById('modal-main').classList.contains('show')) { hideModal(); return; }
      if (document.getElementById('pp-modal').classList.contains('show')) { document.getElementById('pp-modal').classList.remove('show'); return; }
      if (document.getElementById('search-bar').classList.contains('show')) { toggleSearch(); return; }
    }

    // Ctrl+Shift+S 存档
    if (e.ctrlKey && e.shiftKey && e.key === 'S') { e.preventDefault(); manualSave(); return; }
  });
}
