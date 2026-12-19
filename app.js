const $ = id => document.getElementById(id), store = 'askly-chats-v1';
let chats = [];
try { chats = JSON.parse(localStorage.getItem(store) || '[]'); if (!Array.isArray(chats)) chats = []; } catch {}
let current = null, busy = false, controller = null;
function save() { try { localStorage.setItem(store, JSON.stringify(chats)); } catch {} }
function active() { return chats.find(c => c.id === current); }
function renderHistory() {
  const history = $('history'); history.replaceChildren(); $('count').textContent = chats.length;
  chats.forEach(c => { const button = document.createElement('button'); button.textContent = c.title; button.className = c.id === current ? 'active' : ''; button.onclick = () => { if (!busy) { current = c.id; render(); $('sidebar').classList.remove('open'); } }; history.append(button); });
}
function render() {
  renderHistory(); const messages = active()?.messages || []; $('welcome').hidden = messages.length > 0; $('conversation').replaceChildren();
  messages.forEach(addMessage); $('scroll').scrollTop = $('scroll').scrollHeight;
}
function renderTools(container, tools) {
  container.replaceChildren();
  if (!tools?.length) { container.hidden = true; return; }
  container.hidden = false;
  const heading = document.createElement('div'); heading.className = 'tool-heading'; heading.textContent = '✧  TOOL ACTIVITY'; container.append(heading);
  tools.forEach(tool => { const item = document.createElement('div'); item.className = 'tool-item'; const icon = document.createElement('span'); icon.className = 'tool-icon'; icon.textContent = '⌘'; const label = document.createElement('span'); label.textContent = tool; item.append(icon, label); container.append(item); });
}
function addMessage(m) {
  const row = document.createElement('div'); row.className = 'message ' + m.role;
  const icon = document.createElement('div'); icon.className = 'bubble-icon'; icon.textContent = m.role === 'user' ? 'Y' : '✳';
  const body = document.createElement('div'); body.className = 'message-body';
  const label = document.createElement('div'); label.className = 'message-label'; label.textContent = m.role === 'user' ? 'You' : 'Askly';
  const tools = document.createElement('div'); tools.className = 'tool-activity'; renderTools(tools, m.tools);
  const text = document.createElement('div'); text.className = 'message-text' + (m.error ? ' error' : ''); text.textContent = m.content;
  body.append(label, tools, text);
  if (m.role === 'assistant' && m.content && !m.error) { const copy = document.createElement('button'); copy.className = 'copy'; copy.textContent = 'Copy response'; copy.onclick = async () => { try { await navigator.clipboard.writeText(m.content); copy.textContent = 'Copied!'; } catch { copy.textContent = 'Could not copy'; } }; body.append(copy); }
  row.append(icon, body); $('conversation').append(row); return { text, tools };
}
function newChat() { if (busy) return; current = null; render(); $('prompt').focus(); $('sidebar').classList.remove('open'); }
$('newChat').onclick = newChat; $('clearChat').onclick = newChat; $('menu').onclick = () => $('sidebar').classList.add('open'); $('closeMenu').onclick = () => $('sidebar').classList.remove('open');
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); newChat(); } });
$('prompt').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px'; });
$('prompt').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!busy) $('form').requestSubmit(); } });
document.querySelectorAll('[data-prompt]').forEach(b => b.onclick = () => { $('prompt').value = b.dataset.prompt; $('prompt').focus(); });
function toolDescriptions(event, type) {
  const value = type === 'tools_used' ? (event.tools_used ?? event.tools ?? event.data ?? event.content) : (event.tool ?? event.name ?? event.tool_name ?? event.data ?? event.content ?? event.message);
  return (Array.isArray(value) ? value : [value]).map(item => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object') {
      const name = item.name ?? item.tool ?? item.tool_name ?? item.label;
      const status = item.status ?? item.state;
      return [name, status].filter(x => typeof x === 'string' && x).join(' · ');
    }
    return '';
  }).filter(Boolean);
}
$('form').onsubmit = async e => {
  e.preventDefault();
  if (busy) { controller?.abort(); return; }
  const prompt = $('prompt').value.trim(); if (!prompt) return;
  if (!current) { current = String(Date.now()) + Math.random(); chats.unshift({ id: current, title: prompt.slice(0, 45), messages: [] }); }
  const chat = active(); chat.messages.push({ role: 'user', content: prompt }); $('prompt').value = ''; $('prompt').style.height = 'auto'; save(); render();
  busy = true; controller = new AbortController(); $('send').textContent = '■'; $('send').setAttribute('aria-label', 'Stop response'); $('send').title = 'Stop response'; $('streamStatus').textContent = 'Generating response';
  const reply = { role: 'assistant', content: '', tools: [] }; const node = addMessage(reply); node.text.textContent = 'Thinking…'; node.text.classList.add('thinking'); let finished = false;
  try {
    const messages = chat.messages.filter(m => !m.error && m.content).slice(-63).map(({ role, content }) => ({ role, content }));
    const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'random:free', messages, currentUserRequest: prompt }), signal: controller.signal });
    if (!response.ok) { const msg = await response.text(); throw Error(`Service unavailable (${response.status}). ${msg.slice(0, 200)}`); }
    if (!response.body) throw Error('Streaming is not supported by this browser.');
    const reader = response.body.getReader(), decoder = new TextDecoder(); let buffer = '';
    const processEvent = block => {
      const lines = block.split(/\r?\n/); const data = lines.filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n');
      if (!data) return; if (data === '[DONE]') { finished = true; return; }
      let event; try { event = JSON.parse(data); } catch { return; }
      const named = lines.find(l => l.startsWith('event:'))?.slice(6).trim(); const type = event.type || event.event || named;
      if (type === 'error') throw Error(typeof event.error === 'string' ? event.error : event.message || 'The AI service returned an error.');
      if (type === 'done') finished = true;
      if (type === 'tool' || type === 'tools_used') {
        const descriptions = toolDescriptions(event, type); if (!descriptions.length && type === 'tool') descriptions.push('Tool activity reported');
        descriptions.forEach(description => { if (!reply.tools.includes(description)) reply.tools.push(description); }); renderTools(node.tools, reply.tools);
      }
      if (type === 'content') {
        let chunk = event.content ?? event.text ?? event.delta ?? event.data ?? ''; if (typeof chunk === 'object' && chunk) chunk = chunk.content || chunk.text || '';
        if (typeof chunk === 'string') reply.content += chunk;
        if (reply.content) { node.text.classList.remove('thinking'); node.text.textContent = reply.content; }
      }
      $('scroll').scrollTop = $('scroll').scrollHeight;
    };
    while (true) { const { value, done } = await reader.read(); buffer += decoder.decode(value || new Uint8Array(), { stream: !done }); const parts = buffer.split(/\r?\n\r?\n/); buffer = parts.pop(); for (const part of parts) processEvent(part); if (done) break; }
    if (buffer.trim()) processEvent(buffer);
    if (!reply.content) throw Error('No text response was received. Please try again.');
    if (!finished) reply.content += '\n\n[Response interrupted — please try again.]';
    chat.messages.push(reply);
  } catch (err) {
    if (reply.content || reply.tools.length) chat.messages.push(reply);
    chat.messages.push({ role: 'assistant', content: err.name === 'AbortError' ? 'Response stopped.' : (err.message || 'Something went wrong. Please try again.'), error: true });
  } finally {
    busy = false; controller = null; $('send').textContent = '↑'; $('send').setAttribute('aria-label', 'Send message'); $('send').title = 'Send message'; $('streamStatus').textContent = 'Ready to help'; save(); render(); $('prompt').focus();
  }
};
render();
