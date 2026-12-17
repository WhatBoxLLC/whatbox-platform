// WhatBox platform on Azure. One resource group per environment (dev, prod), both in
// WhatBox's own Azure account. Nothing here is tied to a subscription, so it moves unchanged.
//
// Deploy in two passes (the GitHub workflow does this):
//   1. deployApps=false  -> registry, Key Vault, Postgres, Storage, Communication Services, Azure AI accounts
//   2. build images into the registry, then deployApps=true -> Container Apps and jobs
// Between the passes the workflow creates any missing per-site encryption keys directly in Key Vault
// (infra/scripts/bootstrap-secrets.sh). They are never passed through this template.

targetScope = 'resourceGroup'

@allowed(['dev', 'prod'])
param env string = 'dev'
param location string = resourceGroup().location
@description('Short prefix for resource names, lowercase letters and digits.')
param prefix string = 'whatbox'

@description('Set false for the first pass, before images exist in the registry.')
param deployApps bool = true
param imageTag string = 'latest'

@description('Object id of the GitHub deploy identity. It may create missing site encryption keys in Key Vault (never read out to GitHub logs).')
param deployerObjectId string = ''

param postgresAdminLogin string = 'whatboxadmin'
@secure()
param postgresAdminPassword string

@description('Per-site PayPal REST credentials JSON. Optional; {} means PayPal is off.')
@secure()
param paypalJson string = '{}'
@description('ID check vendor credentials JSON (WhatBox\'s Didit and/or Stripe Identity accounts). Optional; {} means ID checks are unavailable.')
@secure()
param idVerifyJson string = '{}'
@description('Meta Conversions API access tokens per site JSON, e.g. {"site_afterh":"EAA..."} or {"*":"EAA..."}. Optional; {} means sign-ups are not sent from the server.')
@secure()
param metaCapiJson string = '{}'
@secure()
param redditCapiJson string = '{}'
@description('Per-site Apple / Google sign-in client IDs JSON. Optional.')
@secure()
param oauthClientsJson string = '{}'
@description('Expo push access token. Optional.')
@secure()
param expoAccessToken string = ''
@description('Extra browser origins allowed to call the API (comma-separated). Site domains are allowed automatically.')
param extraCorsOrigins string = ''
@description('SMS sender numbers JSON, e.g. {"*":"+18005550100"}, once a number is bought in Communication Services.')
param acsSmsFromJson string = ''

@description('Site sending domains already linked to Communication Services (resource ids), as the deploy workflow reads them back from Azure. infra/scripts/email-domain.sh link adds them; passing them in keeps a redeploy from unlinking them.')
param linkedEmailDomainIds array = []
@description('Email senders JSON the API runs with, read back from Azure the same way, e.g. {"afterh.com":"DoNotReply@mail.afterh.com"}. Empty: Azure\'s shared sender only.')
param emailFromJson string = ''

@description('Custom domains already bound to the public site app, as the deploy workflow reads them back from Azure. Passed in so a redeploy keeps every domain and certificate that infra/scripts/add-domain.sh bound.')
param webCustomDomains array = []
@description('Custom domains already bound to the member app (app.<domain>). Same as webCustomDomains.')
param appCustomDomains array = []

@description('The WhatBox admin address (e.g. admin.whatboxdating.com) once its certificate is bound to the member app; the deploy workflow reads it back from Azure. Empty: the admin stays at app.<site domain>/admin.')
param adminHost string = ''
@description('Keep /admin working on member site domains (app.afterh.com/admin) even when adminHost is set.')
param keepSiteAdmin bool = false

@description('Optional: resource id of an existing Container Apps environment to run the apps in, instead of creating this environment\'s own. Used while the subscription allows only one environment (prod shares dev\'s). Leave empty to create <prefix>-<env>-env.')
param sharedEnvironmentId string = ''

@description('Email of the person to add as Platform Admin: by the demo seed job (dev) or the bootstrap job (prod).')
param seedAdminEmail string = ''

@description('Region for the WhatBox AI photo check accounts (Content Safety, Vision).')
param aiLocation string = 'eastus'

@description('Azure AI Translator tier for "See translation". F0 is free (2 million characters a month, one per subscription, so dev takes it); S1 is pay as you go, about $10 per million characters.')
param translatorSku string = env == 'prod' ? 'S1' : 'F0'

var prod = env == 'prod'
var suffix = uniqueString(resourceGroup().id)
var name = '${prefix}-${env}'
var tags = { app: 'whatbox', env: env }

// ---------- Identity used by every container app to read secrets and pull images ----------

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${name}-id'
  location: location
  tags: tags
}

// ---------- Logs ----------

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${name}-logs'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: prod ? 90 : 30
  }
}

// ---------- Container registry ----------

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: take('${prefix}${env}${suffix}', 50)
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

var acrPullRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
resource acrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: acr
  name: guid(acr.id, identity.id, acrPullRole)
  properties: { roleDefinitionId: acrPullRole, principalId: identity.properties.principalId, principalType: 'ServicePrincipal' }
}

// ---------- Key Vault (RBAC). Encryption keys and connection strings live here only. ----------

resource kv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: take('${prefix}-${env}-${suffix}', 24)
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: prod ? true : null
  }
}

var kvSecretsUserRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')
resource kvRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: kv
  name: guid(kv.id, identity.id, kvSecretsUserRole)
  properties: { roleDefinitionId: kvSecretsUserRole, principalId: identity.properties.principalId, principalType: 'ServicePrincipal' }
}

var kvSecretsOfficerRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7')
resource kvDeployer 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(deployerObjectId)) {
  scope: kv
  name: guid(kv.id, deployerObjectId, kvSecretsOfficerRole)
  properties: { roleDefinitionId: kvSecretsOfficerRole, principalId: deployerObjectId, principalType: 'ServicePrincipal' }
}

// ---------- PostgreSQL: one server, a control database plus one database per site ----------

resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2023-12-01-preview' = {
  name: '${name}-pg-${suffix}'
  location: location
  tags: tags
  sku: prod ? { name: 'Standard_D2ds_v5', tier: 'GeneralPurpose' } : { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    administratorLogin: postgresAdminLogin
    administratorLoginPassword: postgresAdminPassword
    storage: { storageSizeGB: prod ? 64 : 32, autoGrow: 'Enabled' }
    backup: { backupRetentionDays: prod ? 35 : 7, geoRedundantBackup: prod ? 'Enabled' : 'Disabled' }
    highAvailability: { mode: 'Disabled' }
    // Data is encrypted at rest by Azure; member contact details are also encrypted per site by the API.
    network: { publicNetworkAccess: 'Enabled' }
  }
}

// Container Apps reach Postgres over Azure's network. (For prod, move both into a VNet; see infra/README.md.)
resource pgAllowAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2023-12-01-preview' = {
  parent: pg
  name: 'AllowAzureServices'
  properties: { startIpAddress: '0.0.0.0', endIpAddress: '0.0.0.0' }
}

resource pgTls 'Microsoft.DBforPostgreSQL/flexibleServers/configurations@2023-12-01-preview' = {
  parent: pg
  name: 'require_secure_transport'
  properties: { value: 'on', source: 'user-override' }
}

resource pgUrlSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'pg-server-url'
  properties: { value: 'postgres://${postgresAdminLogin}:${uriComponent(postgresAdminPassword)}@${pg.properties.fullyQualifiedDomainName}:5432' }
}

// ---------- Photos: Blob storage, one private container per site (created by the API) ----------

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: take('${prefix}${env}${suffix}', 24)
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: prod ? 'Standard_ZRS' : 'Standard_LRS' }
  properties: {
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    encryption: { keySource: 'Microsoft.Storage', services: { blob: { enabled: true } } }
  }
}

resource blobService 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: storage
  name: 'default'
  properties: {
    deleteRetentionPolicy: { enabled: true, days: 7 }
    // Browsers load photos straight from Blob with short-lived signed URLs.
    cors: { corsRules: [ { allowedOrigins: ['*'], allowedMethods: ['GET', 'HEAD'], allowedHeaders: ['*'], exposedHeaders: [], maxAgeInSeconds: 3600 } ] }
  }
}

// Private drop box for legacy data imports (database backups, old photo archives). Never public;
// the importer reads from it, and files can be deleted once a site has been imported.
resource importsContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobService
  name: 'imports'
  properties: { publicAccess: 'None' }
}

resource storageKeySecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'storage-key'
  properties: { value: storage.listKeys().keys[0].value }
}

// ---------- Email and SMS: Azure Communication Services ----------

resource emailService 'Microsoft.Communication/emailServices@2023-04-01' = {
  name: '${name}-email'
  location: 'global'
  tags: tags
  properties: { dataLocation: 'United States' }
}

// Azure-managed sender domain to start. Add each site's own domain later so codes come from it.
resource emailDomain 'Microsoft.Communication/emailServices/domains@2023-04-01' = {
  parent: emailService
  name: 'AzureManagedDomain'
  location: 'global'
  properties: { domainManagement: 'AzureManaged', userEngagementTracking: 'Disabled' }
}

resource acs 'Microsoft.Communication/communicationServices@2023-04-01' = {
  name: '${name}-acs-${suffix}'
  location: 'global'
  tags: tags
  properties: { dataLocation: 'United States', linkedDomains: concat([emailDomain.id], filter(linkedEmailDomainIds, d => toLower(d) != toLower(emailDomain.id))) }
}

resource acsSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'acs-connection-string'
  properties: { value: acs.listKeys().primaryConnectionString }
}

// Shared secret in the URL Event Grid posts email delivery reports (bounces) to. Derived from the
// Communication Services key, so it is stable across deploys and not guessable.
resource mailEventsSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'mail-events-key'
  properties: { value: replace(guid(acs.id, acs.listKeys().primaryKey, 'mail-events'), '-', '') }
}

resource paypalSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'paypal-json'
  properties: { value: paypalJson }
}

resource idVerifySecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'id-verify-json'
  properties: { value: idVerifyJson }
}

resource metaCapiSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'meta-capi-json'
  properties: { value: metaCapiJson }
}

resource redditCapiSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'reddit-capi-json'
  properties: { value: redditCapiJson }
}

resource oauthSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'oauth-clients-json'
  properties: { value: oauthClientsJson }
}

resource expoSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'expo-access-token'
  properties: { value: empty(expoAccessToken) ? 'none' : expoAccessToken }
}

// ---------- Container Apps ----------

var useSharedEnv = !empty(sharedEnvironmentId)

resource caeOwn 'Microsoft.App/managedEnvironments@2024-03-01' = if (!useSharedEnv) {
  name: '${name}-env'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: { customerId: logs.properties.customerId, sharedKey: logs.listKeys().primarySharedKey }
    }
  }
}

// Another environment's resource (prod running in dev's environment for now). Only its address and
// IP are read; this template never changes it.
resource caeShared 'Microsoft.App/managedEnvironments@2024-03-01' existing = if (useSharedEnv) {
  name: last(split(sharedEnvironmentId, '/'))
  scope: resourceGroup(split(sharedEnvironmentId, '/')[4])
}

var caeId = useSharedEnv ? sharedEnvironmentId : caeOwn.id
var caeDomain = useSharedEnv ? caeShared!.properties.defaultDomain : caeOwn!.properties.defaultDomain
var caeIp = useSharedEnv ? caeShared!.properties.staticIp : caeOwn!.properties.staticIp

// ---------- WhatBox AI: shared photo checks for every site and app (infra/modules/ai.bicep) ----------

module whatboxAi 'modules/ai.bicep' = {
  name: 'whatbox-ai'
  params: {
    name: name
    location: location
    aiLocation: aiLocation
    tags: tags
    prod: prod
    deployApps: deployApps
    imageTag: imageTag
    suffix: suffix
    caeId: caeId
    caeDomain: caeDomain
    identityId: identity.id
    acrServer: acr.properties.loginServer
    kvName: kv.name
  }
  dependsOn: [acrPull, kvRead]
}

// ---------- "See translation" on profiles and messages (apps/api/src/translate.ts) ----------
// Global resource: one endpoint for every region. Each text is translated once and cached in the site's database.
resource translator 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: '${name}-translator-${suffix}'
  location: 'global'
  tags: tags
  kind: 'TextTranslation'
  sku: { name: translatorSku }
  properties: { publicNetworkAccess: 'Enabled' }
}

resource translatorKey 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: kv
  name: 'translator-key'
  properties: { value: translator.listKeys().key1 }
}

var registries = [ { server: acr.properties.loginServer, identity: identity.id } ]
var kvUri = kv.properties.vaultUri
var apiSecrets = [
  { name: 'pg-server-url', keyVaultUrl: '${kvUri}secrets/pg-server-url', identity: identity.id }
  { name: 'site-keys-json', keyVaultUrl: '${kvUri}secrets/site-keys-json', identity: identity.id }
  { name: 'storage-key', keyVaultUrl: '${kvUri}secrets/storage-key', identity: identity.id }
  { name: 'acs-connection-string', keyVaultUrl: '${kvUri}secrets/acs-connection-string', identity: identity.id }
  { name: 'paypal-json', keyVaultUrl: '${kvUri}secrets/paypal-json', identity: identity.id }
  { name: 'id-verify-json', keyVaultUrl: '${kvUri}secrets/id-verify-json', identity: identity.id }
  { name: 'oauth-clients-json', keyVaultUrl: '${kvUri}secrets/oauth-clients-json', identity: identity.id }
  { name: 'meta-capi-json', keyVaultUrl: '${kvUri}secrets/meta-capi-json', identity: identity.id }
  { name: 'reddit-capi-json', keyVaultUrl: '${kvUri}secrets/reddit-capi-json', identity: identity.id }
  { name: 'expo-access-token', keyVaultUrl: '${kvUri}secrets/expo-access-token', identity: identity.id }
  { name: 'mail-events-key', keyVaultUrl: '${kvUri}secrets/mail-events-key', identity: identity.id }
  { name: 'ai-platform-key', keyVaultUrl: '${kvUri}secrets/ai-platform-key', identity: identity.id }
  { name: 'ai-admin-key', keyVaultUrl: '${kvUri}secrets/ai-admin-key', identity: identity.id }
  { name: 'translator-key', keyVaultUrl: '${kvUri}secrets/translator-key', identity: identity.id }
]
var apiHost = '${name}-api.${caeDomain}'
var memberHost = '${name}-app.${caeDomain}'
var apiEnv = [
  { name: 'NODE_ENV', value: 'production' }
  { name: 'PORT', value: '4000' }
  { name: 'PG_SERVER_URL', secretRef: 'pg-server-url' }
  { name: 'PG_SSL', value: 'true' }
  { name: 'SITE_KEYS_JSON', secretRef: 'site-keys-json' }
  { name: 'NOTIFIER', value: 'acs' }
  { name: 'ACS_CONNECTION_STRING', secretRef: 'acs-connection-string' }
  // Each site's verified sender (infra/scripts/email-domain.sh link), with Azure's shared sender as the fallback.
  { name: 'ACS_EMAIL_FROM_JSON', value: string(union(empty(emailFromJson) ? {} : json(emailFromJson), { '*': 'DoNotReply@${emailDomain.properties.mailFromSenderDomain}' })) }
  { name: 'ACS_SMS_FROM_JSON', value: acsSmsFromJson }
  { name: 'PHOTO_STORE', value: 'azure' }
  { name: 'AZURE_STORAGE_ACCOUNT', value: storage.name }
  { name: 'AZURE_STORAGE_KEY', secretRef: 'storage-key' }
  { name: 'PUBLIC_API_URL', value: 'https://${apiHost}' }
  { name: 'PAYPAL_JSON', secretRef: 'paypal-json' }
  { name: 'ID_VERIFY_JSON', secretRef: 'id-verify-json' }
  { name: 'OAUTH_CLIENTS_JSON', secretRef: 'oauth-clients-json' }
  { name: 'META_CAPI_JSON', secretRef: 'meta-capi-json' }
  { name: 'REDDIT_CAPI_JSON', secretRef: 'reddit-capi-json' }
  { name: 'PUSH', value: 'expo' }
  { name: 'EXPO_ACCESS_TOKEN', secretRef: 'expo-access-token' }
  // The member app's default Azure address, for testing before site domains point here.
  // Plus the WhatBox admin address, which isn't a site domain.
  { name: 'CORS_ORIGINS', value: join(filter(['https://${memberHost}', empty(adminHost) ? '' : 'https://${adminHost}', extraCorsOrigins], o => !empty(o)), ',') }
  { name: 'TRUST_PROXY_HOPS', value: '1' }
  { name: 'EXPOSE_DEV_CODES', value: 'false' }
  { name: 'CLEANUP_MINUTES', value: '10' }
  // Announcement email stays under Azure's default limit (100 an hour), keeping 30 for sign-in codes.
  // Raise MAIL_HOURLY_LIMIT after Azure support raises the limit (infra/email-sending-limits.md).
  { name: 'MAIL_HOURLY_LIMIT', value: '100' }
  { name: 'MAIL_CODE_RESERVE', value: '30' }
  { name: 'MAIL_PER_MINUTE', value: '20' }
  { name: 'MAIL_EVENTS_KEY', secretRef: 'mail-events-key' }
  { name: 'AI_URL', value: whatboxAi.outputs.url }
  { name: 'AI_API_KEY', secretRef: 'ai-platform-key' }
  { name: 'AI_ADMIN_KEY', secretRef: 'ai-admin-key' }
  { name: 'TRANSLATOR_KEY', secretRef: 'translator-key' }
]

resource api 'Microsoft.App/containerApps@2024-03-01' = if (deployApps) {
  name: '${name}-api'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull, kvRead]
  properties: {
    managedEnvironmentId: caeId
    configuration: {
      ingress: { external: true, targetPort: 4000, transport: 'auto', allowInsecure: false }
      registries: registries
      secrets: apiSecrets
    }
    template: {
      containers: [
        {
          name: 'api'
          image: '${acr.properties.loginServer}/whatbox-api:${imageTag}'
          resources: { cpu: json(prod ? '1.0' : '0.5'), memory: prod ? '2Gi' : '1Gi' }
          env: apiEnv
          probes: [
            { type: 'Liveness', httpGet: { path: '/healthz', port: 4000 }, periodSeconds: 30, failureThreshold: 3 }
            { type: 'Readiness', httpGet: { path: '/healthz', port: 4000 }, periodSeconds: 10 }
          ]
        }
      ]
      // Live updates hold connections open, so keep at least one instance warm.
      scale: { minReplicas: 1, maxReplicas: prod ? 6 : 2, rules: [ { name: 'http', http: { metadata: { concurrentRequests: '200' } } } ] }
    }
  }
}

// Applies database schemas to the control DB and every site DB. Started by the deploy workflow.
resource migrate 'Microsoft.App/jobs@2024-03-01' = if (deployApps) {
  name: '${name}-migrate'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull, kvRead]
  properties: {
    environmentId: caeId
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 900
      replicaRetryLimit: 1
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: registries
      secrets: apiSecrets
    }
    template: {
      containers: [
        {
          name: 'migrate'
          image: '${acr.properties.loginServer}/whatbox-api:${imageTag}'
          command: ['node', '--import', 'tsx', 'scripts/migrate.ts']
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: apiEnv
        }
      ]
    }
  }
}

// Dev only: loads placeholder demo sites and members. Wipes demo member data each run.
// Started by the deploy workflow only when "Load demo data" is ticked. Never created in prod.
resource seed 'Microsoft.App/jobs@2024-03-01' = if (deployApps && !prod) {
  name: '${name}-seed'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull, kvRead]
  properties: {
    environmentId: caeId
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 900
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: registries
      secrets: apiSecrets
    }
    template: {
      containers: [
        {
          name: 'seed'
          image: '${acr.properties.loginServer}/whatbox-api:${imageTag}'
          command: ['node', '--import', 'tsx', 'scripts/seed.ts']
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(apiEnv, [
            { name: 'ALLOW_DEMO_SEED', value: 'true' }
            { name: 'SEED_ADMIN_EMAIL', value: seedAdminEmail }
          ])
        }
      ]
    }
  }
}

// Prod first-time setup: creates the real sites (no members) and the first Platform Admin.
// Never deletes or overwrites. Started by the deploy workflow when an admin email is given.
resource bootstrap 'Microsoft.App/jobs@2024-03-01' = if (deployApps && prod) {
  name: '${name}-bootstrap'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull, kvRead]
  properties: {
    environmentId: caeId
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 600
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: registries
      secrets: apiSecrets
    }
    template: {
      containers: [
        {
          name: 'bootstrap'
          image: '${acr.properties.loginServer}/whatbox-api:${imageTag}'
          command: ['node', '--import', 'tsx', 'scripts/bootstrap.ts']
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: concat(apiEnv, [ { name: 'BOOTSTRAP_ADMIN_EMAIL', value: seedAdminEmail } ])
        }
      ]
    }
  }
}

// Loads member bundles from the imports container into one site's database. Started by the
// "Import members" workflow, which first writes what to do (load / remove, which site) to
// imports/jobs/next.json; the job reads and deletes it. Output is counts only.
resource importJob 'Microsoft.App/jobs@2024-03-01' = if (deployApps) {
  name: '${name}-import'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull, kvRead]
  properties: {
    environmentId: caeId
    configuration: {
      triggerType: 'Manual'
      replicaTimeout: 3600
      replicaRetryLimit: 0
      manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 }
      registries: registries
      secrets: apiSecrets
    }
    template: {
      containers: [
        {
          name: 'import'
          image: '${acr.properties.loginServer}/whatbox-api:${imageTag}'
          command: ['node', '--import', 'tsx', 'scripts/import.ts']
          args: ['from-blob']
          resources: { cpu: json('1.0'), memory: '2Gi' }
          env: apiEnv
        }
      ]
    }
  }
}

resource web 'Microsoft.App/containerApps@2024-03-01' = if (deployApps) {
  name: '${name}-web'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull]
  properties: {
    managedEnvironmentId: caeId
    configuration: {
      ingress: { external: true, targetPort: 3000, transport: 'auto', allowInsecure: false, customDomains: webCustomDomains }
      registries: registries
    }
    template: {
      containers: [
        {
          name: 'web'
          image: '${acr.properties.loginServer}/whatbox-web:${imageTag}'
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'API_URL', value: 'https://${apiHost}' }
            { name: 'APP_URL', value: 'https://app.{host}' }
            { name: 'DEFAULT_SITE', value: 'afterh' } // used on the default Azure address only
            { name: 'APP_URL_DEFAULT', value: 'https://${memberHost}' }
          ]
        }
      ]
      scale: { minReplicas: prod ? 1 : 0, maxReplicas: prod ? 4 : 1 }
    }
  }
}

resource member 'Microsoft.App/containerApps@2024-03-01' = if (deployApps) {
  name: '${name}-app'
  location: location
  tags: tags
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${identity.id}': {} } }
  dependsOn: [acrPull]
  properties: {
    managedEnvironmentId: caeId
    configuration: {
      ingress: { external: true, targetPort: 8080, transport: 'auto', allowInsecure: false, customDomains: appCustomDomains }
      registries: registries
    }
    template: {
      containers: [
        {
          name: 'app'
          image: '${acr.properties.loginServer}/whatbox-member:${imageTag}'
          // Admin on its own WhatBox address; /admin on site domains becomes a 404 (see apps/member/server.mjs).
          env: [
            { name: 'ADMIN_HOST', value: adminHost }
            { name: 'SITE_ADMIN', value: keepSiteAdmin ? 'on' : 'off' }
          ]
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
          probes: [ { type: 'Liveness', httpGet: { path: '/healthz', port: 8080 }, periodSeconds: 30 } ]
        }
      ]
      scale: { minReplicas: prod ? 1 : 0, maxReplicas: prod ? 4 : 1 }
    }
  }
}

// For custom domains: the TXT verification value and the addresses DNS points at on go-live day.
output customDomainVerificationId string = deployApps ? web!.properties.customDomainVerificationId : ''
output staticIp string = caeIp
output webFqdn string = '${name}-web.${caeDomain}'
output appFqdn string = memberHost
output storageAccountName string = storage.name
output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output keyVaultName string = kv.name
output apiUrl string = 'https://${apiHost}'
output webUrl string = 'https://${name}-web.${caeDomain}'
output memberAppUrl string = 'https://${memberHost}'
output migrateJobName string = '${name}-migrate'
output aiUrl string = whatboxAi.outputs.url
output emailSender string = 'DoNotReply@${emailDomain.properties.mailFromSenderDomain}'
