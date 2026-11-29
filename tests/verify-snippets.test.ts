import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const SCRIPT_PATH = join(process.cwd(), 'scripts', 'verify-snippets.py')
const CI_WORKFLOW_PATH = join(process.cwd(), '.github', 'workflows', 'ci.yml')

function runVerifier(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync('python', [SCRIPT_PATH, ...args], {
    cwd: process.cwd(),
    encoding: 'utf-8',
  })
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

describe('scripts/verify-snippets.py & CI integration', () => {
  it('passes against all Python blocks in content/formulas', () => {
    const out = execFileSync('python', [SCRIPT_PATH], {
      cwd: process.cwd(),
      encoding: 'utf-8',
    })

    expect(out).toContain('verify-snippets: OK')
    expect(out).toContain('3 Python snippet(s) verified across 3 file(s)')
  })

  it('defaults subprocess timeout to 10 seconds and sets CI step installing numpy', () => {
    const scriptSource = readFileSync(SCRIPT_PATH, 'utf-8')
    expect(scriptSource).toContain('DEFAULT_TIMEOUT_SECONDS = 10.0')

    const ciYaml = readFileSync(CI_WORKFLOW_PATH, 'utf-8')
    expect(ciYaml).toContain('pip install numpy')
    expect(ciYaml).toContain('python scripts/verify-snippets.py')
  })

  it('fails with exact file and MDX line number when an assert fails or code raises', () => {
    const dir = mkdtempSync(join(tmpdir(), 'verify-snippets-fail-'))
    try {
      const assertFile = join(dir, 'bad-assert.mdx')
      // Line numbers:
      // 1: ---
      // 2: id: "bad-assert"
      // 3: ---
      // 4:
      // 5: ```python
      // 6: x = 2 + 2
      // 7: assert x == 5, "math broke"
      // 8: ```
      writeFileSync(
        assertFile,
        [
          '---',
          'id: "bad-assert"',
          '---',
          '',
          '```python',
          'x = 2 + 2',
          'assert x == 5, "math broke"',
          '```',
          '',
        ].join('\n'),
        'utf-8'
      )

      const raiseFile = join(dir, 'bad-raise.mdx')
      // Line numbers:
      // 1: # Heading
      // 2: ```python
      // 3:
      // 4: value = int("not-a-number")
      // 5: ```
      writeFileSync(
        raiseFile,
        ['# Heading', '```python', '', 'value = int("not-a-number")', '```', ''].join('\n'),
        'utf-8'
      )

      const res = runVerifier(['--content-dir', dir])
      expect(res.status).toBe(1)
      expect(res.stderr).toContain('bad-assert.mdx:7')
      expect(res.stderr).toContain('AssertionError')
      expect(res.stderr).toContain('bad-raise.mdx:4')
      expect(res.stderr).toContain('ValueError')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('enforces subprocess timeout and reports timed-out file and line', () => {
    const dir = mkdtempSync(join(tmpdir(), 'verify-snippets-timeout-'))
    try {
      const slowFile = join(dir, 'infinite-loop.mdx')
      writeFileSync(
        slowFile,
        ['# Slow block', '', '```python', 'while True:', '    pass', '```', ''].join('\n'),
        'utf-8'
      )

      const res = runVerifier(['--content-dir', dir, '--timeout', '0.4'])
      expect(res.status).toBe(1)
      expect(res.stderr).toContain('infinite-loop.mdx:3')
      expect(res.stderr.toLowerCase()).toContain('timed out')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
