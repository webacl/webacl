import { ACL, FOAF, MODE_LETTERS } from './permissions.js'

function formatAgent (agent) {
  if (agent.type === 'agentClass') {
    if (agent.value === FOAF + 'Agent') return 'agentClass:public'
    if (agent.value === ACL + 'AuthenticatedAgent') return 'agentClass:authenticated'
    return 'agentClass:' + agent.value
  }
  if (agent.type === 'agentGroup') return 'agentGroup:' + agent.value
  return 'agent:' + agent.value
}

function formatModes (modes) {
  return MODE_LETTERS.map(({ uri, letter }) =>
    modes.includes(uri) ? letter : '-'
  ).join('')
}

export function formatAcl (doc, resourcePath, aclPath) {
  const lines = []
  lines.push(`# file: ${resourcePath}`)
  lines.push(`# acl: ${aclPath}`)

  const auths = doc.getAuthorizations()
  if (auths.length === 0) {
    lines.push('(no authorizations)')
    return lines.join('\n')
  }

  for (const auth of auths) {
    for (const agent of auth.agents) {
      const agentStr = formatAgent(agent)
      const modeStr = formatModes(auth.modes)
      const defaultStr = auth.defaults.length > 0 ? ' [default]' : ''
      const padded = agentStr.padEnd(43)
      lines.push(`${padded} ${modeStr}${defaultStr}`)
    }
  }

  return lines.join('\n')
}
