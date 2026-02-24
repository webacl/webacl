import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseAcl } from '../lib/turtle-parser.js'
import { serializeAcl } from '../lib/turtle-serializer.js'
import { ACL } from '../lib/permissions.js'

const fixture = (name) => readFile(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8')

describe('serializeAcl', () => {
  it('round-trips owner-only ACL', async () => {
    const original = parseAcl(await fixture('owner-only.acl'))
    const turtle = serializeAcl(original)
    const reparsed = parseAcl(turtle)

    const origAuths = original.getAuthorizations()
    const newAuths = reparsed.getAuthorizations()
    assert.equal(origAuths.length, newAuths.length)
    assert.equal(origAuths[0].agents[0].value, newAuths[0].agents[0].value)
    assert.deepEqual(origAuths[0].modes.sort(), newAuths[0].modes.sort())
  })

  it('round-trips public-read ACL', async () => {
    const original = parseAcl(await fixture('public-read.acl'))
    const turtle = serializeAcl(original)
    const reparsed = parseAcl(turtle)
    assert.equal(reparsed.getAuthorizations().length, 2)
  })

  it('round-trips container-default ACL', async () => {
    const original = parseAcl(await fixture('container-default.acl'))
    const turtle = serializeAcl(original)
    const reparsed = parseAcl(turtle)

    const owner = reparsed.getAuthorizations().find(a => a.agents[0].type === 'agent')
    assert.deepEqual(owner.defaults, ['./'])
    assert.deepEqual(owner.accessTo, ['./'])
  })

  it('includes @prefix declarations', async () => {
    const doc = parseAcl(await fixture('public-read.acl'))
    const turtle = serializeAcl(doc)
    assert.ok(turtle.includes('@prefix acl:'))
    assert.ok(turtle.includes('@prefix foaf:'))
  })

  it('uses prefixed names for known URIs', async () => {
    const doc = parseAcl(await fixture('public-read.acl'))
    const turtle = serializeAcl(doc)
    assert.ok(turtle.includes('acl:Read'))
    assert.ok(turtle.includes('foaf:Agent'))
  })
})
