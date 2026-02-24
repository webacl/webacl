import { agentLabel } from './permissions.js'

function agentEquals (a, b) {
  return a.type === b.type && a.value === b.value
}

export class AclDoc {
  #auths
  #prefixes
  #counter

  constructor (authorizations = [], prefixes = new Map()) {
    this.#auths = new Map()
    this.#prefixes = new Map(prefixes)
    this.#counter = 0
    for (const auth of authorizations) {
      this.#auths.set(auth.id, auth)
      const n = parseInt((auth.id.match(/\d+$/) || [])[0])
      if (n >= this.#counter) this.#counter = n
    }
  }

  getAuthorizations () {
    return [...this.#auths.values()]
  }

  getAuthorizationsFor (agent) {
    return this.getAuthorizations().filter(auth =>
      auth.agents.some(a => agentEquals(a, agent))
    )
  }

  hasPermission (agent, modeUri) {
    return this.getAuthorizationsFor(agent).some(auth =>
      auth.modes.includes(modeUri)
    )
  }

  get prefixes () {
    return new Map(this.#prefixes)
  }

  get isEmpty () {
    return this.#auths.size === 0
  }

  addAuthorization (auth) {
    this.#auths.set(auth.id, auth)
  }

  removeAuthorization (id) {
    this.#auths.delete(id)
  }

  grant (agent, modes, resource, { isDefault = false } = {}) {
    // Find existing auth for this agent + resource
    for (const auth of this.#auths.values()) {
      const hasAgent = auth.agents.some(a => agentEquals(a, agent))
      const hasResource = auth.accessTo.includes(resource)
      if (hasAgent && hasResource) {
        for (const m of modes) {
          if (!auth.modes.includes(m)) auth.modes.push(m)
        }
        if (isDefault && !auth.defaults.includes(resource)) {
          auth.defaults.push(resource)
        }
        return auth
      }
    }

    // Create new authorization
    const label = agentLabel(agent) || ('auth' + (++this.#counter))
    const id = '#' + label
    const auth = {
      id,
      agents: [agent],
      modes: [...modes],
      accessTo: [resource],
      defaults: isDefault ? [resource] : [],
      origins: []
    }
    this.#auths.set(id, auth)
    return auth
  }

  revoke (agent, modes, resource) {
    const toRemove = []
    for (const auth of this.#auths.values()) {
      const hasAgent = auth.agents.some(a => agentEquals(a, agent))
      const hasResource = auth.accessTo.includes(resource)
      if (hasAgent && hasResource) {
        auth.modes = auth.modes.filter(m => !modes.includes(m))
        if (auth.modes.length === 0) {
          toRemove.push(auth.id)
        }
      }
    }
    for (const id of toRemove) {
      this.#auths.delete(id)
    }
  }
}
