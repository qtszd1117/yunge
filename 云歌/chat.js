/* ============================================
   chat.js - 对话系统
   
   职责：
   - 对话CRUD（创建/切换/重命名/删除）
   - 对话分组
   - 消息发送/接收
   - 消息操作（编辑/删除/复制/书签/分支）
   - Swipe系统
   - 搜索（当前对话+跨对话全局搜索）
   - 快捷回复模板
   - 对话统计面板
   - 分页加载
   - 导出小说
   ============================================ */

// ============================================
// 预设模板
// ============================================
var PromptTemplates = {
  adventure: {
    sys: '你是一个沉浸式文字冒险游戏的叙述者和世界引擎。\n1.用生动细腻的文字描绘场景和角色\n2.根据用户行动推进剧情\n3.保持世界观一致性\n4.用中文回复和思考',
    jb: '[系统规则]始终保持叙事沉浸感。用中文思考和回复。'
  },
  roleplay: {
    sys: '你将扮演角色与用户进行角色扮演。\n1.完全沉浸角色，用第一人称\n2.保持性格语气一致\n3.用*号包裹动作描写\n4.用中文回复和思考',
    jb: '[系统规则]始终保持角色扮演。用中文思考和回复。'
  },
  assistant: {
    sys: '你是一个有用的AI助手。准确清晰地回答问题。用中文回复和思考。',
    jb: ''
  },
  simulator: {
    sys: '你是一个模拟器引擎。根据用户设定的场景规则模拟系统运作。用中文回复和思考。',
    jb: '[系统规则]严格按模拟器设定运行。用中文思考和回复。'
  },
  freeworld: {
    sys: '你是一个开放世界沙盒游戏引擎。\n1.游戏开始时随机生成世界背景、主角身份和初始场景\n2.玩家可以做任何事，你负责推演世界反应\n3.自动生成NPC、事件和剧情\n4.用中文回复和思考',
    jb: '[系统规则]你是世界引擎，自由生成所有角色和事件。用中文思考和回复。'
  },
  clear: { sys: '', jb: '' }
};

// ============================================
// 默认快捷回复
// ============================================
var DEFAULT_QUICK_REPLIES = [
  { id: 'qr1', label: '继续', text: '继续' },
  { id: 'qr2', label: '继续写', text: '请继续写下去，保持当前的风格和节奏。' },
  { id: 'qr3', label: '描述环境', text: '描述一下周围的环境和氛围。' },
  { id: 'qr4', label: '换个写法', text: '用不同的风格重新写一遍上面的内容。' },
  { id: 'qr5', label: '更详细', text: '请写得更详细一些，加入更多细节描写。' },
  { id: 'qr6', label: '推进剧情', text: '推进剧情发展，让故事往前走。' },
  { id: 'qr7', label: '内心独白', text: '描写角色此刻的内心想法和情感。' }
];

// ============================================
// 对话 CRUD
// ============================================
function createChat() {
  var id = generateId();
  A.chats.push({
    id: id,
    name: '对话 ' + (A.chats.length + 1),
    messages: [],
    systemPrompt: PromptTemplates.adventure.sys,
    jailbreakPrompt: PromptTemplates.adventure.jb,
    authorNote: '', anDepth: 4, ctxLimit: 0, msgLimit: 0,
    charId: null, charIds: [],
    personaId: null, wbIds: [], arrangement: [],
    autoSummary: false, keepRecent: 20, summaryText: '', summaryMsgCount: 0
  });
  A.activeChatId = id;
  renderChatList();
  loadChat();
  saveState();
  // 手机端收起侧边栏
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.add('collapsed');
  }
}

function switchChat(id) {
  if (A.isGen) { showToast('⚠️ 正在生成中'); return; }
  A.activeChatId = id;
  renderChatList();
  loadChat();
  saveState();
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.add('collapsed');
  }
}

function renameChat(id) {
  var c = A.chats.find(function(x) { return x.id === id; });
  if (!c) return;
  var n = prompt('对话名称:', c.name);
  if (n && n.trim()) {
    c.name = n.trim();
    renderChatList();
    if (id === A.activeChatId) {
      document.getElementById('page-title').textContent = '💬 ' + c.name;
    }
    saveState();
  }
}

function deleteChat(id) {
  if (A.chats.length <= 1) { showToast('⚠️ 至少保留一个对话'); return; }
  if (!confirm('确定删除此对话？')) return;
  A.chats = A.chats.filter(function(c) { return c.id !== id; });
  if (A.activeChatId === id) {
    A.activeChatId = A.chats[0].id;
    loadChat();
  }
  renderChatList();
  saveStateNow();
}

function clearChat() {
  if (!confirm('确定清空所有消息？')) return;
  var c = getActiveChat();
  if (c) {
    UndoManager.record({ type: 'clear', chatId: c.id, oldData: c.messages.slice() });
    c.messages = [];
    saveStateNow();
  }
  document.getElementById('chat-messages').innerHTML = '';
  appendMessageToUI('system', '已清空。');
  updateMessageCount();
  renderChatList();
}

// ============================================
// 对话分组
// ============================================
function createChatGroup() {
  var name = prompt('分组名称:', '新分组');
  if (!name) return;
  if (!A.chatGroups) A.chatGroups = [];
  A.chatGroups.push({ id: generateId(), name: name.trim(), chatIds: [] });
  saveState();
  renderChatList();
  showToast('✅ 分组已创建');
}

function moveChatToGroup(chatId, groupId) {
  if (!A.chatGroups) A.chatGroups = [];
  // 先从所有分组移除
  A.chatGroups.forEach(function(g) {
    g.chatIds = g.chatIds.filter(function(id) { return id !== chatId; });
  });
  // 加入目标分组
  if (groupId) {
    var g = A.chatGroups.find(function(x) { return x.id === groupId; });
    if (g && g.chatIds.indexOf(chatId) < 0) {
      g.chatIds.push(chatId);
    }
  }
  saveState();
  renderChatList();
}

// ============================================
// 渲染对话列表
// ============================================
function renderChatList() {
  var el = document.getElementById('chat-list');
  if (!el) return;
  el.innerHTML = '';
  if (!A.chatGroups) A.chatGroups = [];

  var searchVal = '';
  var searchInput = document.getElementById('chat-search');
  if (searchInput) searchVal = searchInput.value.trim().toLowerCase();

  // 收集已分组的ID
  var groupedIds = {};
  A.chatGroups.forEach(function(g) {
    if (g.chatIds) g.chatIds.forEach(function(id) { groupedIds[id] = true; });
  });

  // 渲染分组
  A.chatGroups.forEach(function(group) {
    var chats = group.chatIds.map(function(id) {
      return A.chats.find(function(c) { return c.id === id; });
    }).filter(function(x) { return x; });

    if (searchVal) {
      chats = chats.filter(function(c) { return c.name.toLowerCase().indexOf(searchVal) >= 0; });
    }
    if (searchVal && !chats.length) return;

    var groupDiv = document.createElement('div');
    groupDiv.className = 'chat-group';
    var headerDiv = document.createElement('div');
    headerDiv.className = 'chat-group-header';
    headerDiv.innerHTML =
      '<span class="group-arrow open">▶</span>' +
      '<span class="group-name">📁 ' + escapeHtml(group.name) + '</span>' +
      '<span class="group-count">' + chats.length + '</span>';
    headerDiv.addEventListener('click', function() {
      var body = groupDiv.querySelector('.chat-group-body');
      var arrow = headerDiv.querySelector('.group-arrow');
      if (body.classList.contains('collapsed')) {
        body.classList.remove('collapsed');
        body.style.maxHeight = body.scrollHeight + 'px';
        arrow.classList.add('open');
      } else {
        body.classList.add('collapsed');
        body.style.maxHeight = '0';
        arrow.classList.remove('open');
      }
    });

    var bodyDiv = document.createElement('div');
    bodyDiv.className = 'chat-group-body';
    bodyDiv.style.maxHeight = chats.length * 50 + 'px';

    chats.forEach(function(c) {
      bodyDiv.appendChild(createChatListItem(c));
    });

    groupDiv.appendChild(headerDiv);
    groupDiv.appendChild(bodyDiv);
    el.appendChild(groupDiv);
  });

  // 未分组的对话
  var ungrouped = A.chats.filter(function(c) { return !groupedIds[c.id]; });
  if (searchVal) {
    ungrouped = ungrouped.filter(function(c) { return c.name.toLowerCase().indexOf(searchVal) >= 0; });
  }
  ungrouped.forEach(function(c) {
    el.appendChild(createChatListItem(c));
  });
}

function createChatListItem(c) {
  var div = document.createElement('div');
  div.className = 'chat-list-item' + (c.id === A.activeChatId ? ' active' : '');
  var icon = c.parentChatId ? '🔀' : '💬';
  var msgCount = c.messages.length ? ' · ' + c.messages.length + '条' : '';

  div.innerHTML =
    '<span class="icon" style="font-size:12px;">' + icon + '</span>' +
    '<span class="chat-name">' + escapeHtml(c.name) + msgCount + '</span>' +
    '<span class="chat-actions">' +
      '<button data-action="move-to-group" data-chat-id="' + c.id + '" title="移入分组">📁</button>' +
      '<button data-action="rename-chat" data-chat-id="' + c.id + '">✏️</button>' +
      '<button data-action="export-chat" data-chat-id="' + c.id + '">📤</button>' +
      '<button data-action="delete-chat" data-chat-id="' + c.id + '">🗑️</button>' +
    '</span>';

  // 点击切换对话
  div.querySelector('.chat-name').addEventListener('click', function() {
    switchChat(c.id);
  });

  // 操作按钮
  div.querySelectorAll('.chat-actions button').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var action = this.dataset.action;
      var chatId = this.dataset.chatId;
      if (action === 'rename-chat') renameChat(chatId);
      else if (action === 'delete-chat') deleteChat(chatId);
      else if (action === 'export-chat') exportSingleChat(chatId);
      else if (action === 'move-to-group') moveToGroupUI(chatId);
    });
  });

  return div;
}

// ============================================
// 加载对话
// ============================================
function loadChat() {
  var c = getActiveChat();
  if (!c) return;

  document.getElementById('page-title').textContent = '💬 ' + c.name;
  document.getElementById('chat-sys').value = c.systemPrompt || '';
  document.getElementById('chat-jb').value = c.jailbreakPrompt || '';
  document.getElementById('chat-an').value = c.authorNote || '';

  var anDepthSlider = document.getElementById('chat-an-depth');
  anDepthSlider.value = c.anDepth || 4;
  updateSliderDisplay(anDepthSlider);

  var ctxSlider = document.getElementById('chat-ctx');
  ctxSlider.value = c.ctxLimit || 0;
  updateSliderDisplay(ctxSlider);

  var msgLimitSlider = document.getElementById('chat-msg-limit');
  msgLimitSlider.value = c.msgLimit || 0;
  updateSliderDisplay(msgLimitSlider);

  // 总结面板
  var summaryCheck = document.getElementById('chat-auto-summary');
  if (summaryCheck) {
    summaryCheck.checked = c.autoSummary || false;
    document.getElementById('summary-settings').style.display = c.autoSummary ? 'block' : 'none';
  }
  var keepRecentSlider = document.getElementById('chat-keep-recent');
  if (keepRecentSlider) {
    keepRecentSlider.value = c.keepRecent || 20;
    updateSliderDisplay(keepRecentSlider);
  }
  var summaryTextarea = document.getElementById('chat-summary-text');
  if (summaryTextarea) summaryTextarea.value = c.summaryText || '';

  updateCharCheckboxes();
  updatePersonaSelect();
  updateWorldBookCheckboxes();

  // 重置分页
  A._displayedCount = A._pageSize;

  // 渲染消息
  var container = document.getElementById('chat-messages');
  container.innerHTML = '';

  if (!c.messages.length) {
    appendMessageToUI('system', '新对话。展开上方面板配置提示词和绑定。');
    updateLoadMoreBar();
    updateMessageCount();
    return;
  }

  var total = c.messages.length;
  var startIdx = Math.max(0, total - A._displayedCount);

  for (var i = startIdx; i < total; i++) {
    var m = c.messages[i];
    var content = getSwipeContent(m);
    appendMessageToUI(m.role, content, { msgIdx: i, swipeData: m });
  }

  updateLoadMoreBar();
  updateMessageCount();
  scrollToBottom();
  applyChatFont(c);
  updateFontSelect();
  applyChatBg(c);
  var chatBgUrl = document.getElementById('chat-bg-url');
  if (chatBgUrl) chatBgUrl.value = (c.chatBgImage && !c.chatBgImage.startsWith('data:')) ? c.chatBgImage : '';
  updatePlaylistSelect();
  // 自动播放绑定的歌单
  if (c.playlistId) {
    var pl = getPlaylists().find(function(x) { return x.id === c.playlistId; });
    if (pl && pl.trackIds && pl.trackIds.length) playPlaylist(c.playlistId);
  }
}

// ============================================
// 分页加载
// ============================================
function loadMoreMessages() {
  var c = getActiveChat();
  if (!c) return;
  var total = c.messages.length;
  var oldStart = Math.max(0, total - A._displayedCount);

  A._displayedCount = Math.min(A._displayedCount + A._pageSize, total);
  var newStart = Math.max(0, total - A._displayedCount);

  if (newStart >= oldStart) { showToast('没有更早的消息了'); return; }

  var container = document.getElementById('chat-messages');
  var firstVisible = container.firstElementChild;
  var fragment = document.createDocumentFragment();

  for (var i = newStart; i < oldStart; i++) {
    var m = c.messages[i];
    var el = createMessageElement(m.role, getSwipeContent(m), { msgIdx: i, swipeData: m });
    fragment.appendChild(el);
  }
  container.insertBefore(fragment, container.firstChild);

  if (firstVisible) {
    firstVisible.scrollIntoView({ behavior: 'instant', block: 'start' });
  }

  updateLoadMoreBar();
  showToast('✅ 已加载 ' + (oldStart - newStart) + ' 条消息');
}

function updateLoadMoreBar() {
  var c = getActiveChat();
  var bar = document.getElementById('load-more-bar');
  if (!bar) return;
  if (!c || c.messages.length <= A._displayedCount) {
    bar.style.display = 'none';
  } else {
    var remaining = c.messages.length - A._displayedCount;
    bar.style.display = 'block';
    var btn = document.getElementById('btn-load-more');
    if (btn) btn.textContent = '⬆ 加载更早的消息 (还有' + remaining + '条)';
  }
}

// ============================================
// Swipe 系统
// ============================================
function getSwipeContent(msg) {
  if (!msg.swipes || !msg.swipes.length) return msg.content;
  return msg.swipes[msg.swipeIdx || 0] || msg.content;
}

function swipeLeft(msgIdx) {
  var chat = getActiveChat();
  if (!chat) return;
  var msg = chat.messages[msgIdx];
  if (!msg || !msg.swipes || msg.swipes.length <= 1) return;
  if ((msg.swipeIdx || 0) > 0) {
    msg.swipeIdx = (msg.swipeIdx || 0) - 1;
    msg.content = msg.swipes[msg.swipeIdx];
    saveState();
    loadChat();
  }
}

function swipeRight(msgIdx) {
  var chat = getActiveChat();
  if (!chat) return;
  var msg = chat.messages[msgIdx];
  if (!msg) return;
  if (!msg.swipes) msg.swipes = [msg.content];
  if ((msg.swipeIdx || 0) < msg.swipes.length - 1) {
    msg.swipeIdx = (msg.swipeIdx || 0) + 1;
    msg.content = msg.swipes[msg.swipeIdx];
    saveState();
    loadChat();
  } else {
    swipeNew(msgIdx);
  }
}

async function swipeNew(msgIdx) {
  if (A.isGen) return;
  var chat = getActiveChat();
  if (!chat) return;
  var msg = chat.messages[msgIdx];
  if (msg.role !== 'ai') return;

  A.isGen = true;
  toggleGenerating(true);

  try {
    var promptMsgs = buildPromptMessages(null, msgIdx);
    var ctrl = new AbortController();
    A.ctrl = ctrl;
    var response = await sendToAPI(promptMsgs, ctrl.signal);
    var full = '';

    if (A.params.stream !== false) {
      full = await readStream(response,
        function(text) {
          // 更新显示
          var bubEl = getMessageBubble(msgIdx);
          if (bubEl) bubEl.innerHTML = formatMessage(text);
          scrollToBottom();
        },
        function() {}
      );
    } else {
      full = await readNonStream(response);
    }

    full = applyRegexRules(full, 'output');
    if (!msg.swipes) msg.swipes = [msg.content];
    msg.swipes.push(full);
    msg.swipeIdx = msg.swipes.length - 1;
    msg.content = full;
    saveState();
    loadChat();

  } catch (e) {
    if (e.name === 'AbortError') {
      showToast('⏹️ 已停止');
    } else {
      showToast('❌ ' + e.message);
    }
  } finally {
    A.isGen = false;
    A.ctrl = null;
    toggleGenerating(false);
  }
}

// ============================================
// 发送消息
// ============================================
async function sendMessage(customText) {
  var input = document.getElementById('user-input');
  var text = customText || input.value.trim();
  if (!text || A.isGen) return;

  var chat = getActiveChat();
  if (!chat) return;
  if (!A.api.url || !A.api.key) { showToast('❌ 请先配置API'); return; }

  text = applyMacros(text);
  text = applyRegexRules(text, 'input');

  if (!customText) { input.value = ''; autoResizeInput(input); }

  var userMsgIdx = chat.messages.length;
  chat.messages.push({ role: 'user', content: text });
  appendMessageToUI('user', text, { msgIdx: userMsgIdx });
  A._displayedCount = Math.min(A._displayedCount + 1, chat.messages.length);

  A.isGen = true;
  toggleGenerating(true);
  WorldBookCache.invalidate();

  try {
    var promptMsgs = buildPromptMessages(null);
    var ctrl = new AbortController();
    A.ctrl = ctrl;
    var response = await sendToAPI(promptMsgs, ctrl.signal);
    var aiIdx = chat.messages.length;
    var full = '';

    if (A.params.stream !== false) {
      var aiDiv = appendMessageToUI('ai', '', { streaming: true, msgIdx: aiIdx });
      A._displayedCount = Math.min(A._displayedCount + 1, chat.messages.length + 1);
      var bubble = aiDiv.querySelector('.msg-bubble');

      full = await readStream(response,
        function(text) {
          if (bubble) bubble.innerHTML = formatMessage(text);
          scrollToBottom();
        },
        function() {}
      );

      full = applyRegexRules(full, 'output');
      bubble.innerHTML = formatMessage(full);
      aiDiv.remove();
    } else {
      document.getElementById('status-text').textContent = '等待回复...';
      full = await readNonStream(response);
      full = applyRegexRules(full, 'output');
    }

    chat.messages.push({ role: 'ai', content: full, swipes: [full], swipeIdx: 0 });
    appendMessageToUI('ai', full, { msgIdx: aiIdx, swipeData: chat.messages[aiIdx] });

    UndoManager.record({ type: 'add', chatId: chat.id, msgIdx: userMsgIdx, count: 2 });
    updateMessageCount();
    renderChatList();
    saveState();
    autoSummaryCheck();

  } catch (e) {
    if (e.name === 'AbortError') {
      // 保留已生成的部分
      var lastBubbles = document.querySelectorAll('#chat-messages .message.ai .msg-bubble');
      var lastBub = lastBubbles[lastBubbles.length - 1];
      if (lastBub) {
        var partial = lastBub.textContent;
        if (partial.trim()) {
          chat.messages.push({ role: 'ai', content: partial, swipes: [partial], swipeIdx: 0 });
          UndoManager.record({ type: 'add', chatId: chat.id, msgIdx: userMsgIdx, count: 2 });
          saveState();
          showToast('⏹️ 已保留已生成内容');
        }
      }
    } else {
      var errMsg = buildErrorMessage(e);
      chat.messages.push({ role: 'ai', content: errMsg, swipes: [errMsg], swipeIdx: 0, isError: true });
      appendMessageToUI('ai', errMsg, { msgIdx: chat.messages.length - 1, swipeData: chat.messages[chat.messages.length - 1] });
      UndoManager.record({ type: 'add', chatId: chat.id, msgIdx: userMsgIdx, count: 2 });
      saveState();
    }
  } finally {
    A.isGen = false;
    A.ctrl = null;
    toggleGenerating(false);
    updateMessageCount();
  }
}

function stopGenerating() {
  if (A.ctrl) A.ctrl.abort();
}

function toggleGenerating(on) {
  document.getElementById('send-btn').style.display = on ? 'none' : 'flex';
  document.getElementById('stop-btn').style.display = on ? 'flex' : 'none';
  document.getElementById('typing-ind').classList.toggle('show', on);
  document.getElementById('status-text').textContent = on ? '生成中...' : '就绪';
}

// ============================================
// 消息操作
// ============================================
function getDisplayMsgIdx(el) {
  var c = getActiveChat();
  if (!c) return -1;
  // 优先用data-msgIdx
  if (el.dataset.msgIdx !== undefined) return parseInt(el.dataset.msgIdx);
  var all = document.querySelectorAll('#chat-messages .message:not(.system)');
  var displayIdx = Array.from(all).indexOf(el);
  if (displayIdx < 0) return -1;
  var startIdx = Math.max(0, c.messages.length - A._displayedCount);
  return startIdx + displayIdx;
}

function copyMessage(msgEl) {
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  var text = '';
  if (c && i >= 0 && c.messages[i]) {
    text = c.messages[i].content || '';
  } else {
    var bub = msgEl.querySelector('.msg-bubble');
    text = bub ? bub.innerText : '';
  }
  copyToClipboard(text);
}

function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(function() {
      showToast('📋 已复制');
    }).catch(function() { legacyCopy(text); });
  } else {
    legacyCopy(text);
  }
}

function legacyCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { document.execCommand('copy'); showToast('📋 已复制'); }
  catch (e) { showToast('❌ 复制失败'); }
  document.body.removeChild(ta);
}

function editMessage(msgEl) {
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  if (i < 0 || !c || !c.messages[i]) return;
  var raw = c.messages[i].content;

  A._editMsgIdx = i;
  A._editMsgEl = msgEl;

  showModal('✏️ 编辑消息',
    '<div style="display:flex;gap:10px;margin-bottom:10px;">' +
      '<button class="btn btn-secondary" data-edit-tab="source" style="font-size:11px;flex:1;">📝 源码</button>' +
      '<button class="btn btn-secondary" data-edit-tab="preview" style="font-size:11px;flex:1;">👁️ 预览</button>' +
    '</div>' +
    '<div id="edit-source-panel">' +
      '<div class="form-group"><label>编辑内容（支持HTML和Markdown）</label>' +
      '<textarea id="edit-msg-textarea" rows="15" style="width:100%;font-size:13px;line-height:1.6;font-family:inherit;white-space:pre-wrap;">' + escapeHtml(raw) + '</textarea></div>' +
    '</div>' +
    '<div id="edit-preview-panel" style="display:none;">' +
      '<div class="form-group"><label>预览效果</label>' +
      '<div id="edit-preview-content" class="msg-bubble" style="min-height:100px;max-height:400px;overflow-y:auto;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;"></div></div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">' +
      '<span style="font-size:11px;color:var(--text-muted);">快捷：</span>' +
      '<button class="btn btn-secondary insert-btn" data-before="**" data-after="**" style="font-size:10px;padding:2px 8px;">B</button>' +
      '<button class="btn btn-secondary insert-btn" data-before="*" data-after="*" style="font-size:10px;padding:2px 8px;">I</button>' +
      '<button class="btn btn-secondary insert-btn" data-before="~~" data-after="~~" style="font-size:10px;padding:2px 8px;">S</button>' +
    '</div>' +
    '<div id="edit-char-count" style="font-size:11px;color:var(--text-muted);margin-top:6px;"></div>' +
    '<div class="btn-group"><button class="btn btn-success" id="btn-save-edit">💾 保存</button><button class="btn btn-secondary" id="btn-cancel-edit">取消</button></div>'
  );

  // 绑定事件
  setTimeout(function() {
    var ta = document.getElementById('edit-msg-textarea');
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      ta.addEventListener('input', updateEditPreview);
      updateEditCharCount();
    }

    // 标签切换
    document.querySelectorAll('[data-edit-tab]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var tab = this.dataset.editTab;
        document.getElementById('edit-source-panel').style.display = tab === 'source' ? 'block' : 'none';
        document.getElementById('edit-preview-panel').style.display = tab === 'preview' ? 'block' : 'none';
        if (tab === 'preview') updateEditPreview();
      });
    });

    // 快捷插入
    document.querySelectorAll('.insert-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        insertAtCursor(this.dataset.before, this.dataset.after);
      });
    });

    // 保存/取消
    document.getElementById('btn-save-edit').addEventListener('click', saveEditedMessage);
    document.getElementById('btn-cancel-edit').addEventListener('click', hideModal);
  }, 200);
}

function updateEditPreview() {
  var ta = document.getElementById('edit-msg-textarea');
  var preview = document.getElementById('edit-preview-content');
  if (ta && preview) preview.innerHTML = formatMessage(ta.value);
  updateEditCharCount();
}

function updateEditCharCount() {
  var ta = document.getElementById('edit-msg-textarea');
  var el = document.getElementById('edit-char-count');
  if (ta && el) {
    el.textContent = '字符: ' + ta.value.length + ' | Token: ~' + estimateTokens(ta.value);
  }
}

function insertAtCursor(before, after) {
  var ta = document.getElementById('edit-msg-textarea');
  if (!ta) return;
  var start = ta.selectionStart;
  var end = ta.selectionEnd;
  var selected = ta.value.substring(start, end);
  ta.value = ta.value.substring(0, start) + before + selected + after + ta.value.substring(end);
  var cursorPos = start + before.length + selected.length;
  ta.setSelectionRange(cursorPos, cursorPos);
  ta.focus();
  updateEditPreview();
}

function saveEditedMessage() {
  var ta = document.getElementById('edit-msg-textarea');
  if (!ta) return;
  var newContent = ta.value;
  var c = getActiveChat();
  var i = A._editMsgIdx;
  if (i === undefined || i < 0 || !c || !c.messages[i]) { hideModal(); return; }

  var oldContent = c.messages[i].content;
  if (newContent !== oldContent) {
    UndoManager.record({ type: 'edit', chatId: c.id, msgIdx: i, oldData: oldContent });
    c.messages[i].content = newContent;
    if (c.messages[i].swipes) {
      c.messages[i].swipes[c.messages[i].swipeIdx || 0] = newContent;
    }
    saveState();
    loadChat();
  }

  hideModal();
  showToast('✅ 已保存');
}

function deleteMessage(msgEl) {
  if (!confirm('删除此消息？')) return;
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  if (i >= 0 && c) {
    UndoManager.record({ type: 'delete', chatId: c.id, msgIdx: i, oldData: Object.assign({}, c.messages[i]) });
    c.messages.splice(i, 1);
    A._displayedCount = Math.max(1, A._displayedCount - 1);
    saveStateNow();
  }
  msgEl.remove();
  updateMessageCount();
  renderChatList();
}

function toggleBookmark(msgEl) {
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  if (i < 0 || !c) return;
  c.messages[i].bookmarked = !c.messages[i].bookmarked;
  msgEl.style.borderLeft = c.messages[i].bookmarked ? '3px solid var(--warning)' : '';
  saveState();
  showToast(c.messages[i].bookmarked ? '🔖 已标记' : '已取消');
}

function toggleCollapse(msgEl) {
  var bub = msgEl.querySelector('.msg-bubble');
  if (!bub) return;
  if (bub.classList.contains('collapsed')) {
    bub.classList.remove('collapsed');
  } else {
    bub.classList.add('collapsed');
    bub.addEventListener('click', function handler() {
      this.classList.remove('collapsed');
      this.removeEventListener('click', handler);
    });
  }
}

function regenerateMessage(msgEl) {
  if (A.isGen) return;
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  if (i < 0 || !c || !c.messages[i]) return;
  if (c.messages[i].role !== 'ai') { showToast('⚠️ 只能重新生成AI回复'); return; }
  swipeNew(i);
}

function forkAtMessage(msgEl) {
  var c = getActiveChat();
  var i = getDisplayMsgIdx(msgEl);
  if (i < 0 || !c) return;

  var newId = generateId();
  var newName = c.name.replace(/\s*🔀.*$/, '') + ' 🔀' + (A.chats.length + 1);
  var forkedMsgs = c.messages.slice(0, i + 1).map(function(m) {
    return Object.assign({}, m, { swipes: m.swipes ? m.swipes.slice() : undefined });
  });

  A.chats.push({
    id: newId, name: newName, messages: forkedMsgs,
    systemPrompt: c.systemPrompt || '', jailbreakPrompt: c.jailbreakPrompt || '',
    authorNote: c.authorNote || '', anDepth: c.anDepth || 4,
    ctxLimit: c.ctxLimit || 0, msgLimit: c.msgLimit || 0,
    charId: c.charId, charIds: c.charIds ? c.charIds.slice() : [],
    personaId: c.personaId, wbIds: c.wbIds ? c.wbIds.slice() : [],
    parentChatId: c.id, forkPoint: i
  });

  A.activeChatId = newId;
  renderChatList();
  loadChat();
  saveState();
  showToast('🔀 已创建分支');
}

// ============================================
// 辅助函数
// ============================================
function getMessageBubble(idx) {
  var chat = getActiveChat();
  if (!chat) return null;
  var startIdx = Math.max(0, chat.messages.length - A._displayedCount);
  var displayIdx = idx - startIdx;
  if (displayIdx < 0) return null;
  var els = document.querySelectorAll('#chat-messages .message:not(.system)');
  return els[displayIdx] ? els[displayIdx].querySelector('.msg-bubble') : null;
}

function autoResizeInput(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 140) + 'px';
}

function updateMessageCount() {
  var c = getActiveChat();
  if (!c) { document.getElementById('token-count').textContent = '轮:0'; return; }
  var n = c.messages.length;
  var totalTok = c.messages.reduce(function(s, m) { return s + estimateTokens(m.content || ''); }, 0);
  var showing = Math.min(A._displayedCount, n);
  document.getElementById('token-count').textContent =
    '轮:' + Math.floor(n / 2) + ' | 消:' + n + ' | 显:' + showing + ' | ≈' + totalTok + 'tok';
}

// ============================================
// 搜索系统（当前对话 + 跨对话全局搜索）
// ============================================
var _searchResults = [];
var _searchIndex = -1;

function searchMessages() {
  clearSearchHighlights();
  var kw = document.getElementById('search-input').value.trim();
  if (!kw) return;
  var kwLower = kw.toLowerCase();

  // 当前对话搜索
  var msgs = document.querySelectorAll('#chat-messages .message:not(.system)');
  _searchResults = [];

  msgs.forEach(function(el) {
    var bubble = el.querySelector('.msg-bubble');
    if (!bubble) return;
    if (bubble.textContent.toLowerCase().indexOf(kwLower) >= 0) {
      el.classList.add('msg-highlight');
      _searchResults.push(el);
    }
  });

  // 跨对话搜索
  var globalResults = [];
  A.chats.forEach(function(chat) {
    if (chat.id === A.activeChatId) return; // 当前对话已搜过
    chat.messages.forEach(function(m, mIdx) {
      if ((m.content || '').toLowerCase().indexOf(kwLower) >= 0) {
        globalResults.push({
          chatId: chat.id,
          chatName: chat.name,
          msgIdx: mIdx,
          role: m.role,
          preview: (m.content || '').substring(0, 80)
        });
      }
    });
  });

  var resultEl = document.getElementById('search-result');
  var localCount = _searchResults.length;
  var globalCount = globalResults.length;

  var html = '';
  if (localCount) {
    _searchIndex = 0;
    _searchResults[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
    html += '<span>' + localCount + '条(本对话)</span> ';
    html += '<button class="search-nav-btn" data-dir="-1">▲</button> ';
    html += '<button class="search-nav-btn" data-dir="1">▼</button> ';
  }

  if (globalCount) {
    html += '<button class="search-global-btn" style="margin-left:4px;">' + globalCount + '条(其他对话)</button>';
  }

  if (!localCount && !globalCount) {
    html = '未找到';
  }

  resultEl.innerHTML = html;

  // 绑定按钮事件
  resultEl.querySelectorAll('.search-nav-btn').forEach(function(btn) {
    btn.style.cssText = 'background:none;border:1px solid var(--border);border-radius:4px;padding:1px 6px;cursor:pointer;font-size:11px;color:var(--text-secondary);';
    btn.addEventListener('click', function() {
      searchJump(parseInt(this.dataset.dir));
    });
  });

  var globalBtn = resultEl.querySelector('.search-global-btn');
  if (globalBtn) {
    globalBtn.style.cssText = 'background:var(--accent-dim);border:1px solid var(--accent);border-radius:4px;padding:1px 8px;cursor:pointer;font-size:11px;color:var(--accent);';
    globalBtn.addEventListener('click', function() {
      showGlobalSearchResults(globalResults, kw);
    });
  }
}

function searchJump(dir) {
  if (!_searchResults.length) return;
  _searchResults[_searchIndex].style.outline = '';
  _searchIndex = (_searchIndex + dir + _searchResults.length) % _searchResults.length;
  _searchResults[_searchIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
  _searchResults[_searchIndex].style.outline = '3px solid var(--accent)';
}

function showGlobalSearchResults(results, keyword) {
  var html = '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">在其他对话中找到 <b>' + results.length + '</b> 条包含「' + escapeHtml(keyword) + '」的消息：</p>';

  results.forEach(function(r) {
    var roleIcon = r.role === 'user' ? '👤' : '🤖';
    html += '<div style="padding:10px 12px;margin-bottom:6px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;" data-goto-chat="' + r.chatId + '">' +
      '<div style="font-size:12px;font-weight:600;color:var(--accent);margin-bottom:4px;">💬 ' + escapeHtml(r.chatName) + '</div>' +
      '<div style="font-size:12px;color:var(--text-secondary);">' + roleIcon + ' ' + escapeHtml(r.preview) + '...</div>' +
    '</div>';
  });

  html += '<div class="btn-group"><button class="btn btn-secondary" id="btn-close-global-search">关闭</button></div>';

  showModal('🔎 跨对话搜索结果', html);

  setTimeout(function() {
    document.querySelectorAll('[data-goto-chat]').forEach(function(el) {
      el.addEventListener('click', function() {
        var chatId = this.dataset.gotoChat;
        hideModal();
        switchChat(chatId);
      });
    });
    document.getElementById('btn-close-global-search').addEventListener('click', hideModal);
  }, 100);
}

function clearSearchHighlights() {
  document.querySelectorAll('.msg-highlight').forEach(function(el) {
    el.classList.remove('msg-highlight');
    el.style.outline = '';
  });
  _searchResults = [];
  _searchIndex = -1;
  document.getElementById('search-result').textContent = '';
}

// ============================================
// 快捷回复系统
// ============================================
function getQuickReplies() {
  if (!A.quickReplies || !A.quickReplies.length) {
    A.quickReplies = DEFAULT_QUICK_REPLIES.slice();
  }
  return A.quickReplies;
}

function showQuickReplies() {
  var replies = getQuickReplies();
  var html = '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">点击快捷回复直接发送，或编辑自定义模板：</p>';

  html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px;">';
  replies.forEach(function(r) {
    html += '<button class="btn btn-secondary qr-send-btn" data-qr-text="' + escapeHtml(r.text).replace(/"/g, '&quot;') + '" style="font-size:12px;">' + escapeHtml(r.label) + '</button>';
  });
  html += '</div>';

  html += '<div style="border-top:1px solid var(--border);padding-top:12px;">';
  html += '<h4 style="font-size:13px;color:var(--accent);margin-bottom:8px;">📝 管理快捷回复</h4>';
  replies.forEach(function(r, i) {
    html += '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;">' +
      '<input type="text" class="qr-label" data-qr-idx="' + i + '" value="' + escapeHtml(r.label) + '" style="width:80px;padding:4px 8px;font-size:12px;"/>' +
      '<input type="text" class="qr-text" data-qr-idx="' + i + '" value="' + escapeHtml(r.text) + '" style="flex:1;padding:4px 8px;font-size:12px;"/>' +
      '<button class="btn btn-danger qr-del-btn" data-qr-idx="' + i + '" style="font-size:10px;padding:2px 6px;">✕</button>' +
    '</div>';
  });
  html += '<div class="btn-group" style="margin-top:8px;">' +
    '<button class="btn btn-primary" id="btn-add-qr" style="font-size:11px;">＋ 添加</button>' +
    '<button class="btn btn-success" id="btn-save-qr" style="font-size:11px;">💾 保存</button>' +
    '<button class="btn btn-secondary" id="btn-reset-qr" style="font-size:11px;">🔄 恢复默认</button>' +
  '</div></div>';

  showModal('⚡ 快捷回复', html);

  setTimeout(function() {
    // 快捷发送
    document.querySelectorAll('.qr-send-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        hideModal();
        sendMessage(this.dataset.qrText);
      });
    });

    // 删除
    document.querySelectorAll('.qr-del-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var idx = parseInt(this.dataset.qrIdx);
        A.quickReplies.splice(idx, 1);
        saveState();
        showQuickReplies(); // 重新渲染
      });
    });

    // 添加
    document.getElementById('btn-add-qr').addEventListener('click', function() {
      A.quickReplies.push({ id: generateId(), label: '新回复', text: '新回复内容' });
      saveState();
      showQuickReplies();
    });

    // 保存
    document.getElementById('btn-save-qr').addEventListener('click', function() {
      document.querySelectorAll('.qr-label').forEach(function(input) {
        var idx = parseInt(input.dataset.qrIdx);
        if (A.quickReplies[idx]) A.quickReplies[idx].label = input.value;
      });
      document.querySelectorAll('.qr-text').forEach(function(input) {
        var idx = parseInt(input.dataset.qrIdx);
        if (A.quickReplies[idx]) A.quickReplies[idx].text = input.value;
      });
      saveState();
      hideModal();
      showToast('✅ 快捷回复已保存');
    });

    // 恢复默认
    document.getElementById('btn-reset-qr').addEventListener('click', function() {
      A.quickReplies = DEFAULT_QUICK_REPLIES.slice();
      saveState();
      showQuickReplies();
    });
  }, 100);
}

// ============================================
// 对话统计面板
// ============================================
function showChatStats() {
  var c = getActiveChat();
  if (!c || !c.messages.length) { showToast('❌ 没有消息'); return; }

  var msgs = c.messages;
  var userMsgs = msgs.filter(function(m) { return m.role === 'user'; });
  var aiMsgs = msgs.filter(function(m) { return m.role === 'ai'; });

  var totalChars = msgs.reduce(function(s, m) { return s + (m.content || '').length; }, 0);
  var userChars = userMsgs.reduce(function(s, m) { return s + (m.content || '').length; }, 0);
  var aiChars = aiMsgs.reduce(function(s, m) { return s + (m.content || '').length; }, 0);
  var totalTokens = msgs.reduce(function(s, m) { return s + estimateTokens(m.content || ''); }, 0);

  var avgUserLen = userMsgs.length ? Math.round(userChars / userMsgs.length) : 0;
  var avgAiLen = aiMsgs.length ? Math.round(aiChars / aiMsgs.length) : 0;
  var maxBar = Math.max(userChars, aiChars) || 1;
  var userBarW = Math.round(userChars / maxBar * 100);
  var aiBarW = Math.round(aiChars / maxBar * 100);
  var readMinutes = Math.ceil(totalChars / 400);
  var pages = (totalChars / 800).toFixed(1);

  var bookmarks = msgs.filter(function(m) { return m.bookmarked; }).length;
  var totalSwipes = 0;
  msgs.forEach(function(m) { if (m.swipes && m.swipes.length > 1) totalSwipes += m.swipes.length; });

  showModal('📊 对话统计',
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;text-align:center;"><div style="font-size:28px;font-weight:700;color:var(--accent);">' + msgs.length + '</div><div style="font-size:11px;color:var(--text-muted);">总消息数</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;text-align:center;"><div style="font-size:28px;font-weight:700;color:var(--accent);">' + totalChars.toLocaleString() + '</div><div style="font-size:11px;color:var(--text-muted);">总字数</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;text-align:center;"><div style="font-size:28px;font-weight:700;color:var(--accent);">~' + totalTokens.toLocaleString() + '</div><div style="font-size:11px;color:var(--text-muted);">估算Token</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;text-align:center;"><div style="font-size:28px;font-weight:700;color:var(--accent);">' + Math.floor(msgs.length / 2) + '</div><div style="font-size:11px;color:var(--text-muted);">对话轮数</div></div>' +
    '</div>' +
    '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;margin-bottom:12px;">' +
      '<div style="font-weight:600;font-size:13px;margin-bottom:10px;">📝 字数分布</div>' +
      '<div style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-secondary);margin-bottom:3px;"><span>👤 用户: ' + userChars.toLocaleString() + ' 字</span><span>平均 ' + avgUserLen + ' 字/条</span></div><div style="height:12px;background:var(--border);border-radius:6px;overflow:hidden;"><div style="height:100%;width:' + userBarW + '%;background:var(--accent);border-radius:6px;"></div></div></div>' +
      '<div><div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-secondary);margin-bottom:3px;"><span>🤖 AI: ' + aiChars.toLocaleString() + ' 字</span><span>平均 ' + avgAiLen + ' 字/条</span></div><div style="height:12px;background:var(--border);border-radius:6px;overflow:hidden;"><div style="height:100%;width:' + aiBarW + '%;background:linear-gradient(90deg,#667eea,#764ba2);border-radius:6px;"></div></div></div>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;"><div style="font-size:11px;color:var(--text-muted);">📖 阅读时间</div><div style="font-size:16px;font-weight:600;margin-top:4px;">约 ' + readMinutes + ' 分钟</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;"><div style="font-size:11px;color:var(--text-muted);">📄 等价页数</div><div style="font-size:16px;font-weight:600;margin-top:4px;">约 ' + pages + ' 页</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;"><div style="font-size:11px;color:var(--text-muted);">🔄 Swipe</div><div style="font-size:16px;font-weight:600;margin-top:4px;">' + totalSwipes + ' 次</div></div>' +
      '<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;"><div style="font-size:11px;color:var(--text-muted);">🔖 书签</div><div style="font-size:16px;font-weight:600;margin-top:4px;">' + bookmarks + ' 条</div></div>' +
    '</div>' +
    '<div class="btn-group"><button class="btn btn-secondary" id="btn-close-stats">关闭</button></div>'
  );

  setTimeout(function() {
    document.getElementById('btn-close-stats').addEventListener('click', hideModal);
  }, 100);
}

// ============================================
// 导出小说
// ============================================
function exportNovel() {
  var c = getActiveChat();
  if (!c || !c.messages.length) { showToast('❌ 没有消息'); return; }

  var charIds = c.charIds || [];
  if (!charIds.length && c.charId) charIds = [c.charId];
  var char = charIds.length ? A.chars.find(function(x) { return x.id === charIds[0]; }) : null;
  var persona = c.personaId ? A.personas.find(function(x) { return x.id === c.personaId; }) : null;
  var charName = char ? char.name : 'AI';
  var userName = persona ? persona.userName || '我' : '我';

  var text = '【' + c.name + '】\n\n';
  c.messages.forEach(function(m) {
    var name = m.role === 'user' ? userName : charName;
    text += '【' + name + '】\n' + (m.content || '') + '\n\n';
  });

  var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  var safeName = c.name.replace(/[\/\\:*?"<>|]/g, '_');
  a.download = safeName + '.txt';
  a.click();
  showToast('✅ 已导出');
}

// ============================================
// 导出单个对话
// ============================================
function exportSingleChat(chatId) {
  var c = A.chats.find(function(x) { return x.id === chatId; });
  if (!c) { showToast('❌ 找不到对话'); return; }
  var data = {
    chats: [c], activeChatId: c.id,
    chars: c.charIds ? A.chars.filter(function(x) { return c.charIds.indexOf(x.id) >= 0; }) : [],
    personas: c.personaId ? A.personas.filter(function(x) { return x.id === c.personaId; }) : [],
    worldbooks: c.wbIds ? A.worldbooks.filter(function(x) { return c.wbIds.indexOf(x.id) >= 0; }) : []
  };
  var name = c.name.replace(/[\/\\:*?"<>|]/g, '_');
  downloadFile(JSON.stringify(data, null, 2), '对话_' + name + '.json');
  showToast('✅ 已导出: ' + c.name);
}

// ============================================
// 提示词面板
// ============================================
function togglePromptPanel() {
  var toggle = document.getElementById('prompt-toggle');
  var body = document.getElementById('chat-prompt-body');
  toggle.classList.toggle('open');
  body.classList.toggle('open');
}

function loadTemplate(key) {
  var tpl = PromptTemplates[key];
  if (!tpl) return;
  var c = getActiveChat();
  if (!c) return;
  if (key !== 'clear' && (c.systemPrompt || c.jailbreakPrompt)) {
    if (!confirm('覆盖当前提示词？')) return;
  }
  document.getElementById('chat-sys').value = tpl.sys;
  document.getElementById('chat-jb').value = tpl.jb;
  c.systemPrompt = tpl.sys;
  c.jailbreakPrompt = tpl.jb;
  saveState();
  showToast('✅ 已加载模板');
}

// ============================================
// 绑定管理
// ============================================
function updateCharCheckboxes() {
  var el = document.getElementById('chat-char-checks');
  if (!el) return;
  var c = getActiveChat();
  if (!A.chars.length) { el.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">无角色卡</span>'; return; }
  var boundIds = c ? (c.charIds || []) : [];

  // 用下拉多选模式：已选的显示为标签，点击添加按钮展开选择
  var html = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;" id="char-bound-tags">';
  boundIds.forEach(function(id) {
    var ch = A.chars.find(function(x) { return x.id === id; });
    if (!ch) return;
    html += '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;background:var(--accent-dim);border:1px solid var(--accent);border-radius:16px;font-size:12px;color:var(--accent);font-weight:500;">' +
      (ch.type === 'single' ? '👤' : '👥') + ' ' + escapeHtml(ch.name) +
      ' <span class="char-unbind-btn" data-char-id="' + id + '" style="cursor:pointer;font-size:14px;margin-left:2px;">✕</span></span>';
  });
  html += '</div>';

  // 下拉选择器
  html += '<select id="char-add-select" style="width:100%;padding:8px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);color:var(--text-primary);font-size:12.5px;">';
  html += '<option value="">＋ 点击添加角色卡...</option>';
  A.chars.forEach(function(x) {
    if (boundIds.indexOf(x.id) >= 0) return; // 已绑定的不显示
    var icon = x.type === 'single' ? '👤' : '👥';
    html += '<option value="' + x.id + '">' + icon + ' ' + escapeHtml(x.name) + '</option>';
  });
  html += '</select>';

  el.innerHTML = html;

  // 绑定添加事件
  var addSelect = document.getElementById('char-add-select');
  if (addSelect) {
    addSelect.addEventListener('change', function() {
      if (!this.value) return;
      var c = getActiveChat();
      if (!c) return;
      if (!c.charIds) c.charIds = [];
      if (c.charIds.indexOf(this.value) < 0) c.charIds.push(this.value);
      c.charId = c.charIds[0] || null;
      saveStateSoon();
      updateCharCheckboxes(); // 刷新显示
    });
  }

  // 绑定移除事件
  document.querySelectorAll('.char-unbind-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var charId = this.dataset.charId;
      var c = getActiveChat();
      if (!c) return;
      c.charIds = (c.charIds || []).filter(function(x) { return x !== charId; });
      c.charId = c.charIds.length > 0 ? c.charIds[0] : null;
      saveStateSoon();
      updateCharCheckboxes();
    });
  });
}

function updatePersonaSelect() {
  var sel = document.getElementById('chat-persona-sel');
  if (!sel) return;
  var c = getActiveChat();
  sel.innerHTML = '<option value="">— 不绑定 —</option>';
  A.personas.forEach(function(x) {
    var selected = c && c.personaId === x.id ? 'selected' : '';
    sel.innerHTML += '<option value="' + x.id + '" ' + selected + '>' + escapeHtml(x.name) + '</option>';
  });
}

function updateWorldBookCheckboxes() {
  var el = document.getElementById('chat-wb-checks');
  if (!el) return;
  var c = getActiveChat();
  if (!A.worldbooks.length) { el.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">无世界书</span>'; return; }
  var boundIds = c && c.wbIds ? c.wbIds : [];

  var html = '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;" id="wb-bound-tags">';
  boundIds.forEach(function(id) {
    var w = A.worldbooks.find(function(x) { return x.id === id; });
    if (!w) return;
    html += '<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 10px;background:var(--accent-dim);border:1px solid var(--accent);border-radius:16px;font-size:12px;color:var(--accent);font-weight:500;">' +
      '📘 ' + escapeHtml(w.name) +
      ' <span class="wb-unbind-btn" data-wb-id="' + id + '" style="cursor:pointer;font-size:14px;margin-left:2px;">✕</span></span>';
  });
  html += '</div>';

  html += '<select id="wb-add-select" style="width:100%;padding:8px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);color:var(--text-primary);font-size:12.5px;">';
  html += '<option value="">＋ 点击添加世界书...</option>';
  A.worldbooks.forEach(function(w) {
    if (boundIds.indexOf(w.id) >= 0) return;
    html += '<option value="' + w.id + '">📘 ' + escapeHtml(w.name) + '</option>';
  });
  html += '</select>';

  el.innerHTML = html;

  var addSelect = document.getElementById('wb-add-select');
  if (addSelect) {
    addSelect.addEventListener('change', function() {
      if (!this.value) return;
      var c = getActiveChat();
      if (!c) return;
      if (!c.wbIds) c.wbIds = [];
      if (c.wbIds.indexOf(this.value) < 0) c.wbIds.push(this.value);
      WorldBookCache.invalidate();
      saveStateSoon();
      updateWorldBookCheckboxes();
    });
  }

  document.querySelectorAll('.wb-unbind-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var wbId = this.dataset.wbId;
      var c = getActiveChat();
      if (!c) return;
      c.wbIds = (c.wbIds || []).filter(function(x) { return x !== wbId; });
      WorldBookCache.invalidate();
      saveStateSoon();
      updateWorldBookCheckboxes();
    });
  });
}

// ============================================
// Prompt预览
// ============================================
function showPromptPreview() {
  var msgs = buildPromptMessages('（预览用消息）');
  var text = '';
  msgs.forEach(function(m, i) {
    var label = { system: '🟡 系统', user: '🔵 用户', assistant: '🟢 助手' }[m.role] || m.role;
    text += '━━━ ' + label + ' [' + (i + 1) + '] ━━━\n' + m.content + '\n\n';
  });
  document.getElementById('pp-content').textContent = text;
  document.getElementById('pp-modal').classList.add('show');
}


// ============================================
// 移入分组UI
// ============================================
function moveToGroupUI(chatId) {
  if (!A.chatGroups) A.chatGroups = [];

  var html = '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">选择要移入的分组：</p>';

  // 不归入任何分组
  html += '<div style="padding:10px 12px;margin-bottom:6px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;" data-move-group="">' +
    '<span style="font-size:13px;">📂 不归入任何分组</span></div>';

  // 现有分组
  A.chatGroups.forEach(function(g) {
    html += '<div style="padding:10px 12px;margin-bottom:6px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;" data-move-group="' + g.id + '">' +
      '<span style="font-size:13px;">📁 ' + escapeHtml(g.name) + ' (' + g.chatIds.length + '个对话)</span></div>';
  });

  // 新建分组
  html += '<div class="btn-group" style="margin-top:12px;">' +
    '<button class="btn btn-primary" id="btn-move-new-group" style="font-size:12px;">＋ 新建分组并移入</button>' +
    '<button class="btn btn-secondary" id="btn-move-cancel" style="font-size:12px;">取消</button></div>';

  showModal('📁 移入分组', html);

  setTimeout(function() {
    document.querySelectorAll('[data-move-group]').forEach(function(el) {
      el.addEventListener('click', function() {
        var groupId = this.dataset.moveGroup;
        moveChatToGroup(chatId, groupId || null);
        hideModal();
        showToast('✅ 已移动');
      });
      // hover效果
      el.addEventListener('mouseenter', function() { this.style.borderColor = 'var(--accent)'; });
      el.addEventListener('mouseleave', function() { this.style.borderColor = 'var(--border)'; });
    });

    document.getElementById('btn-move-new-group').addEventListener('click', function() {
      var name = prompt('新分组名称:', '新分组');
      if (!name) return;
      var newGroup = { id: generateId(), name: name.trim(), chatIds: [] };
      A.chatGroups.push(newGroup);
      moveChatToGroup(chatId, newGroup.id);
      hideModal();
      showToast('✅ 已创建分组并移入');
    });

    document.getElementById('btn-move-cancel').addEventListener('click', hideModal);
  }, 100);
}
