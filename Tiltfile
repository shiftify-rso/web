# -*- mode: Python -*-
# Shiftify web in the local kind cluster. Loaded by infra's Tiltfile:
#   cd ../infra && make up PROFILE=core SERVICES=web     → http://localhost/
# Needs the core profile (Keycloak + gateway). For fast UI work use `npm run dev` instead (README).
# Paths below are relative to this file's folder.

docker_build(
    'shiftify/web',
    '.',
    ignore=['node_modules', 'build', '.svelte-kit', 'chart', '*.md'],
)

k8s_yaml(helm('chart', name='web', namespace='shiftify-dev', values=['chart/values-dev.yaml']))

k8s_resource(
    'web',
    labels=['web'],
    resource_deps=['gateway-ready', 'realm-shiftify-dev'],
    objects=['web-config:configmap', 'web:httproute'],
    links=[link('http://localhost/', 'Shiftify')],
)
