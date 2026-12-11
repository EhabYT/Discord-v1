const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');

const ARCHITECTURE_LAYERS = [
    {
        id: 'frontend',
        order: 1,
        label: 'Frontend',
        command: 'npm run build:web',
        summary: 'React 19 SPA with Vite, Tailwind CSS, 6-language i18n/RTL, and modular workspace desks.',
        paths: ['apps/web/src/App.jsx', 'apps/web/src/pages', 'apps/web/src/components'],
        technologies: ['React 19', 'Vite', 'Tailwind CSS', 'Lucide Icons'],
        palette: {
            capTop: 'linear-gradient(180deg, #FDE047 0%, #FACC15 100%)',
            band: 'linear-gradient(90deg, #B45309 0%, #FACC15 24%, #FEF08A 50%, #EAB308 78%, #A16207 100%)',
            border: '#FEF08A',
            text: '#111827',
            accent: '#FACC15',
        },
        isCap: true,
    },
    {
        id: 'backend',
        order: 2,
        label: 'Backend / APIs',
        command: 'GET /api/v2/status',
        summary: 'Express 5 REST API routes, Guild & Developer routers, plus Discord.js v14 slash-command handlers.',
        paths: ['apps/api/src/server.js', 'apps/api/src/routes', 'apps/bot/src/commands'],
        technologies: ['Express 5', 'Discord.js 14', 'REST JSON', '100 Commands'],
        palette: {
            band: 'linear-gradient(90deg, #075985 0%, #0EA5E9 25%, #7DD3FC 50%, #0284C7 76%, #0C4A6E 100%)',
            border: '#7DD3FC',
            text: '#082F49',
            accent: '#38BDF8',
        },
    },
    {
        id: 'database',
        order: 3,
        label: 'Database',
        command: 'npm run migrate:sqlite',
        summary: 'Unified key-value & relational persistence backed by Supabase PostgreSQL with SQLite/memory fallback.',
        paths: ['packages/database/index.js', 'packages/scripts/migrate-sqlite-to-postgres.js'],
        technologies: ['Supabase PostgreSQL', 'Indexed JSONB', 'SQLite Fallback', 'Transactions'],
        palette: {
            band: 'linear-gradient(90deg, #166534 0%, #22C55E 24%, #86EFAC 50%, #16A34A 78%, #14532D 100%)',
            border: '#86EFAC',
            text: '#052E16',
            accent: '#4ADE80',
        },
    },
    {
        id: 'servers',
        order: 4,
        label: 'Servers',
        command: 'npm start',
        summary: 'Unified Node.js 22 runtime hosting the HTTP dashboard server, Discord bot client, and health probes.',
        paths: ['apps/bot/src/index.js', 'apps/api/src/server.js', 'apps/api/src/routes/v2.js'],
        technologies: ['Node.js 22 LTS', 'HTTP Server', 'Worker Scheduler', 'Graceful Shutdown'],
        palette: {
            band: 'linear-gradient(90deg, #334155 0%, #64748B 24%, #94A3B8 50%, #475569 78%, #1E293B 100%)',
            border: '#94A3B8',
            text: '#0F172A',
            accent: '#94A3B8',
        },
    },
    {
        id: 'networking',
        order: 5,
        label: 'Networking',
        command: 'GET /api/events/stream',
        summary: 'Real-time Server-Sent Events (/api/events/stream), Socket.IO rooms, trust-proxy, and CORS enforcement.',
        paths: ['apps/api/src/utils/sse.js', 'apps/api/src/websocket/socket.js', 'packages/shared/services/public-url.js'],
        technologies: ['SSE Streams', 'Socket.IO', 'WebSockets', 'Trust Proxy'],
        palette: {
            band: 'linear-gradient(90deg, #A16207 0%, #EAB308 24%, #FEF08A 50%, #CA8A04 78%, #854D0E 100%)',
            border: '#FDE047',
            text: '#111827',
            accent: '#EAB308',
        },
    },
    {
        id: 'cloud',
        order: 6,
        label: 'Cloud Infrastructure',
        command: 'npm run validate:release',
        summary: 'Production Render Blueprint deployment, Supabase managed Postgres & object storage, and environment policies.',
        paths: ['render.yaml', '.env.example', 'packages/scripts/validate-release-config.js'],
        technologies: ['Render Web Service', 'Supabase Cloud', 'Resend Mail', 'Managed TLS'],
        palette: {
            band: 'linear-gradient(90deg, #64748B 0%, #CBD5E1 24%, #F1F5F9 50%, #94A3B8 78%, #475569 100%)',
            border: '#E2E8F0',
            text: '#0F172A',
            accent: '#CBD5E1',
        },
    },
    {
        id: 'cicd',
        order: 7,
        label: 'CI/CD Pipelines',
        command: 'npm run verify',
        summary: 'Automated GitHub Actions release gate executing lint, release validation, dependency audit, build, and tests.',
        paths: ['.github/workflows/verify.yml', 'turbo.json', 'packages/scripts/lint-gate.js'],
        technologies: ['GitHub Actions', 'Turborepo', 'ESLint Gate', 'Security Tests'],
        palette: {
            band: 'linear-gradient(90deg, #9A3412 0%, #EA580C 24%, #FDBA74 50%, #C2410C 78%, #7C2D12 100%)',
            border: '#FB923C',
            text: '#FFF7ED',
            accent: '#F97316',
        },
    },
    {
        id: 'security',
        order: 8,
        label: 'Security',
        command: 'npm run test:security',
        summary: 'Discord OAuth2 + local MFA, dual-tier RBAC, CSRF origin guard, Helmet CSP, rate limits, and audit sweeps.',
        paths: ['apps/api/src/middleware', 'apps/api/src/security/startup-scan.js', 'tests/security/audit-sweep.test.js'],
        technologies: ['OAuth2 + TOTP MFA', 'RBAC Hierarchy', 'CSRF Guard', 'Helmet CSP'],
        palette: {
            band: 'linear-gradient(90deg, #7F1D1D 0%, #DC2626 24%, #FCA5A5 50%, #B91C1C 78%, #450A0A 100%)',
            border: '#F87171',
            text: '#FEF2F2',
            accent: '#EF4444',
        },
    },
    {
        id: 'containers',
        order: 9,
        label: 'Containers',
        command: 'docker compose up -d --build',
        summary: 'Multi-stage Node 22 Alpine Dockerfile and Docker Compose stack with Postgres service and healthchecks.',
        paths: ['Dockerfile', 'docker-compose.yml', '.dockerignore'],
        technologies: ['Docker Multi-Stage', 'Alpine Linux', 'Docker Compose', 'Non-Root Runtime'],
        palette: {
            band: 'linear-gradient(90deg, #134E4A 0%, #0D9488 24%, #5EEAD4 50%, #0F766E 78%, #042F2E 100%)',
            border: '#2DD4BF',
            text: '#F0FDFA',
            accent: '#14B8A6',
        },
    },
    {
        id: 'cdn',
        order: 10,
        label: 'CDN & Edge Caching',
        command: 'Cache-Control: public, max-age=31536000, immutable',
        summary: 'Gzip/Brotli compression, immutable 1-year Cache-Control on hashed Vite assets, and instant HTML revalidation.',
        paths: ['apps/api/src/server.js', 'apps/web/vite.config.js'],
        technologies: ['Immutable Assets', 'ETag / Last-Modified', 'Compression', 'Edge Headers'],
        palette: {
            band: 'linear-gradient(90deg, #4C1D95 0%, #7E22CE 24%, #D8B4FE 50%, #6B21A8 78%, #2E1065 100%)',
            border: '#C084FC',
            text: '#FAF5FF',
            accent: '#A855F7',
        },
    },
    {
        id: 'monitoring',
        order: 11,
        label: 'Monitoring & Logging',
        command: 'GET /api/developer/metrics',
        summary: 'Live performance metrics, structured file/console logs, Command Logs, and real-time Moderation Audit Logs.',
        paths: ['packages/shared/lib/logger.js', 'packages/shared/services/moderation-audit.js', 'apps/api/src/metrics.js'],
        technologies: ['Health & Ready APIs', 'Command Logs', 'Mod Audit Logs', 'Metrics'],
        palette: {
            band: 'linear-gradient(90deg, #9F1239 0%, #E11D48 24%, #FDA4AF 50%, #BE123C 78%, #4C0519 100%)',
            border: '#FB7185',
            text: '#FFF1F2',
            accent: '#F43F5E',
        },
    },
    {
        id: 'backups',
        order: 12,
        label: 'Backups & Recovery',
        command: 'node packages/scripts/live-smoke.js',
        summary: 'Automated 6-hour guild JSON backups, validated restore pipelines, and automatic bot bootstrap retry recovery.',
        paths: ['packages/shared/services/backup.js', 'packages/shared/services/scheduler-jobs.js', 'apps/bot/src/handlers/bootstrap-retry.js'],
        technologies: ['6h Auto-Backup', 'JSON Restore', 'Bootstrap Retry', 'Webhook Alerts'],
        palette: {
            band: 'linear-gradient(90deg, #1E3A8A 0%, #2563EB 24%, #93C5FD 50%, #1D4ED8 78%, #172554 100%)',
            border: '#60A5FA',
            text: '#EFF6FF',
            accent: '#3B82F6',
        },
    },
];

const RESILIENT_CORE = {
    id: 'core',
    order: 13,
    label: 'Disaster-Ready Core',
    command: 'GET /api/v2/ready',
    summary: 'Zero-downtime health and readiness probes, graceful SIGTERM shutdown, ephemeral DB failover, and automated bootstrap retries.',
    paths: ['apps/api/src/routes/v2.js', 'apps/api/src/server.js', 'apps/bot/src/handlers/bootstrap-retry.js'],
    technologies: ['Health Probes', 'Graceful Shutdown', 'Auto-Failover', '6h Auto-Backup'],
    accent: '#FACC15',
};

function fileExists(relPath) {
    try {
        return fs.existsSync(path.join(ROOT_DIR, relPath));
    } catch {
        return false;
    }
}

function inspectRepoInfrastructure() {
    const containersConfigured = fileExists('Dockerfile') && fileExists('docker-compose.yml') && fileExists('.dockerignore');
    const ciConfigured = fileExists('.github/workflows/verify.yml') && fileExists('packages/scripts/lint-gate.js');
    const cloudConfigured = fileExists('render.yaml') && fileExists('.env.example');
    const cdnCachingConfigured = fileExists('apps/web/vite.config.js') && fileExists('apps/api/src/server.js');
    const databaseConfigured = fileExists('packages/database/index.js');
    const securityConfigured = fileExists('apps/api/src/middleware/csrf.js') && fileExists('tests/security/audit-sweep.test.js');
    const monitoringConfigured = fileExists('packages/shared/lib/logger.js') && fileExists('packages/shared/services/moderation-audit.js');
    const backupConfigured = fileExists('packages/shared/services/backup.js');

    const pathChecks = {};
    for (const layer of [...ARCHITECTURE_LAYERS, RESILIENT_CORE]) {
        for (const p of layer.paths) {
            pathChecks[p] = fileExists(p);
        }
    }

    const verifiedLayers = [
        fileExists('apps/web/src/App.jsx'),
        fileExists('apps/api/src/server.js'),
        databaseConfigured,
        fileExists('apps/bot/src/index.js'),
        fileExists('apps/api/src/utils/sse.js'),
        cloudConfigured,
        ciConfigured,
        securityConfigured,
        containersConfigured,
        cdnCachingConfigured,
        monitoringConfigured,
        backupConfigured,
    ].filter(Boolean).length;

    return {
        containersConfigured,
        ciConfigured,
        cloudConfigured,
        cdnCachingConfigured,
        databaseConfigured,
        securityConfigured,
        monitoringConfigured,
        backupConfigured,
        backupScheduleHours: 6,
        verifiedLayers,
        layerCount: ARCHITECTURE_LAYERS.length,
        pathChecks,
    };
}

function resolveLayerStatus(layerId, snapshot = null, health = null) {
    const checks = snapshot?.checks || {};
    const stack = snapshot?.stack || {};
    switch (layerId) {
        case 'frontend':
            if (checks.dashboardBuilt === true) return { state: 'operational', label: 'Built & Served' };
            if (checks.dashboardBuilt === false) return { state: 'degraded', label: 'Build Pending' };
            return { state: 'operational', label: 'SPA Active' };
        case 'backend':
            if (health?.ok) return { state: 'operational', label: 'API Online' };
            return { state: 'ready', label: 'Configured' };
        case 'database':
            if (checks.databaseOnline === true) return { state: 'operational', label: 'Connected' };
            if (snapshot?.ephemeralDatabase) return { state: 'fallback', label: 'Local Fallback' };
            return { state: 'ready', label: 'Configured' };
        case 'servers':
            if (checks.botOnline === true || health?.botOnline === true) return { state: 'operational', label: 'Bot + HTTP Live' };
            if (health?.ok) return { state: 'ready', label: 'HTTP Online' };
            return { state: 'ready', label: 'Node 22 LTS' };
        case 'networking':
            if (health?.ok) return { state: 'operational', label: 'SSE + WS Ready' };
            return { state: 'ready', label: 'Configured' };
        case 'cloud':
            return { state: stack.cloudConfigured !== false ? 'operational' : 'ready', label: 'Render + Supabase' };
        case 'cicd':
            return { state: stack.ciConfigured !== false ? 'operational' : 'ready', label: 'GitHub Verify Gate' };
        case 'security':
            if (checks.oauthConfigured === true) return { state: 'operational', label: 'OAuth + RBAC + CSRF' };
            return { state: 'operational', label: 'CSRF + Helmet + Auth' };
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

module.exports = {
    ARCHITECTURE_LAYERS,
    RESILIENT_CORE,
    inspectRepoInfrastructure,
    resolveLayerStatus,
};
