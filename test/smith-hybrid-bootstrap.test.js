import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = new URL('../tools/smith-hybrid/', import.meta.url);
const lock = JSON.parse(readFileSync(new URL('model-lock.json', root)));
function simulate({ os = 'Linux', arch = 'aarch64', runtimeExit = '0', wrongHash = false, modelArg = true }) {
  const dir = mkdtempSync(join(tmpdir(), 'smith-bootstrap-'));
  try {
    const src = join(dir, 'project', 'tools', 'smith-hybrid'), state = join(dir, 'state'), bin = join(dir, 'bin'), log = join(dir, 'trace');
    mkdirSync(src, { recursive: true }); mkdirSync(bin); mkdirSync(state);
    cpSync(new URL('setup.sh', root), join(src, 'setup.sh'));
    cpSync(new URL('common.sh', root), join(src, 'common.sh'));
    writeFileSync(join(dir, 'project', 'package-lock.json'), '{}');
    const stub = (name, script) => writeFileSync(join(bin, name), '#!/bin/bash\nset -eu\n' + script + '\n', { mode: 0o755 });
    stub('node', 'exit 0');
    stub('npm', 'exit 0');
    stub('df', 'echo "a a a 999999999 a a"');
    stub('sysctl', 'echo 16000000000');
    stub('awk', 'if [ "${!#}" = /proc/meminfo ]; then echo 16000000000; else exec /usr/bin/awk "$@"; fi');
    stub('uname', 'if [ "$1" = -s ]; then echo "$MOCK_OS"; else echo "$MOCK_ARCH"; fi');
    stub('curl', 'while [ "$1" != -o ]; do shift; done; printf "%s\\n" "$3" >> "$TRACE"; touch "$2"');
    stub('sha256sum', `case "$1" in
      *ubuntu-arm64*) hash=${lock.runtimeLinuxArm64Sha256};;
      *ubuntu-x64*) hash=${lock.runtimeLinuxX64Sha256};;
      *macos-arm64*) hash=${lock.runtimeMacArm64Sha256};;
      *.gguf*) hash=${lock.sha256};;
      *) hash=fixture;;
    esac
    if [ "$WRONG_HASH" = 1 ] && [[ "$1" = *.tar.gz.partial ]]; then hash=bad; fi
    echo "$hash $1"`);
    stub('tar', `mkdir -p "$4/llama-b13706"
cat > "$4/llama-b13706/llama-server" <<'SH'
#!/bin/bash
echo runtime-version >> "$TRACE"
exit "$RUNTIME_EXIT"
SH
chmod +x "$4/llama-b13706/llama-server"`);
    const result = spawnSync('/bin/bash', [join(src, 'setup.sh'), ...(modelArg ? ['--model'] : [])], { encoding: 'utf8', env: { PATH: bin + ':/usr/bin:/bin', HOME: dir, SMITH_HYBRID_HOME: state, TRACE: log, MOCK_ARCH: arch, MOCK_OS: os, RUNTIME_EXIT: runtimeExit, WRONG_HASH: wrongHash ? '1' : '0' } });
    let trace = [];
    try { trace = readFileSync(log, 'utf8').trim().split('\n'); } catch {}
    return { status: result.status, stderr: result.stderr, trace };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
for (const [os, arch, platform] of [['Linux','aarch64','ubuntu-arm64'], ['Linux','arm64','ubuntu-arm64'], ['Linux','x86_64','ubuntu-x64'], ['Darwin','arm64','macos-arm64']]) {
  test(`bootstrap routes ${os} ${arch}, checks runtime before model`, () => {
    const { status, stderr, trace } = simulate({ os, arch });
    assert.equal(status, 0, stderr);
    assert.match(trace[0], new RegExp(`bin-${platform}\\.tar\\.gz$`));
    assert.equal(trace[1], 'runtime-version');
    assert.match(trace[2], /huggingface\.co/);
  });
}
test('unsupported architecture exits without downloading', () => {
  const r = simulate({ arch: 'riscv64' }); assert.notEqual(r.status, 0); assert.deepEqual(r.trace, []);
});
test('unusable runtime exits before model download', () => {
  const r = simulate({ runtimeExit: '1' }); assert.notEqual(r.status, 0); assert.equal(r.trace[1], 'runtime-version'); assert.ok(!r.trace.some(x => x.includes('huggingface.co')));
});
test('runtime checksum mismatch exits before model download', () => {
  const r = simulate({ wrongHash: true }); assert.notEqual(r.status, 0); assert.match(r.stderr, /checksum mismatch/); assert.equal(r.trace.length, 1);
});
test('dependency-only setup downloads neither model nor runtime', () => {
  const r = simulate({ modelArg: false }); assert.equal(r.status, 0, r.stderr); assert.deepEqual(r.trace, []);
});
