import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseAcl } from '../lib/turtle-parser.js'
import { ACL, FOAF } from '../lib/permissions.js'

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8')

describe('parseAcl', () => {
  it('parses empty string', () => {
    const doc = parseAcl('')
    assert.equal(doc.getAuthorizations().length, 0)
  })

  it('parses owner-only ACL', async () => {
    const doc = parseAcl(await fixture('owner-only.acl'))
    const auths = doc.getAuthorizations()
    assert.equal(auths.length, 1)

    const owner = auths[0]
    assert.equal(owner.agents.length, 1)
    assert.equal(owner.agents[0].type, 'agent')
    assert.equal(owner.agents[0].value, 'https://alice.pod/profile/card#me')
    assert.deepEqual(owner.accessTo, ['./notes.ttl'])
    assert.ok(owner.modes.includes(ACL + 'Read'))
    assert.ok(owner.modes.includes(ACL + 'Write'))
    assert.ok(owner.modes.includes(ACL + 'Control'))
  })

  it('parses public-read ACL', async () => {
    const doc = parseAcl(await fixture('public-read.acl'))
    const auths = doc.getAuthorizations()
    assert.equal(auths.length, 2)

    const pub = auths.find(a => a.agents[0].type === 'agentClass')
    assert.equal(pub.agents[0].value, FOAF + 'Agent')
    assert.deepEqual(pub.modes, [ACL + 'Read'])
  })

  it('parses container-default ACL', async () => {
    const doc = parseAcl(await fixture('container-default.acl'))
    const auths = doc.getAuthorizations()

    const owner = auths.find(a => a.agents[0].type === 'agent')
    assert.deepEqual(owner.accessTo, ['./'])
    assert.deepEqual(owner.defaults, ['./'])
  })

  it('parses group-access ACL', async () => {
    const doc = parseAcl(await fixture('group-access.acl'))
    const auths = doc.getAuthorizations()
    assert.equal(auths.length, 2)

    const group = auths.find(a => a.agents[0].type === 'agentGroup')
    assert.equal(group.agents[0].value, 'https://alice.pod/groups#Team')
    assert.ok(group.modes.includes(ACL + 'Read'))
    assert.ok(group.modes.includes(ACL + 'Write'))
  })

  it('extracts prefixes', async () => {
    const doc = parseAcl(await fixture('public-read.acl'))
    const prefixes = doc.prefixes
    assert.equal(prefixes.get('acl'), ACL)
    assert.equal(prefixes.get('foaf'), FOAF)
  })
})
