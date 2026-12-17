// Talks to server/api.

export class ApiError extends Error {
  // status 0 = the server could not be reached
  constructor(status, reason) {
    super(reason);
    this.status = status;
    this.reason = reason;
  }

  get offline() {
    return this.status === 0 || this.status >= 500;
  }
}

const MESSAGES = {
  'bad-login': 'Email atau kata sandi salah.',
  'bad-pin': 'PIN salah. Cek lagi pesan dari panitia.',
  'no-name': 'Isi nama dulu.',
  'too-many': 'Terlalu banyak percobaan. Tunggu 15 menit, lalu coba lagi.',
  'weak-password': 'Kata sandi minimal 8 karakter.',
  'bad-account': 'Nama atau alamat email belum benar.',
  'email-taken': 'Email ini sudah punya akun.',
  'slug-taken': 'Link ini sudah dipakai. Coba nama lain.',
  'bad-slug': 'Pakai 3 sampai 40 huruf kecil, angka, atau tanda hubung.',
  installed: 'Akun pertama sudah dibuat. Buka spinthewinner.site/admin, lalu masuk dengan akun itu.',
  'bad-key': 'Kunci pemasangan tidak cocok.',
  gone: 'Data ini sudah tidak ada.',
  offline: 'Tidak ada koneksi internet. Coba lagi sebentar lagi.',
  server: 'Server sedang bermasalah. Coba lagi sebentar lagi.',
};

export const messageFor = (error) => MESSAGES[error.reason] || MESSAGES.server;

export const api = async (method, path, body, { timeout = 12000, keepalive = false } = {}) => {
  const raw = body instanceof Blob;
  let response;
  let data;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      keepalive,
      headers: method === 'POST' ? { 'X-Spin': '1', 'Content-Type': raw ? 'application/octet-stream' : 'application/json' } : {},
      body: raw || body === undefined ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    data = await response.json();
  } catch {
    // No connection, or something in between (a hotel Wi-Fi login page, the host's error page).
    throw new ApiError(0, 'offline');
  }
  if (!response.ok) throw new ApiError(response.status, data.error || 'server');
  return data;
};

const PIECE = 2 * 1024 * 1024;

// Returns the id of the stored file. A piece that gets lost on the way is sent again.
export const uploadFile = async (file) => {
  let id = '';
  for (let offset = 0; offset < file.size;) {
    const query = new URLSearchParams({ type: file.type, size: file.size, offset, id });
    const piece = file.slice(offset, offset + PIECE);
    for (let attempt = 1; ; attempt++) {
      try {
        const stored = await api('POST', `media?${query}`, piece, { timeout: 60000 });
        id = stored.id;
        offset = stored.offset;
        break;
      } catch (error) {
        if (!error.offline || attempt === 4) throw error;
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }
  return id;
};
