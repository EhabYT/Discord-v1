const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const {
    ARCHITECTURE_LAYERS,
    RESILIENT_CORE,
    inspectRepoInfrastructure,
    resolveLayerStatus,
} = require('../../packages/shared/services/architecture');

const root = path.join(__dirname, '..', '..');

test('architecture registry defines all 12 layers matching the full-stack structure', () => {
    assert.equal(ARCHITECTURE_LAYERS.length, 12);
    assert.deepEqual(
        ARCHITECTURE_LAYERS.map((l) => l.id),
        [
            'frontend', 'backend', 'database', 'servers', 'networking',
            'cloud', 'cicd', 'security', 'containers', 'cdn',
            'monitoring', 'backups',
        ]
    );
    assert.equal(ARCHITECTURE_LAYERS.find((l) => l.id === 'cicd')?.label, 'CI/CD Pipelines');
    assert.equal(RESILIENT_CORE.id, 'core');
});

test('repository contains real infrastructure artifacts for all 12 layers', () => {
    const infra = inspectRepoInfrastructure();
    assert.equal(infra.containersConfigured, true);
    assert.equal(infra.ciConfigured, true);
    assert.equal(infra.cloudConfigured, true);
    assert.equal(infra.cdnCachingConfigured, true);
    assert.equal(infra.databaseConfigured, true);
    assert.equal(infra.securityConfigured, true);
    assert.equal(infra.monitoringConfigured, true);
    assert.equal(infra.backupConfigured, true);
    assert.equal(infra.verifiedLayers, 12);
    assert.equal(infra.layerCount, 12);
    assert.ok(infra.pathChecks && Object.values(infra.pathChecks).every(Boolean), 'every architecture path must resolve to a real file or folder');

    assert.equal(fs.existsSync(path.join(root, 'Dockerfile')), true);
    assert.equal(fs.existsSync(path.join(root, 'docker-compose.yml')), true);
    assert.equal(fs.existsSync(path.join(root, '.dockerignore')), true);
});

test('resolveLayerStatus maps live snapshot checks cleanly', () => {
    const readySnapshot = {
        checks: {
            dashboardBuilt: true,
            databaseOnline: true,
            oauthConfigured: true,
            botOnline: true,
        },
        stack: {
            containersConfigured: true,
            ciConfigured: true,
            cloudConfigured: true,
            backupScheduleHours: 6,
        },
    };
    const health = { ok: true, botOnline: true };

    assert.equal(resolveLayerStatus('frontend', readySnapshot, health).state, 'operational');
    assert.equal(resolveLayerStatus('database', readySnapshot, health).state, 'operational');
    assert.equal(resolveLayerStatus('containers', readySnapshot, health).state, 'operational');
    assert.equal(resolveLayerStatus('backups', readySnapshot, health).label, 'Every 6h');
    assert.equal(resolveLayerStatus('core', readySnapshot, health).state, 'operational');

    const fallbackDb = resolveLayerStatus('database', { ephemeralDatabase: true, checks: { databaseOnline: false } }, health);
    assert.equal(fallbackDb.state, 'fallback');
});

test('frontend ArchitectureStack component and ESM registry stay synchronized with backend layers', async () => {
    const esm = await import('../../apps/web/src/lib/architectureStack.js');
    assert.equal(esm.STACK_LAYERS.length, 12);
    assert.deepEqual(
        esm.STACK_LAYERS.map((l) => l.id),
        ARCHITECTURE_LAYERS.map((l) => l.id)
    );
    assert.deepEqual(
        esm.STACK_LAYERS.map((l) => l.command),
        ARCHITECTURE_LAYERS.map((l) => l.command)
    );
    assert.ok(ARCHITECTURE_LAYERS.every((l) => typeof l.command === 'string' && l.command.length > 0));
    assert.equal(esm.RESILIENT_CORE.id, RESILIENT_CORE.id);
    assert.equal(esm.RESILIENT_CORE.command, RESILIENT_CORE.command);
    assert.ok(typeof RESILIENT_CORE.command === 'string' && RESILIENT_CORE.command.length > 0);
    assert.equal(esm.STACK_LAYERS.find((l) => l.id === 'cicd')?.label, 'CI/CD Pipelines');

    const uiSource = fs.readFileSync(path.join(root, 'apps/web/src/components/ArchitectureStack.jsx'), 'utf8');
    assert.ok(uiSource.includes('Actually Means'));
    assert.ok(uiSource.includes('aria-pressed'));
    assert.ok(uiSource.includes('const zIndex = STACK_LAYERS.length - index;'));
    assert.ok(uiSource.includes('stepLayer(-1)') && uiSource.includes('stepLayer(1)'));
    assert.ok(uiSource.includes('ArrowDown') && uiSource.includes('ArrowUp'));
    assert.ok(uiSource.includes('Full-Stack Matrix'));
    assert.ok(uiSource.includes('RESILIENT_CORE'));
    assert.ok(uiSource.includes('CopyButton'));
    assert.ok(uiSource.includes('arch.entrypoint'));

    const archPageSource = fs.readFileSync(path.join(root, 'apps/web/src/pages/ArchitecturePage.jsx'), 'utf8');
    assert.ok(archPageSource.includes('probeMs'));
    assert.ok(archPageSource.includes('healthProbe'));
    assert.ok(archPageSource.includes('arch.apiRuntime'));
    assert.ok(archPageSource.includes('arch.coreSchedule'));
    assert.ok(archPageSource.includes('arch.coreChecksTitle'));
    assert.ok(archPageSource.includes('exportDiagnostics'));

    assert.equal(esm.resolveLayerIdFromSearch('?layer=security'), 'security');
    assert.equal(esm.resolveLayerIdFromSearch('?layer=core'), 'core');
    assert.equal(esm.resolveLayerIdFromSearch('?layer=unknown'), 'frontend');
    assert.deepEqual(esm.filterArchitectureTiers('docker compose', 'all').map((l) => l.id), ['containers']);
    assert.deepEqual(
        esm.filterArchitectureTiers('', 'standby', { checks: { dashboardBuilt: false } }, null).map((l) => l.id).includes('frontend'),
        true
    );

    const report = esm.buildArchitectureDiagnosticsReport(
        {
            release: '2.0.0',
            apiVersion: 'v2',
            status: 'ready',
            checks: { dashboardBuilt: true, databaseOnline: true, oauthConfigured: true, botOnline: true },
            stack: { layerCount: 12, verifiedLayers: 12, backupScheduleHours: 6 },
        },
        { ok: true, ms: 18 },
        24
    );
    assert.equal(report.release, '2.0.0');
    assert.equal(report.probes.healthMs, 18);
    assert.equal(report.probes.statusV2Ms, 24);
    assert.equal(report.layers.length, 13);
    assert.equal(report.layers[0].command, 'npm run build:web');

    for (const loc of ['de', 'fr', 'es', 'tr', 'ar']) {
        const localeSource = fs.readFileSync(path.join(root, `apps/web/src/locales/${loc}.js`), 'utf8');
        for (const id of [...ARCHITECTURE_LAYERS.map((l) => l.id), RESILIENT_CORE.id]) {
            assert.ok(localeSource.includes(`'arch.layer.${id}.summary'`), `${loc}.js missing summary for ${id}`);
        }
        for (const key of ['arch.entrypoint', 'arch.apiRuntime', 'arch.coreSchedule', 'arch.searchPlaceholder', 'arch.coreChecksTitle', 'arch.exportJson', 'arch.openExplorer']) {
            assert.ok(localeSource.includes(`'${key}'`), `${loc}.js missing ${key}`);
        }
    }

    const homeSource = fs.readFileSync(path.join(root, 'apps/web/src/pages/Home.jsx'), 'utf8');
    assert.ok(homeSource.includes('onExplore={openArchitecture}'));

    const devSource = fs.readFileSync(path.join(root, 'apps/web/src/pages/Developer.jsx'), 'utf8');
    assert.ok(devSource.includes('<ArchitectureStack'));

    const returnUrlSource = fs.readFileSync(path.join(root, 'apps/web/src/lib/returnUrl.js'), 'utf8');
    assert.ok(returnUrlSource.includes("'/architecture': 'architecture'"));
    const appSource = fs.readFileSync(path.join(root, 'apps/web/src/App.jsx'), 'utf8');
    assert.ok(appSource.includes("p === 'commandsCatalog' || p === 'architecture'"));
    assert.equal(fs.existsSync(path.join(root, 'apps/web/src/pages/ArchitecturePage.jsx')), true);
});
