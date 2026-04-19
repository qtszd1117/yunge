/* ============================================
   render.js - 消息渲染引擎
   
   职责：
   - HTML安全消毒器（防XSS）
   - Markdown解析
   - 自定义标签渲染
   - 消息DOM元素创建
   - 变量系统 (setvar/getvar)
   - 宏替换 ({{char}} {{user}} 等)
   ============================================ */

// ============================================
// HTML安全消毒器
// ============================================
var HtmlSanitizer = {
  // 允许的标签及其属性白名单
  allowedTags: {
    'b':[],'i':[],'u':[],'s':[],'em':[],'strong':[],'del':[],'mark':[],
    'sub':[],'sup':[],'small':[],'span':['style','class'],
    'div':['style','class'],'p':['style','class'],'br':[],'hr':['style'],
    'center':[],'section':['style','class'],
    'ul':['style'],'ol':['style','start','type'],'li':['style','value'],
    'table':['style','class','border','width'],
    'thead':[],'tbody':[],'tr':[],
    'th':['style','colspan','rowspan','align','width'],
    'td':['style','colspan','rowspan','align','width'],
    'h1':['style'],'h2':['style'],'h3':['style'],'h4':['style'],'h5':['style'],'h6':['style'],
    'blockquote':['style'],'pre':['style'],'code':['style','class'],
    'details':['style','open'],'summary':['style'],
    'img':['src','alt','width','height','style','title','loading'],
    'a':['href','target','title','style','rel'],
    'progress':['value','max','style'],
    'wbr':[]
  },

  // 必须杀死的标签
  killTags: ['script','style','iframe','object','embed','form','input',
    'textarea','select','button','link','meta','base','svg','math'],

  // 自闭合标签
  selfClosing: ['br','hr','img','wbr'],

  // 危险CSS模式
  dangerousCSS: [
    /expression\s*\(/i, /javascript\s*:/i, /vbscript\s*:/i,
    /-moz-binding/i, /behavior\s*:/i, /@import/i,
    /url\s*\(\s*["']?\s*javascript/i,
    /url\s*\(\s*["']?\s*data\s*:\s*text\/html/i
  ],

  // 危险协议
  dangerousProto: /^(javascript|vbscript|data\s*:\s*text\/html)/i,
  safeProto: /^(https?|mailto|tel|#|\/)/i,

  cleanStyle: function(s) {
    if (!s) return '';
    for (var i = 0; i < this.dangerousCSS.length; i++) {
      if (this.dangerousCSS[i].test(s)) return '';
    }
    // 过滤url()中的非安全内容
    s = s.replace(/url\s*\(\s*["']?(.*?)["']?\s*\)/gi, function(match, inner) {
      inner = inner.trim();
      if (/^(https?:|data:image\/)/i.test(inner)) return match;
      return 'url(about:blank)';
    });
    return s;
  },

  cleanURL: function(u, attr) {
    if (!u) return '';
    u = u.trim();
    // 解码后再检查，防止编码绕过
    try {
      var decoded = decodeURIComponent(u);
      if (this.dangerousProto.test(decoded)) return '';
    } catch (e) {}
    if (this.dangerousProto.test(u)) return '';

    if (attr === 'src') {
      if (/^data:image\//i.test(u)) return u;
      if (this.safeProto.test(u)) return u;
      if (u.indexOf(':') === -1) return u;
      return '';
    }
    if (attr === 'href') {
      if (this.safeProto.test(u)) return u;
      if (u.indexOf(':') === -1) return u;
      return '';
    }
    return u;
  },

  sanitize: function(html) {
    if (!html) return '';
    var parser = new DOMParser();
    var doc = parser.parseFromString('<body>' + html + '</body>', 'text/html');
    var body = doc.body;
    if (!body) return html;
    var self = this;

    function walk(node) {
      var out = [];
      for (var i = 0; i < node.childNodes.length; i++) {
        var ch = node.childNodes[i];
        if (ch.nodeType === 3) { out.push(ch.textContent); continue; }
        if (ch.nodeType !== 1) continue;

        var tag = ch.tagName.toLowerCase();
        if (self.killTags.indexOf(tag) >= 0) continue;
        if (!(tag in self.allowedTags)) { out.push(walk(ch)); continue; }

        var allowed = self.allowedTags[tag];
        var attrs = '';
        for (var j = 0; j < ch.attributes.length; j++) {
          var at = ch.attributes[j];
          var an = at.name.toLowerCase();
          // 阻止所有事件属性
          if (an.indexOf('on') === 0) continue;
          if (allowed.indexOf(an) < 0) continue;

          var av = at.value;
          if (an === 'style') { av = self.cleanStyle(av); if (!av) continue; }
          if (an === 'src' || an === 'href') { av = self.cleanURL(av, an); if (!av) continue; }
          if (an === 'target') av = '_blank';
          attrs += ' ' + an + '="' + av.replace(/"/g, '&quot;') + '"';
        }

        // 链接强制加安全属性
        if (tag === 'a') {
          if (attrs.indexOf('rel=') < 0) attrs += ' rel="noopener noreferrer"';
          if (attrs.indexOf('target=') < 0) attrs += ' target="_blank"';
        }

        if (self.selfClosing.indexOf(tag) >= 0) {
          out.push('<' + tag + attrs + '/>');
        } else {
          out.push('<' + tag + attrs + '>' + walk(ch) + '</' + tag + '>');
        }
      }
      return out.join('');
    }

    return walk(body);
  }
};

// ============================================
// 变量系统 (setvar/getvar)
// ============================================
var _chatVars = {};

function processVariables(text) {
  if (!text) return text;
  // setvar
  text = text.replace(/\{\{setvar::([^:}]+)::([\s\S]*?)\}\}/gi, function(m, key, value) {
    _chatVars[key.trim()] = value.trim();
    return '';
  });
  // getvar
  text = text.replace(/\{\{getvar::([^}]+)\}\}/gi, function(m, key) {
    return _chatVars[key.trim()] || '';
  });
  return text;
}

// ============================================
// 宏替换
// ============================================
function applyMacros(text) {
  if (!text) return text;
  var chat = getActiveChat();
  var charIds = chat ? (chat.charIds || []) : [];
  if (!charIds.length && chat && chat.charId) charIds = [chat.charId];
  var char = charIds.length ? A.chars.find(function(c) { return c.id === charIds[0]; }) : null;
  var persona = chat && chat.personaId ? A.personas.find(function(p) { return p.id === chat.personaId; }) : null;

  return text
    .replace(/\{\{char\}\}/gi, char ? char.name : 'AI')
    .replace(/\{\{user\}\}/gi, persona ? persona.userName || '用户' : '用户')
    .replace(/\{\{time\}\}/gi, new Date().toLocaleTimeString('zh-CN'))
    .replace(/\{\{date\}\}/gi, new Date().toLocaleDateString('zh-CN'))
    .replace(/\{\{model\}\}/gi, A.api.model || 'unknown');
}

// ============================================
// Markdown 解析器
// ============================================
function parseMarkdown(text) {
  if (!text) return '';
  var h = escapeHtml(text);

  // 代码块（必须最先处理）
  h = h.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
  // 行内代码
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>');

  // 标题
  h = h.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  h = h.replace(/^## (.+)$/gm, '<h3>$1</h3>');
  h = h.replace(/^# (.+)$/gm, '<h2>$1</h2>');

  // 粗斜体
  h = h.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  // 粗体
  h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // 斜体（避免匹配已经在标签内的*）
  h = h.replace(/\*([^\*<>\n]+?)\*/g, '<em>$1</em>');
  // 删除线
  h = h.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // 引用
  h = h.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');

  // 列表
  h = h.replace(/^[-*] (.+)$/gm, '<li style="list-style:disc;">$1</li>');
  h = h.replace(/^\d+\. (.+)$/gm, '<li style="list-style:decimal;">$1</li>');

  // 分割线
  h = h.replace(/^---$/gm, '<hr>');

  // 表格
  h = h.replace(/\|(.+)\|\n\|[-| ]+\|\n((?:\|.+\|\n?)*)/g, function(match, header, body) {
    var hs = header.split('|').map(function(s) { return s.trim(); }).filter(function(s) { return s; });
    var rows = body.trim().split('\n').map(function(r) {
      return r.split('|').map(function(s) { return s.trim(); }).filter(function(s) { return s; });
    });
    var t = '<table><thead><tr>';
    hs.forEach(function(c) { t += '<th>' + c + '</th>'; });
    t += '</tr></thead><tbody>';
    rows.forEach(function(r) {
      t += '<tr>';
      r.forEach(function(c) { t += '<td>' + c + '</td>'; });
      t += '</tr>';
    });
    return t + '</tbody></table>';
  });

  // 换行
  h = h.replace(/\n/g, '<br>');

  return h;
}

// ============================================
// 混合渲染（HTML + Markdown）
// ============================================
function renderHybrid(text) {
  if (!text) return '';

  // 保护代码块
  var codeBlocks = [];
  var cbIdx = 0;
  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, function(m, lang, code) {
    var ph = '\x01CB' + cbIdx + '\x01';
    codeBlocks.push('<pre><code>' + escapeHtml(code) + '</code></pre>');
    cbIdx++;
    return ph;
  });

  // 保护行内代码
  var inlineCodes = [];
  var icIdx = 0;
  text = text.replace(/`([^`]+)`/g, function(m, code) {
    var ph = '\x01IC' + icIdx + '\x01';
    inlineCodes.push('<code>' + escapeHtml(code) + '</code>');
    icIdx++;
    return ph;
  });

  // HTML消毒
  var sanitized = HtmlSanitizer.sanitize(text);

  // 保护HTML标签
  var htmlParts = [];
  var hpIdx = 0;
  var processed = sanitized.replace(/<\/?[a-z][a-z0-9]*(?:\s[^>]*)?\/?>/gi, function(tag) {
    var ph = '\x01HT' + hpIdx + '\x01';
    htmlParts.push(tag);
    hpIdx++;
    return ph;
  });

  // 转义剩余的 < >
  processed = processed.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // 应用Markdown
  processed = processed.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  processed = processed.replace(/^## (.+)$/gm, '<h3>$1</h3>');
  processed = processed.replace(/^# (.+)$/gm, '<h2>$1</h2>');
  processed = processed.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  processed = processed.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  processed = processed.replace(/\*([^\*<>\n]+?)\*/g, '<em>$1</em>');
  processed = processed.replace(/~~(.+?)~~/g, '<del>$1</del>');
  processed = processed.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>');
  processed = processed.replace(/^[-*] (.+)$/gm, '<li>$1</li>');
  processed = processed.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
  processed = processed.replace(/^---$/gm, '<hr>');
  processed = processed.replace(/\n/g, '<br>');

  // 恢复保护的内容
  processed = processed.replace(/\x01HT(\d+)\x01/g, function(m, idx) {
    return htmlParts[parseInt(idx)] || '';
  });
  processed = processed.replace(/\x01IC(\d+)\x01/g, function(m, idx) {
    return inlineCodes[parseInt(idx)] || '';
  });
  processed = processed.replace(/\x01CB(\d+)\x01/g, function(m, idx) {
    return codeBlocks[parseInt(idx)] || '';
  });

  return processed;
}

// ============================================
// 主格式化函数
// ============================================
function formatMessage(text) {
  if (!text) return '';

  // 检测是否包含原生HTML标签
  var hasHTML = false;
  var testRe = /<([a-z][a-z0-9]*)/gi;
  var tm;
  while ((tm = testRe.exec(text)) !== null) {
    var tn = tm[1].toLowerCase();
    if (tn in HtmlSanitizer.allowedTags) { hasHTML = true; break; }
  }

  if (hasHTML) {
    return renderHybrid(text);
  } else {
    return parseMarkdown(text);
  }
}

// ============================================
// 消息DOM元素创建
// ============================================
function createMessageElement(role, content, options) {
  options = options || {};
  var div = document.createElement('div');
  div.className = 'message ' + role;

  if (role === 'system') {
    div.innerHTML = '<div class="msg-content"><div class="msg-bubble">' + escapeHtml(content) + '</div></div>';
    return div;
  }

  var chat = getActiveChat();
  var charIds = chat ? (chat.charIds || []) : [];
  if (!charIds.length && chat && chat.charId) charIds = [chat.charId];
  var char = charIds.length ? A.chars.find(function(c) { return c.id === charIds[0]; }) : null;
  var persona = chat && chat.personaId ? A.personas.find(function(p) { return p.id === chat.personaId; }) : null;

  var avatarContent, name;
  if (role === 'user') {
    avatarContent = persona && persona.avatar
      ? '<img src="' + persona.avatar + '">'
      : (persona && persona.userName ? persona.userName.charAt(0) : '你');
    name = persona ? persona.userName || '你' : '你';
  } else {
    avatarContent = char && char.avatar
      ? '<img src="' + char.avatar + '">'
      : (char ? char.name.charAt(0) : 'AI');
    name = char ? char.name : (A.api.model || 'AI');
  }

  var msgIdx = options.msgIdx !== undefined ? options.msgIdx : null;
  var swipeData = options.swipeData;

  // Swipe导航
  var swipeHTML = '';
  if (role === 'ai' && msgIdx !== null) {
    if (swipeData && swipeData.swipes && swipeData.swipes.length > 1) {
      swipeHTML = '<div class="swipe-nav">' +
        '<button data-action="swipe-left" data-idx="' + msgIdx + '">◀</button>' +
        '<span>' + ((swipeData.swipeIdx || 0) + 1) + '/' + swipeData.swipes.length + '</span>' +
        '<button data-action="swipe-right" data-idx="' + msgIdx + '">▶</button></div>';
    } else {
      swipeHTML = '<div class="swipe-nav">' +
        '<span>1/1</span>' +
        '<button data-action="swipe-right" data-idx="' + msgIdx + '" title="生成新回复">▶</button></div>';
    }
  }

  // 书签样式
  var bookmarkStyle = swipeData && swipeData.bookmarked ? 'border-left:3px solid var(--warning);' : '';
  div.style.cssText = bookmarkStyle;

  // 消息索引存到DOM上（方便后续操作定位）
  if (msgIdx !== null) {
    div.dataset.msgIdx = msgIdx;
  }

  div.innerHTML =
    '<div class="msg-avatar">' + avatarContent + '</div>' +
    '<div class="msg-content">' +
      '<div class="msg-name">' + escapeHtml(name) + '</div>' +
      '<div class="msg-bubble" style="font-size:' + A.appear.fontSize + 'px">' +
        (options.streaming ? '' : formatMessage(content)) +
      '</div>' +
      swipeHTML +
      '<div class="msg-actions">' +
        '<button data-action="copy" title="复制">📋</button>' +
        '<button data-action="edit" title="编辑">✏️</button>' +
        '<button data-action="delete" title="删除">🗑️</button>' +
        '<button data-action="bookmark" title="书签">🔖</button>' +
        '<button data-action="collapse" title="折叠">📐</button>' +
        (role === 'ai' ? '<button data-action="regenerate" title="重新生成">🔄</button>' : '') +
        '<button data-action="fork" title="从此分支">🔀</button>' +
      '</div>' +
    '</div>';

  // 长消息自动折叠
  if (content && content.length > 500 && !options.streaming) {
    setTimeout(function() {
      var bub = div.querySelector('.msg-bubble');
      if (bub) {
        bub.classList.add('collapsed');
        bub.addEventListener('click', function handler() {
          this.classList.remove('collapsed');
          this.removeEventListener('click', handler);
        });
      }
    }, 50);
  }

  return div;
}

// 添加消息到聊天区域
function appendMessageToUI(role, content, options) {
  var el = createMessageElement(role, content, options);
  document.getElementById('chat-messages').appendChild(el);
  scrollToBottom();
  return el;
}

// 滚动到底部
function scrollToBottom() {
  var container = document.getElementById('chat-messages');
  if (container) {
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }
}

// 滚动到顶部
function scrollToTop() {
  var container = document.getElementById('chat-messages');
  if (container) {
    container.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// ============================================
// 滑块更新函数
// ============================================
function updateSliderDisplay(slider) {
  var display = slider.parentElement.querySelector('.slider-value');
  if (!display) return;
  var v = parseFloat(slider.value);
  var id = slider.id;

  if (id === 'p-maxt' || id === 'q-maxt') {
    display.textContent = v === 0 ? '不限制' : v.toString();
  } else if (id === 'font-size') {
    display.textContent = v + 'px';
  } else if (id === 'chat-ctx') {
    display.textContent = v === 0 ? '不限制' : v.toString();
  } else if (id === 'chat-msg-limit') {
    display.textContent = v === 0 ? '全部发送' : v + '条';
  } else if (Number.isInteger(v)) {
    display.textContent = v.toString();
  } else {
    display.textContent = v.toFixed(2);
  }
}

// ============================================
// 主题包系统
// ============================================
var ThemePacks = {
  'default': { name: '🔲 默认', vars: {} },
  'sakura': {
    name: '🌸 樱花粉',
    vars: {
      '--bg-primary':'#fff5f5','--bg-secondary':'#fff0f3','--bg-tertiary':'#ffe4e8',
      '--bg-card':'#fff8f9','--bg-input':'#fff0f3','--text-primary':'#4a2040',
      '--text-secondary':'#8a5070','--text-muted':'#c090a0','--accent':'#e8729a',
      '--accent-hover':'#d4607e','--accent-dim':'rgba(232,114,154,0.12)',
      '--user-bubble':'rgba(232,114,154,0.85)','--ai-bubble':'rgba(255,240,243,0.9)',
      '--border':'#ffd0dd','--user-text-color':'#ffffff','--ai-text-color':'#4a2040'
    }
  },
  'ocean': {
    name: '🌊 深海蓝',
    vars: {
      '--bg-primary':'#0a1628','--bg-secondary':'#0f2035','--bg-tertiary':'#152a45',
      '--bg-card':'#122540','--bg-input':'#152a45','--text-primary':'#c8ddf0',
      '--text-secondary':'#7aa0c8','--text-muted':'#4a7090','--accent':'#3a9bdc',
      '--accent-hover':'#2a8bcc','--accent-dim':'rgba(58,155,220,0.15)',
      '--user-bubble':'rgba(58,155,220,0.85)','--ai-bubble':'rgba(15,32,53,0.9)',
      '--border':'#1a3555','--user-text-color':'#ffffff','--ai-text-color':'#c8ddf0'
    }
  },
  'forest': {
    name: '🌲 森林绿',
    vars: {
      '--bg-primary':'#f0f5f0','--bg-secondary':'#e8f0e8','--bg-tertiary':'#d8e8d8',
      '--bg-card':'#f0f5f0','--bg-input':'#e8f0e8','--text-primary':'#1a3020',
      '--text-secondary':'#3a6040','--text-muted':'#80a880','--accent':'#4a9060',
      '--accent-hover':'#3a8050','--accent-dim':'rgba(74,144,96,0.12)',
      '--user-bubble':'rgba(74,144,96,0.85)','--ai-bubble':'rgba(232,240,232,0.9)',
      '--border':'#c0d8c0','--user-text-color':'#ffffff','--ai-text-color':'#1a3020'
    }
  },
  'sunset': {
    name: '🌅 日落橙',
    vars: {
      '--bg-primary':'#1a1015','--bg-secondary':'#251820','--bg-tertiary':'#302028',
      '--bg-card':'#201520','--bg-input':'#2a1a25','--text-primary':'#f0d8c8',
      '--text-secondary':'#c8a090','--text-muted':'#886860','--accent':'#e87840',
      '--accent-hover':'#d86830','--accent-dim':'rgba(232,120,64,0.15)',
      '--user-bubble':'rgba(232,120,64,0.85)','--ai-bubble':'rgba(37,24,32,0.9)',
      '--border':'#3a2830','--user-text-color':'#ffffff','--ai-text-color':'#f0d8c8'
    }
  },
  'midnight': {
    name: '🌙 午夜紫',
    vars: {
      '--bg-primary':'#0f0a1a','--bg-secondary':'#1a1030','--bg-tertiary':'#251840',
      '--bg-card':'#181030','--bg-input':'#201540','--text-primary':'#d8c8f0',
      '--text-secondary':'#9080c0','--text-muted':'#605090','--accent':'#8a60e0',
      '--accent-hover':'#7a50d0','--accent-dim':'rgba(138,96,224,0.15)',
      '--user-bubble':'rgba(138,96,224,0.85)','--ai-bubble':'rgba(26,16,48,0.9)',
      '--border':'#2a1850','--user-text-color':'#ffffff','--ai-text-color':'#d8c8f0'
    }
  },
  'retro': {
    name: '📺 复古棕',
    vars: {
      '--bg-primary':'#f5f0e8','--bg-secondary':'#ede5d8','--bg-tertiary':'#e0d5c5',
      '--bg-card':'#f0e8dc','--bg-input':'#ede5d8','--text-primary':'#3a2820',
      '--text-secondary':'#6a5040','--text-muted':'#a08868','--accent':'#b87840',
      '--accent-hover':'#a86830','--accent-dim':'rgba(184,120,64,0.12)',
      '--user-bubble':'rgba(184,120,64,0.85)','--ai-bubble':'rgba(237,229,216,0.9)',
      '--border':'#d0c0a8','--user-text-color':'#ffffff','--ai-text-color':'#3a2820'
    }
  },
  'cyberpunk': {
    name: '⚡ 赛博朋克',
    vars: {
      '--bg-primary':'#0a0a12','--bg-secondary':'#12121f','--bg-tertiary':'#1a1a2f',
      '--bg-card':'#10101e','--bg-input':'#16162a','--text-primary':'#e0e0ff',
      '--text-secondary':'#a0a0d0','--text-muted':'#6060a0','--accent':'#00f0ff',
      '--accent-hover':'#00d0e0','--accent-dim':'rgba(0,240,255,0.1)',
      '--user-bubble':'rgba(255,0,100,0.8)','--ai-bubble':'rgba(18,18,31,0.9)',
      '--border':'#2a2a4a','--user-text-color':'#ffffff','--ai-text-color':'#e0e0ff'
    }
  },
  'ink': {
    name: '🖌️ 水墨风',
    vars: {
      '--bg-primary':'#f7f3ec','--bg-secondary':'#f0ebe2','--bg-tertiary':'#e8dfd0',
      '--bg-card':'#f5f0e8','--bg-input':'#ede5d8','--text-primary':'#2a2520',
      '--text-secondary':'#5a5040','--text-muted':'#a09880','--accent':'#6a6055',
      '--accent-hover':'#5a5045','--accent-dim':'rgba(106,96,85,0.1)',
      '--user-bubble':'rgba(106,96,85,0.8)','--ai-bubble':'rgba(245,240,232,0.9)',
      '--border':'#d8d0c0','--user-text-color':'#f5f0e8','--ai-text-color':'#2a2520'
    }
  },
  'candy': {
    name: '🍬 糖果色',
    vars: {
      '--bg-primary':'#fef6ff','--bg-secondary':'#fdf0ff','--bg-tertiary':'#f8e8ff',
      '--bg-card':'#fef8ff','--bg-input':'#faf0ff','--text-primary':'#4a2060',
      '--text-secondary':'#8050a0','--text-muted':'#c0a0d0','--accent':'#c060e0',
      '--accent-hover':'#a850c8','--accent-dim':'rgba(192,96,224,0.1)',
      '--user-bubble':'rgba(192,96,224,0.8)','--ai-bubble':'rgba(253,240,255,0.9)',
      '--border':'#e8d0f0','--user-text-color':'#ffffff','--ai-text-color':'#4a2060'
    }
  },
  'nord': {
    name: '❄️ 北极光',
    vars: {
      '--bg-primary':'#2e3440','--bg-secondary':'#3b4252','--bg-tertiary':'#434c5e',
      '--bg-card':'#3b4252','--bg-input':'#434c5e','--text-primary':'#eceff4',
      '--text-secondary':'#d8dee9','--text-muted':'#7b88a0','--accent':'#88c0d0',
      '--accent-hover':'#7ab0c0','--accent-dim':'rgba(136,192,208,0.15)',
      '--user-bubble':'rgba(136,192,208,0.8)','--ai-bubble':'rgba(59,66,82,0.9)',
      '--border':'#4c566a','--user-text-color':'#2e3440','--ai-text-color':'#eceff4'
    }
  }
};

function applyThemePack(packName) {
  var pack = ThemePacks[packName];
  if (!pack) return;

  var styleEl = document.getElementById('theme-pack-style');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'theme-pack-style';
    document.head.appendChild(styleEl);
  }

  if (packName === 'default') {
    styleEl.textContent = '';
    A.appear.themePack = '';
    saveStateSoon();
    showToast('✅ 已恢复默认主题');
    return;
  }

  var css = ':root,html,[data-theme="light"],[data-theme="dark"]{';
  for (var key in pack.vars) {
    css += key + ':' + pack.vars[key] + ';';
  }
  css += '}';

  styleEl.textContent = css;
  A.appear.themePack = packName;
  saveStateSoon();
  showToast('✅ 已应用主题: ' + pack.name);
}

// 渲染主题包按钮
function renderThemePackButtons() {
  var container = document.getElementById('theme-pack-buttons');
  if (!container) return;
  container.innerHTML = '';
  for (var key in ThemePacks) {
    var btn = document.createElement('button');
    btn.className = 'btn btn-secondary';
    btn.style.fontSize = '11px';
    btn.textContent = ThemePacks[key].name;
    btn.dataset.theme = key;
    btn.addEventListener('click', function() {
      applyThemePack(this.dataset.theme);
    });
    container.appendChild(btn);
  }
}
