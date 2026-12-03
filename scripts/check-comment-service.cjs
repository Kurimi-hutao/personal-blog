// Read-only check of the existing public comment schema; never posts comments.
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const config = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../supabase-config.js'), 'utf8'), config);
const { supabaseUrl, supabaseAnonKey } = config.window.BLOG_CONFIG;
const { setTimeout: sleep } = require('node:timers/promises');

const timeoutCodes = new Set(['ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT']);
const retryDelays = [1000, 3000];
(async () => {
  const url = new URL('/rest/v1/comments', supabaseUrl);
  url.searchParams.set('select', 'id,parent_id,body,attachments,approved,pinned,created_at');
  url.searchParams.set('limit', '1');
  const headers = { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` };
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`Comment schema read failed: ${response.status}`);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error('Invalid comments response');
      console.log(JSON.stringify({ commentSchema: 'compatible without migration', sampledRows: rows.length }));
      return;
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' ||
        timeoutCodes.has(error?.code) || timeoutCodes.has(error?.cause?.code);
      if (!timedOut) throw error;
      if (attempt >= retryDelays.length) {
        throw new Error(`Comment schema read timed out after ${attempt + 1} attempts`, { cause: error });
      }
      console.warn(`Comment schema read timed out (attempt ${attempt + 1}/${retryDelays.length + 1}); retrying`);
      await sleep(retryDelays[attempt]);
    }
  }
})();
