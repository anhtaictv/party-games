// Gửi trạng thái ván qua mạng cho nhẹ: làm tròn số thực, rồi chỉ gửi phần khác so với lần gửi trước.
// Máy chủ: snap() -> diff(cũ, mới). Máy người chơi: patch(state, d). WebSocket giữ đúng thứ tự nên ghép lại chính xác.
// Mã hoá bản vá: { khoá: bản vá con } để sửa sâu, [giá trị] để thay hẳn, [] để xoá khoá.

const round = v => (Number.isInteger(v) ? v : Number.isFinite(v) ? Math.round(v * 100) / 100 : null);

// bản sao đã làm tròn, giống hệt những gì JSON.stringify sẽ gửi (bỏ undefined/hàm, NaN -> null)
export function snap(v) {
  if (typeof v === 'number') return round(v);
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => (x === undefined || typeof x === 'function' ? null : snap(x)));
  const o = {};
  for (const k in v) { const x = v[k]; if (x !== undefined && typeof x !== 'function') o[k] = snap(x); }
  return o;
}

const isObj = v => v !== null && typeof v === 'object';

// undefined = không đổi gì
export function diff(a, b) {
  if (a === b) return undefined;
  if (!isObj(a) || !isObj(b) || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) return [b];
  const d = {};
  let any = false;
  for (const k in b) { const x = diff(a[k], b[k]); if (x !== undefined) { d[k] = x; any = true; } }
  if (!Array.isArray(b)) for (const k in a) if (!(k in b)) { d[k] = []; any = true; }
  return any ? d : undefined;
}

export function patch(t, d) {
  for (const k in d) {
    const x = d[k];
    if (!Array.isArray(x)) patch(t[k], x);
    else if (x.length) t[k] = x[0];
    else delete t[k];
  }
  return t;
}
