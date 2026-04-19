/* ============================================
   tags.js - 完整标签渲染+格式化引擎
   从原版完整移植
   ============================================ */

// 兼容层
var esc = escapeHtml;
var HTML_SANITIZER = HtmlSanitizer;

// 展开/收起
function togTag(el){
  var body = el.parentElement.querySelector('.tag-body');
  var arrow = el.querySelector('.tag-arrow');
  if(body) body.classList.toggle('open');
  if(arrow) arrow.classList.toggle('open');
}

// 选项点击（标签容器版）
function togOpt(el){
  el.classList.toggle('selected');
  var input = document.getElementById('user-input');
  if(!input) return;
  var label = el.textContent.trim();
  if(el.classList.contains('selected')){
    input.value = input.value.trim() ? (input.value.trim() + ' ' + label) : label;
  } else {
    input.value = input.value.replace(label, '').replace(/\s+/g, ' ').trim();
  }
  input.focus();
}

// 选项点击（内联版）
function toggleOptBtn(el, label){
  if(el.classList.contains('opt-selected')){
    el.classList.remove('opt-selected');
    el.style.borderColor='var(--border)';
    el.style.background='var(--bg-input)';
    var input = document.getElementById('user-input');
    if(input) input.value = input.value.replace(label,'').replace(/\s+/g,' ').trim();
  } else {
    el.classList.add('opt-selected');
    el.style.borderColor='var(--accent)';
    el.style.background='var(--accent-dim)';
    var input = document.getElementById('user-input');
    if(input){
      var current = input.value.trim();
      input.value = current ? (current+' '+label) : label;
    }
  }
  if(input) input.focus();
}

// ===== Markdown内部格式化（块级） =====
function fmtInner(text){
  if(!text) return '';
  var NL = String.fromCharCode(10);
  var h = esc(text.trim());
  h=h.replace(new RegExp('```([a-zA-Z0-9_]*)'+NL+'(.*?)```','gs'),'<pre><code>$2</code></pre>');
  h=h.replace(new RegExp('`([^`]+)`','g'),'<code>$1</code>');
  h=h.replace(new RegExp('[|](.+)[|]'+NL+'[|][-| ]+[|]'+NL+'((?:[|].+[|]'+NL+'?)*)','g'),function(match,header,body){
    var hs=header.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});
    var rows=body.trim().split(NL).map(function(r){return r.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});});
    var t='<table><thead><tr>';for(var i=0;i<hs.length;i++){t+='<th>'+hs[i]+'</th>';}t+='</tr></thead><tbody>';
    for(var j=0;j<rows.length;j++){t+='<tr>';for(var k=0;k<rows[j].length;k++){t+='<td>'+rows[j][k]+'</td>';}t+='</tr>';}return t+'</tbody></table>';
  });
  h=h.replace(new RegExp('^#{3} (.+)$','gm'),'<h4>$1</h4>');
  h=h.replace(new RegExp('^#{2} (.+)$','gm'),'<h3>$1</h3>');
  h=h.replace(new RegExp('^#{1} (.+)$','gm'),'<h2>$1</h2>');
  h=h.replace(/\*\*\*(.+?)\*\*\*/g,'<strong><em>$1</em></strong>');
  h=h.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  h=h.replace(/\*([^\*<>\n]+?)\*/g,'<em>$1</em>');
  h=h.replace(/~~(.+?)~~/g,'<del>$1</del>');
  h=h.replace(new RegExp('^&gt; (.+)$','gm'),'<blockquote>$1</blockquote>');
  h=h.replace(new RegExp('^[-*] (.+)$','gm'),'<li>$1</li>');
  h=h.replace(new RegExp('^[0-9]+[.] (.+)$','gm'),'<li>$1</li>');
  h=h.replace(new RegExp('^---$','gm'),'<hr>');
  h=h.split(NL).join('<br>');
  return h;
}

// ===== Markdown行内格式化 =====
function fmtInline(text){
  if(!text) return '';
  var h = esc(text.trim());
  h=h.replace(new RegExp('`([^`]+)`','g'),'<code>$1</code>');
  h=h.replace(/\*\*\*(.+?)\*\*\*/g,'<strong><em>$1</em></strong>');
  h=h.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  h=h.replace(/\*([^\*<>\n]+?)\*/g,'<em>$1</em>');
  h=h.replace(/~~(.+?)~~/g,'<del>$1</del>');
  return h;
}

// ===== 混合HTML+Markdown处理 =====
function fmtHybrid(text){
  if(!text) return '';
  var codeBlocks=[];var cbI=0;
  text=text.replace(/```(\w*)\n([\s\S]*?)```/g,function(m,lang,code){
    var ph='\x01CBLK'+cbI+'\x01';codeBlocks.push('<pre><code>'+esc(code)+'</code></pre>');cbI++;return ph;
  });
  var inlineCodes=[];var icI=0;
  text=text.replace(/`([^`]+)`/g,function(m,code){
    var ph='\x01ICODE'+icI+'\x01';inlineCodes.push('<code>'+esc(code)+'</code>');icI++;return ph;
  });
  var sanitized=HTML_SANITIZER.sanitize(text);
  var htmlParts=[];var hpI=0;
  var processed=sanitized.replace(/<\/?[a-z][a-z0-9]*(?:\s[^>]*)?\/?>/gi,function(tag){
    var ph='\x01HTAG'+hpI+'\x01';htmlParts.push(tag);hpI++;return ph;
  });
  processed=processed.replace(/</g,'&lt;').replace(/>/g,'&gt;');
  processed=fmtMdCore(processed);
  processed=processed.replace(/\x01HTAG(\d+)\x01/g,function(m,idx){return htmlParts[parseInt(idx)]||'';});
  processed=processed.replace(/\x01ICODE(\d+)\x01/g,function(m,idx){return inlineCodes[parseInt(idx)]||'';});
  processed=processed.replace(/\x01CBLK(\d+)\x01/g,function(m,idx){return codeBlocks[parseInt(idx)]||'';});
  return processed;
}

// ===== Markdown核心处理 =====
function fmtMdCore(h){
  h=h.replace(/^#{3} (.+)$/gm,'<h4>$1</h4>');
  h=h.replace(/^#{2} (.+)$/gm,'<h3>$1</h3>');
  h=h.replace(/^#{1} (.+)$/gm,'<h2>$1</h2>');
  h=h.replace(/\*\*\*(.+?)\*\*\*/g,'<strong><em>$1</em></strong>');
  h=h.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  h=h.replace(/\*([^\*<>\n]+?)\*/g,'<em>$1</em>');
  h=h.replace(/~~(.+?)~~/g,'<del>$1</del>');
  h=h.replace(/^&gt; (.+)$/gm,'<blockquote style="border-left:3px solid var(--accent);padding-left:12px;margin:4px 0;color:var(--text-secondary);">$1</blockquote>');
  h=h.replace(/^[-*] (.+)$/gm,'<li style="list-style:disc;">$1</li>');
  h=h.replace(/^\d+\. (.+)$/gm,'<li style="list-style:decimal;">$1</li>');
  h=h.replace(/^---$/gm,'<hr style="border:none;border-top:1px solid var(--border);margin:12px 0;">');
  h=h.replace(/\|(.+)\|\n\|[-| ]+\|\n((?:\|.+\|\n?)*)/g,function(match,header,body){
    var hs=header.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});
    var rows=body.trim().split('\n').map(function(r){return r.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});});
    var t='<table><thead><tr>';hs.forEach(function(c){t+='<th>'+c+'</th>';});t+='</tr></thead><tbody>';
    rows.forEach(function(r){t+='<tr>';r.forEach(function(c){t+='<td>'+c+'</td>';});t+='</tr>';});
    return t+'</tbody></table>';
  });
  h=h.replace(/\n/g,'<br>');
  return h;
}

// ===== 纯Markdown处理 =====
function fmtMd(h){
  h=h.replace(/```(\w*)\n([\s\S]*?)```/g,'<pre><code>$2</code></pre>');
  h=h.replace(/`([^`]+)`/g,'<code>$1</code>');
  h=h.replace(/^### (.+)$/gm,'<h4>$1</h4>');
  h=h.replace(/^## (.+)$/gm,'<h3>$1</h3>');
  h=h.replace(/^# (.+)$/gm,'<h2>$1</h2>');
  h=h.replace(/\*\*\*(.+?)\*\*\*/g,'<strong><em>$1</em></strong>');
  h=h.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  h=h.replace(/\*([^\*<>\n]+?)\*/g,'<em>$1</em>');
  h=h.replace(/~~(.+?)~~/g,'<del>$1</del>');
  h=h.replace(/^&gt; (.+)$/gm,'<blockquote style="border-left:3px solid var(--accent);padding-left:12px;margin:4px 0;color:var(--text-secondary);">$1</blockquote>');
  h=h.replace(/^[-*] (.+)$/gm,'<li style="list-style:disc;">$1</li>');
  h=h.replace(/^\d+\. (.+)$/gm,'<li style="list-style:decimal;">$1</li>');
  h=h.replace(/^---$/gm,'<hr style="border:none;border-top:1px solid var(--border);margin:12px 0;">');
  h=h.replace(/\|(.+)\|\n\|[-| ]+\|\n((?:\|.+\|\n?)*)/g,function(match,header,body){
    var hs=header.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});
    var rows=body.trim().split('\n').map(function(r){return r.split('|').map(function(s){return s.trim();}).filter(function(s){return s;});});
    var t='<table><thead><tr>';hs.forEach(function(c){t+='<th>'+c+'</th>';});t+='</tr></thead><tbody>';
    rows.forEach(function(r){t+='<tr>';r.forEach(function(c){t+='<td>'+c+'</td>';});t+='</tr>';});
    return t+'</tbody></table>';
  });
  h=h.replace(/\n/g,'<br>');
  return h;
}

// ===== 标签渲染器（完整移植） =====
function renderTags(html){
  var S='gis';
  var TH='<div class="tag-header" onclick="togTag(this)">';

  html=html.replace(new RegExp('<status_(on|off) +name="([^"]*)">(.*?)</status_(?:on|off)>',S),function(m,mode,name,content){
    var o=mode==='on';
    return '<div class="tag-container tag-status">'+TH+'<span><span class="tag-icon">📊</span>'+esc(name||'状态')+'</span><span class="tag-arrow '+(o?'open':'')+'">▼</span></div><div class="tag-body '+(o?'open':'')+'">'+fmtInner(content)+'</div></div>';
  });
  html=html.replace(new RegExp('<archive +name="([^"]*)">(.*?)</archive>',S),function(m,name,content){
    return '<div class="tag-container tag-archive">'+TH+'<span class="tag-arrow">▼</span><span><span class="tag-icon">📋</span>'+esc(name||'档案')+'</span><span class="tag-arrow">▼</span></div><div class="tag-body">'+fmtInner(content)+'</div></div>';
  });
  html=html.replace(new RegExp('<notebook +name="([^"]*)">(.*?)</notebook>',S),function(m,name,content){
    return '<div class="tag-container tag-notebook">'+TH+'<span><span class="tag-icon">📓</span>'+esc(name||'笔记')+'</span><span class="tag-arrow">▼</span></div><div class="tag-body">'+fmtInner(content)+'</div></div>';
  });
  html=html.replace(new RegExp('<options_(h|v) +name="([^"]*)">(.*?)</options_(?:h|v)>',S),function(m,dir,name,content){
    var opts=[];content.replace(new RegExp('<option>(.*?)</option>',S),function(om,t){opts.push(t.trim());});
    if(!opts.length){
      content.split('\n').forEach(function(line){
        line=line.trim();
        if(line && line.indexOf('<')!==0) opts.push(line);
      });
    }
    var oh='';for(var i=0;i<opts.length;i++){oh+='<div class="tag-option" onclick="togOpt(this)">'+fmtInline(opts[i])+'</div>';}
    return '<div class="tag-container tag-options"><div class="tag-header"><span><span class="tag-icon">🎯</span>'+esc(name||'选项')+'</span></div><div class="tag-options-list '+(dir==='v'?'vertical':'')+'">'+oh+'</div></div>';
  });
  html=html.replace(new RegExp('<role +name="([^"]*)">(.*?)</role>',S),function(m,name,content){
    var inner=content.replace(new RegExp('<thought>(.*?)</thought>',S),function(tm,thought){return '<div class="tag-thought">💭 '+fmtInline(thought.trim())+'</div>';});
    inner=fmtInner(inner);
    var ch=A.chars.find(function(c){return c.name===name;});
    var av=ch&&ch.avatar?'<img src="'+ch.avatar+'" alt="'+esc(name)+'"/>':((name||'?')[0]);
    return '<div class="tag-role"><div class="tag-role-avatar">'+av+'</div><div class="tag-role-body"><div class="tag-role-name">'+esc(name)+'</div><div class="tag-role-content">'+inner+'</div></div></div>';
  });
  html=html.replace(new RegExp('<message +name="([^"]*)"(?: +side="(left|right)")?>(.*?)</message>',S),function(m,name,side,content){
    side=side||'left';
    return '<div class="tag-message '+side+'"><div class="tag-msg-bubble"><div class="tag-msg-sender">'+esc(name)+'</div>'+fmtInner(content)+'</div></div>';
  });
  html=html.replace(new RegExp('<phone(?: +time="([^"]*)")?(?: +signal="([^"]*)")?(?: +battery="([^"]*)")?>(.*?)</phone>',S),function(m,time,signal,battery,content){
    time=time||new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    signal=signal||'📶';battery=battery||'🔋';
    return '<div class="tag-phone"><div class="tag-phone-notch"><span>'+esc(time)+'</span><span>'+esc(signal)+'</span><span>'+esc(battery)+'</span></div><div class="tag-phone-screen">'+fmtInner(content)+'</div><div class="tag-phone-bar"><div class="tag-phone-bar-line"></div></div></div>';
  });
  html=html.replace(new RegExp('<letter(?: +to="([^"]*)")?(?: +from="([^"]*)")?(?: +date="([^"]*)")?>(.*?)</letter>',S),function(m,to,from,date,content){
    var toH=to?'<div class="letter-to">致 '+esc(to)+'：</div>':'';
    var fromH=from?'<div class="letter-from">—— '+esc(from)+'</div>':'';
    var dateH=date?'<div class="letter-date">'+esc(date)+'</div>':'';
    return '<div class="tag-letter">'+toH+fmtInner(content)+fromH+dateH+'</div>';
  });
  html=html.replace(new RegExp('<progress +name="([^"]*)" +value="([^"]*)"(?: +max="([^"]*)")?(?: +color="([^"]*)")?\\s*/?>(.*?)?(?:</progress>)?',S),function(m,name,value,max,color){
    var v=parseFloat(value)||0;var mx=parseFloat(max)||100;var pct=Math.min(100,Math.max(0,Math.round(v/mx*100)));
    var cls=color||(pct<=25?'low':pct<=60?'mid':'high');
    return '<div class="tag-progress"><div class="progress-label"><span>'+esc(name)+'</span><span>'+v+'/'+mx+' ('+pct+'%)</span></div><div class="progress-bar"><div class="progress-fill '+cls+'" style="width:'+pct+'%"></div></div></div>';
  });
  html=html.replace(new RegExp('<alert(?: +type="([^"]*)")?(?: +title="([^"]*)")?>(.*?)</alert>',S),function(m,type,title,content){
    type=type||'info';
    var icons={info:'ℹ️',success:'✅',warning:'⚠️',danger:'❌'};
    var icon=icons[type]||'ℹ️';
    var titleH=title?'<div class="alert-title">'+esc(title)+'</div>':'';
    return '<div class="tag-alert alert-'+type+'"><div class="alert-icon">'+icon+'</div><div class="alert-body">'+titleH+fmtInner(content)+'</div></div>';
  });
  html=html.replace(new RegExp('<terminal(?: +title="([^"]*)")?>(.*?)</terminal>',S),function(m,title,content){
    title=title||'Terminal';
    var processed=content.trim().replace(/<cmd>(.*?)<\/cmd>/gi,function(cm,c){return '<span class="term-prompt">$ </span>'+esc(c.trim());});
    processed=processed.replace(/<output>(.*?)<\/output>/gis,function(om,o){return '<span class="term-output">'+esc(o.trim())+'</span>';});
    processed=processed.replace(/<error>(.*?)<\/error>/gis,function(em,e){return '<span class="term-error">'+esc(e.trim())+'</span>';});
    processed=processed.replace(/<success>(.*?)<\/success>/gis,function(sm,s){return '<span class="term-success">'+esc(s.trim())+'</span>';});
    processed=processed.replace(/<warn>(.*?)<\/warn>/gis,function(wm,w){return '<span class="term-warning">'+esc(w.trim())+'</span>';});
    if(processed.indexOf('<span')<0) processed=esc(content.trim());
    processed=processed.replace(/\n/g,'<br>');
    return '<div class="tag-terminal"><div class="term-bar"><div class="term-dot red"></div><div class="term-dot yellow"></div><div class="term-dot green"></div><span class="term-bar-title">'+esc(title)+'</span></div><div class="term-body">'+processed+'<span class="term-cursor"></span></div></div>';
  });
  html=html.replace(new RegExp('<scroll(?: +from="([^"]*)")?(?: +seal="([^"]*)")?>(.*?)</scroll>',S),function(m,from,seal,content){
    var sealH=seal?'<div class="scroll-seal">'+esc(seal)+'</div>':'';
    var fromH=from?'<div class="scroll-from">'+esc(from)+'</div>':'';
    return '<div class="tag-scroll"><div class="scroll-rod"></div><div class="scroll-body">'+fmtInner(content)+sealH+fromH+'</div><div class="scroll-rod"></div></div>';
  });
  html=html.replace(new RegExp('<poem(?: +title="([^"]*)")?(?: +author="([^"]*)")?(?: +note="([^"]*)")?>(.*?)</poem>',S),function(m,title,author,note,content){
    var titleH=title?'<div class="poem-title">'+esc(title)+'</div>':'';
    var authorH=author?'<div class="poem-author">'+esc(author)+'</div>':'';
    var lines=content.trim().split(/\n/).filter(function(l){return l.trim();});
    var linesH=lines.map(function(l){return '<div class="poem-line">'+fmtInline(l.trim())+'</div>';}).join('');
    var noteH=note?'<div class="poem-note">'+esc(note)+'</div>':'';
    return '<div class="tag-poem">'+titleH+authorH+'<div class="poem-sep"></div>'+linesH+noteH+'</div>';
  });
  html=html.replace(new RegExp('<hologram(?: +title="([^"]*)")?(?: +avatar="([^"]*)")?(?: +status="([^"]*)")?>(.*?)</hologram>',S),function(m,title,avatar,status,content){
    title=title||'HOLOGRAM';status=status||'LIVE';
    var avH='';
    if(avatar){var avInner=avatar.length<=2?avatar:'<img src="'+esc(avatar)+'" alt=""/>';avH='<div class="holo-avatar holo-flicker">'+avInner+'</div>';}
    return '<div class="tag-hologram"><div class="holo-header"><span class="holo-title">'+esc(title)+'</span><span class="holo-status">[ '+esc(status)+' ]</span></div><div class="holo-body holo-flicker">'+avH+fmtInner(content)+'<div class="holo-grid">▦ HOLO-SYS v4.2</div></div></div>';
  });
  html=html.replace(new RegExp('<pager(?: +from="([^"]*)")?(?: +time="([^"]*)")?>(.*?)</pager>',S),function(m,from,time,content){
    time=time||new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    var fromH=from?'<div class="pager-number">来自: '+esc(from)+'</div>':'';
    return '<div class="tag-pager"><div class="pager-screen">'+fromH+'<div class="pager-msg">'+esc(content.trim())+'</div><div class="pager-time">'+esc(time)+'</div></div><div class="pager-body"><span class="pager-brand">Motorola</span><div class="pager-buttons"><div class="pager-btn"></div><div class="pager-btn"></div><div class="pager-btn"></div></div></div></div>';
  });
  html=html.replace(new RegExp('<radio(?: +freq="([^"]*)")?(?: +station="([^"]*)")?>(.*?)</radio>',S),function(m,freq,station,content){
    freq=freq||'FM 98.5';station=station||'';
    var holes='';for(var i=0;i<40;i++)holes+='<div class="radio-speaker-hole"></div>';
    return '<div class="tag-radio"><div class="radio-top"><span class="radio-brand">NATIONAL</span><div class="radio-antenna"></div></div><div class="radio-display"><div class="radio-freq">'+esc(freq)+'</div>'+(station?'<div class="radio-station">'+esc(station)+'</div>':'')+'<div class="radio-content">'+fmtInner(content)+'</div></div><div class="radio-controls"><div class="radio-knob"></div><div class="radio-dial"></div><div class="radio-knob"></div></div><div class="radio-speaker">'+holes+'</div></div>';
  });
  html=html.replace(new RegExp('<cassette(?: +title="([^"]*)")?(?: +artist="([^"]*)")?(?: +side="([^"]*)")?(?: +type="([^"]*)")?>(.*?)</cassette>',S),function(m,title,artist,side,type,content){
    title=title||'未命名磁带';artist=artist||'';side=side||'A';type=type||'C-60';
    var tracks='';var trackNum=0;
    content=content.replace(/<track(?:\s+duration="([^"]*)")?(\s+playing)?>(.*?)<\/track>/gi,function(tm,dur,playing,name){
      trackNum++;var isPlaying=!!playing;
      tracks+='<div class="cassette-track'+(isPlaying?' playing':'')+'"><span class="cassette-track-num">'+(trackNum<10?'0':'')+trackNum+'</span><span class="cassette-track-name">'+(isPlaying?'▶ ':'')+fmtInline(name.trim())+'</span>'+(dur?'<span class="cassette-track-dur">'+esc(dur)+'</span>':'')+'</div>';
      return '';
    });
    if(!tracks){content.split('\n').filter(function(l){return l.trim();}).forEach(function(l){trackNum++;tracks+='<div class="cassette-track"><span class="cassette-track-num">'+(trackNum<10?'0':'')+trackNum+'</span><span class="cassette-track-name">'+fmtInline(l.trim())+'</span></div>';});}
    return '<div class="tag-cassette"><div class="cassette-label"><span class="cassette-label-type">'+esc(type)+'</span><div class="cassette-label-title">'+esc(title)+'</div>'+(artist?'<div class="cassette-label-subtitle">'+esc(artist)+'</div>':'')+'</div><div class="cassette-reels"><div class="cassette-reel"></div><div class="cassette-reel"></div></div><div class="cassette-tape"></div>'+(tracks?'<div class="cassette-side">— SIDE '+esc(side)+' —</div><div class="cassette-tracks">'+tracks+'</div>':'')+'</div>';
  });
  html=html.replace(new RegExp('<scan(?: +title="([^"]*)")?(?: +id="([^"]*)")?(?: +result="([^"]*)")?(?: +time="([^"]*)")?>(.*?)</scan>',S),function(m,title,id,result,time,content){
    title=title||'SCAN REPORT';id=id||'#'+Math.random().toString(36).slice(2,8).toUpperCase();
    time=time||new Date().toLocaleString('zh-CN');result=result||'COMPLETE';
    var rows='';
    content=content.replace(/<item\s+label="([^"]*)"(?:\s+status="([^"]*)")?>(.*?)<\/item>/gi,function(im,label,status2,value){
      rows+='<div class="scan-row"><span class="scan-label">'+esc(label)+'</span><span class="scan-value '+(status2||'')+'">'+fmtInline(value.trim())+'</span></div>';return '';
    });
    var noteH='';
    content=content.replace(new RegExp('<note>(.*?)</note>','gis'),function(nm,n){noteH='<div class="scan-note">⚠ '+fmtInner(n.trim())+'</div>';return '';});
    if(!rows){content.trim().split('\n').filter(function(l){return l.trim();}).forEach(function(l){
      var parts=l.split(/[：:]/);
      if(parts.length>=2){rows+='<div class="scan-row"><span class="scan-label">'+esc(parts[0].trim())+'</span><span class="scan-value">'+fmtInline(parts.slice(1).join(':').trim())+'</span></div>';}
      else{rows+='<div class="scan-row"><span class="scan-value" style="width:100%">'+fmtInline(l.trim())+'</span></div>';}
    });}
    return '<div class="tag-scan"><div class="scan-header"><span class="scan-title">'+esc(title)+'</span><span class="scan-id">'+esc(id)+'</span></div><div class="scan-progress"><div class="scan-progress-bar"></div></div><div class="scan-body">'+rows+noteH+'</div><div class="scan-footer"><span>'+esc(result)+'</span><span>'+esc(time)+'</span></div></div>';
  });
  html=html.replace(new RegExp('<chat-list(?: +title="([^"]*)")?>(.*?)</chat-list>',S),function(m,title,content){
    var items='';
    content.replace(/<chat-item\s+name="([^"]*)"(?:\s+lastMsg="([^"]*)")?(?:\s+time="([^"]*)")?(?:\s+unread="([^"]*)")?(?:\s+status="([^"]*)")?(?:\s+type="([^"]*)")?>[^<]*<\/chat-item>/gis,function(cm,name,lastMsg,time,unread,status,type){
      var od=status==='online'?'<div class="online-dot"></div>':'';
      var uh=unread&&unread!=='0'?'<div class="tag-chatitem-unread">'+unread+'</div>':'';
      var ic=type==='group'?'👥':'';
      items+='<div class="tag-chatitem"><div class="tag-chatitem-avatar">'+(ic||(name||'?')[0])+od+'</div><div class="tag-chatitem-info"><div class="tag-chatitem-name">'+esc(name)+'</div><div class="tag-chatitem-msg">'+esc(lastMsg||'')+'</div></div><div class="tag-chatitem-meta"><div class="tag-chatitem-time">'+esc(time||'')+'</div>'+uh+'</div></div>';
    });
    return '<div class="tag-container tag-chatlist"><div class="tag-header"><span><span class="tag-icon">💬</span>'+esc(title||'聊天列表')+'</span></div><div class="tag-body open">'+items+'</div></div>';
  });
  html=html.replace(new RegExp('<chat-conversation(?: +title="([^"]*)")?>(.*?)</chat-conversation>',S),function(m,title,content){
    var ms='';
    content.replace(new RegExp('<chat-msg\\s+sender="([^"]*)"(?:\\s+time="([^"]*)")?(?:\\s+side="(left|right)")?>(.*?)</chat-msg>',S),function(cm,sender,time,side,text){
      side=side||'left';
      ms+='<div class="tag-conv-msg '+side+'"><div class="conv-bubble"><div class="tag-conv-sender">'+esc(sender)+'</div>'+fmtInline(text.trim())+(time?'<div class="tag-conv-time">'+esc(time)+'</div>':'')+'</div></div>';
    });
    return '<div class="tag-container tag-conversation"><div class="tag-header"><span><span class="tag-icon">💭</span>'+esc(title||'对话')+'</span></div><div class="tag-body open">'+ms+'</div></div>';
  });
  html=html.replace(new RegExp('<feed(?: +title="([^"]*)")?>(.*?)</feed>',S),function(m,title,content){
    var tp='';
    content.replace(new RegExp('<topic\\s+title="([^"]*)"(?:\\s+author="([^"]*)")?(?:\\s+time="([^"]*)")?(?:\\s+tags="([^"]*)")?(?:\\s+likes="([^"]*)")?(?:\\s+shares="([^"]*)")?(?:\\s+comments="([^"]*)")?>(.*?)</topic>',S),function(tm,t,author,time,tags,likes,shares,comments,body){
      var th=tags?tags.split(',').map(function(tg){return '<span class="tag-topic-tag">'+tg.trim()+'</span>';}).join(''):'';
      var ch='';
      body=body.replace(new RegExp('<comments>(.*?)</comments>',S),function(cm,cc){
        cc.replace(new RegExp('<comment\\s+author="([^"]*)"(?:\\s+time="([^"]*)")?(?:\\s+likes="([^"]*)")?>(.*?)</comment>',S),function(ccm,ca,ct,cl,ccc){
          ch+='<div class="tag-comment"><span class="tag-comment-author">'+esc(ca)+'</span><span class="tag-comment-time">'+esc(ct||'')+'</span><div>'+fmtInline(ccc.trim())+'</div>'+(cl?'<span style="font-size:10px;color:var(--text-muted);">❤️ '+cl+'</span>':'')+'</div>';
        });return '';
      });
      tp+='<div class="tag-topic"><div class="tag-topic-header"><div class="tag-topic-title">'+esc(t)+'</div><div class="tag-topic-meta">'+esc(author||'')+' · '+esc(time||'')+'</div></div>'+(th?'<div class="tag-topic-tags">'+th+'</div>':'')+'<div class="tag-topic-content">'+fmtInner(body)+'</div><div class="tag-topic-actions"><span>❤️ '+(likes||0)+'</span><span>🔄 '+(shares||0)+'</span><span>💬 '+(comments||0)+'</span></div>'+ch+'</div>';
    });
    return '<div class="tag-container tag-feed"><div class="tag-header"><span><span class="tag-icon">📰</span>'+esc(title||'动态')+'</span></div><div class="tag-body open">'+tp+'</div></div>';
  });
  html=html.replace(new RegExp('<diary(?: +date="([^"]*)")?(?: +weather="([^"]*)")?(?: +mood="([^"]*)")?>(.*?)</diary>',S),function(m,date,weather,mood,content){
    date=date||new Date().toLocaleDateString('zh-CN');weather=weather||'';mood=mood||'📝';
    var doodle='';content=content.replace(new RegExp('<doodle>(.*?)</doodle>',S),function(dm,d){doodle=d.trim();return '';});
    return '<div class="tag-diary"><div class="diary-header"><span class="diary-date">'+esc(date)+'</span>'+(weather?'<span class="diary-weather">'+esc(weather)+'</span>':'')+'<span class="diary-mood">'+esc(mood)+'</span></div><div class="diary-body">'+fmtInner(content)+'</div>'+(doodle?'<div class="diary-doodle">'+fmtInline(doodle)+'</div>':'')+'</div>';
  });
  html=html.replace(new RegExp('<newspaper(?: +name="([^"]*)")?(?: +date="([^"]*)")?>(.*?)</newspaper>',S),function(m,name,date,content){
    name=name||'每日快报';date=date||new Date().toLocaleDateString('zh-CN');
    var headline='';var source='';
    content=content.replace(new RegExp('<headline>(.*?)</headline>',S),function(hm,h){headline=h.trim();return '';});
    content=content.replace(new RegExp('<source>(.*?)</source>',S),function(sm,s){source=s.trim();return '';});
    return '<div class="tag-newspaper"><div class="news-masthead"><div class="news-title">'+esc(name)+'</div><div class="news-date">'+esc(date)+'</div></div>'+(headline?'<div class="news-headline">'+fmtInline(headline)+'</div>':'')+'<div class="news-body">'+fmtInner(content.trim())+'</div>'+(source?'<div class="news-source">'+esc(source)+'</div>':'')+'</div>';
  });
  html=html.replace(new RegExp('<wanted(?: +type="([^"]*)")?(?: +name="([^"]*)")?(?: +avatar="([^"]*)")?(?: +reward="([^"]*)")?(?: +from="([^"]*)")?(?: +stamp="([^"]*)")?>(.*?)</wanted>',S),function(m,type,name,avatar,reward,from,stamp,content){
    type=type||'通缉令';name=name||'未知';
    var avInner=avatar?(avatar.length<=2?avatar:'<img src="'+esc(avatar)+'" alt=""/>'):'👤';
    var rewardH=reward?'<div class="wanted-reward"><div class="wanted-reward-label">悬赏金额</div><div class="wanted-reward-amount">'+esc(reward)+'</div></div>':'';
    var stampH=stamp?'<div class="wanted-stamp">'+esc(stamp)+'</div>':'';
    var footerH=from?'<div class="wanted-footer">'+esc(from)+'</div>':'';
    return '<div class="tag-wanted"><div class="wanted-header"><div class="wanted-type">'+esc(type)+'</div><div class="wanted-line"></div></div><div class="wanted-portrait"><div class="wanted-portrait-frame">'+avInner+'</div></div><div class="wanted-name">'+esc(name)+'</div><div class="wanted-body">'+fmtInner(content)+'</div>'+rewardH+footerH+stampH+'</div>';
  });
  html=html.replace(new RegExp('<card +name="([^"]*)"(?: +title="([^"]*)")?(?: +avatar="([^"]*)")?(?: +color="([^"]*)")?>(.*?)</card>',S),function(m,name,title,avatar,color,content){
    var bgStyle=color?'background:'+color+';':'';
    var avInner=avatar?(avatar.length<=2?avatar:'<img src="'+esc(avatar)+'" alt=""/>'):(name||'?')[0];
    var stats='';var desc=content;
    desc=desc.replace(/<stat\s+name="([^"]*)"\s+value="([^"]*)"\s*\/?>/gi,function(sm,sn,sv){
      stats+='<div class="card-stat"><div class="card-stat-val">'+esc(sv)+'</div><div class="card-stat-label">'+esc(sn)+'</div></div>';return '';
    });
    var statsH=stats?'<div class="card-stats">'+stats+'</div>':'';
    return '<div class="tag-card"><div class="card-banner" style="'+bgStyle+'"><div class="card-avatar-wrap">'+avInner+'</div></div><div class="card-info"><div class="card-info-name">'+esc(name)+'</div>'+(title?'<div class="card-info-title">'+esc(title)+'</div>':'')+'<div class="card-info-desc">'+fmtInner(desc.trim())+'</div>'+statsH+'</div></div>';
  });

  return html;
}

// ===== 主格式化函数（分段处理，核心！） =====
function fmt(text){
  if(!text) return '';
  var BS = String.fromCharCode(92);

  var customNames='status_on|status_off|options_v|options_h|option|role|thought|message|archive|notebook|chat-list|chat-item|chat-conversation|chat-msg|feed|topic|comments|comment|phone|letter|progress|card|stat|alert|diary|doodle|newspaper|headline|source|terminal|cmd|output|error|success|warn|scroll|poem|wanted|radio|cassette|track|pager|hologram|scan|item|note|datapad|section|bar|row|evidence|casefile|field|person|timeline|event|divider|autopsy|grid|mark|conclusion|weibo|wb-comments|wb-comment|quote|images|trending|hot|contract|party|clause|hl|signatures|sig|stamp|talisman|incantation|cultivation|skills|skill|items|desc|prophecy|key|dim|verse|warning|play|stop_music|next_track';
  var hasHTML=false;
  var testRe=/<([a-z][a-z0-9-]*)/gi;
  var tm;
  while((tm=testRe.exec(text))!==null){
    var tn=tm[1].toLowerCase();
    if(!(new RegExp('^('+customNames+')$','i').test(tn))){
      if(tn in HTML_SANITIZER.allowedTags){hasHTML=true;break;}
    }
  }

  var tagRules=[
    {re:new RegExp('<options_v'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<div style="margin:8px 0;padding:10px 14px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);"><div style="font-weight:600;margin-bottom:8px;color:var(--accent);">'+esc(name)+'</div>';}},
    {re:new RegExp('</options_v>', 'gi'), fn:function(){return '</div>';}},
    {re:new RegExp('<options_h'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<div style="margin:8px 0;padding:10px 14px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);"><div style="font-weight:600;margin-bottom:8px;color:var(--accent);">'+esc(name)+'</div><div style="display:flex;flex-wrap:wrap;gap:6px;">';}},
    {re:new RegExp('</options_h>', 'gi'), fn:function(){return '</div></div>';}},
    {re:new RegExp('<option>'+BS+'s*(['+BS+'s'+BS+'S]*?)'+BS+'s*</option>', 'gi'), fn:function(m,content){
      var c=esc(content);
      var tm2=c.match(/【([^】]*)】/);
      var label=tm2?tm2[0]:c.trim();
      var safeLabel=label.replace(/'/g,"\\'").replace(/"/g,'&quot;');
      if(tm2){
        var t=tm2[0],dd=c.replace(t,'').trim();
        if(dd)return '<div class="opt-btn" style="margin:4px 0;padding:10px 14px;background:var(--bg-input);border:2px solid var(--border);border-radius:var(--radius-sm);cursor:pointer;transition:all 0.2s;user-select:none;" onclick="toggleOptBtn(this,\''+safeLabel+'\')" onmouseover="this.style.borderColor=\'var(--accent)\'" onmouseout="if(!this.classList.contains(\'opt-selected\'))this.style.borderColor=\'var(--border)\'"><div style="font-weight:600;color:var(--text-primary);">'+t+'</div><div style="font-size:12px;color:var(--text-secondary);margin-top:4px;line-height:1.5;">'+dd+'</div></div>';
        return '<div class="opt-btn" style="margin:4px 0;padding:10px 14px;background:var(--bg-input);border:2px solid var(--border);border-radius:var(--radius-sm);text-align:center;cursor:pointer;font-weight:600;transition:all 0.2s;user-select:none;" onclick="toggleOptBtn(this,\''+safeLabel+'\')" onmouseover="this.style.borderColor=\'var(--accent)\'" onmouseout="if(!this.classList.contains(\'opt-selected\'))this.style.borderColor=\'var(--border)\'">'+t+'</div>';
      }
      return '<div class="opt-btn" style="margin:4px 0;padding:10px 14px;background:var(--bg-input);border:2px solid var(--border);border-radius:var(--radius-sm);text-align:center;cursor:pointer;transition:all 0.2s;user-select:none;" onclick="toggleOptBtn(this,\''+safeLabel+'\')" onmouseover="this.style.borderColor=\'var(--accent)\'" onmouseout="if(!this.classList.contains(\'opt-selected\'))this.style.borderColor=\'var(--border)\'">'+c+'</div>';
    }},
    {re:new RegExp('<status_off'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<details style="margin:6px 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;"><summary style="cursor:pointer;font-weight:600;color:var(--accent);">'+esc(name)+'</summary><div style="margin-top:8px;">';}},
    {re:new RegExp('</status_off>', 'gi'), fn:function(){return '</div></details>';}},
    {re:new RegExp('<status_on'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<details open style="margin:6px 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;"><summary style="cursor:pointer;font-weight:600;color:var(--accent);">'+esc(name)+'</summary><div style="margin-top:8px;">';}},
    {re:new RegExp('</status_on>', 'gi'), fn:function(){return '</div></details>';}},
    {re:new RegExp('<archive'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<details open style="margin:6px 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;"><summary style="cursor:pointer;font-weight:600;color:var(--accent);">'+esc(name)+'</summary><div style="margin-top:8px;">';}},
    {re:new RegExp('</archive>', 'gi'), fn:function(){return '</div></details>';}},
    {re:new RegExp('<notebook'+BS+'s+name="([^"]*)">', 'gi'), fn:function(m,name){return '<details style="margin:6px 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;border-left:3px solid #f59e0b;"><summary style="cursor:pointer;font-weight:600;color:#f59e0b;">📓 '+esc(name)+'</summary><div style="margin-top:8px;line-height:28px;">';}},
    {re:new RegExp('</notebook>', 'gi'), fn:function(){return '</div></details>';}},
    {re:new RegExp('<details>', 'gi'), fn:function(){return '<details style="margin:6px 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;">';}},
    {re:new RegExp('</details>', 'gi'), fn:function(){return '</details>';}},
    {re:new RegExp('<summary>(['+BS+'s'+BS+'S]*?)</summary>', 'gi'), fn:function(m,c){return '<summary style="cursor:pointer;font-weight:600;color:var(--accent);">'+esc(c)+'</summary>';}},
    {re:new RegExp('<hr'+BS+'s*'+BS+'/?>', 'gi'), fn:function(){return '<hr style="border:none;border-top:1px solid var(--border);margin:12px 0;">';}},
    {re:new RegExp('<center>', 'gi'), fn:function(){return '<div style="text-align:center;">';}},
    {re:new RegExp('</center>', 'gi'), fn:function(){return '</div>';}},
    {re:new RegExp('<blockquote>', 'gi'), fn:function(){return '<blockquote style="border-left:3px solid var(--accent);padding-left:12px;margin:8px 0;color:var(--text-secondary);">';}},
    {re:new RegExp('</blockquote>', 'gi'), fn:function(){return '</blockquote>';}}
  ];

  // 收集所有标签规则的匹配位置
  var pieces=[];
  tagRules.forEach(function(rule){
    var re=new RegExp(rule.re.source,rule.re.flags);var match;
    while((match=re.exec(text))!==null){
      pieces.push({start:match.index,end:match.index+match[0].length,replacement:rule.fn.apply(null,match)});
    }
  });
  pieces.sort(function(a,b){return a.start-b.start;});

  // 分段处理：标签部分直接替换，非标签部分做Markdown格式化
  var result='';var cursor=0;
  function formatSegment(seg){
    return hasHTML ? fmtHybrid(seg) : fmtMd(esc(seg));
  }

  pieces.forEach(function(p){
    if(p.start>cursor){
      result+=formatSegment(text.slice(cursor,p.start));
    } else if(p.start<cursor){
      return;
    }
    result+=p.replacement;
    cursor=p.end;
  });
  if(cursor<text.length){
    result+=formatSegment(text.slice(cursor));
  }
  if(!pieces.length){
    result=formatSegment(text);
  }

  // 修复未闭合标签
  var detailsOpen=(result.split('<details').length-1)-(result.split('</details>').length-1);
  for(var i=0;i<detailsOpen;i++)result+='</div></details>';
  var divOpen=(result.split('<div').length-1)-(result.split('</div>').length-1);
  for(var i=0;i<divOpen;i++)result+='</div>';
  return result;
}
