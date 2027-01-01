const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const UID_CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const UID_FORMAT = /^[A-Za-z0-9_-]{6,48}$/;
const MAX_SAVE_BYTES = 256 * 1024;
const UID_COLLISION_RETRIES = 3;

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function emptyResponse(status) {
  return new Response(null, {
    status,
    headers: { ...CORS_HEADERS },
  });
}

function logRequest(method, path, status, uid) {
  const entry = { method, path, status };
  if (uid) entry.uid = uid;
  console.log(JSON.stringify(entry));
}

function generateUid() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let body = '';
  for (let i = 0; i < bytes.length; i++) {
    body += UID_CHARSET[bytes[i] % UID_CHARSET.length];
  }
  return `YS-${body.slice(0, 4)}-${body.slice(4, 8)}`;
}

function isValidUid(uid) {
  return typeof uid === 'string' && UID_FORMAT.test(uid);
}

function parseSaveUid(pathname) {
  const match = pathname.match(/^\/api\/save\/([^/]+)$/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

async function allocateUid(env) {
  for (let attempt = 0; attempt <= UID_COLLISION_RETRIES; attempt++) {
    const uid = generateUid();
    const existing = await env.SAVE_KV.get('save:' + uid);
    if (!existing) return uid;
  }
  return null;
}

async function readBodyBytes(request) {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader != null && contentLengthHeader !== '') {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_SAVE_BYTES) {
      return { tooLarge: true, bytes: null };
    }
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength > MAX_SAVE_BYTES) {
    return { tooLarge: true, bytes: null };
  }
  return { tooLarge: false, bytes: new Uint8Array(buffer) };
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname;
  let uid = parseSaveUid(path);

  if (method === 'OPTIONS') {
    return { response: emptyResponse(204), uid };
  }

  if (method === 'GET' && path === '/api/health') {
    return {
      response: jsonResponse(
        { ok: true, service: 'yishizhizun-save', ts: Date.now() },
        200,
      ),
      uid: null,
    };
  }

  if (method === 'POST' && path === '/api/uid') {
    const allocated = await allocateUid(env);
    if (!allocated) {
      return {
        response: jsonResponse({ ok: false, error: 'uid_exhausted' }, 500),
        uid: null,
      };
    }
    return {
      response: jsonResponse({ ok: true, uid: allocated }, 200),
      uid: allocated,
    };
  }

  if (method === 'GET' && uid !== null) {
    if (!isValidUid(uid)) {
      return {
        response: jsonResponse({ ok: false, error: 'invalid_uid' }, 400),
        uid,
      };
    }
    const save = await env.SAVE_KV.get('save:' + uid, 'json');
    if (save == null) {
      return {
        response: jsonResponse({ ok: false, error: 'not_found' }, 404),
        uid,
      };
    }
    return {
      response: jsonResponse({ ok: true, save }, 200),
      uid,
    };
  }

  if (method === 'PUT' && uid !== null) {
    if (!isValidUid(uid)) {
      return {
        response: jsonResponse({ ok: false, error: 'invalid_uid' }, 400),
        uid,
      };
    }

    const { tooLarge, bytes } = await readBodyBytes(request);
    if (tooLarge) {
      return {
        response: jsonResponse({ ok: false, error: 'payload_too_large' }, 413),
        uid,
      };
    }

    let body;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return {
        response: jsonResponse({ ok: false, error: 'invalid_json' }, 400),
        uid,
      };
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return {
        response: jsonResponse({ ok: false, error: 'invalid_body' }, 400),
        uid,
      };
    }

    if (body.state === null || typeof body.state !== 'object') {
      return {
        response: jsonResponse({ ok: false, error: 'invalid_state' }, 400),
        uid,
      };
    }

    const parsedRev = Number(body.rev);
    const incomingRev = Number.isFinite(parsedRev) ? parsedRev : 0;
    const existing = await env.SAVE_KV.get('save:' + uid, 'json');
    if (
      existing &&
      typeof existing.rev === 'number' &&
      existing.rev > incomingRev &&
      !body.force
    ) {
      return {
        response: jsonResponse(
          { ok: false, conflict: true, remote: existing },
          409,
        ),
        uid,
      };
    }

    const record = {
      uid,
      rev: Math.max(incomingRev, existing ? existing.rev + 1 : 1),
      ts: Date.now(),
      summary: body.summary || {},
      state: body.state,
    };
    await env.SAVE_KV.put('save:' + uid, JSON.stringify(record));
    return {
      response: jsonResponse(
        { ok: true, uid, rev: record.rev, ts: record.ts },
        200,
      ),
      uid,
    };
  }

  return {
    response: jsonResponse({ ok: false, error: 'not_found' }, 404),
    uid,
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const path = url.pathname;
    try {
      const { response, uid } = await handleRequest(request, env);
      logRequest(method, path, response.status, uid);
      return response;
    } catch (err) {
      const response = jsonResponse({ ok: false, error: 'internal_error' }, 500);
      logRequest(method, path, response.status, parseSaveUid(path));
      return response;
    }
  },
};
