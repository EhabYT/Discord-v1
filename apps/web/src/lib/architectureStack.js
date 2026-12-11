export const STACK_LAYERS = [
  {
    id: 'frontend',
    order: 1,
    label: 'Frontend',
    navTarget: 'overview',
    command: 'npm run build:web',
    summary: 'React 19 SPA with Vite, Tailwind CSS, 6-language i18n/RTL, and modular workspace desks.',
    paths: ['apps/web/src/App.jsx', 'apps/web/src/pages', 'apps/web/src/components'],
    technologies: ['React 19', 'Vite', 'Tailwind CSS', '6-Locale i18n'],
    capGradient: 'linear-gradient(180deg, #FDE047 0%, #FACC15 68%, #EAB308 100%)',
    bandGradient: 'linear-gradient(90deg, #92400E 0%, #EAB308 20%, #FEF08A 50%, #CA8A04 82%, #78350F 100%)',
    textColor: '#111827',
    accent: '#FACC15',
    isCap: true,
  },
  {
    id: 'backend',
    order: 2,
    label: 'Backend / APIs',
    navTarget: 'commands',
    command: 'GET /api/v2/status',
    summary: 'Express 5 REST API routes, Guild & Developer routers, plus Discord.js v14 slash-command handlers.',
    paths: ['apps/api/src/server.js', 'apps/api/src/routes', 'apps/bot/src/commands'],
    technologies: ['Express 5', 'Discord.js 14', 'REST APIs', '100 Commands'],
    bandGradient: 'linear-gradient(90deg, #075985 0%, #38BDF8 22%, #BAE6FD 50%, #0284C7 80%, #0C4A6E 100%)',
    textColor: '#082F49',
    accent: '#38BDF8',
  },
  {
    id: 'database',
    order: 3,
    label: 'Database',
    navTarget: 'system',
    command: 'npm run migrate:sqlite',
    summary: 'Unified key-value and relational persistence backed by Supabase PostgreSQL with SQLite/memory fallback.',
    paths: ['packages/database/index.js', 'packages/scripts/migrate-sqlite-to-postgres.js'],
    technologies: ['Supabase PostgreSQL', 'Indexed JSONB', 'SQLite Fallback', 'Transactions'],
    bandGradient: 'linear-gradient(90deg, #166534 0%, #4ADE80 22%, #BBF7D0 50%, #16A34A 80%, #14532D 100%)',
    textColor: '#052E16',
    accent: '#4ADE80',
  },
  {
    id: 'servers',
    order: 4,
    label: 'Servers',
    navTarget: 'system',
    command: 'npm start',
    summary: 'Unified Node.js 22 runtime hosting the HTTP dashboard server, Discord bot client, and health probes.',
    paths: ['apps/bot/src/index.js', 'apps/api/src/server.js', 'apps/api/src/routes/v2.js'],
    technologies: ['Node.js 22 LTS', 'HTTP Server', 'Worker Scheduler', 'Health Probes'],
    bandGradient: 'linear-gradient(90deg, #334155 0%, #64748B 22%, #CBD5E1 50%, #475569 80%, #1E293B 100%)',
    textColor: '#0F172A',
    accent: '#94A3B8',
  },
  {
    id: 'networking',
    order: 5,
    label: 'Networking',
    navTarget: 'livefeed',
    command: 'GET /api/events/stream',
    summary: 'Real-time Server-Sent Events (/api/events/stream), Socket.IO rooms, trust-proxy, and origin validation.',
    paths: ['apps/api/src/utils/sse.js', 'apps/api/src/websocket/socket.js', 'packages/shared/services/public-url.js'],
    technologies: ['SSE Streams', 'Socket.IO', 'WebSockets', 'Trust Proxy'],
    bandGradient: 'linear-gradient(90deg, #A16207 0%, #FACC15 22%, #FEF08A 50%, #CA8A04 80%, #713F12 100%)',
    textColor: '#111827',
    accent: '#FACC15',
  },
  {
    id: 'cloud',
    order: 6,
    label: 'Cloud Infrastructure',
    navTarget: 'system',
    command: 'npm run validate:release',
    summary: 'Production Render Blueprint deployment, Supabase managed Postgres & object storage, and env validation.',
    paths: ['render.yaml', '.env.example', 'packages/scripts/validate-release-config.js'],
    technologies: ['Render Web Service', 'Supabase Cloud', 'Resend Mail', 'Managed TLS'],
    bandGradient: 'linear-gradient(90deg, #64748B 0%, #CBD5E1 22%, #F8FAFC 50%, #94A3B8 80%, #475569 100%)',
    textColor: '#0F172A',
    accent: '#CBD5E1',
  },
  {
    id: 'cicd',
    order: 7,
    label: 'CI/CD Pipelines',
    navTarget: 'developer',
    command: 'npm run verify',
    summary: 'Automated GitHub Actions release gate executing lint, release validation, dependency audit, build, and tests.',
    paths: ['.github/workflows/verify.yml', 'turbo.json', 'packages/scripts/lint-gate.js'],
    technologies: ['GitHub Actions', 'Turborepo', 'ESLint Gate', 'Security Tests'],
    bandGradient: 'linear-gradient(90deg, #9A3412 0%, #F97316 22%, #FDBA74 50%, #EA580C 80%, #7C2D12 100%)',
    textColor: '#FFF7ED',
    accent: '#F97316',
  },
  {
    id: 'security',
    order: 8,
    label: 'Security',
    navTarget: 'security',
    command: 'npm run test:security',
    summary: 'Discord OAuth2 + TOTP MFA, dual-tier RBAC, CSRF origin guard, Helmet CSP, rate limits, and audit sweeps.',
    paths: ['apps/api/src/middleware', 'apps/api/src/security/startup-scan.js', 'tests/security/audit-sweep.test.js'],
    technologies: ['OAuth2 + MFA', 'RBAC Hierarchy', 'CSRF Guard', 'Helmet CSP'],
    bandGradient: 'linear-gradient(90deg, #7F1D1D 0%, #DC2626 22%, #FCA5A5 50%, #B91C1C 80%, #450A0A 100%)',
    textColor: '#FFFFFF',
    accent: '#EF4444',
  },
  {
    id: 'containers',
    order: 9,
    label: 'Containers',
    navTarget: 'system',
    command: 'docker compose up -d --build',
    summary: 'Multi-stage Node 22 Alpine Dockerfile and Docker Compose stack with Postgres service and healthchecks.',
    paths: ['Dockerfile', 'docker-compose.yml', '.dockerignore'],
    technologies: ['Docker Multi-Stage', 'Alpine Linux', 'Docker Compose', 'Non-Root User'],
    bandGradient: 'linear-gradient(90deg, #134E4A 0%, #14B8A6 22%, #5EEAD4 50%, #0F766E 80%, #042F2E 100%)',
    textColor: '#F0FDFA',
    accent: '#14B8A6',
  },
  {
    id: 'cdn',
    order: 10,
    label: 'CDN',
    navTarget: 'system',
    command: 'Cache-Control: public, max-age=31536000, immutable',
    summary: 'Gzip compression, immutable 1-year Cache-Control on hashed Vite assets, and instant HTML revalidation.',
    paths: ['apps/api/src/server.js', 'apps/web/vite.config.js'],
    technologies: ['Immutable 1y Cache', 'ETag', 'Compression', 'Edge Headers'],
    bandGradient: 'linear-gradient(90deg, #4C1D95 0%, #9333EA 22%, #D8B4FE 50%, #7E22CE 80%, #2E1065 100%)',
    textColor: '#FAF5FF',
    accent: '#A855F7',
  },
  {
    id: 'monitoring',
    order: 11,
    label: 'Monitoring & Logging',
    navTarget: 'auditlogs',
    command: 'GET /api/developer/metrics',
    summary: 'Live performance metrics, structured logs, Command Logs, and real-time Moderation Audit Logs.',
    paths: ['packages/shared/lib/logger.js', 'packages/shared/services/moderation-audit.js', 'apps/api/src/metrics.js'],
    technologies: ['Health & Ready APIs', 'Command Logs', 'Audit Logs', 'Metrics'],
    bandGradient: 'linear-gradient(90deg, #9F1239 0%, #F43F5E 22%, #FDA4AF 50%, #E11D48 80%, #4C0519 100%)',
    textColor: '#FFF1F2',
    accent: '#FB7185',
  },
  {
    id: 'backups',
    order: 12,
    label: 'Backups & Recovery',
    navTarget: 'developer',
    command: 'node packages/scripts/live-smoke.js',
    summary: 'Automated 6-hour guild JSON backups, validated restore pipelines, and automatic bot bootstrap retry recovery.',
    paths: ['packages/shared/services/backup.js', 'packages/shared/services/scheduler-jobs.js', 'apps/bot/src/handlers/bootstrap-retry.js'],
    technologies: ['6h Auto-Backup', 'JSON Restore', 'Bootstrap Retry', 'Webhook Alerts'],
    bandGradient: 'linear-gradient(90deg, #1E3A8A 0%, #2563EB 22%, #93C5FD 50%, #1D4ED8 80%, #172554 100%)',
    textColor: '#EFF6FF',
    accent: '#3B82F6',
    baseRimGradient: 'linear-gradient(90deg, #92400E 0%, #FACC15 22%, #FEF08A 50%, #CA8A04 80%, #78350F 100%)',
  },
];

export const RESILIENT_CORE = {
  id: 'core',
  order: 13,
  label: 'Disaster-Ready Core',
  navTarget: 'system',
  command: 'GET /api/v2/ready',
  summary: 'Zero-downtime health and readiness probes, graceful SIGTERM shutdown, ephemeral DB failover, and automated bootstrap retries.',
  paths: ['apps/api/src/routes/v2.js', 'apps/api/src/server.js', 'apps/bot/src/handlers/bootstrap-retry.js'],
  technologies: ['Health Probes', 'Graceful Shutdown', 'Auto-Failover', '6h Auto-Backup'],
  accent: '#FACC15',
  bandGradient: 'linear-gradient(90deg, #92400E 0%, #FACC15 22%, #FEF08A 50%, #CA8A04 80%, #78350F 100%)',
};

export function resolveLayerStatus(layerId, snapshot = null, health = null) {
  const checks = snapshot?.checks || {};
  const stack = snapshot?.stack || {};
  switch (layerId) {
    case 'frontend':
      if (checks.dashboardBuilt === true) return { state: 'operational', label: 'Built & Served' };
      if (checks.dashboardBuilt === false) return { state: 'degraded', label: 'Build Pending' };
      return { state: 'operational', label: 'SPA Active' };
    case 'backend':
      return health?.ok ? { state: 'operational', label: 'API Online' } : { state: 'ready', label: 'Express + Discord.js' };
    case 'database':
      if (checks.databaseOnline === true) return { state: 'operational', label: 'Postgres Connected' };
      if (snapshot?.ephemeralDatabase) return { state: 'fallback', label: 'Local Fallback' };
      return { state: 'ready', label: 'Supabase PostgreSQL' };
    case 'servers':
      if (checks.botOnline === true || health?.botOnline === true) return { state: 'operational', label: 'Bot + HTTP Live' };
      if (health?.ok) return { state: 'ready', label: 'HTTP Online' };
      return { state: 'ready', label: 'Node 22 LTS' };
    case 'networking':
      return health?.ok ? { state: 'operational', label: 'SSE + WS Ready' } : { state: 'ready', label: 'SSE + Socket.IO' };
    case 'cloud':
      return { state: stack.cloudConfigured !== false ? 'operational' : 'ready', label: 'Render + Supabase' };
    case 'cicd':
      return { state: stack.ciConfigured !== false ? 'operational' : 'ready', label: 'GitHub Verify Gate' };
    case 'security':
      return { state: 'operational', label: checks.oauthConfigured ? 'OAuth + MFA + RBAC' : 'CSRF + Helmet + Auth' };
    case 'containers':
      return { state: stack.containersConfigured !== false ? 'operational' : 'ready', label: 'Docker + Compose' };
    case 'cdn':
      return { state: 'operational', label: 'Immutable 1y Cache' };
    case 'monitoring':
      return { state: health?.ok ? 'operational' : 'ready', label: 'Logs + Audit + Metrics' };
    case 'backups':
      return { state: 'operational', label: `Every ${stack.backupScheduleHours || 6}h` };
    case 'core':
      return { state: health?.ok ? 'operational' : 'ready', label: 'Fail-Safe Active' };
    default:
      return { state: 'ready', label: 'Active' };
  }
}

export const ALL_ARCHITECTURE_TIERS = [...STACK_LAYERS, RESILIENT_CORE];

export function resolveLayerIdFromSearch(search = '', fallbackId = 'frontend') {
  try {
    const clean = String(search || '').replace(/^\?/, '');
    if (!clean) return fallbackId;
    const params = new URLSearchParams(clean);
    const candidate = (params.get('layer') || '').trim().toLowerCase();
    if (!candidate) return fallbackId;
    const matched = ALL_ARCHITECTURE_TIERS.find((tier) => tier.id === candidate);
    return matched ? matched.id : fallbackId;
  } catch {
    return fallbackId;
  }
}

export function filterArchitectureTiers(query = '', statusFilter = 'all', snapshot = null, health = null) {
  const q = String(query || '').trim().toLowerCase();
  const mode = statusFilter === 'operational' || statusFilter === 'standby' ? statusFilter : 'all';

  return ALL_ARCHITECTURE_TIERS.filter((tier) => {
    const status = resolveLayerStatus(tier.id, snapshot, health);
    if (mode === 'operational' && status.state !== 'operational') return false;
    if (mode === 'standby' && status.state === 'operational') return false;
    if (!q) return true;

    const haystack = [
      tier.id,
      tier.label,
      tier.summary,
      tier.command || '',
      status.label,
      ...(tier.paths || []),
      ...(tier.technologies || []),
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

export function buildArchitectureDiagnosticsReport(snapshot = null, healthProbe = null, probeMs = null) {
  const pathChecks = snapshot?.stack?.pathChecks || null;
  const health = healthProbe ? { ok: !!healthProbe.ok } : null;
  return {
    generatedAt: new Date().toISOString(),
    release: snapshot?.release || '2.0.0',
    apiVersion: snapshot?.apiVersion || 'v2',
    status: snapshot?.status || 'ready',
    probes: {
      healthMs: healthProbe?.ms ?? null,
      statusV2Ms: probeMs ?? null,
    },
    coreChecks: snapshot?.checks || {},
    stackSummary: {
      layerCount: snapshot?.stack?.layerCount ?? STACK_LAYERS.length,
      verifiedLayers: snapshot?.stack?.verifiedLayers ?? STACK_LAYERS.length,
      backupScheduleHours: snapshot?.stack?.backupScheduleHours ?? 6,
    },
    layers: ALL_ARCHITECTURE_TIERS.map((tier) => {
      const resolved = resolveLayerStatus(tier.id, snapshot, health);
      const verifiedPaths = pathChecks
        ? tier.paths.filter((p) => pathChecks[p] === true).length
        : tier.paths.length;
      return {
        id: tier.id,
        order: tier.order,
        label: tier.label,
        command: tier.command || null,
        state: resolved.state,
        statusLabel: resolved.label,
        verifiedPaths,
        totalPaths: tier.paths.length,
      };
    }),
  };
}


