// All calls to our backend go through this file.
export function createApi(fetchImpl = (...args) => fetch(...args)) {
  let token = null; // kept in memory only, never in localStorage
  let refreshing = null;
  let onSignedOut = () => {};

  async function send(method, url, body) {
    const res = await fetchImpl(`/api${url}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { res, data };
  }

  const fail = (res, data) => Object.assign(new Error(data?.error || 'Cannot reach the server.'), { status: res.status });

  // Many requests can fail at once; they must share one refresh, because each refresh token works once.
  function refresh() {
    refreshing ||= (async () => {
      const run = () => send('POST', '/auth/refresh');
      // The lock stops two browser tabs refreshing at the same moment.
      const { res, data } = await (globalThis.navigator?.locks?.request('nirvana-refresh', run) || run());
      if (!res.ok) { token = null; throw fail(res, data); }
      token = data.accessToken;
      return data.user;
    })().finally(() => { refreshing = null; });
    return refreshing;
  }

  async function request(method, url, body) {
    let { res, data } = await send(method, url, body);
    if (res.status === 401 && token && !url.startsWith('/auth/log')) {
      try { await refresh(); } catch (error) { onSignedOut(); throw error; }
      ({ res, data } = await send(method, url, body));
    }
    if (!res.ok) throw fail(res, data);
    return data;
  }

  async function signIn(url, body) {
    const data = await request('POST', url, body);
    token = data.accessToken;
    return data.user;
  }

  return {
    get: (url) => request('GET', url),
    post: (url, body) => request('POST', url, body),
    patch: (url, body) => request('PATCH', url, body),
    del: (url) => request('DELETE', url),
    refresh,
    // Registering only sends a code; the session starts after verifyEmail.
    register: (body) => request('POST', '/auth/register', body),
    verifyEmail: (body) => signIn('/auth/verify-email', body),
    login: (body) => signIn('/auth/login', body),
    async logout(everywhere = false) {
      await request('POST', everywhere ? '/auth/logout-all' : '/auth/logout');
      token = null;
    },
    onSignedOut(handler) { onSignedOut = handler; },

    // Sends a recording and returns what the server sends back as JSON.
    async sendAudio(url, blob, filename) {
      await request('GET', '/auth/me');
      const res = await fetchImpl(`/api${url}${url.includes('?') ? '&' : '?'}filename=${encodeURIComponent(filename)}`, {
        method: 'POST', credentials: 'include',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: blob,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw fail(res, data);
      return data;
    },

    // Returns a playable blob of a spoken reply, plus which voice was used.
    async speech(messageId) {
      await request('GET', '/auth/me');
      const res = await fetchImpl(`/api/messages/${messageId}/speech`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw fail(res, await res.json().catch(() => null));
      return { blob: await res.blob(), voice: res.headers.get('X-Voice-Type') };
    },

    // XMLHttpRequest is used here because fetch cannot report upload progress.
    async upload(memorialId, file, onProgress) {
      await request('GET', '/auth/me'); // renews an expired token before a long upload
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/memorials/${memorialId}/sources?filename=${encodeURIComponent(file.name)}`);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => {
          let data = null;
          try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
          if (xhr.status < 300) resolve(data);
          else reject(new Error(data?.error || 'Upload failed.'));
        };
        xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
        xhr.send(file);
      });
    },

    // Downloads need the token, so we fetch the data first and then save it.
    async download(url, filename) {
      await request('GET', '/auth/me');
      const res = await fetchImpl(`/api${url}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Download failed.');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await res.blob());
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    },
  };
}

export const api = createApi();
