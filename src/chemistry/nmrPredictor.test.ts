import test from 'node:test';
import assert from 'node:assert/strict';
import { predictNMRFromFormula } from './nmrPredictor';

test('predicts ethanol (CH3CH2OH) accurately with D2O-labile OH and triplet/quartet', () => {
  const res = predictNMRFromFormula('CH3CH2OH');
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.molecularFormula, 'C2H6O');
  assert.equal(res.molecule.carbonPeaks.length, 2);
  assert.equal(res.molecule.protonPeaks.length, 3);

  const methyl = res.molecule.protonPeaks.find((p) => p.integration === 3);
  const ch2 = res.molecule.protonPeaks.find((p) => p.integration === 2);
  const oh = res.molecule.protonPeaks.find((p) => p.disappearsWithD2O);

  assert.ok(methyl && ch2 && oh);
  assert.equal(methyl.splitting, 'Triplet');
  assert.equal(ch2.splitting, 'Quartet');
  assert.equal(oh.splitting, 'Singlet');
  assert.ok(ch2.chemicalShift >= 3.1 && ch2.chemicalShift <= 4.0);
});

test('distinguishes ethyl ethanoate from methyl propanoate by ester orientation', () => {
  const ethylEthanoate = predictNMRFromFormula('CH3COOCH2CH3');
  const methylPropanoate = predictNMRFromFormula('CH3CH2COOCH3');

  assert.equal(ethylEthanoate.ok, true);
  assert.equal(methylPropanoate.ok, true);
  if (!ethylEthanoate.ok || !methylPropanoate.ok) return;

  assert.equal(ethylEthanoate.molecule.protonPeaks.length, 3);
  assert.equal(ethylEthanoate.molecule.carbonPeaks.length, 4);
  assert.equal(methylPropanoate.molecule.protonPeaks.length, 3);
  assert.equal(methylPropanoate.molecule.carbonPeaks.length, 4);

  const eeQuartet = ethylEthanoate.molecule.protonPeaks.find((p) => p.splitting === 'Quartet');
  const mpQuartet = methylPropanoate.molecule.protonPeaks.find((p) => p.splitting === 'Quartet');
  const eeSinglet = ethylEthanoate.molecule.protonPeaks.find((p) => p.splitting === 'Singlet');
  const mpSinglet = methylPropanoate.molecule.protonPeaks.find((p) => p.splitting === 'Singlet');

  assert.ok(eeQuartet && mpQuartet && eeSinglet && mpSinglet);
  // In ethyl ethanoate, quartet is on O side (~4.1 ppm) and singlet is on C=O side (~2.15 ppm)
  assert.ok(eeQuartet.chemicalShift > 3.7);
  assert.ok(eeSinglet.chemicalShift < 2.6);
  // In methyl propanoate, quartet is on C=O side (~2.38 ppm) and singlet is on O side (~3.7 ppm)
  assert.ok(mpQuartet.chemicalShift < 2.6);
  assert.ok(mpSinglet.chemicalShift > 3.5);
});

test('detects symmetry in propanone, ethoxyethane, propan-2-ol, and 2-methylpropan-2-ol', () => {
  const propanone = predictNMRFromFormula('CH3COCH3');
  assert.equal(propanone.ok, true);
  if (propanone.ok) {
    assert.equal(propanone.molecule.protonPeaks.length, 1);
    assert.equal(propanone.molecule.protonPeaks[0].integration, 6);
    assert.equal(propanone.molecule.protonPeaks[0].splitting, 'Singlet');
    assert.equal(propanone.molecule.carbonPeaks.length, 2);
    assert.ok(propanone.molecule.carbonPeaks.some((c) => c.chemicalShift >= 190));
  }

  const ether = predictNMRFromFormula('CH3CH2OCH2CH3');
  assert.equal(ether.ok, true);
  if (ether.ok) {
    assert.equal(ether.molecule.protonPeaks.length, 2);
    assert.equal(ether.molecule.carbonPeaks.length, 2);
  }

  const ipa = predictNMRFromFormula('(CH3)2CHOH');
  assert.equal(ipa.ok, true);
  if (ipa.ok) {
    assert.equal(ipa.molecule.protonPeaks.length, 3);
    assert.equal(ipa.molecule.carbonPeaks.length, 2);
    const septet = ipa.molecule.protonPeaks.find((p) => p.splitting === 'Septet');
    const doublet = ipa.molecule.protonPeaks.find((p) => p.splitting === 'Doublet');
    assert.ok(septet && doublet);
    assert.equal(doublet.integration, 6);
    assert.equal(septet.integration, 1);
  }

  const tBuOH = predictNMRFromFormula('(CH3)3COH');
  assert.equal(tBuOH.ok, true);
  if (tBuOH.ok) {
    assert.equal(tBuOH.molecule.protonPeaks.length, 2);
    assert.equal(tBuOH.molecule.carbonPeaks.length, 2);
    assert.ok(tBuOH.molecule.protonPeaks.some((p) => p.integration === 9 && p.splitting === 'Singlet'));
  }
});

test('handles aldehydes, carboxylic acids, aromatics, alkenes, and nitriles', () => {
  const propanal = predictNMRFromFormula('CH3CH2CHO');
  assert.equal(propanal.ok, true);
  if (propanal.ok) {
    const aldH = propanal.molecule.protonPeaks.find((p) => p.chemicalShift >= 9.0);
    assert.ok(aldH);
    assert.equal(aldH.disappearsWithD2O, false);
  }

  const acid = predictNMRFromFormula('(CH3)2CHCOOH');
  assert.equal(acid.ok, true);
  if (acid.ok) {
    const coohH = acid.molecule.protonPeaks.find((p) => p.chemicalShift >= 10.0);
    assert.ok(coohH);
    assert.equal(coohH.disappearsWithD2O, true);
    assert.ok(acid.molecule.carbonPeaks.some((c) => c.chemicalShift >= 160 && c.chemicalShift <= 185));
  }

  const toluene = predictNMRFromFormula('C6H5CH3');
  assert.equal(toluene.ok, true);
  if (toluene.ok) {
    assert.equal(toluene.molecularFormula, 'C7H8');
    // 1 methyl + 4 aromatic C environments (ipso, ortho, meta, para) = 5
    assert.equal(toluene.molecule.carbonPeaks.length, 5);
  }

  const nitrile = predictNMRFromFormula('CH3CH2CN');
  assert.equal(nitrile.ok, true);
  if (nitrile.ok) {
    assert.ok(nitrile.molecule.carbonPeaks.some((c) => c.chemicalShift >= 110 && c.chemicalShift <= 125));
  }
});

test('returns clean error for empty or invalid formulas', () => {
  const empty = predictNMRFromFormula('   ');
  assert.equal(empty.ok, false);

  const badParens = predictNMRFromFormula('(CH3CH2OH');
  assert.equal(badParens.ok, false);

  const unknown = predictNMRFromFormula('CH3XYZ');
  assert.equal(unknown.ok, false);
});
