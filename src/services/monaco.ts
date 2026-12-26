type MonacoModule = typeof import('monaco-editor')
type MonacoEditorPackage = typeof import('@monaco-editor/react')

type MonacoEditorBundle = {
  Editor: MonacoEditorPackage['default']
  beforeEditorMount: () => void
}

let loadPromise: Promise<MonacoEditorBundle> | undefined
let monacoConfigured = false

const patchCreateWebWorker = (monaco: MonacoModule) => {
  const createWebWorker = monaco.editor.createWebWorker

  type CreateWebWorker = typeof createWebWorker
  type InternalWorkerOptions = Parameters<CreateWebWorker>[0]
  type LegacyWorkerOptions = Omit<InternalWorkerOptions, 'worker'> & {
    createData?: unknown
    label?: string
    moduleId?: string
  }

  monaco.editor.createWebWorker = ((
    options: InternalWorkerOptions | LegacyWorkerOptions,
  ) => {
    if ('worker' in options) return createWebWorker(options)

    const getWorker = self.MonacoEnvironment?.getWorker
    if (!getWorker) {
      throw new Error('MonacoEnvironment.getWorker is not configured')
    }

    const worker = Promise.resolve(
      getWorker('workerMain.js', options.label ?? 'monaco-editor-worker'),
    ).then((instance) => {
      instance.postMessage('ignore')
      instance.postMessage(options.createData)
      return instance
    })

    return createWebWorker({
      worker,
      host: options.host,
      keepIdleModels: options.keepIdleModels,
    })
  }) as CreateWebWorker
}

const NAIVE_OUTBOUND_SCHEMA = {
  type: 'object',
  title: 'outbound-naive',
  allOf: [
    {
      title: 'basic options',
      $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/basic-option',
    },
    {
      type: 'object',
      title: 'naive config',
      required: ['name', 'server', 'port'],
      properties: {
        type: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Proxy type',
        },
        name: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Proxy name',
        },
        server: {
          $ref: '#/definitions/rule-providers/definitions/patterns/server',
          title: 'Proxy server',
        },
        port: {
          $ref: '#/definitions/rule-providers/definitions/patterns/port',
          title: 'Proxy port',
        },
        username: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Username',
        },
        password: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Password',
        },
        protocol: {
          type: 'string',
          enum: ['https', 'quic'],
          default: 'https',
          title: 'Transport protocol',
        },
        sni: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'SNI',
        },
        'ech-opts': {
          $ref: '#/definitions/proxies/definitions/shadowsocks/definitions/ech-options',
        },
        'insecure-concurrency': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/integer',
          title: 'Concurrent tunnels',
        },
        'extra-headers': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Extra headers',
        },
        'idle-timeout': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/integer',
          title: 'Idle timeout (seconds)',
        },
        'tunnel-timeout': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/integer',
          title: 'Tunnel rotation timeout (seconds)',
        },
        ca: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/string',
          title: 'Custom CA certificate (PEM)',
        },
        udp: {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/boolean',
          title: 'Enable UDP',
        },
        'udp-over-tcp': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/boolean',
          title: 'Enable UDP over TCP',
        },
        'udp-over-tcp-version': {
          $ref: '#/definitions/proxies/definitions/shadowsocksr/definitions/compatible/integer',
          title: 'UDP over TCP version',
        },
      },
    },
  ],
}

const NAIVE_INBOUND_SCHEMA = {
  type: 'object',
  title: 'inbound-naive',
  allOf: [
    {
      title: 'inbound base options',
      $ref: '#/definitions/listeners/definitions/hysteria2-realm/definitions/base-option',
    },
    {
      type: 'object',
      title: 'naive config',
      properties: {
        users: {
          type: 'array',
          title: 'Users',
          items: {
            type: 'object',
            properties: {
              username: { type: 'string' },
              password: { type: 'string' },
            },
          },
        },
        certificate: {
          $ref: '#/definitions/tls/properties/certificate',
        },
        'private-key': {
          $ref: '#/definitions/tls/properties/private-key',
        },
        'client-auth-type': {
          $ref: '#/definitions/tls/properties/client-auth-type',
        },
        'client-auth-cert': {
          $ref: '#/definitions/tls/properties/client-auth-cert',
        },
        'ech-key': {
          $ref: '#/definitions/tls/properties/ech-key',
        },
        network: {
          type: 'array',
          items: { type: 'string' },
        },
        'congestion-controller': { type: 'string' },
        cwnd: { type: 'integer' },
        'bbr-profile': { type: 'string' },
      },
    },
  ],
}

const extendMetaSchema = (raw: Record<string, unknown>) => {
  const definitions = raw.definitions as Record<string, Record<string, unknown>>
  const proxies = definitions?.proxies as
    | {
        definitions?: Record<string, unknown>
        items?: { anyOf?: unknown[] }
      }
    | undefined
  const listeners = definitions?.listeners as
    | {
        definitions?: Record<string, unknown>
        items?: { anyOf?: unknown[] }
      }
    | undefined

  return {
    ...raw,
    definitions: {
      ...definitions,
      ...(proxies && !proxies.definitions?.naive
        ? {
            proxies: {
              ...proxies,
              definitions: {
                ...proxies.definitions,
                naive: NAIVE_OUTBOUND_SCHEMA,
              },
              items: {
                ...proxies.items,
                anyOf: [
                  ...(proxies.items?.anyOf ?? []),
                  {
                    allOf: [
                      {
                        type: 'object',
                        title: 'naive',
                        properties: {
                          type: {
                            title: 'naive config',
                            const: 'naive',
                          },
                        },
                      },
                      {
                        $ref: '#/definitions/proxies/definitions/naive',
                      },
                    ],
                  },
                ],
              },
            },
          }
        : {}),
      ...(listeners && !listeners.definitions?.naive
        ? {
            listeners: {
              ...listeners,
              definitions: {
                ...listeners.definitions,
                naive: NAIVE_INBOUND_SCHEMA,
              },
              items: {
                ...listeners.items,
                anyOf: [
                  ...(listeners.items?.anyOf ?? []),
                  {
                    allOf: [
                      {
                        type: 'object',
                        title: 'naive config',
                        properties: {
                          type: {
                            title: 'naive config',
                            const: 'naive',
                          },
                        },
                      },
                      {
                        $ref: '#/definitions/listeners/definitions/naive',
                      },
                    ],
                  },
                ],
              },
            },
          }
        : {}),
    },
  }
}

export const loadMonacoEditor = () => {
  loadPromise ??= Promise.all([
    import('@monaco-editor/react'),
    import('monaco-editor'),
    import('monaco-editor/editor/editor.worker?worker'),
    import('monaco-editor/language/css/css.worker?worker'),
    import('monaco-editor/language/typescript/ts.worker?worker'),
    import('monaco-yaml'),
    import('meta-json-schema/schemas/meta-json-schema.json'),
    import('types-pac/pac.d.ts?raw'),
    import('@/utils/yaml.worker?worker'),
  ]).then(
    ([
      editorModule,
      monaco,
      { default: EditorWorker },
      { default: CssWorker },
      { default: TsWorker },
      { configureMonacoYaml },
      { default: metaSchema },
      { default: pac },
      { default: YamlWorker },
    ]) => {
      const workers = {
        css: CssWorker,
        less: CssWorker,
        scss: CssWorker,
        typescript: TsWorker,
        javascript: TsWorker,
        yaml: YamlWorker,
      }

      self.MonacoEnvironment = {
        getWorker(_, label) {
          return new (workers[label as keyof typeof workers] ?? EditorWorker)()
        },
      }

      editorModule.loader.config({ monaco })

      return {
        Editor: editorModule.default,
        beforeEditorMount: () => {
          if (monacoConfigured) return

          patchCreateWebWorker(monaco)
          monaco.typescript.javascriptDefaults.addExtraLib(pac, 'pac.d.ts')

          configureMonacoYaml(monaco, {
            validate: true,
            enableSchemaRequest: true,
            completion: true,
            schemas: [
              {
                uri: 'http://example.com/meta-json-schema.json',
                fileMatch: ['**/*.yaml', '**/*.yml'],
                schema: extendMetaSchema(
                  metaSchema as unknown as Record<string, unknown>,
                ) as unknown as import('monaco-yaml').JSONSchema,
              },
            ],
          })

          monacoConfigured = true
        },
      }
    },
  )

  return loadPromise
}
