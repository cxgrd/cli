import { readFileSync } from 'fs';
import { join } from 'path';
import Ajv from 'ajv';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { serializeJsonOutput } from './json-output';

const ajv = new Ajv({ allErrors: true });
const validators = new Map<string, (payload: object) => boolean>();

function validate(schemaFile: string, payload: object): boolean {
  let validator = validators.get(schemaFile);
  if (!validator) {
    const schema = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'schemas', schemaFile), 'utf-8'),
    );
    validator = ajv.compile(schema) as (payload: object) => boolean;
    validators.set(schemaFile, validator);
  }
  return validator(payload);
}

function versioned(payload: object): object {
  return JSON.parse(serializeJsonOutput(payload)) as object;
}

const blastResult = {
  directlyAffected: 1,
  transitivelyAffected: 2,
  potentiallyAffected: 0,
  totalRisk: 45,
  riskLevel: 'medium',
  affectedFiles: [{
    path: 'src/consumer.ts',
    reason: 'Depends on service.ts',
    severity: 'medium',
    distance: 1,
    impactType: 'direct',
    changeRequired: true,
  }],
  changeTypes: [{
    type: 'function',
    description: 'Service/handler changed',
    confidence: 0.65,
  }],
  recommendations: ['Review direct dependents'],
};

describe('versioned command JSON schemas', () => {
  it('validates scan results, cloud pulls, and errors', () => {
    const schema = 'scan-output.v1.schema.json';
    assert.equal(validate(schema, versioned({
      status: 'success',
      filesScanned: 2,
      graphNodes: 2,
      totalDependencies: 1,
      languages: { typescript: 2 },
      filesAdded: 1,
      filesRemoved: 0,
      dependencyChanges: 1,
      errors: [],
    })), true);

    assert.equal(validate(schema, {
      schemaVersion: 1,
      status: 'success',
      source: 'cloud',
      uploadedBy: null,
      gitRef: 'abc123',
    }), true);
    assert.equal(validate(schema, {
      schemaVersion: 1,
      error: 'Path not found',
      code: 'PATH_NOT_FOUND',
    }), true);
  });

  it('validates input analysis results and errors', () => {
    const schema = 'input-output.v1.schema.json';
    assert.equal(validate(schema, versioned(blastResult)), true);
    assert.equal(validate(schema, {
      schemaVersion: 1,
      error: 'No dependency graph found',
      code: 'NO_GRAPH',
    }), true);
  });

  it('validates check results and errors, and rejects incomplete results', () => {
    const schema = 'check-output.v1.schema.json';
    const result = {
      passed: false,
      issues: [{
        severity: 'error',
        message: 'A structural issue',
        source: 'structural',
      }],
      summary: '1 error',
      compilerSummary: [{
        language: 'typescript',
        tool: 'tsc',
        projectRoot: '.',
        passed: true,
        errorCount: 0,
        warningCount: 0,
        skipped: false,
      }],
      skippedLanguages: [],
      blastResult,
    };

    assert.equal(validate(schema, versioned(result)), true);
    assert.equal(validate(schema, {
      schemaVersion: 1,
      error: 'No dependency graph found',
      code: 'NO_GRAPH',
    }), true);
    assert.equal(validate(schema, {
      schemaVersion: 1,
      passed: true,
    }), false);
  });
});
