import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'

const exec = promisify(execFile)
const CLI = fileURLToPath(new URL('../cli.js', import.meta.url))
const TMP = fileURLToPath(new URL('./tmp', import.meta.url))

function run (...args) {
  return exec('node', [CLI, ...args], { cwd: TMP })
}

describe('CLI integration', () => {
  beforeEach(async () => {
    await mkdir(TMP, { recursive: true })
    await writeFile(join(TMP, 'test.txt'), 'hello')
  })

  afterEach(async () => {
    await rm(TMP, { recursive: true, force: true })
  })

  it('--version prints version', async () => {
    const { stdout } = await run('--version')
    assert.ok(stdout.includes('0.0.1'))
  })

  it('--help prints usage', async () => {
    const { stdout } = await run('--help')
    assert.ok(stdout.includes('chmod'))
    assert.ok(stdout.includes('Grant permissions'))
  })

  it('init creates .acl file', async () => {
    const { stdout } = await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    assert.ok(stdout.includes('.acl'))
    const acl = await readFile(join(TMP, 'test.txt.acl'), 'utf-8')
    assert.ok(acl.includes('acl:Authorization'))
    assert.ok(acl.includes('https://alice.pod/card#me'))
  })

  it('+r public grants read access', async () => {
    // First init
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    // Then grant
    const { stdout } = await run('+r', 'public', './test.txt')
    assert.ok(stdout.includes('agentClass:public'))
    assert.ok(stdout.includes('r---'))
  })

  it('-r public revokes read access', async () => {
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    await run('+r', 'public', './test.txt')
    const { stdout } = await run('-r', 'public', './test.txt')
    assert.ok(!stdout.includes('agentClass:public'))
  })

  it('ls shows current ACL', async () => {
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    const { stdout } = await run('ls', './test.txt')
    assert.ok(stdout.includes('# file:'))
    assert.ok(stdout.includes('# acl:'))
    assert.ok(stdout.includes('agent:https://alice.pod/card#me'))
    assert.ok(stdout.includes('rw-c'))
  })

  it('+rw grants multiple modes', async () => {
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    await run('+rw', 'public', './test.txt')
    const { stdout } = await run('ls', './test.txt')
    assert.ok(stdout.includes('rw--'))
  })

  it('init --force overwrites existing', async () => {
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    await run('init', '--owner', 'https://bob.pod/card#me', '--force', './test.txt')
    const { stdout } = await run('ls', './test.txt')
    assert.ok(stdout.includes('bob.pod'))
    assert.ok(!stdout.includes('alice.pod'))
  })

  it('init without --force fails on existing', async () => {
    await run('init', '--owner', 'https://alice.pod/card#me', './test.txt')
    try {
      await run('init', '--owner', 'https://bob.pod/card#me', './test.txt')
      assert.fail('Should have thrown')
    } catch (err) {
      assert.ok(err.stderr.includes('already exists'))
    }
  })

  it('+r auto-creates .acl if missing', async () => {
    const { stdout } = await run('+r', 'public', './test.txt')
    assert.ok(stdout.includes('agentClass:public'))
    assert.ok(stdout.includes('r---'))
  })
})
