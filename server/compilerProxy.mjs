const WANDBOX_COMPILE_URL = 'https://wandbox.org/api/compile.json';

export const COMPILED_RUNTIMES = {
  c: { compiler: 'gcc-13.2.0-c', compilerOptionRaw: '-O2', defaultFile: 'main.c' },
  cpp: { compiler: 'gcc-13.2.0', compilerOptionRaw: '-O2\n-std=c++20', defaultFile: 'main.cpp' },
  csharp: { compiler: 'mono-6.12.0.199', compilerOptionRaw: '', defaultFile: 'Program.cs' },
  java: { compiler: 'openjdk-jdk-21+35', compilerOptionRaw: '', defaultFile: 'Main.java' },
};

function prepareSourceForWandbox(kind, code) {
  if (kind === 'java') {
    // Wandbox writes single-file Java sources to prog.java; dropping top-level
    // `public` on the class avoids filename-mismatch compile errors while
    // keeping class names intact in stack traces.
    return code.replace(/\bpublic(\s+(?:final\s+|abstract\s+)?class\s+[A-Za-z_][A-Za-z0-9_]*)/, '$1');
  }
  return code;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === 'object') {
      resolve(req.body);
      return;
    }
    const chunks = [];
    let bytes = 0;
    const MAX_BYTES = 512_000;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BYTES) {
        reject(new Error('Source payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export async function compileAndRun({ kind, code, stdin = '' }) {
  const runtime = COMPILED_RUNTIMES[kind];
  if (!runtime) {
    return {
      status: 400,
      body: { ok: false, error: `Unsupported compiled language: ${String(kind)}` },
    };
  }
  if (typeof code !== 'string' || !code.trim()) {
    return {
      status: 400,
      body: { ok: false, error: 'Source code is empty.' },
    };
  }

  const preparedCode = prepareSourceForWandbox(kind, code);
  const stdinText = typeof stdin === 'string' ? stdin : JSON.stringify(stdin ?? '');
  const payload = {
    compiler: runtime.compiler,
    code: preparedCode,
    stdin: stdinText,
  };
  if (runtime.compilerOptionRaw) {
    payload['compiler-option-raw'] = runtime.compilerOptionRaw;
  }

  try {
    const response = await fetch(WANDBOX_COMPILE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errText = await response.text();
      return {
        status: 502,
        body: {
          ok: false,
          error: `Compiler service returned ${response.status}: ${errText.slice(0, 200)}`,
        },
      };
    }

    const result = await response.json();
    const exitCode = Number.parseInt(String(result?.status ?? '0'), 10);
    const normalizedExit = Number.isNaN(exitCode) ? 1 : exitCode;
    const compileError = (result?.compiler_error || result?.compiler_message || '').trimEnd();
    const compileOutput = (result?.compiler_output || '').trimEnd();
    const programOutput = (result?.program_output || '').trimEnd();
    const programError = (result?.program_error || '').trimEnd();

    const isCompileFailure =
      normalizedExit !== 0 && !programOutput && !programError && Boolean(compileError);

    if (isCompileFailure) {
      return {
        status: 200,
        body: {
          ok: false,
          compileError: true,
          exitCode: normalizedExit,
          stdout: compileOutput,
          stderr: compileError || 'Compilation failed.',
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: normalizedExit === 0,
        compileError: false,
        exitCode: normalizedExit,
        stdout: [compileOutput, programOutput].filter(Boolean).join('\n').trimEnd(),
        stderr: [compileError, programError].filter(Boolean).join('\n').trimEnd(),
      },
    };
  } catch (err) {
    return {
      status: 502,
      body: {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to reach compiler service.',
      },
    };
  }
}

export function createCompilerMiddleware() {
  return async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (req.method !== 'POST') {
      if (typeof next === 'function') {
        next();
      } else {
        sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      }
      return;
    }

    try {
      const body = await readJsonBody(req);
      const outcome = await compileAndRun({
        kind: body.kind,
        code: body.code,
        filename: body.filename,
        stdin: body.stdin,
      });
      sendJson(res, outcome.status, outcome.body);
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid JSON body',
      });
    }
  };
}
