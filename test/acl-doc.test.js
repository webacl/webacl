import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { AclDoc } from '../lib/acl-doc.js'
import { ACL, FOAF } from '../lib/permissions.js'

const alice = { type: 'agent', value: 'https://alice.pod/card#me' }
const publicAgent = { type: 'agentClass', value: FOAF + 'Agent' }

describe('AclDoc', () => {
  it('starts empty', () => {
    const doc = new AclDoc()
    assert.equal(doc.getAuthorizations().length, 0)
    assert.ok(doc.isEmpty)
  })

  it('grants new authorization', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    assert.equal(doc.getAuthorizations().length, 1)
    assert.ok(doc.hasPermission(alice, ACL + 'Read'))
  })

  it('merges modes into existing auth for same agent+resource', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    doc.grant(alice, [ACL + 'Write'], './file')
    assert.equal(doc.getAuthorizations().length, 1)
    assert.ok(doc.hasPermission(alice, ACL + 'Read'))
    assert.ok(doc.hasPermission(alice, ACL + 'Write'))
  })

  it('creates separate auths for different agents', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    doc.grant(publicAgent, [ACL + 'Read'], './file')
    assert.equal(doc.getAuthorizations().length, 2)
  })

  it('revokes specific modes', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read', ACL + 'Write'], './file')
    doc.revoke(alice, [ACL + 'Write'], './file')
    assert.ok(doc.hasPermission(alice, ACL + 'Read'))
    assert.ok(!doc.hasPermission(alice, ACL + 'Write'))
    assert.equal(doc.getAuthorizations().length, 1)
  })

  it('removes auth entirely when all modes revoked', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    doc.revoke(alice, [ACL + 'Read'], './file')
    assert.equal(doc.getAuthorizations().length, 0)
    assert.ok(doc.isEmpty)
  })

  it('revoke is a no-op when no match', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    doc.revoke(publicAgent, [ACL + 'Read'], './file')
    assert.equal(doc.getAuthorizations().length, 1)
  })

  it('grant with isDefault sets defaults', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './', { isDefault: true })
    const auth = doc.getAuthorizations()[0]
    assert.deepEqual(auth.defaults, ['./'])
  })

  it('getAuthorizationsFor filters by agent', () => {
    const doc = new AclDoc()
    doc.grant(alice, [ACL + 'Read'], './file')
    doc.grant(publicAgent, [ACL + 'Read'], './file')
    const found = doc.getAuthorizationsFor(alice)
    assert.equal(found.length, 1)
    assert.equal(found[0].agents[0].value, alice.value)
  })
})
