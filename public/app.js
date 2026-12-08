import { score } from './rules.js';

const $ = id => document.getElementById(id);
const token = sessionStorage.dartToken ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
const invite = new URL(location.href).searchParams.get('room')?.toUpperCase() || '';
$('code').value = invite;
$('name').value = sessionStorage.dartName || '';
let state, selection, pending = false, polling = false, mode = 'single';

function status(message, source = 'action') {
  $('status').dataset.source = source;
  $('status').textContent = message;
  $('status').hidden = !message;
}
function canRecord() {
  return state?.players.length === 2 && state.winner === null && state.turn === state.seat;
}
function renderKeypad() {
  $('keypad').disabled = !canRecord() || pending;
  for (const button of $('keypad').querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', button.dataset.mode === mode);
  }
  for (const button of $('keypad').querySelectorAll('[data-number]')) {
    const type = button.dataset.shot || mode;
    const number = Number(button.dataset.number);
    if (!button.dataset.shot) button.textContent = mode === 'single' ? number : number + ' · ' + score(mode,number).points;
    button.setAttribute('aria-pressed', selection?.multiplier === type && selection.number === number);
  }
  $('record').disabled = !selection;
  $('record').textContent = selection ? 'บันทึก ' + score(selection.multiplier,selection.number).points + ' แต้ม' : 'เลือกแต้มก่อนบันทึก';
}
function render() {
  $('lobby').hidden = !!state;
  $('match').hidden = !state;
  $('entry').hidden = !state;
  $('restart').disabled = pending;
  renderKeypad();
  if (!state) {
    $('rules-title').textContent = 'กติกา 201';
    $('rules-darts').textContent = '2';
    $('game-mode').textContent = '● 201 ONLINE';
    $('history').hidden = true;
    return;
  }
  $('rules-title').textContent = state.dartsPerTurn ? 'กติกา 201' : 'กติกา 301';
  $('rules-darts').textContent = state.dartsPerTurn ?? 3;
  $('game-mode').textContent = state.dartsPerTurn ? '● 201 ONLINE' : '● 301 ONLINE';
  $('room').textContent = 'ห้อง ' + state.code;
  $('players').replaceChildren(...state.scores.map((score,seat)=>{
    const row = document.createElement('div');
    row.className = 'player' + (state.players.length === 2 && state.turn === seat ? ' active':'');
    const name = document.createElement('span');
    name.textContent = (state.players[seat] || 'รอผู้เล่น') + (seat === state.seat ? ' (คุณ)' : '');
    const points = document.createElement('span');
    points.className = 'score';
    points.textContent = score;
    row.append(name,points);
    return row;
  }));
  const message = state.winner !== null ? state.players[state.winner]+' ชนะ!' :
    state.players.length < 2 ? 'รอเพื่อนเข้าห้อง' :
    (canRecord() ? 'ตาคุณ' : 'ตา '+state.players[state.turn])+' · เหลือ '+((state.dartsPerTurn ?? 3)-state.darts)+' ดอก';
  if ($('turn').textContent !== message) $('turn').textContent = message;
  $('restart').hidden = state.winner === null;
  const latest = state.history[0];
  $('hint').textContent = latest ?
    'ดอกล่าสุด · ' + state.players[latest.seat] + ' · ' + latest.label + ' = ' + latest.points + ' แต้ม' + (latest.bust ? ' (Bust)' : '') :
    'เลือกตัวคูณและเลขบนเป้า หรือเลือกพลาด / Bull';
  $('history').hidden = !latest;
  $('history').textContent = state.history.slice(0,4).map(shot=>
    state.players[shot.seat]+' '+shot.label+(shot.bust ? ' (Bust)' : '')
  ).join(' · ');
}
async function call(action, fields = {}) {
  const response = await fetch('/api/game',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,token,code:state?.code,revision:state?.revision,...fields}),
    signal:AbortSignal.timeout(8000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
function setRoom(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room',code);
  else url.searchParams.delete('room');
  history.replaceState(null,'',url);
}
async function act(action, fields) {
  if (pending) return;
  pending = true;
  for (const button of $('form').querySelectorAll('button')) button.disabled = true;
  render();
  try {
    state = await call(action,fields);
    sessionStorage.dartRoom = state.code;
    selection = undefined;
    mode = 'single';
    status('');
    if (action === 'create' || action === 'join') setRoom(state.code);
  } catch (err) { status(err.name === 'TimeoutError' ? 'หมดเวลารอการเชื่อมต่อ ลองอีกครั้ง' : err.message); }
  finally {
    pending = false;
    for (const button of $('form').querySelectorAll('button')) button.disabled = false;
    render();
  }
}
for (let number=1; number<=20; number++) {
  const button = document.createElement('button');
  button.dataset.number = number;
  $('numbers').append(button);
}
$('keypad').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || !canRecord() || pending) return;
  if (button.dataset.mode) {
    mode = button.dataset.mode;
    if (selection && !['miss','bull'].includes(selection.multiplier)) selection.multiplier = mode;
  } else if (button.dataset.number) {
    selection = {multiplier:button.dataset.shot || mode,number:Number(button.dataset.number)};
  }
  renderKeypad();
});
$('record').onclick = () => {
  if (canRecord() && selection) act('throw',selection);
};
$('form').addEventListener('submit',event=>{
  event.preventDefault();
  const action = event.submitter?.name || ($('code').value ? 'join' : 'create');
  const name = $('name').value.trim();
  if (!name) return status('ใส่ชื่อผู้เล่น');
  sessionStorage.dartName = name;
  act(action,{name,code:$('code').value.trim().toUpperCase()});
});
$('restart').onclick = () => act('restart');
$('leave').onclick = () => {
  if (pending) return;
  $('code').value = state.code;
  state = selection = undefined;
  delete sessionStorage.dartRoom;
  setRoom();
  status('');
  render();
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); status('คัดลอกลิงก์แล้ว'); }
  catch { status('คัดลอกลิงก์จากแถบที่อยู่เพื่อส่งให้เพื่อน'); }
};
setInterval(async ()=>{
  if (!state || pending || polling || document.hidden) return;
  polling = true;
  const current = state;
  try {
    const updated = await call('state');
    if (state !== current || pending) return;
    if ($('status').dataset.source === 'poll') status('');
    if (updated.revision > current.revision) {
      state = updated;
      selection = undefined;
      mode = 'single';
      render();
    }
  } catch (err) {
    if (state === current && !pending) status(err.name === 'TimeoutError' ? 'กำลังลองเชื่อมต่อใหม่' : err.message,'poll');
  } finally { polling = false; }
},2200);
render();
if (invite && sessionStorage.dartRoom === invite) act('join',{code:invite});
