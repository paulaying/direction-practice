const driveBackup = (() => {
  const clientId = '866393427065-i603bee19fdpdqpacoat36maeglqle18.apps.googleusercontent.com';
  const scope = 'https://www.googleapis.com/auth/drive.appdata';
  const api = 'https://www.googleapis.com/drive/v3/files';
  const kind = 'direction-practice-backup-v1';
  let token;
  let expiresAt = 0;
  let expiryTimer;
  let pending;
  let busy = false;
  let status = '連線後，儲存的變更會自動備份到 Google Drive。';
  let versions = [];
  let lastUpload;
  let timer;
  let scheduled = false;

  const connected = () => token && Date.now() < expiresAt;

  function paint(message = status) {
    status = message;
    const panel = document.getElementById('drive-backup');
    if (!panel) return;
    panel.querySelector('[role=status]').textContent = status;
    panel.querySelector('[data-connect]').disabled = busy || Boolean(connected());
    panel.querySelector('[data-disconnect]').disabled = busy || !connected();
    panel.querySelector('[data-upload]').disabled = busy || !connected();
    panel.querySelector('[data-refresh]').disabled = busy || !connected();
    const list = panel.querySelector('ul');
    list.replaceChildren(...versions.map(file => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = '還原 ' + new Date(file.createdTime).toLocaleString('zh-TW');
      button.disabled = busy || !connected();
      button.onclick = () => restore(file.id);
      row.append(button);
      return row;
    }));
  }

  function disconnect(message = '已中斷連線。紀錄仍保存在這台裝置。') {
    clearTimeout(expiryTimer);
    clearTimeout(timer);
    scheduled = false;
    pending = undefined;
    token = undefined;
    lastUpload = undefined;
    versions = [];
    paint(message);
  }

  async function request(url, options = {}) {
    if (!connected()) throw new Error('Google Drive 授權已到期，請重新連線。');
    const response = await fetch(url, {
      ...options,
      headers: { ...options.headers, Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(30000)
    });
    if (response.status === 401) {
      const message = 'Google Drive 授權已到期，請重新連線。';
      disconnect(message);
      throw new Error(message);
    }
    if (!response.ok) throw new Error('Google Drive 暫時無法完成操作（' + response.status + '）。');
    return response.json();
  }

  async function run(action) {
    if (busy) return;
    busy = true;
    paint();
    try {
      await action();
    } catch (error) {
      paint(error.message || 'Google Drive 暫時無法完成操作。');
    } finally {
      busy = false;
      paint();
      applyReadyUpdate();
    }
  }

  function connect() {
    if (busy || connected()) return;
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth || !clientId.endsWith('.apps.googleusercontent.com')) {
      paint('Google Drive 連線尚未就緒。請確認網路後重新開啟頁面。');
      return;
    }
    busy = true;
    paint('正在等待 Google 授權。');
    function failed() {
      busy = false;
      paint('Google 授權未完成。請重新連線。');
      applyReadyUpdate();
    }
    try {
      oauth.initTokenClient({
        client_id: clientId,
        scope,
        include_granted_scopes: false,
        error_callback: failed,
        callback(response) {
          if (response.error || !response.access_token || !oauth.hasGrantedAllScopes(response, scope)) {
            failed();
            return;
          }
          token = response.access_token;
          const lifetime = Math.max(0, Number(response.expires_in) * 1000 - 5000);
          expiresAt = Date.now() + lifetime;
          expiryTimer = setTimeout(() => disconnect('Google Drive 授權已到期。請重新連線以繼續自動備份。'), lifetime);
          busy = false;
          paint('已連線。可立即備份，或在儲存變更時自動備份。');
          refresh();
          if (pending) schedule();
        }
      }).requestAccessToken({ prompt: 'select_account' });
    } catch {
      failed();
    }
  }

  async function listVersions() {
    let pageToken;
    const files = [];
    do {
      const params = new URLSearchParams({
        spaces: 'appDataFolder',
        q: "appProperties has { key='kind' and value='" + kind + "' }",
        fields: 'nextPageToken,files(id,createdTime)',
        orderBy: 'createdTime desc',
        pageSize: '100'
      });
      if (pageToken) params.set('pageToken', pageToken);
      const page = await request(api + '?' + params);
      files.push(...(page.files || []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    versions = files;
  }

  function refresh() {
    return run(async () => {
      await listVersions();
      paint(versions.length ? '已載入備份版本。' : '這個 Google 帳號目前沒有備份。');
    });
  }

  async function upload(snapshot) {
    const boundary = 'direction_' + crypto.randomUUID();
    const metadata = {
      name: 'direction-practice-' + new Date().toISOString() + '.json',
      parents: ['appDataFolder'],
      mimeType: 'application/json',
      appProperties: { kind }
    };
    const body = [
      '--' + boundary, 'Content-Type: application/json; charset=UTF-8', '',
      JSON.stringify(metadata),
      '--' + boundary, 'Content-Type: application/json; charset=UTF-8', '', snapshot,
      '--' + boundary + '--', ''
    ].join('\r\n');
    await request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
      body
    });
  }

  function uploadPending() {
    scheduled = false;
    if (!pending || !connected()) return;
    if (busy) {
      schedule();
      return;
    }
    return run(async () => {
      const snapshot = pending;
      if (snapshot !== lastUpload) {
        await upload(snapshot);
        lastUpload = snapshot;
      }
      if (pending === snapshot) pending = undefined;
      await listVersions();
      paint('已備份到 Google Drive。');
    });
  }

  function schedule() {
    clearTimeout(timer);
    scheduled = Boolean(pending && connected());
    if (scheduled) timer = setTimeout(uploadPending, 1500);
  }

  function changed(snapshot) {
    pending = snapshot;
    schedule();
  }

  function backupNow() {
    changed(JSON.stringify(state));
    clearTimeout(timer);
    return uploadPending();
  }

  function restore(id) {
    return run(async () => {
      const snapshot = JSON.stringify(state);
      const stored = localStorage.getItem(key);
      const previousFields = editableFields();
      const next = await request(api + '/' + encodeURIComponent(id) + '?alt=media');
      if (!validBackup(next)) throw new Error('備份格式有誤，無法還原。');
      if (!confirm('還原會取代這台裝置的紀錄。目前的紀錄會先備份到 Google Drive。確定還原？')) return;
      await upload(snapshot);
      if (snapshot !== JSON.stringify(state) || stored !== localStorage.getItem(key) ||
          previousFields !== editableFields() || savedFields !== previousFields || dailyPhotoPending()) {
        throw new Error('這台裝置有新的編輯，請儲存後再還原。');
      }
      if (!save(next, false)) throw new Error('還原未完成。');
      pending = undefined;
      clearTimeout(timer);
      scheduled = false;
      state = next;
      render();
      await listVersions();
      paint('已還原選取的紀錄。');
    });
  }

  window.addEventListener('online', schedule);

  return {
    paint, changed, connect, disconnect, backupNow, refresh,
    isBusy: () => busy || scheduled
  };
})();
