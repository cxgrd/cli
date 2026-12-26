import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlastRadiusAnalyzer } from './blast-radius-analyzer';

test('counts graph dependents by distance without claiming they need changes', () => {
  const analyzer = new BlastRadiusAnalyzer({
    files: {
      'src/check/types.ts': {
        path: 'src/check/types.ts',
        language: 'typescript',
        dependencies: [],
        symbols: ['Language'],
      },
      'src/check/parsers/pyright.ts': {
        path: 'src/check/parsers/pyright.ts',
        language: 'typescript',
        dependencies: [{ to: '../types', type: 'import' }],
        symbols: [],
      },
      'src/check/verifiers/python.ts': {
        path: 'src/check/verifiers/python.ts',
        language: 'typescript',
        dependencies: [{ to: '../parsers/pyright', type: 'import' }],
        symbols: [],
      },
    },
    stats: {},
  });

  const result = analyzer.analyze(['src/check/types.ts'], 'add Java and JavaScript parsers');

  assert.equal(result.directlyAffected, 1);
  assert.equal(result.transitivelyAffected, 1);
  assert.equal(result.potentiallyAffected, 0);
  const directDependent = result.affectedFiles.find(file => file.distance === 1);
  const transitiveDependent = result.affectedFiles.find(file => file.distance === 2);
  assert.equal(directDependent?.reason, 'Depends on types.ts');
  assert.match(transitiveDependent?.reason ?? '', /this link alone does not show whether changes are needed/);
  assert.deepEqual(
    result.affectedFiles.map(({ path, distance, impactType, changeRequired }) => ({
      path,
      distance,
      impactType,
      changeRequired,
    })).sort((a, b) => a.distance - b.distance),
    [
      {
        path: 'src/check/parsers/pyright.ts',
        distance: 1,
        impactType: 'direct',
        changeRequired: false,
      },
      {
        path: 'src/check/verifiers/python.ts',
        distance: 2,
        impactType: 'transitive',
        changeRequired: false,
      },
    ],
  );
  assert.ok(result.recommendations.some(recommendation => recommendation.includes('not proof that changes are needed')));
});
