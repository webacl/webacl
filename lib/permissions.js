export const ACL = 'http://www.w3.org/ns/auth/acl#'
export const FOAF = 'http://xmlns.com/foaf/0.1/'
export const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'

export const MODES = {
  r: ACL + 'Read',
  w: ACL + 'Write',
  a: ACL + 'Append',
  c: ACL + 'Control'
}

export const MODE_LETTERS = [
  { uri: ACL + 'Read', letter: 'r' },
  { uri: ACL + 'Write', letter: 'w' },
  { uri: ACL + 'Append', letter: 'a' },
  { uri: ACL + 'Control', letter: 'c' }
]

const AGENT_SHORTHANDS = {
  public: { type: 'agentClass', value: FOAF + 'Agent' },
  authenticated: { type: 'agentClass', value: ACL + 'AuthenticatedAgent' }
}

import { UsageError } from './errors.js'

export function resolveMode (letters) {
  return [...letters].map(ch => {
    if (!MODES[ch]) throw new UsageError(`Unknown permission mode: '${ch}'`)
    return MODES[ch]
  })
}

export function resolveAgent (shorthand) {
  if (AGENT_SHORTHANDS[shorthand]) {
    return { ...AGENT_SHORTHANDS[shorthand] }
  }
  if (shorthand.startsWith('group:')) {
    const uri = shorthand.slice(6)
    if (!uri.startsWith('http://') && !uri.startsWith('https://')) {
      throw new UsageError(`Group agent must be a URI: '${shorthand}'`)
    }
    return { type: 'agentGroup', value: uri }
  }
  if (shorthand.startsWith('http://') || shorthand.startsWith('https://')) {
    return { type: 'agent', value: shorthand }
  }
  throw new UsageError(
    `Unknown agent: '${shorthand}'. Use 'public', 'authenticated', a WebID URI, or 'group:<uri>'`
  )
}

export function agentLabel (agent) {
  if (agent.type === 'agentClass') {
    if (agent.value === FOAF + 'Agent') return 'public'
    if (agent.value === ACL + 'AuthenticatedAgent') return 'authenticated'
  }
  if (agent.type === 'agent') {
    try {
      const url = new URL(agent.value)
      const host = url.hostname.split('.')[0]
      if (host && host !== 'www') return host
    } catch { /* fall through */ }
  }
  if (agent.type === 'agentGroup') {
    try {
      const url = new URL(agent.value)
      return url.hash ? url.hash.slice(1) : 'group'
    } catch { /* fall through */ }
  }
  return null
}
