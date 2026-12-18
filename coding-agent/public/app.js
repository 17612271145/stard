const state = {
  sessions: [],
  sessionId: null,
  timeline: [],
  config: null,
  filePath: '',
  busy: false,
};

const $ = (id) => document.getElementById(id);
const messagesEl = $('messages');
const inputEl = $('input');

const EMPTY_HTML = `
  <div class="empty-state">
    <div class="empty-icon">&#8608;</div>
    <h2>开始对话</h2>
    <p>输入指令，Agent 会在 workspace 中读写文件并执行命令。</p>
    <div class="suggestions">
      <button class="suggestion" data-text="列出 workspace 下的文件">列出 workspace 下的文件</button>
      <button class="suggestion" data-text="在 workspace 创建 hello.txt，内容写 hello deepseek">创建 hello.txt</button>
      <button class="suggestion" data-text="查看 workspace 的结构并用一句话总结">总结工作区结构</button>
    </div>
  </div>`;

async function api(url, options) {
  const response = await fetch(url, options);
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `请求失败 (${response.status})`);
  return data;
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

const HL_RULES = {
  css: [
    { re: /\/\*[\s\S]*?\*\//, cls: 'tok-comment' },
    { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/, cls: 'tok-str' },
    { re: /#[0-9a-fA-F]{3,8}\b/, cls: 'tok-num' },
    { re: /--[A-Za-z0-9_-]+/, cls: 'tok-var' },
    { re: /@[A-Za-z-]+/, cls: 'tok-keyword' },
    { re: /[A-Za-z-]+(?=\s*:)/, cls: 'tok-prop' },
    { re: /\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms|deg)?\b/, cls: 'tok-num' },
    { re: /\b(?:var|rgba|rgb|hsl|solid|none|auto|block|flex|grid|absolute|relative|fixed|hidden|transparent|inherit|initial|unset|important)\b/, cls: 'tok-fn' },
  ],
  js: [
    { re: /\/\*[\s\S]*?\*\/|\/\/[^\n]*/, cls: 'tok-comment' },
    { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60/, cls: 'tok-str' },
    { re: /\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|new|import|from|export|default|async|await|try|catch|finally|throw|typeof|instanceof|interface|type|enum|extends|implements|public|private|protected|readonly|static|void|null|undefined|true|false|this|super|yield|of|in|as)\b/, cls: 'tok-keyword' },
    { re: /\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/i, cls: 'tok-num' },
    { re: /\b[A-Za-z_$][\w$]*(?=\s*\()/, cls: 'tok-fn' },
  ],
  json: [
    { re: /"(?:\\.|[^"\\])*"(?=\s*:)/, cls: 'tok-prop' },
    { re: /"(?:\\.|[^"\\])*"/, cls: 'tok-str' },
    { re: /\b-?\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/i, cls: 'tok-num' },
    { re: /\b(?:true|false|null)\b/, cls: 'tok-keyword' },
  ],
  html: [
    { re: /<!--[\s\S]*?-->/, cls: 'tok-comment' },
    { re: /<\/?[A-Za-z][\w-]*|\/?>/, cls: 'tok-tag' },
    { re: /[A-Za-z_:][\w:.-]*(?=\s*=)/, cls: 'tok-attr' },
    { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/, cls: 'tok-str' },
  ],
  shell: [
    { re: /#[^\n]*/, cls: 'tok-comment' },
    { re: /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/, cls: 'tok-str' },
    { re: /\b(?:cd|ls|npm|node|git|echo|export|sudo|mkdir|rm|cp|mv|curl|if|then|fi|for|do|done)\b/, cls: 'tok-keyword' },
    { re: /--?[A-Za-z][\w-]*/, cls: 'tok-fn' },
  ],
  md: [
    { re: /^`{3}[\s\S]*?^`{3}/, cls: 'tok-str' },
    { re: /^#{1,6}[^\n]*/, cls: 'tok-keyword' },
    { re: /`[^`\n]+`/, cls: 'tok-str' },
    { re: /\*\*[^*]+\*\*/, cls: 'tok-var' },
  ],
};

function tokenize(code, rules) {
  const combined = new RegExp(rules.map((rule) => `(${rule.re.source})`).join('|'), 'gm');
  let out = '';
  let last = 0;
  for (const match of code.matchAll(combined)) {
    out += esc(code.slice(last, match.index));
    let cls = '';
    for (let i = 1; i < match.length; i++) {
      if (match[i] !== undefined) {
        cls = rules[i - 1].cls;
        break;
      }
    }
    const token = esc(match[0]);
    out += cls ? `<span class="${cls}">${token}</span>` : token;
    last = match.index + match[0].length;
  }
  return out + esc(code.slice(last));
}

function highlightCode(code, filename = '') {
  const ext = String(filename).split('.').pop().toLowerCase();
  let rules;
  if (ext === 'json') rules = HL_RULES.json;
  else if (['html', 'htm', 'xml', 'vue'].includes(ext)) rules = HL_RULES.html;
  else if (['css', 'scss', 'less'].includes(ext)) rules = HL_RULES.css;
  else if (['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs'].includes(ext)) rules = HL_RULES.js;
  else if (['sh', 'bash', 'bat', 'cmd', 'ps1'].includes(ext)) rules = HL_RULES.shell;
  else if (['md', 'markdown'].includes(ext)) rules = HL_RULES.md;
  else rules = HL_RULES.js;
  return tokenize(String(code), rules);
}

function renderText(text) {
  const parts = String(text).split(/(```([\w-]*)\n[\s\S]*?```)/g);
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 2) continue;
    if (i % 3 === 1) {
      const lang = parts[i + 1] || '';
      let body = parts[i].slice(3 + lang.length);
      if (body.endsWith('```')) body = body.slice(0, -3);
      out += `<pre class="msg-code">${highlightCode(body.replace(/\n$/, ''), `snippet.${lang || 'txt'}`)}</pre>`;
    } else {
      out += esc(parts[i]);
    }
  }
  return out;
}

function setStatus(text, busy = false) {
  const el = $('status');
  el.className = `status${busy ? ' busy' : ''}`;
  el.innerHTML = `<span class="status-dot"></span>${esc(text)}`;
}

function joinPath(base, name) {
  return base ? `${base}/${name}` : name;
}

function parentPath(current) {
  const parts = current.split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}

function autoResize() {
  inputEl.style.height = 'auto';
  inputEl.style.height = `${Math.min(inputEl.scrollHeight, 160)}px`;
}

function renderConfig() {
  const c = state.config;
  if (!c) return;
  $('config').innerHTML =
    `模型 <b>${esc(c.model)}</b><br>工作区 <b>${esc(c.workspace)}</b><br>循环上限 <b>${esc(c.maxIterations)}</b>`;
}

function renderSessions() {
  const list = $('session-list');
  if (!state.sessions.length) {
    list.innerHTML = '<div class="empty-mini">暂无会话</div>';
    return;
  }
  list.innerHTML = state.sessions.map((session, index) => `
    <div class="session-row ${session.id === state.sessionId ? 'active' : ''}" data-id="${esc(session.id)}">
      <span class="session-label">会话 ${index + 1}</span>
      <span class="session-meta">${session.entries}</span>
      <button class="session-del" data-del="${esc(session.id)}" title="删除会话">&times;</button>
    </div>`).join('');
}

function renderEntry(entry) {
  if (entry.type === 'user') {
    return `<div class="msg user"><div class="bubble">${esc(entry.content)}</div></div>`;
  }
  if (entry.type === 'assistant') {
    return `<div class="msg assistant"><div class="avatar">A</div><div class="bubble">${renderText(entry.content)}</div></div>`;
  }
  if (entry.type === 'error') {
    return `<div class="msg assistant error"><div class="avatar">!</div><div class="bubble">${esc(entry.content)}</div></div>`;
  }
  if (entry.type === 'tools') {
    const results = new Map(
      entry.events.filter((event) => event.type === 'tool_result').map((event) => [event.id, event]),
    );
    const calls = entry.events.filter((event) => event.type === 'tool_call');
    if (!calls.length) return '';
    const cards = calls.map((call) => {
      const result = results.get(call.id);
      const ok = Boolean(result && !result.isError);
      const resultPath = typeof call.args?.path === 'string' ? call.args.path : '';
      const resultHtml = call.name === 'read_file' && ok
        ? highlightCode(result.content, resultPath)
        : esc(result ? result.content : '(无结果)');
      return `<details class="tool-card">
        <summary>
          <span class="tool-name">${esc(call.name)}</span>
          <span class="tool-state ${ok ? '' : 'err'}">${ok ? '成功' : '失败'}</span>
        </summary>
        <div class="tool-body">
          <div class="tool-label">参数</div>
          <pre>${highlightCode(JSON.stringify(call.args, null, 2), 'args.json')}</pre>
          <div class="tool-label">结果</div>
          <pre>${resultHtml}</pre>
        </div>
      </details>`;
    }).join('');
    return `<div class="tool-group">${cards}</div>`;
  }
  return '';
}

function renderTimeline() {
  messagesEl.innerHTML = state.timeline.length
    ? state.timeline.map(renderEntry).join('')
    : EMPTY_HTML;
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function refreshSessions() {
  state.sessions = await api('/api/sessions');
  renderSessions();
}

async function selectSession(id) {
  const data = await api(`/api/sessions/${encodeURIComponent(id)}`);
  state.sessionId = data.id;
  state.timeline = data.timeline || [];
  const index = state.sessions.findIndex((session) => session.id === id);
  $('current-session').textContent = index >= 0 ? `会话 ${index + 1}` : '新会话';
  renderSessions();
  renderTimeline();
}

async function renderFiles() {
  const data = await api(`/api/files?path=${encodeURIComponent(state.filePath)}`);
  $('file-path').textContent = state.filePath ? `./${state.filePath}/` : './';
  const rows = [];
  if (state.filePath) {
    rows.push('<button class="file-row" data-dir=".."><span class="file-icon dir"></span><span>..</span></button>');
  }
  for (const entry of data.entries) {
    const entryPath = joinPath(state.filePath, entry.name);
    const attr = entry.isDir ? `data-dir="${esc(entryPath)}"` : `data-file="${esc(entryPath)}"`;
    rows.push(`<button class="file-row" ${attr}>
      <span class="file-icon ${entry.isDir ? 'dir' : ''}"></span><span>${esc(entry.name)}</span>
    </button>`);
  }
  $('file-list').innerHTML = rows.length ? rows.join('') : '<div class="empty-mini">（空目录）</div>';
}

async function sendMessage(text) {
  if (state.busy || !text) return;
  state.busy = true;
  $('send').disabled = true;
  setStatus('运行中…', true);
  state.timeline.push({ type: 'user', content: text, at: Date.now() });
  renderTimeline();

  try {
    const result = await api('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: state.sessionId, message: text }),
    });
    state.sessionId = result.sessionId;
    if (result.events?.length) {
      state.timeline.push({ type: 'tools', events: result.events, at: Date.now() });
    }
    state.timeline.push({ type: 'assistant', content: result.answer, at: Date.now() });
    renderTimeline();
    await refreshSessions();
    await renderFiles();
  } catch (error) {
    state.timeline.push({ type: 'error', content: `请求失败：${error.message}`, at: Date.now() });
    renderTimeline();
  } finally {
    state.busy = false;
    $('send').disabled = false;
    setStatus('就绪');
    inputEl.focus();
  }
}

$('composer').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = inputEl.value.trim();
  if (!text) return;
  inputEl.value = '';
  autoResize();
  void sendMessage(text);
});

inputEl.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $('composer').requestSubmit();
  }
});
inputEl.addEventListener('input', autoResize);

document.addEventListener('click', (event) => {
  const suggestion = event.target.closest?.('.suggestion');
  if (suggestion) {
    inputEl.value = suggestion.dataset.text || '';
    autoResize();
    $('composer').requestSubmit();
    return;
  }
  const row = event.target.closest?.('.session-row');
  if (row) void selectSession(row.dataset.id).catch((error) => alert(error.message));
});

$('session-list').addEventListener('click', async (event) => {
  const del = event.target.closest?.('[data-del]');
  if (!del) return;
  event.stopPropagation();
  try {
    const id = del.dataset.del;
    await api(`/api/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshSessions();
    if (state.sessionId === id) {
      if (state.sessions.length) await selectSession(state.sessions[0].id);
      else {
        state.sessionId = null;
        state.timeline = [];
        $('current-session').textContent = '—';
        renderTimeline();
      }
    }
  } catch (error) {
    alert(error.message);
  }
});

$('new-session').addEventListener('click', async () => {
  try {
    const data = await api('/api/sessions', { method: 'POST' });
    await refreshSessions();
    await selectSession(data.id);
    inputEl.focus();
  } catch (error) {
    alert(error.message);
  }
});

$('refresh-files').addEventListener('click', () => {
  void renderFiles().catch((error) => alert(error.message));
});

$('file-list').addEventListener('click', async (event) => {
  const button = event.target.closest?.('.file-row');
  if (!button) return;
  if (button.dataset.dir !== undefined) {
    state.filePath = button.dataset.dir === '..' ? parentPath(state.filePath) : button.dataset.dir;
    await renderFiles().catch((error) => alert(error.message));
    return;
  }
  if (button.dataset.file !== undefined) {
    try {
      const data = await api(`/api/file?path=${encodeURIComponent(button.dataset.file)}`);
      $('modal-title').textContent = data.path;
      $('modal-content').innerHTML = highlightCode(data.content, data.path);
      $('modal').classList.remove('hidden');
    } catch (error) {
      alert(error.message);
    }
  }
});

$('modal-close').addEventListener('click', () => $('modal').classList.add('hidden'));
$('modal').addEventListener('click', (event) => {
  if (event.target === $('modal')) $('modal').classList.add('hidden');
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') $('modal').classList.add('hidden');
});

async function init() {
  try {
    state.config = await api('/api/config');
    renderConfig();
  } catch (error) {
    $('config').textContent = `配置加载失败：${error.message}`;
  }
  await refreshSessions();
  if (state.sessions.length) await selectSession(state.sessions[0].id);
  else renderTimeline();
  await renderFiles();
}

init().catch((error) => {
  setStatus('连接失败');
  renderTimeline();
  alert(`无法连接到服务：${error.message}`);
});
