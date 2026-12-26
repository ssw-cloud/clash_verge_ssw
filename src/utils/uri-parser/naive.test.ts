import { describe, expect, it } from 'vitest'

import parseUri from './index'

describe('URI_Naive', () => {
  it('parses naive+https share links with credentials and query options', () => {
    expect(
      parseUri(
        'naive+https://user%40a:p%3Ass@proxy.example.com:8443?sni=sni.example.com&extra-headers=X-Test%3A%201&uot=1&insecure-concurrency=2#Tokyo%20Naive',
      ),
    ).toEqual({
      type: 'naive',
      name: 'Tokyo Naive',
      server: 'proxy.example.com',
      port: 8443,
      protocol: 'https',
      username: 'user@a',
      password: 'p:ss',
      sni: 'sni.example.com',
      'extra-headers': 'X-Test: 1',
      udp: true,
      'udp-over-tcp': true,
      'insecure-concurrency': 2,
    })
  })

  it('parses naive+quic share links with default port and peer alias', () => {
    expect(
      parseUri('naive+quic://alice:secret@example.com?peer=cdn.example.com'),
    ).toEqual({
      type: 'naive',
      name: 'Naive example.com:443',
      server: 'example.com',
      port: 443,
      protocol: 'quic',
      username: 'alice',
      password: 'secret',
      sni: 'cdn.example.com',
    })
  })

  it('parses bare naive scheme with protocol and ECH query parameters', () => {
    expect(
      parseUri('naive://alice:secret@example.com:443?protocol=quic&ech=1'),
    ).toEqual({
      type: 'naive',
      name: 'Naive example.com:443',
      server: 'example.com',
      port: 443,
      protocol: 'quic',
      username: 'alice',
      password: 'secret',
      'ech-opts': { enable: true },
    })
  })

  it('rejects invalid naive URIs without a host', () => {
    expect(() => parseUri('naive+https://')).toThrow('Invalid naive uri')
  })
})
