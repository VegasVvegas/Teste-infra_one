(() => {
  const raw = atob(window.__INFRA_LAB_DATA__);
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  const DATA = JSON.parse(new TextDecoder('utf-8').decode(bytes));

  const $ = (sel) => document.querySelector(sel);
  const terminal = $('#terminal');
  const commandInput = $('#commandInput');
  const commandForm = $('#commandForm');
  const promptEl = $('#prompt');
  const missionList = $('#missionList');
  const missionTitle = $('#missionTitle');
  const missionStory = $('#missionStory');
  const missionDifficulty = $('#missionDifficulty');
  const progressBadge = $('#progressBadge');
  const validationTable = $('#validationTable');
  const feedback = $('#feedback');
  const nextBtn = $('#nextBtn');

  const STORE_KEY = 'teste_infra_one_progress_v4_vf_sem_bloqueio';

  let state = loadState();
  let currentIndex = Math.min(state.currentIndex || 0, DATA.missions.length - 1);
  enforceSequentialAccess();
  let cwd = currentMission().startCwd || DATA.startCwd;
  let history = [];
  let historyIndex = 0;

  function defaultState() {
    return {
      unlocked: DATA.missions.length,
      passed: [],
      currentIndex: 0,
      missionRuntime: {}
    };
  }

  function maxAccessibleIndex() {
    return DATA.missions.length - 1;
  }

  function enforceSequentialAccess() {
    // Versão sem bloqueio: todas as missões ficam acessíveis para estudo e revisão.
    state.unlocked = DATA.missions.length;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY));
      if (!saved || typeof saved !== 'object') return defaultState();
      return Object.assign(defaultState(), saved);
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    state.currentIndex = currentIndex;
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  function currentMission() { return DATA.missions[currentIndex]; }
  function runtime() {
    const id = currentMission().id;
    if (!state.missionRuntime[id]) state.missionRuntime[id] = { commands: [], evidence: [] };
    return state.missionRuntime[id];
  }

  function normalizeText(str) {
    return (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function print(text = '', cls = 'output') {
    const div = document.createElement('div');
    div.className = 'line ' + cls;
    div.textContent = text;
    terminal.appendChild(div);
    terminal.scrollTop = terminal.scrollHeight;
  }

  function printBlock(text = '', cls = 'output') {
    String(text).split('\n').forEach((line, idx, arr) => {
      if (idx === arr.length - 1 && line === '') return;
      print(line, cls);
    });
  }

  function updatePrompt() {
    const shown = cwd.replace('/home/' + DATA.user, '~');
    promptEl.textContent = `${DATA.user}@${DATA.host}:${shown}$`;
  }

  function renderMissionList() {
    missionList.innerHTML = '';
    enforceSequentialAccess();
    const max = maxAccessibleIndex();
    DATA.missions.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.className = 'mission-item' + (idx === currentIndex ? ' active' : '');
      btn.disabled = false;
      const status = state.passed.includes(m.id) ? 'Concluída' : 'Disponível';
      btn.innerHTML = `<strong>${idx + 1}. ${escapeHtml(m.title)}</strong><small>${escapeHtml(m.difficulty)} · ${status}</small>`;
      btn.addEventListener('click', () => selectMission(idx));
      missionList.appendChild(btn);
    });
  }

  function renderMission() {
    const m = currentMission();
    missionTitle.textContent = m.title;
    missionStory.textContent = m.story;
    missionDifficulty.textContent = m.difficulty;
    enforceSequentialAccess();
    const passed = state.passed.includes(m.id);
    progressBadge.textContent = passed ? 'Concluída' : 'Disponível';
    feedback.className = 'feedback hidden';
    feedback.textContent = '';
    if (currentIndex < DATA.missions.length - 1) nextBtn.classList.remove('hidden');
    else nextBtn.classList.add('hidden');
    renderValidationChecks();
    updatePrompt();
    renderMissionList();
    terminal.innerHTML = '';
    print(`Conectado em ${DATA.user}@${DATA.host}.`, 'system');
    print('Digite comandos no terminal simulado. Use docs ou man <comando> para consultar documentação local.', 'system');
    print('Todas as missões estão liberadas para estudo. A missão não mostra dicas de solução antes da validação.', 'system');
  }


  function renderValidationChecks() {
    const m = currentMission();
    const checks = m.validationChecks || [];
    validationTable.innerHTML = '';
    if (!checks.length) {
      validationTable.innerHTML = '<p class="muted">Esta missão ainda não possui tabela de validação.</p>';
      return;
    }
    const table = document.createElement('table');
    table.className = 'vf-table';
    table.innerHTML = `<thead><tr><th>#</th><th>Questão de evidência</th><th>V</th><th>F</th></tr></thead><tbody></tbody>`;
    const tbody = table.querySelector('tbody');
    checks.forEach((q, idx) => {
      const tr = document.createElement('tr');
      const name = `vf-${m.id}-${q.id}`;
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td>${escapeHtml(q.statement)}</td>
        <td class="vf-choice"><label><input type="radio" name="${name}" value="true"> V</label></td>
        <td class="vf-choice"><label><input type="radio" name="${name}" value="false"> F</label></td>
      `;
      tbody.appendChild(tr);
    });
    validationTable.appendChild(table);
  }

  function selectMission(idx) {
    enforceSequentialAccess();
    if (idx < 0 || idx >= DATA.missions.length) return;
    currentIndex = idx;
    cwd = currentMission().startCwd || DATA.startCwd;
    saveState();
    renderMission();
    commandInput.focus();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  }

  function parseShell(input) {
    const out = [];
    let cur = '';
    let quote = null;
    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) quote = null;
        else cur += ch;
      } else {
        if (ch === '"' || ch === "'") quote = ch;
        else if (/\s/.test(ch)) {
          if (cur) { out.push(cur); cur = ''; }
        } else cur += ch;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function normPath(path) {
    if (!path || path === '~') path = `/home/${DATA.user}`;
    if (path.startsWith('~')) path = `/home/${DATA.user}` + path.slice(1);
    const raw = path.startsWith('/') ? path : `${cwd}/${path}`;
    const parts = [];
    raw.split('/').forEach(p => {
      if (!p || p === '.') return;
      if (p === '..') parts.pop();
      else parts.push(p);
    });
    return '/' + parts.join('/');
  }

  function fileMap() { return currentMission().files || {}; }
  function metaMap() { return currentMission().meta || {}; }

  function existsFile(path) { return Object.prototype.hasOwnProperty.call(fileMap(), path); }

  function dirChildren(path) {
    path = path === '/' ? '/' : path.replace(/\/$/, '');
    const children = new Map();
    for (const f of Object.keys(fileMap())) {
      if (f === path) continue;
      const prefix = path === '/' ? '/' : path + '/';
      if (!f.startsWith(prefix)) continue;
      const rest = f.slice(prefix.length);
      const name = rest.split('/')[0];
      if (!name) continue;
      const childPath = (path === '/' ? '' : path) + '/' + name;
      children.set(name, { name, path: childPath, isDir: rest.includes('/') });
    }
    return [...children.values()].sort((a,b) => a.name.localeCompare(b.name));
  }

  function existsDir(path) {
    if (path === '/') return true;
    return dirChildren(path).length > 0;
  }

  function readFile(path) {
    if (!existsFile(path)) return null;
    return fileMap()[path];
  }

  function basename(path) { return path.split('/').filter(Boolean).pop() || '/'; }

  function cmdPwd() { return { out: cwd, kind: 'pwd', target: cwd }; }

  function cmdLs(args) {
    let long = false;
    let targetArg = null;
    args.forEach(a => {
      if (a.startsWith('-') && a.includes('l')) long = true;
      else targetArg = a;
    });
    const path = normPath(targetArg || cwd);
    if (existsFile(path)) {
      const name = basename(path);
      if (long) {
        const meta = metaMap()[path] || {mode:'-rw-r--r--', owner:DATA.user, group:DATA.user, size:String(readFile(path).length), date:'Jul 02 09:00'};
        return { out: `${meta.mode} 1 ${meta.owner} ${meta.group} ${meta.size} ${meta.date} ${name}`, kind:'ls', target: path };
      }
      return { out: name, kind:'ls', target: path };
    }
    const children = dirChildren(path);
    if (!children.length && !existsDir(path)) return { out: `ls: não foi possível acessar '${targetArg || cwd}': Arquivo ou diretório inexistente`, cls:'error', kind:'ls', target:path };
    if (!long) return { out: children.map(c => c.name).join('\n'), kind:'ls', target:path };
    const lines = children.map(c => {
      if (c.isDir) return `drwxr-xr-x 2 ${DATA.user} ${DATA.user} 4096 Jul 02 09:00 ${c.name}`;
      const meta = metaMap()[c.path] || {mode:'-rw-r--r--', owner:DATA.user, group:DATA.user, size:String((readFile(c.path)||'').length), date:'Jul 02 09:00'};
      return `${meta.mode} 1 ${meta.owner} ${meta.group} ${meta.size} ${meta.date} ${c.name}`;
    });
    return { out: lines.join('\n'), kind:'ls', target:path };
  }

  function cmdCd(args) {
    const path = normPath(args[0] || `/home/${DATA.user}`);
    if (!existsDir(path)) return { out: `cd: ${args[0] || ''}: Arquivo ou diretório inexistente`, cls:'error', kind:'cd', target:path };
    cwd = path;
    updatePrompt();
    return { out: '', kind:'cd', target:path };
  }

  function cmdCat(args) {
    if (!args[0]) return { out:'cat: informe um arquivo', cls:'error', kind:'cat', target:'' };
    const path = normPath(args[0]);
    const content = readFile(path);
    if (content === null) return { out:`cat: ${args[0]}: Arquivo ou diretório inexistente`, cls:'error', kind:'file-read', target:path };
    return { out: content.replace(/\n$/, ''), kind:'file-read', target:path };
  }

  function parseN(args, def) {
    let n = def, file = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-n' || args[i] === '--lines') { n = parseInt(args[i+1], 10) || def; i++; }
      else if (args[i].startsWith('-n') && args[i].length > 2) n = parseInt(args[i].slice(2), 10) || def;
      else file = args[i];
    }
    return {n, file};
  }

  function cmdHeadTail(args, mode) {
    const {n, file} = parseN(args, 10);
    if (!file) return { out:`${mode}: informe um arquivo`, cls:'error', kind:mode, target:'' };
    const path = normPath(file);
    const content = readFile(path);
    if (content === null) return { out:`${mode}: não foi possível abrir '${file}' para leitura: Arquivo ou diretório inexistente`, cls:'error', kind:'file-read', target:path };
    const lines = content.replace(/\n$/, '').split('\n');
    const selected = mode === 'head' ? lines.slice(0, n) : lines.slice(-n);
    return { out:selected.join('\n'), kind:'file-read', target:path };
  }

  function cmdWc(args) {
    if (args[0] !== '-l' || !args[1]) return { out:'wc: uso aceito no lab: wc -l arquivo', cls:'error', kind:'wc', target:'' };
    const path = normPath(args[1]);
    const content = readFile(path);
    if (content === null) return { out:`wc: ${args[1]}: Arquivo ou diretório inexistente`, cls:'error', kind:'file-read', target:path };
    const lines = content.endsWith('\n') ? content.split('\n').length - 1 : content.split('\n').length;
    return { out:`${lines} ${args[1]}`, kind:'file-read', target:path };
  }

  function cmdGrep(args) {
    let numbered = false, insensitive = false, context = 0;
    const rest = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-n') numbered = true;
      else if (a === '-i') insensitive = true;
      else if (a === '-C') { context = parseInt(args[i+1], 10) || 0; i++; }
      else rest.push(a);
    }
    if (rest.length < 2) return { out:'grep: uso aceito: grep [-n] [-i] [-C N] PADRAO arquivo', cls:'error', kind:'grep', target:'' };
    const pattern = rest[0];
    const file = rest[1];
    const path = normPath(file);
    const content = readFile(path);
    if (content === null) return { out:`grep: ${file}: Arquivo ou diretório inexistente`, cls:'error', kind:'file-read', target:path };
    let re;
    try { re = new RegExp(pattern, insensitive ? 'i' : ''); }
    catch (_) { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), insensitive ? 'i' : ''); }
    const lines = content.replace(/\n$/, '').split('\n');
    const emit = new Map();
    lines.forEach((line, idx) => {
      if (re.test(line)) {
        const start = Math.max(0, idx - context), end = Math.min(lines.length - 1, idx + context);
        for (let j = start; j <= end; j++) emit.set(j, j === idx ? ':' : '-');
      }
    });
    const out = [...emit.keys()].sort((a,b)=>a-b).map(idx => {
      if (numbered || context) return `${idx + 1}${emit.get(idx) || ':'}${lines[idx]}`;
      return lines[idx];
    }).join('\n');
    return { out: out || '', kind:'file-read', target:path };
  }

  function cmdDocker(args) {
    const d = currentMission().docker || {};
    if (args[0] === 'ps') {
      const all = args.includes('-a');
      return { out: all ? (d.psAll || d.ps || 'CONTAINER ID   NAMES   STATUS\n') : (d.ps || 'CONTAINER ID   NAMES   STATUS\n'), kind:'docker-ps', target:'*' };
    }
    if (args[0] === 'logs') {
      let n = null, name = null;
      for (let i = 1; i < args.length; i++) {
        if (args[i] === '--tail') { n = parseInt(args[i+1],10) || null; i++; }
        else name = args[i];
      }
      if (!name) return { out:'docker logs: informe o nome do container', cls:'error', kind:'docker-logs', target:'' };
      const log = (d.logs || {})[name];
      if (!log) return { out:`Error: No such container: ${name}`, cls:'error', kind:'docker-logs', target:name };
      const lines = log.replace(/\n$/, '').split('\n');
      return { out:(n ? lines.slice(-n) : lines).join('\n'), kind:'docker-logs', target:name };
    }
    if (args[0] === 'compose') {
      if (args[1] === 'ps') return { out:d.composePs || d.ps || 'NAME   SERVICE   STATUS\n', kind:'docker-ps', target:'*' };
      if (args[1] === 'logs') {
        let service = null, n = null;
        for (let i = 2; i < args.length; i++) {
          if (args[i] === '--tail') { n = parseInt(args[i+1],10) || null; i++; }
          else service = args[i];
        }
        if (!service) return { out:'docker compose logs: informe o serviço', cls:'error', kind:'docker-logs', target:'' };
        const log = (d.logs || {})[service];
        if (!log) return { out:`no such service: ${service}`, cls:'error', kind:'docker-logs', target:service };
        const lines = log.replace(/\n$/, '').split('\n');
        return { out:(n ? lines.slice(-n) : lines).join('\n'), kind:'docker-logs', target:service };
      }
    }
    return { out:'docker: comandos aceitos: docker ps, docker ps -a, docker logs <nome>, docker compose ps, docker compose logs <serviço>', cls:'error', kind:'docker', target:'' };
  }

  function cmdSystemctl(args) {
    if (args[0] !== 'status' || !args[1]) return { out:'systemctl: uso aceito: systemctl status nome.service', cls:'error', kind:'systemctl', target:'' };
    const name = args[1];
    const svc = (currentMission().systemd || {})[name];
    if (!svc) return { out:`Unit ${name} could not be found.`, cls:'error', kind:'systemctl', target:name };
    return { out:svc.status, kind:'systemctl', target:name };
  }

  function cmdJournalctl(args) {
    let unit = null, n = null;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-u') { unit = args[i+1]; i++; }
      else if (args[i] === '-n') { n = parseInt(args[i+1],10) || null; i++; }
    }
    if (!unit) return { out:'journalctl: uso aceito: journalctl -u nome.service [-n N]', cls:'error', kind:'journalctl', target:'' };
    const svc = (currentMission().systemd || {})[unit];
    if (!svc) return { out:`-- No entries for unit ${unit} --`, kind:'journalctl', target:unit };
    const lines = svc.journal.replace(/\n$/, '').split('\n');
    return { out:(n ? lines.slice(-n) : lines).join('\n'), kind:'journalctl', target:unit };
  }

  function cmdDf(args) {
    if (args[0] && args[0] !== '-h') return { out:'df: uso aceito no lab: df -h', cls:'error', kind:'df', target:'*' };
    return { out:currentMission().df || 'Filesystem Size Used Avail Use% Mounted on\n', kind:'df', target:'*' };
  }

  function cmdDu(args) {
    if (args[0] !== '-sh' || !args[1]) return { out:'du: uso aceito no lab: du -sh caminho', cls:'error', kind:'du', target:'' };
    const input = args[1];
    let path = input.includes('*') ? input : normPath(input);
    const table = currentMission().du || {};
    const out = table[path] || table[input];
    if (!out) return { out:`du: não foi possível acessar '${input}': Arquivo ou diretório inexistente`, cls:'error', kind:'du', target:path };
    return { out, kind:'du', target:path };
  }

  function cmdDocs(args) {
    const docs = DATA.docs;
    if (args[0] === 'grep') {
      const term = normalizeText(args.slice(1).join(' '));
      if (!term) return { out:'docs grep: informe um termo', cls:'error', kind:'docs', target:'' };
      const hits = [];
      Object.entries(docs.topics).forEach(([k,v]) => {
        if (normalizeText(k + ' ' + v).includes(term)) hits.push(`${k}: ${v}`);
      });
      return { out:hits.join('\n\n') || 'Nenhum tópico encontrado.', kind:'docs', target:'' };
    }
    const lines = [docs.intro, '', 'Tópicos disponíveis:'];
    Object.keys(docs.topics).forEach(k => lines.push(`- ${k}`));
    lines.push('', 'Use: docs grep termo   ou   man comando');
    return { out:lines.join('\n'), kind:'docs', target:'' };
  }

  function cmdMan(args) {
    const name = args[0];
    if (!name) return { out:'man: informe um comando', cls:'error', kind:'docs', target:'' };
    return { out: DATA.docs.man[name] || `Sem manual local para ${name}.`, kind:'docs', target:'' };
  }

  function execute(input) {
    const args = parseShell(input.trim());
    if (!args.length) return { out:'' };
    const cmd = args.shift();
    switch (cmd) {
      case 'pwd': return cmdPwd();
      case 'ls': return cmdLs(args);
      case 'cd': return cmdCd(args);
      case 'cat': return cmdCat(args);
      case 'head': return cmdHeadTail(args, 'head');
      case 'tail': return cmdHeadTail(args, 'tail');
      case 'grep': return cmdGrep(args);
      case 'wc': return cmdWc(args);
      case 'docker': return cmdDocker(args);
      case 'systemctl': return cmdSystemctl(args);
      case 'journalctl': return cmdJournalctl(args);
      case 'df': return cmdDf(args);
      case 'du': return cmdDu(args);
      case 'docs': return cmdDocs(args);
      case 'man': return cmdMan(args);
      case 'clear': terminal.innerHTML = ''; return { out:'', kind:'clear', target:'' };
      case 'whoami': return { out:DATA.user, kind:'whoami', target:'' };
      case 'hostname': return { out:DATA.host, kind:'hostname', target:'' };
      case 'help': return { out:'Comandos: pwd, ls, ls -la, cd, cat, head -n, tail -n, grep, wc -l, docker ps, docker logs, docker compose ps, docker compose logs, df -h, du -sh, systemctl status, journalctl -u, docs, man, clear', kind:'docs', target:'' };
      default: return { out:`${cmd}: comando não encontrado no simulador`, cls:'error', kind:'unknown', target:cmd };
    }
  }

  function trackEvidence(result, rawInput) {
    const rt = runtime();
    rt.commands.push(rawInput);
    const kind = result.kind || '';
    const target = result.target || '';
    const rules = currentMission().evidenceRules || [];
    for (const rule of rules) {
      const kindOk = rule.kind === kind;
      const targetOk = rule.target === '*' || rule.target === target || (target && target.startsWith(rule.target + '/'));
      if (kindOk && targetOk && !rt.evidence.includes(rule.id)) rt.evidence.push(rule.id);
    }
    saveState();
  }

  commandForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = commandInput.value.trim();
    if (!input) return;
    print(`${promptEl.textContent} ${input}`, 'command');
    history.push(input);
    historyIndex = history.length;
    commandInput.value = '';
    const result = execute(input);
    trackEvidence(result, input);
    if (result.out) printBlock(result.out, result.cls || 'output');
    updatePrompt();
  });

  commandInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (historyIndex > 0) historyIndex--;
      commandInput.value = history[historyIndex] || '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex < history.length) historyIndex++;
      commandInput.value = history[historyIndex] || '';
    }
  });

  function evidenceSatisfied(mission, found) {
    const missing = [];
    for (const id of mission.requiredEvidence || []) if (!found.includes(id)) missing.push(id);
    for (const group of mission.eitherEvidence || []) {
      if (!group.some(id => found.includes(id))) missing.push(group.join('|'));
    }
    return missing;
  }

  function shortEvidenceSummary(mission, found) {
    const missing = evidenceSatisfied(mission, found || []);
    if (!missing.length) return 'Evidências essenciais consultadas no terminal.';
    const total = (mission.requiredEvidence || []).length + (mission.eitherEvidence || []).length;
    const ok = Math.max(0, total - missing.length);
    return `Evidências registradas no terminal: ${ok}/${total} blocos essenciais.`;
  }

  function selectedCheckValue(mission, check) {
    const name = `vf-${mission.id}-${check.id}`;
    const selected = document.querySelector(`input[name="${name}"]:checked`);
    if (!selected) return null;
    return selected.value === 'true';
  }

  function validate() {
    const m = currentMission();
    const rt = runtime();
    const checks = m.validationChecks || [];
    feedback.className = 'feedback';
    feedback.classList.remove('hidden', 'pass', 'fail');
    if (currentIndex < DATA.missions.length - 1) nextBtn.classList.remove('hidden');
    else nextBtn.classList.add('hidden');

    if (!checks.length) {
      feedback.classList.add('fail');
      feedback.textContent = 'Esta missão ainda não possui perguntas de validação.';
      return;
    }

    const unanswered = [];
    const wrong = [];
    checks.forEach((q, idx) => {
      const val = selectedCheckValue(m, q);
      if (val === null) unanswered.push(idx + 1);
      else if (val !== q.answer) wrong.push(idx + 1);
    });

    if (unanswered.length) {
      feedback.classList.add('fail');
      feedback.textContent = `Responda todas as questões antes de validar. Faltam: ${unanswered.join(', ')}.`;
      return;
    }

    if (wrong.length) {
      feedback.classList.add('fail');
      feedback.textContent = `Ainda não validou. Revise as questões: ${wrong.join(', ')}. Não vou mostrar o gabarito agora; volte ao terminal e confirme com logs, arquivos de configuração e status dos serviços.`;
      return;
    }

    const found = rt.evidence || [];
    const evidenceNote = shortEvidenceSummary(m, found);
    feedback.classList.add('pass');
    feedback.textContent = `Validação correta. As 5 respostas batem com as evidências do incidente.\n\n${evidenceNote}\n\n${m.successFeedback}`;
    if (!state.passed.includes(m.id)) state.passed.push(m.id);
    enforceSequentialAccess();
    saveState();
    renderMissionList();
  }

  $('#validateBtn').addEventListener('click', validate);
  nextBtn.addEventListener('click', () => selectMission(currentIndex + 1));

  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Resetar progresso e comandos das missões?')) return;
    localStorage.removeItem(STORE_KEY);
    state = defaultState();
    currentIndex = 0;
    cwd = currentMission().startCwd || DATA.startCwd;
    renderMission();
  });

  function renderDocsDialog() {
    const container = $('#docsContent');
    container.innerHTML = '';
    Object.entries(DATA.docs.topics).forEach(([k,v]) => {
      const div = document.createElement('div');
      div.className = 'doc-topic';
      div.innerHTML = `<h3>${escapeHtml(k)}</h3><p>${escapeHtml(v)}</p>`;
      container.appendChild(div);
    });
  }

  $('#docsBtn').addEventListener('click', () => {
    renderDocsDialog();
    $('#docsDialog').showModal();
  });
  $('#closeDocs').addEventListener('click', () => $('#docsDialog').close());

  renderMission();
})();
