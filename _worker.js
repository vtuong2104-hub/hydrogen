// Cloudflare Pages – advanced mode.
// Secret cần thêm trong Pages: IMGBB_KEY (API key của imgbb)

const MAX_SIZE = 32 * 1024 * 1024; // imgbb giới hạn 32 MB mỗi ảnh

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const fail = (message, status) => json({ success: false, error: { message } }, status);

async function handleUpload(request, env) {
  if (request.method !== 'POST') return fail('Phương thức không được hỗ trợ', 405);
  if (!env.IMGBB_KEY) return fail('Chưa cấu hình secret IMGBB_KEY trong Cloudflare Pages', 500);

  let form;
  try { form = await request.formData(); } catch { return fail('Dữ liệu gửi lên không hợp lệ', 400); }

  const file = form.get('image');
  const out = new FormData();
  if (typeof file === 'string') {
    // Dán link ảnh: gửi nguyên link cho imgbb tự tải về
    let u; try { u = new URL(file); } catch {}
    if (!u || !/^https?:$/.test(u.protocol) || file.length > 2048) return fail('Link ảnh không hợp lệ', 400);
    out.append('image', u.href);
  } else {
    if (!file) return fail('Không tìm thấy ảnh', 400);
    if (!file.type.startsWith('image/')) return fail('File không phải ảnh', 400);
    if (file.size > MAX_SIZE) return fail('Ảnh vượt quá 32 MB', 413);
    out.append('image', file, file.name || 'image');
  }
  out.append('name', 'i'); // tên ngắn để link xem gọn: ID + đuôi file

  const exp = parseInt(form.get('expiration'), 10);
  if (exp >= 60 && exp <= 15552000) out.append('expiration', String(exp));

  try {
    const r = await fetch('https://api.imgbb.com/1/upload?key=' + encodeURIComponent(env.IMGBB_KEY), {
      method: 'POST',
      body: out,
    });
    return new Response(r.body, {
      status: r.status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  } catch {
    return fail('Không kết nối được tới imgbb', 502);
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/upload') return handleUpload(request, env);
    return env.ASSETS.fetch(request); // các đường dẫn còn lại: phục vụ index.html
  },
};
