import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_MOLECULES, getMoleculeById } from './molecules';
import { EXAM_QUESTIONS } from './questions';
import { PROTON_DATA_SHEET, CARBON_DATA_SHEET } from './specData';

test('all curated molecules have valid atom and bond references on every peak', () => {
  assert.ok(CURATED_MOLECULES.length >= 10);

  for (const mol of CURATED_MOLECULES) {
    const atomIds = new Set(mol.atoms.map((a) => a.id));
    const bondIds = new Set(mol.bonds.map((b) => b.id));

    for (const b of mol.bonds) {
      assert.ok(atomIds.has(b.from), `${mol.id}: bond ${b.id} missing from atom ${b.from}`);
      assert.ok(atomIds.has(b.to), `${mol.id}: bond ${b.id} missing to atom ${b.to}`);
    }

    assert.ok(mol.protonPeaks.length > 0, `${mol.id} must have 1H peaks`);
    for (const p of mol.protonPeaks) {
      assert.ok(p.atomIds.length > 0, `${mol.id}/${p.id} missing atomIds`);
      assert.ok(p.bondIds.length > 0, `${mol.id}/${p.id} missing bondIds`);
      for (const aid of p.atomIds) {
        assert.ok(atomIds.has(aid), `${mol.id}/${p.id}: invalid atomId ${aid}`);
      }
      for (const bid of p.bondIds) {
        assert.ok(bondIds.has(bid), `${mol.id}/${p.id}: invalid bondId ${bid}`);
      }
      for (const dbid of p.deshieldingBondIds ?? []) {
        assert.ok(bondIds.has(dbid), `${mol.id}/${p.id}: invalid deshieldingBondId ${dbid}`);
      }
      assert.equal(p.atomIds.length, p.integration, `${mol.id}/${p.id}: integration must match H count`);
    }

    assert.ok(mol.carbonPeaks.length > 0, `${mol.id} must have 13C peaks`);
    for (const c of mol.carbonPeaks) {
      assert.ok(c.atomIds.length > 0, `${mol.id}/${c.id} missing atomIds`);
      assert.ok(c.bondIds.length > 0, `${mol.id}/${c.id} missing bondIds`);
      for (const aid of c.atomIds) {
        assert.ok(atomIds.has(aid), `${mol.id}/${c.id}: invalid atomId ${aid}`);
      }
      for (const bid of c.bondIds) {
        assert.ok(bondIds.has(bid), `${mol.id}/${c.id}: invalid bondId ${bid}`);
      }
      assert.equal(c.atomIds.length, c.carbonCount, `${mol.id}/${c.id}: carbonCount must match C atom count`);
    }
  }
});

test('all exam questions reference valid molecules and valid answer indices', () => {
  assert.ok(EXAM_QUESTIONS.length >= 10);
  for (const q of EXAM_QUESTIONS) {
    assert.ok(q.options.length >= 3, `${q.id} should have at least 3 options`);
    assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `${q.id} invalid correctIndex`);
    assert.ok(q.markScheme.length >= 2, `${q.id} should include detailed mark scheme points`);
    if (q.moleculeId) {
      const mol = getMoleculeById(q.moleculeId);
      assert.ok(mol, `${q.id} references unknown molecule ${q.moleculeId}`);
    }
  }
});

test('AQA, OCR A, and Edexcel data sheet tables have valid numeric bounds', () => {
  for (const entry of [...PROTON_DATA_SHEET, ...CARBON_DATA_SHEET]) {
    for (const board of ['AQA', 'OCR A', 'Edexcel'] as const) {
      const [lo, hi] = entry.ranges[board];
      assert.ok(lo <= hi, `${entry.id} (${board}) has inverted range ${lo}..${hi}`);
    }
  }
});
