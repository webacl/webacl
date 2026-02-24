import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { resolveMode, resolveAgent, agentLabel, ACL, FOAF } from '../lib/permissions.js'

describe('resolveMode', () => {
  it('maps r to acl:Read', () => {
    assert.deepEqual(resolveMode('r'), [ACL + 'Read'])
  })

  it('maps multiple letters', () => {
    assert.deepEqual(resolveMode('rwac'), [
      ACL + 'Read', ACL + 'Write', ACL + 'Append', ACL + 'Control'
    ])
  })

  it('throws on unknown letter', () => {
    assert.throws(() => resolveMode('x'), /Unknown permission mode/)
  })
})

describe('resolveAgent', () => {
  it('resolves public', () => {
    assert.deepEqual(resolveAgent('public'), {
      type: 'agentClass', value: FOAF + 'Agent'
    })
  })

  it('resolves authenticated', () => {
    assert.deepEqual(resolveAgent('authenticated'), {
      type: 'agentClass', value: ACL + 'AuthenticatedAgent'
    })
  })

  it('resolves WebID URI', () => {
    assert.deepEqual(resolveAgent('https://alice.pod/card#me'), {
      type: 'agent', value: 'https://alice.pod/card#me'
    })
  })

  it('resolves group: prefix', () => {
    assert.deepEqual(resolveAgent('group:https://alice.pod/groups#Team'), {
      type: 'agentGroup', value: 'https://alice.pod/groups#Team'
    })
  })

  it('throws on unknown agent', () => {
    assert.throws(() => resolveAgent('nobody'), /Unknown agent/)
  })

  it('throws on group without URI', () => {
    assert.throws(() => resolveAgent('group:localname'), /Group agent must be a URI/)
  })
})

describe('agentLabel', () => {
  it('labels public', () => {
    assert.equal(agentLabel({ type: 'agentClass', value: FOAF + 'Agent' }), 'public')
  })

  it('extracts hostname for WebID', () => {
    const label = agentLabel({ type: 'agent', value: 'https://alice.pod/profile/card#me' })
    assert.equal(label, 'alice')
  })

  it('extracts hash for group', () => {
    const label = agentLabel({ type: 'agentGroup', value: 'https://alice.pod/groups#Team' })
    assert.equal(label, 'Team')
  })
})
