import { randomBytes } from 'node:crypto';
import { score } from '../public/rules.js';

const ttl = 86400;
const local = new Map();
const change = "if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]); return 1";
const reply = (body, status = 200) => Response.json(body, {status, headers:{'Cache-Control':'no-store'}});
const error = (message, status) => reply({error:message}, status);
const view = ({players, ...state}, seat) => reply({...state, seat, players:players.map(({name}) => name)});

async function redis(command) {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Redis configuration missing');
  const res = await fetch(url, {
    method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(command), signal:AbortSignal.timeout(5000)
  });
  const payload = await res.json();
  if (!res.ok || payload.error) throw new Error('Redis command failed');
  return payload.result;
}
function read(key) {
  return process.env.DART_LOCAL === '1' && !process.env.VERCEL ? local.get(key) : redis(['GET',key]);
}
function save(key, before, state) {
  const after = JSON.stringify(state);
  if (process.env.DART_LOCAL === '1' && !process.env.VERCEL) {
    if (local.get(key) !== before) return false;
    local.set(key, after);
    return true;
  }
  return before == null ? redis(['SET',key,after,'EX',ttl,'NX']) : redis(['EVAL',change,1,key,before,after,ttl]);
}
function reset(state, turn) {
  Object.assign(state, {scores:[201,201], turn, darts:0, dartsPerTurn:2, start:201, winner:null, history:[]});
}
async function game(request) {
  if (request.method !== 'POST') return error('ใช้ POST',405);
  let body;
  try { body = await request.json(); } catch { return error('ข้อมูลไม่ถูกต้อง',400); }
  if (!body || typeof body !== 'object') return error('ข้อมูลไม่ถูกต้อง',400);
  const {action, code, token, revision, multiplier, number} = body;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0,20) : '';
  if (typeof token !== 'string' || !/^[a-f0-9]{32}$/.test(token)) return error('เปิดหน้าใหม่เพื่อเริ่มเล่น',400);
  if (action === 'create') {
    if (!name) return error('ใส่ชื่อผู้เล่น',400);
    for (let i=0; i<3; i++) {
      const code = randomBytes(5).toString('hex').toUpperCase();
      const state = {code, revision:0, players:[{name,token}]};
      reset(state,0);
      if (await save('darts:'+code, undefined,state)) return view(state,0);
    }
    return error('สร้างห้องไม่สำเร็จ ลองอีกครั้ง',503);
  }
  if (typeof code !== 'string' || !/^[0-9A-F]{10}$/.test(code)) return error('รหัสห้องไม่ถูกต้อง',400);
  const key = 'darts:'+code;
  const raw = await read(key);
  if (!raw) return error('ไม่พบห้อง หรือห้องหมดอายุแล้ว',404);
  const state = JSON.parse(raw);
  let seat = state.players.findIndex(player => player.token === token);
  if (action === 'join') {
    if (seat >= 0) return view(state,seat);
    if (state.players.length === 2) return error('ห้องเต็มแล้ว',409);
    if (!name) return error('ใส่ชื่อผู้เล่น',400);
    seat = 1;
    state.players.push({name,token});
  } else {
    if (seat < 0) return error('กรุณาเข้าห้องก่อน',403);
    if (action === 'state') return view(state,seat);
    if (revision !== state.revision) return error('เกมอัปเดตแล้ว ลองอีกครั้ง',409);
    if (action === 'restart' && state.winner !== null) reset(state,1-state.winner);
    else if (action === 'throw' && state.players.length === 2 && state.turn === seat && state.winner === null) {
      const shot = score(multiplier, number);
      if (!shot) return error('แต้มไม่ถูกต้อง',400);
      const {points,label} = shot;
      const remaining = state.scores[seat] - points;
      const bust = remaining < 0;
      state.history.unshift({seat,points,label,bust});
      state.history.length = Math.min(state.history.length,8);
      state.scores[seat] = bust ? state.start : remaining;
      state.darts++;
      if (remaining === 0) state.winner = seat;
      else if (bust || state.darts >= (state.dartsPerTurn ?? 3)) {
        state.turn = 1-seat;
        state.darts = 0;
        state.start = state.scores[state.turn];
      }
    } else return error('ยังทำรายการนี้ไม่ได้',409);
  }
  state.revision++;
  if (!await save(key,raw,state)) return error('เกมอัปเดตแล้ว ลองอีกครั้ง',409);
  return view(state,seat);
}
export default {
  async fetch(request) {
    try { return await game(request); }
    catch (err) { console.error(err.message); return error('เชื่อมต่อระบบห้องไม่ได้',503); }
  }
};
