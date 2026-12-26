import {
  decodeAndTrim,
  parseBoolOrPresence,
  parseInteger,
  parseIpVersion,
  parsePortOrDefault,
  parseQueryStringNormalized,
  parseUrlLike,
  safeDecodeURIComponent,
  splitOnce,
  stripUriScheme,
} from './helpers'

const NAIVE_SCHEMES = ['naive', 'naive+https', 'naive+quic'] as const

export function URI_Naive(line: string): IProxyNaiveConfig {
  const lowered = line.trim().toLowerCase()
  const afterScheme = stripUriScheme(line, NAIVE_SCHEMES, 'Invalid naive uri')
  if (!afterScheme) {
    throw new Error('Invalid naive uri')
  }
  const {
    auth: authRaw,
    host: server,
    port,
    query: addons,
    fragment: nameRaw,
  } = parseUrlLike(afterScheme, {
    errorMessage: 'Invalid naive uri',
  })
  if (!server) {
    throw new Error('Invalid naive uri')
  }

  const portNum = parsePortOrDefault(port, 443)
  const decodedName = decodeAndTrim(nameRaw)
  const name = decodedName ?? `Naive ${server}:${portNum}`
  const proxy: IProxyNaiveConfig = {
    type: 'naive',
    name,
    server,
    port: portNum,
  }

  if (lowered.startsWith('naive+quic://')) {
    proxy.protocol = 'quic'
  } else if (lowered.startsWith('naive+https://')) {
    proxy.protocol = 'https'
  }

  if (authRaw) {
    const [rawUser, rawPass] = splitOnce(authRaw, ':')
    const username = safeDecodeURIComponent(rawUser) ?? rawUser
    if (username) {
      proxy.username = username
    }
    if (rawPass !== undefined) {
      proxy.password = safeDecodeURIComponent(rawPass) ?? rawPass
    }
  }

  const params = parseQueryStringNormalized(addons)

  if (!proxy.protocol && params.protocol) {
    const protocol = params.protocol.toLowerCase()
    if (protocol === 'https' || protocol === 'quic') {
      proxy.protocol = protocol
    }
  }

  const sni = params.sni ?? params.peer
  if (sni) {
    proxy.sni = sni
  }

  const insecureConcurrency = parseInteger(params['insecure-concurrency'])
  if (insecureConcurrency !== undefined) {
    proxy['insecure-concurrency'] = insecureConcurrency
  }

  if (params['extra-headers']) {
    proxy['extra-headers'] = params['extra-headers']
  }

  const idleTimeout = parseInteger(params['idle-timeout'])
  if (idleTimeout !== undefined) {
    proxy['idle-timeout'] = idleTimeout
  }

  const tunnelTimeout = parseInteger(params['tunnel-timeout'])
  if (tunnelTimeout !== undefined) {
    proxy['tunnel-timeout'] = tunnelTimeout
  }

  if (params.ca) {
    proxy.ca = params.ca
  }

  if (Object.prototype.hasOwnProperty.call(params, 'udp')) {
    proxy.udp = parseBoolOrPresence(params.udp)
  }

  if (Object.prototype.hasOwnProperty.call(params, 'udp-over-tcp')) {
    proxy['udp-over-tcp'] = parseBoolOrPresence(params['udp-over-tcp'])
  } else if (Object.prototype.hasOwnProperty.call(params, 'uot')) {
    const uot = parseBoolOrPresence(params.uot)
    proxy['udp-over-tcp'] = uot
    if (uot && proxy.udp === undefined) {
      proxy.udp = true
    }
  }

  const uotVersion =
    parseInteger(params['udp-over-tcp-version']) ??
    parseInteger(params['uot-version'])
  if (uotVersion !== undefined) {
    proxy['udp-over-tcp-version'] = uotVersion
  }

  if (Object.prototype.hasOwnProperty.call(params, 'ech')) {
    const echValue = params.ech?.trim()
    if (!echValue || /^(?:true|1)$/i.test(echValue)) {
      proxy['ech-opts'] = { enable: true }
    } else if (/^(?:false|0)$/i.test(echValue)) {
      proxy['ech-opts'] = { enable: false }
    } else {
      proxy['ech-opts'] = { enable: true, config: echValue }
    }
  }

  if (params['ip-version']) {
    proxy['ip-version'] = parseIpVersion(params['ip-version'])
  }

  return proxy
}
