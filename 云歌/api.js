/* ============================================
   api.js - API通信层
   
   职责：
   - 带超时和重试的fetch
   - 流式/非流式请求
   - 智能错误提示
   - API配置管理
   - Prompt构建
   - 世界书触发
   - 自动总结
   ============================================ */

// ============================================
// 带超时和重试的 fetch
// ============================================
async function fetchWithRetry(url, options, maxRetries, timeoutMs) {
  maxRetries = maxRetries || 2;
  timeoutMs = timeoutMs || 120000;

  for (var attempt = 0; attempt < maxRetries; attempt++) {
    var timeoutCtrl = new AbortController();
    var timeoutId = setTimeout(function() { timeoutCtrl.abort(); }, timeoutMs);

    // 合并用户signal和超时signal
    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timeoutId);
        throw new DOMException('Aborted', 'AbortError');
      }
      options.signal.addEventListener('abort', function() {
        timeoutCtrl.abort();
      }, { once: true });
    }

    try {
      var fetchOpts = {};
      for (var k in options) { fetchOpts[k] = options[k]; }
      fetchOpts.signal = timeoutCtrl.signal;

      var response = await fetch(url, fetchOpts);
      clearTimeout(timeoutId);

      if (response.ok) return response;

      // 5xx重试
      if (response.status >= 500 && attempt < maxRetries - 1) {
        var waitTime = 1000 * Math.pow(2, attempt);
        showToast('⚠️ 服务器错误(' + response.status + ')，' + waitTime / 1000 + '秒后重试...');
        await new Promise(function(r) { setTimeout(r, waitTime); });
        continue;
      }

      // 429限流重试
      if (response.status === 429 && attempt < maxRetries - 1) {
        var retryAfter = parseInt(response.headers.get('retry-after')) || 5;
        showToast('⚠️ 请求过快，' + retryAfter + '秒后重试...');
        await new Promise(function(r) { setTimeout(r, retryAfter * 1000); });
        continue;
      }

      var errBody = await response.json().catch(function() { return {}; });
      throw new Error(response.status + ': ' + (errBody.error?.message || response.statusText));

    } catch (e) {
      clearTimeout(timeoutId);

      if (e.name === 'AbortError') {
        if (options.signal && options.signal.aborted) throw e;
        if (attempt < maxRetries - 1) {
          showToast('⚠️ 请求超时，重试中...');
          continue;
        }
        throw new Error('请求超时（' + Math.round(timeoutMs / 1000) + '秒），请检查网络或API地址');
      }

      if (attempt < maxRetries - 1) {
        var wt = 1000 * Math.pow(2, attempt);
        showToast('⚠️ 网络错误，' + wt / 1000 + '秒后重试...');
        await new Promise(function(r) { setTimeout(r, wt); });
        continue;
      }
      throw e;
    }
  }
}

// ============================================
// 智能错误提示
// ============================================
function buildErrorMessage(error) {
  var msg = error.message || '未知错误';
  var hint = '';
  var icon = '❌';

  if (msg.indexOf('401') >= 0 || msg.indexOf('Unauthorized') >= 0 || msg.indexOf('invalid_api_key') >= 0) {
    icon = '🔑';
    hint = 'API密钥无效或已过期。\n→ 请到「🔌 API设置」检查密钥是否正确';
  }
  else if (msg.indexOf('403') >= 0 || msg.indexOf('Forbidden') >= 0) {
    icon = '🚫';
    hint = 'API拒绝访问。\n→ 可能是密钥权限不足，或该模型需要额外申请';
  }
  else if (msg.indexOf('404') >= 0 || msg.indexOf('Not Found') >= 0) {
    icon = '🔍';
    hint = 'API地址或模型不存在。\n→ 检查API地址末尾不要多加 /\n→ 检查模型名称是否拼写正确';
  }
  else if (msg.indexOf('429') >= 0 || msg.indexOf('rate limit') >= 0 || msg.indexOf('quota') >= 0) {
    icon = '⏳';
    hint = '请求过于频繁或额度用完。\n→ 稍等几秒再试\n→ 或检查账户余额';
  }
  else if (msg.indexOf('500') >= 0 || msg.indexOf('Internal Server') >= 0) {
    icon = '🔧';
    hint = 'API服务器内部错误。\n→ 稍后再试，或换一个模型';
  }
  else if (msg.indexOf('502') >= 0 || msg.indexOf('503') >= 0) {
    icon = '🌐';
    hint = 'API服务暂时不可用。\n→ 服务器可能在维护，稍后再试';
  }
  else if (msg.indexOf('超时') >= 0 || msg.indexOf('timeout') >= 0 || msg.indexOf('Timeout') >= 0) {
    icon = '⏱️';
    hint = '请求超时。\n→ 检查网络连接\n→ API地址是否需要代理/VPN';
  }
  else if (msg.indexOf('Failed to fetch') >= 0 || msg.indexOf('NetworkError') >= 0) {
    icon = '📡';
    hint = '网络连接失败。\n→ 检查网络是否正常\n→ API地址是否正确';
  }
  else if (msg.indexOf('context_length') >= 0 || msg.indexOf('too long') >= 0) {
    icon = '📏';
    hint = '消息太长，超出模型上下文限制。\n→ 设置上下文长度限制\n→ 或开启自动总结';
  }
  else if (msg.indexOf('content_filter') >= 0 || msg.indexOf('content_policy') >= 0) {
    icon = '🛡️';
    hint = '内容被安全过滤器拦截。\n→ 修改消息内容后重试';
  }
  else {
    hint = '请检查API配置后点击 🔄 重新生成';
  }

  return icon + ' ' + msg + '\n\n💡 ' + hint;
}

// ============================================
// API类型预设
// ============================================
var API_PRESETS = {
  'custom': { url: '', model: '', hint: '自定义API地址' },
  'openai': {
    url: 'https://api.openai.com/v1', model: 'gpt-4o',
    hint: '官方接口，需要海外网络。',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'o1-mini']
  },
  'claude': {
    url: '', model: 'claude-sonnet-4-20250514',
    hint: 'Claude需要中转站转成OpenAI兼容格式。',
    models: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022']
  },
  'gemini': {
    url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash',
    hint: 'Google Gemini OpenAI兼容模式。',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']
  },
  'deepseek': {
    url: 'https://api.deepseek.com/v1', model: 'deepseek-chat',
    hint: '深度求索，国产模型，性价比高。',
    models: ['deepseek-chat', 'deepseek-reasoner']
  },
  'siliconflow': {
    url: 'https://api.siliconflow.cn/v1', model: 'deepseek-ai/DeepSeek-V3',
    hint: '硅基流动，聚合多种模型。部分免费！',
    models: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct']
  },
  'openrouter': {
    url: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o',
    hint: 'OpenRouter聚合平台，一个密钥用所有模型。',
    models: ['openai/gpt-4o', 'anthropic/claude-3.5-sonnet', 'google/gemini-2.0-flash-exp']
  }
};

function selectAPIType(type) {
  var preset = API_PRESETS[type];
  if (!preset) return;

  if (preset.url) {
    document.getElementById('api-url').value = preset.url;
  }
  if (preset.model) {
    document.getElementById('api-model').value = preset.model;
  }

  var hintEl = document.getElementById('api-type-hint');
  if (hintEl) {
    var hint = preset.hint || '';
    if (preset.models && preset.models.length) {
      hint += '<br>推荐模型：' + preset.models.join('、');
    }
    hintEl.innerHTML = hint;
  }

  if (preset.models && preset.models.length) {
    var sel = document.getElementById('model-list');
    sel.innerHTML = '<option value="">-- 选择推荐模型 --</option>';
    preset.models.forEach(function(m) {
      sel.innerHTML += '<option value="' + m + '">' + m + '</option>';
    });
    sel.style.display = 'block';
  }

  A.api.type = type;
  debouncedSaveState();
}

// ============================================
// 世界书触发缓存
// ============================================
var WorldBookCache = {
  _key: null,
  _result: null,

  invalidate: function() { this._key = null; this._result = null; },

  getTriggered: function(chat) {
    if (!chat || !chat.wbIds || !chat.wbIds.length) {
      return { before_system: [], after_system: [], after_char: [], before_history: [], in_history: [], before_jb: [], after_jb: [] };
    }

    var lastMsg = chat.messages[chat.messages.length - 1];
    var cacheKey = chat.id + '_' + chat.messages.length + '_' + (lastMsg ? lastMsg.content.length : 0) + '_' + chat.wbIds.join(',');

    if (this._key === cacheKey && this._result) return this._result;

    var recentMsgs = chat.messages.slice(-20);
    var allText = recentMsgs.map(function(m) { return m.content; }).join(' ') + (chat.systemPrompt || '');
    var allTextLower = allText.toLowerCase();

    var result = { before_system: [], after_system: [], after_char: [], before_history: [], in_history: [], before_jb: [], after_jb: [] };

    chat.wbIds.forEach(function(wid) {
      var w = A.worldbooks.find(function(x) { return x.id === wid; });
      if (!w || !w.entries || !Array.isArray(w.entries)) return;
      var used = 0;
      var entries = w.entries.filter(function(e) { return e.enabled; });
      entries.sort(function(a, b) { return (b.priority || 0) - (a.priority || 0); });
      entries.forEach(function(e) {
        var t = estimateTokens(e.content);
        if (used + t > (w.tokenBudget || 2000)) return;
        var hit = e.constant || (e.keywords && e.keywords.some(function(k) {
          return k && allTextLower.indexOf(k.toLowerCase()) >= 0;
        }));
        if (hit) {
          used += t;
          var p = e.position || 'after_char';
          if (result[p]) result[p].push(e);
        }
      });
    });

    this._key = cacheKey;
    this._result = result;
    return result;
  }
};

// ============================================
// Prompt 构建
// ============================================
function buildPromptMessages(userMsg, swipeUpTo) {
  // 重置变量
  var keys = Object.keys(_chatVars);
  keys.forEach(function(k) { delete _chatVars[k]; });

  var chat = getActiveChat();
  var msgs = [];
  var triggered = WorldBookCache.getTriggered(chat);

  // 系统前世界书
  triggered.before_system.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  // 系统提示词
  var sys = chat ? chat.systemPrompt || '' : '';
  if (sys.trim()) msgs.push({ role: 'system', content: applyMacros(sys.trim()) });

  // 系统后世界书
  triggered.after_system.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  // 角色卡
  var charIds = chat ? (chat.charIds || []) : [];
  if (!charIds.length && chat && chat.charId) charIds = [chat.charId];
  var boundChars = charIds.map(function(id) {
    return A.chars.find(function(c) { return c.id === id; });
  }).filter(function(x) { return x; });

  boundChars.forEach(function(charItem, ci) {
    var cp = '';
    if (charItem.type === 'single') {
      cp = '[角色设定' + (boundChars.length > 1 ? ' ' + (ci + 1) : '') + ']\n';
      cp += '角色名: ' + charItem.name + '\n';
      if (charItem.gender) cp += '性别: ' + charItem.gender + '\n';
      if (charItem.age) cp += '年龄: ' + charItem.age + '\n';
      if (charItem.identity) cp += '身份: ' + charItem.identity + '\n';
      if (charItem.appearance) cp += '外貌: ' + charItem.appearance + '\n';
      if (charItem.personality) cp += '性格: ' + charItem.personality + '\n';
      if (charItem.speaking) cp += '说话风格: ' + charItem.speaking + '\n';
      if (charItem.backstory) cp += '核心经历: ' + charItem.backstory + '\n';
      if (charItem.likes) cp += '喜好与厌恶: ' + charItem.likes + '\n';
      if (charItem.secrets) cp += '弱点与秘密: ' + charItem.secrets + '\n';
      if (charItem.notes) cp += '备注: ' + charItem.notes + '\n';
      if (charItem.examples) cp += '\n[对话示例]\n' + charItem.examples + '\n';
    } else {
      cp = '[群聊场景: ' + charItem.name + ']\n';
      if (charItem.description) cp += '场景: ' + charItem.description + '\n';
      if (charItem.groupRule) cp += '规则: ' + charItem.groupRule + '\n';
      if (charItem.characters) {
        charItem.characters.forEach(function(sc, i) {
          cp += '\n--- 角色' + (i + 1) + ': ' + sc.name + ' ---\n';
          if (sc.gender) cp += '性别: ' + sc.gender + '\n';
          if (sc.personality) cp += '性格: ' + sc.personality + '\n';
          if (sc.appearance) cp += '外貌: ' + sc.appearance + '\n';
        });
      }
    }
    msgs.push({ role: 'system', content: applyMacros(cp.trim()) });
  });

  // 角色后世界书
  triggered.after_char.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  // 面具
  var persona = chat && chat.personaId ? A.personas.find(function(p) { return p.id === chat.personaId; }) : null;
  if (persona) {
    var pp = '[用户人设]\n';
    if (persona.userName) pp += '名字: ' + persona.userName + '\n';
    if (persona.gender) pp += '性别: ' + persona.gender + '\n';
    if (persona.age) pp += '年龄: ' + persona.age + '\n';
    if (persona.identity) pp += '身份: ' + persona.identity + '\n';
    if (persona.appearance) pp += '外貌: ' + persona.appearance + '\n';
    if (persona.personality) pp += '性格: ' + persona.personality + '\n';
    if (persona.extra) pp += '附加: ' + persona.extra + '\n';
    msgs.push({ role: 'system', content: applyMacros(pp.trim()) });
  }

  // 历史前世界书
  triggered.before_history.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  // 构建历史消息
  var histMsgs = [];
  var endIdx = swipeUpTo !== null && swipeUpTo !== undefined ? swipeUpTo : chat.messages.length;
  var msgLimit = chat ? chat.msgLimit || 0 : 0;
  var histStartIdx = 0;
  if (msgLimit > 0 && endIdx > msgLimit) {
    histStartIdx = endIdx - msgLimit;
  }
  for (var i = histStartIdx; i < endIdx; i++) {
    var m = chat.messages[i];
    histMsgs.push({ role: m.role === 'ai' ? 'assistant' : m.role, content: m.content });
  }

  // 作者注释
  var an = chat ? chat.authorNote || '' : '';
  if (an.trim()) {
    var depth = chat.anDepth || 4;
    var at = Math.max(0, histMsgs.length - depth);
    histMsgs.splice(at, 0, { role: 'system', content: applyMacros('[作者注释] ' + an.trim()) });
  }

  // 自动总结
  if (chat && chat.autoSummary && chat.summaryText) {
    var summaryDepth = (chat.anDepth || 4) + 2;
    var summaryAt = Math.max(0, histMsgs.length - summaryDepth);
    histMsgs.splice(summaryAt, 0, { role: 'system', content: '[之前剧情总结]\n' + chat.summaryText });
  }

  // 历史中世界书
  triggered.in_history.forEach(function(e) {
    var atPos = Math.max(0, histMsgs.length - (e.depth || 4));
    histMsgs.splice(atPos, 0, { role: 'system', content: applyMacros(e.content) });
  });

  // 上下文长度限制
  var ctxLimit = chat ? chat.ctxLimit || 0 : 0;
  if (ctxLimit > 0) {
    var sysTok = msgs.reduce(function(s, m) { return s + estimateTokens(m.content); }, 0);
    var startIdx = 0;
    var histTok = histMsgs.reduce(function(s, m) { return s + estimateTokens(m.content); }, 0);
    while (sysTok + histTok > ctxLimit && startIdx < histMsgs.length - 1) {
      histTok -= estimateTokens(histMsgs[startIdx].content);
      startIdx++;
    }
    for (var j = startIdx; j < histMsgs.length; j++) msgs.push(histMsgs[j]);
  } else {
    histMsgs.forEach(function(m) { msgs.push(m); });
  }

  // 用户消息
  if (userMsg) msgs.push({ role: 'user', content: userMsg });

  // 处理变量
  msgs.forEach(function(m) { m.content = processVariables(m.content); });

  // 规则句前世界书
  triggered.before_jb.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  // 规则句
  var jb = chat ? chat.jailbreakPrompt || '' : '';
  if (jb.trim()) msgs.push({ role: 'system', content: applyMacros(jb.trim()) });

  // 规则句后世界书
  triggered.after_jb.forEach(function(e) {
    msgs.push({ role: 'system', content: applyMacros(e.content) });
  });

  return msgs;
}

// ============================================
// 发送API请求（核心）
// ============================================
async function sendToAPI(messages, signal) {
  var body = {
    model: A.api.model,
    messages: messages,
    temperature: A.params.temperature,
    top_p: A.params.top_p,
    frequency_penalty: A.params.frequency_penalty,
    presence_penalty: A.params.presence_penalty,
    stream: A.params.stream !== false
  };
  body.max_tokens = A.params.max_tokens > 0 ? A.params.max_tokens : 28384;

  var response = await fetchWithRetry(
    A.api.url + '/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + A.api.key
      },
      body: JSON.stringify(body),
      signal: signal
    },
    2,
    120000
  );

  return response;
}

// ============================================
// 流式读取
// ============================================
async function readStream(response, onChunk, onDone) {
  var reader = response.body.getReader();
  var decoder = new TextDecoder();
  var buffer = '';
  var fullText = '';
  var lastRenderTime = 0;
  var RENDER_INTERVAL = 50;

  try {
    while (true) {
      var result = await reader.read();
      if (result.done) break;

      buffer += decoder.decode(result.value, { stream: true });
      var lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line || !line.startsWith('data:')) continue;
        var data = line.slice(5).trim();
        if (data === '[DONE]') continue;

        try {
          var json = JSON.parse(data);
          var delta = json.choices && json.choices[0] && json.choices[0].delta && json.choices[0].delta.content;
          if (delta) {
            fullText += delta;
            var now = Date.now();
            if (now - lastRenderTime > RENDER_INTERVAL) {
              onChunk(fullText);
              lastRenderTime = now;
            }
          }
        } catch (parseErr) {
          // SSE解析失败，跳过
        }
      }
    }
    // 最终渲染
    onChunk(fullText);
  } catch (streamErr) {
    if (fullText.trim()) {
      console.warn('流中断，已保留部分内容:', streamErr.message);
      onChunk(fullText);
      showToast('⚠️ 流传输中断，已保留已收到的内容');
    } else {
      throw streamErr;
    }
  }

  onDone(fullText);
  return fullText;
}

// ============================================
// 非流式读取
// ============================================
async function readNonStream(response) {
  var data = await response.json();
  return data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '';
}

// ============================================
// API测试
// ============================================
async function testAPIConnection() {
  var url = document.getElementById('api-url').value.trim().replace(/\/+$/, '');
  var key = document.getElementById('api-key').value.trim();
  var model = document.getElementById('api-model').value.trim();
  var resultEl = document.getElementById('api-test-result');

  if (!url || !key) {
    resultEl.innerHTML = '<span style="color:var(--danger)">❌ 请填写地址和密钥</span>';
    return;
  }

  resultEl.innerHTML = '<span style="color:var(--warning)">⏳ 测试中...</span>';

  try {
    var r = await fetch(url + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: '回复"连接成功"' }],
        max_tokens: 20
      })
    });

    if (r.ok) {
      var d = await r.json();
      var reply = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content || 'OK';
      resultEl.innerHTML = '<span style="color:var(--success)">✅ ' + escapeHtml(reply) + '</span>';
    } else {
      var e = await r.json().catch(function() { return {}; });
      resultEl.innerHTML = '<span style="color:var(--danger)">❌ ' + r.status + ': ' + escapeHtml(e.error?.message || '') + '</span>';
    }
  } catch (e) {
    resultEl.innerHTML = '<span style="color:var(--danger)">❌ ' + escapeHtml(e.message) + '</span>';
  }
}

// ============================================
// 拉取模型列表
// ============================================
async function fetchModelList() {
  var url = document.getElementById('api-url').value.trim().replace(/\/+$/, '');
  var key = document.getElementById('api-key').value.trim();
  if (!url || !key) return;

  try {
    var r = await fetch(url + '/models', { headers: { 'Authorization': 'Bearer ' + key } });
    if (r.ok) {
      var d = await r.json();
      var models = (d.data || d).map(function(x) { return x.id; }).sort();
      var sel = document.getElementById('model-list');
      sel.innerHTML = '<option value="">-- 选择 --</option>';
      models.forEach(function(m) {
        sel.innerHTML += '<option value="' + m + '">' + m + '</option>';
      });
      sel.style.display = 'block';
      showToast('✅ ' + models.length + '个模型');
    }
  } catch (e) {
    showToast('❌ ' + e.message);
  }
}

// ============================================
// 保存API配置
// ============================================
function saveAPIConfig() {
  A.api.type = document.getElementById('api-type').value;
  A.api.url = document.getElementById('api-url').value.trim().replace(/\/+$/, '');
  A.api.key = document.getElementById('api-key').value.trim();
  A.api.model = document.getElementById('api-model').value.trim();
  A.params.temperature = parseFloat(document.getElementById('p-temp').value);
  A.params.top_p = parseFloat(document.getElementById('p-topp').value);
  A.params.max_tokens = parseInt(document.getElementById('p-maxt').value);
  A.params.frequency_penalty = parseFloat(document.getElementById('p-freqp').value);
  A.params.presence_penalty = parseFloat(document.getElementById('p-presp').value);
  var streamCheck = document.getElementById('p-stream');
  if (streamCheck) A.params.stream = streamCheck.checked;
  saveState();
  showToast('✅ API配置已保存');
}

// ============================================
// 多API配置管理
// ============================================
function saveCurrentAPIAsPreset() {
  var url = document.getElementById('api-url').value.trim().replace(/\/+$/, '');
  var key = document.getElementById('api-key').value.trim();
  var model = document.getElementById('api-model').value.trim();
  if (!url || !key) { showToast('❌ 请先填写地址和密钥'); return; }

  var name = prompt('给这个API配置起个名字:', model || '我的API');
  if (!name) return;

  if (!A.savedAPIs) A.savedAPIs = [];
  A.savedAPIs.push({
    id: generateId(), name: name.trim(),
    url: url, key: key, model: model, type: A.api.type
  });
  saveState();
  renderSavedAPIs();
  showToast('✅ 已保存: ' + name.trim());
}

function loadSavedAPI(id) {
  var api = A.savedAPIs.find(function(x) { return x.id === id; });
  if (!api) return;
  A.api.url = api.url;
  A.api.key = api.key;
  A.api.model = api.model;
  A.api.type = api.type || 'custom';
  document.getElementById('api-url').value = api.url;
  document.getElementById('api-key').value = api.key;
  document.getElementById('api-model').value = api.model;
  var typeSel = document.getElementById('api-type');
  if (typeSel) typeSel.value = api.type || 'custom';
  saveState();
  renderSavedAPIs();
  showToast('✅ 已切换: ' + api.name);
}

function deleteSavedAPI(id) {
  A.savedAPIs = A.savedAPIs.filter(function(x) { return x.id !== id; });
  saveState();
  renderSavedAPIs();
}

function renderSavedAPIs() {
  var el = document.getElementById('api-saved-list');
  if (!el) return;
  if (!A.savedAPIs || !A.savedAPIs.length) {
    el.innerHTML = '<span style="font-size:12px;color:var(--text-muted);">无保存配置</span>';
    return;
  }
  el.innerHTML = '';
  A.savedAPIs.forEach(function(api) {
    var isActive = A.api.url === api.url && A.api.key === api.key;
    var span = document.createElement('span');
    span.className = 'api-saved-item' + (isActive ? ' active-api' : '');
    span.innerHTML = (isActive ? '✅ ' : '') + escapeHtml(api.name) +
      ' <span class="api-del" data-api-id="' + api.id + '" title="删除">✕</span>';
    span.addEventListener('click', function(e) {
      if (e.target.classList.contains('api-del')) {
        e.stopPropagation();
        deleteSavedAPI(e.target.dataset.apiId);
      } else {
        loadSavedAPI(api.id);
      }
    });
    el.appendChild(span);
  });
}

// ============================================
// 自动总结
// ============================================
async function generateSummary() {
  var c = getActiveChat();
  if (!c || !c.messages.length) return;
  if (!A.api.url || !A.api.key) { showToast('❌ 请先配置API'); return; }

  var keepRecent = c.keepRecent || 20;
  var charIds = c.charIds || [];
  if (!charIds.length && c.charId) charIds = [c.charId];
  var char = charIds.length ? A.chars.find(function(x) { return x.id === charIds[0]; }) : null;
  var persona = c.personaId ? A.personas.find(function(x) { return x.id === c.personaId; }) : null;
  var charName = char ? char.name : 'AI';
  var userName = persona ? persona.userName || '用户' : '用户';

  var oldSummary = c.summaryText || '';
  var lastSummarizedCount = c.summaryMsgCount || 0;
  var preserveStart = Math.max(0, c.messages.length - keepRecent);
  var newStart = oldSummary ? lastSummarizedCount : 0;
  var newEnd = preserveStart;

  if (newStart >= newEnd) {
    showToast('⚠️ 没有新的消息需要总结');
    return;
  }

  var newMessages = c.messages.slice(newStart, newEnd);
  if (newMessages.length < 2) {
    showToast('⚠️ 新消息太少');
    return;
  }

  var newMsgText = '';
  newMessages.forEach(function(m) {
    var name = m.role === 'user' ? userName : charName;
    newMsgText += name + ': ' + (m.content || '').substring(0, 1600) + '\n\n';
  });

  var prompt;
  if (oldSummary) {
    prompt = '你是总结助手。整合已有总结和新内容，保留重要剧情、角色关系、关键事件。' + charName + '是AI角色，' + userName + '是用户。控制在600-1600字。\n\n【已有总结】\n' + oldSummary + '\n\n【新内容】\n' + newMsgText + '\n\n请输出新总结：';
  } else {
    prompt = '你是总结助手。总结以下对话，保留重要剧情、角色关系、关键事件。' + charName + '是AI角色，' + userName + '是用户。控制在600-1600字。\n\n' + newMsgText + '\n\n请输出总结：';
  }

  showToast('⏳ 正在生成总结...');

  try {
    var r = await fetch(A.api.url + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + A.api.key },
      body: JSON.stringify({ model: A.api.model, messages: [{ role: 'user', content: prompt }], temperature: 0.3, max_tokens: 2000 })
    });

    if (!r.ok) {
      var err = await r.json().catch(function() { return {}; });
      throw new Error(r.status + ': ' + (err.error?.message || r.statusText));
    }

    var data = await r.json();
    var summary = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '';

    if (summary.trim()) {
      c.summaryText = summary.trim();
      c.summaryMsgCount = newEnd;
      var summaryTextarea = document.getElementById('chat-summary-text');
      if (summaryTextarea) summaryTextarea.value = c.summaryText;
      saveState();
      showToast('✅ 总结完成 (~' + estimateTokens(c.summaryText) + 'tok)');
    } else {
      showToast('❌ 总结生成失败');
    }
  } catch (e) {
    showToast('❌ 总结失败: ' + e.message);
  }
}

async function autoSummaryCheck() {
  var c = getActiveChat();
  if (!c || !c.autoSummary) return;
  var keepRecent = c.keepRecent || 20;
  var unsummarized = c.messages.length - (c.summaryMsgCount || 0);
  if (unsummarized > keepRecent * 1.5 && c.messages.length > keepRecent + 10) {
    await generateSummary();
  }
}
