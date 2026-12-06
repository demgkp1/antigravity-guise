import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CONFIG_ENUMS,
  DEFAULT_CONFIG,
  readConfig,
  resetConfig,
  sanitizeConfig,
  writeConfig,
} from '../src/config/store.mjs';

describe('config/store', () => {
  it('returns defaults when config file does not exist', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-cfg-'));
    try {
      const cfgPath = path.join(tmpDir, 'config.json');
      assert.deepEqual(readConfig(cfgPath), DEFAULT_CONFIG);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('strips UTF-8 BOM and falls back invalid values to defaults', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-cfg-bom-'));
    try {
      const cfgPath = path.join(tmpDir, 'config.json');
      const raw =
        '\uFEFF' +
        JSON.stringify({
          theme: 'WARM',
          accent: 'invalid-accent',
          corners: 'sharp',
          bubbleStyle: 'AURA',
          prismRim: 'false',
          bottomAura: 123,
          auraBrightness: 250,
          auraHeight: 4,
          auraTone: 'NEON',
          chatRipple: 'FULL',
          streamFeather: 'off',
          mascot: 'dual',
          pulseSkin: 'off',
        });
      fs.writeFileSync(cfgPath, raw, 'utf8');

      assert.deepEqual(readConfig(cfgPath), {
        ...DEFAULT_CONFIG,
        theme: 'warm',
        accent: 'cobalt', // fallback
        corners: 'sharp',
        bubbleStyle: 'aura',
        prismRim: false,
        bottomAura: true, // fallback
        auraBrightness: 100, // clamped
        auraHeight: 16, // clamped
        auraTone: 'neon',
        chatRipple: 'full',
        streamFeather: false,
        mascot: 'crab',
        pulseSkin: false,
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('atomically merges patches with writeConfig and leaves no temp files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-cfg-write-'));
    try {
      const cfgPath = path.join(tmpDir, 'config.json');

      const first = writeConfig({ theme: 'light', accent: 'iris', auraBrightness: 82 }, cfgPath);
      assert.equal(first.theme, 'light');
      assert.equal(first.accent, 'iris');
      assert.equal(first.auraBrightness, 82);
      assert.equal(first.mascot, 'quad-minis');

      const second = writeConfig(
        {
          mascot: 'off',
          pulseSkin: false,
          bubbleStyle: 'glass',
          auraHeight: 40,
          auraTone: 'warm',
          chatRipple: 'medium',
          streamFeather: false,
        },
        cfgPath,
      );
      assert.deepEqual(second, {
        ...DEFAULT_CONFIG,
        theme: 'light',
        accent: 'iris',
        bubbleStyle: 'glass',
        auraBrightness: 82,
        auraHeight: 40,
        auraTone: 'warm',
        chatRipple: 'medium',
        streamFeather: false,
        mascot: 'off',
        pulseSkin: false,
      });

      assert.deepEqual(readConfig(cfgPath), second);
      const files = fs.readdirSync(tmpDir);
      assert.deepEqual(files, ['config.json']);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('resets config back to defaults with resetConfig', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-cfg-reset-'));
    try {
      const cfgPath = path.join(tmpDir, 'config.json');
      writeConfig(
        {
          theme: 'warm',
          accent: 'amber',
          bubbleStyle: 'aura',
          auraBrightness: 25,
          auraHeight: 44,
          auraTone: 'iris',
          chatRipple: 'off',
          streamFeather: false,
          mascot: 'dual',
          prismRim: false,
        },
        cfgPath,
      );
      const reset = resetConfig(cfgPath);
      assert.deepEqual(reset, DEFAULT_CONFIG);
      assert.deepEqual(readConfig(cfgPath), DEFAULT_CONFIG);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('clamps auraBrightness (0..100) and auraHeight (16..48) and falls back non-numbers', () => {
    assert.equal(sanitizeConfig({ auraBrightness: -15 }).auraBrightness, 0);
    assert.equal(sanitizeConfig({ auraBrightness: 145 }).auraBrightness, 100);
    assert.equal(sanitizeConfig({ auraBrightness: 42.6 }).auraBrightness, 43);
    assert.equal(sanitizeConfig({ auraBrightness: '80' }).auraBrightness, 80);
    for (const bad of ['abc', '', null, undefined, NaN, Infinity, {}]) {
      assert.equal(sanitizeConfig({ auraBrightness: bad }).auraBrightness, 65);
    }

    assert.equal(sanitizeConfig({ auraHeight: 5 }).auraHeight, 16);
    assert.equal(sanitizeConfig({ auraHeight: 99 }).auraHeight, 48);
    assert.equal(sanitizeConfig({ auraHeight: 24.4 }).auraHeight, 24);
    assert.equal(sanitizeConfig({ auraHeight: '38' }).auraHeight, 38);
    for (const bad of ['tall', '', null, undefined, NaN, -Infinity, []]) {
      assert.equal(sanitizeConfig({ auraHeight: bad }).auraHeight, 32);
    }
  });

  it('validates auraTone, chatRipple, bubbleStyle, and streamFeather enums and booleans', () => {
    for (const tone of CONFIG_ENUMS.auraTone) {
      assert.equal(sanitizeConfig({ auraTone: ` ${tone.toUpperCase()} ` }).auraTone, tone);
    }
    assert.equal(sanitizeConfig({ auraTone: 'rainbow' }).auraTone, 'follow');

    for (const ripple of CONFIG_ENUMS.chatRipple) {
      assert.equal(sanitizeConfig({ chatRipple: ripple.toUpperCase() }).chatRipple, ripple);
    }
    assert.equal(sanitizeConfig({ chatRipple: 'extreme' }).chatRipple, 'subtle');

    for (const bubble of CONFIG_ENUMS.bubbleStyle) {
      assert.equal(sanitizeConfig({ bubbleStyle: bubble.toUpperCase() }).bubbleStyle, bubble);
    }
    assert.equal(sanitizeConfig({ bubbleStyle: 'solid' }).bubbleStyle, 'prism');

    assert.equal(sanitizeConfig({ streamFeather: false }).streamFeather, false);
    assert.equal(sanitizeConfig({ streamFeather: 'off' }).streamFeather, false);
    assert.equal(sanitizeConfig({ streamFeather: '0' }).streamFeather, false);
    assert.equal(sanitizeConfig({ streamFeather: 'on' }).streamFeather, true);
    assert.equal(sanitizeConfig({ streamFeather: 'invalid' }).streamFeather, true);
  });

  it('validates mascot presets, custom rosters, folding, and invalid fallbacks', () => {
    assert.equal(DEFAULT_CONFIG.mascot, 'quad-minis');
    assert.equal(sanitizeConfig({}).mascot, 'quad-minis');

    for (const mode of ['off', 'crab', 'minis', 'quad', 'quad-minis']) {
      assert.equal(sanitizeConfig({ mascot: mode }).mascot, mode);
    }
    assert.equal(sanitizeConfig({ mascot: 'dual' }).mascot, 'crab');
    assert.equal(sanitizeConfig({ mascot: false }).mascot, 'off');
    assert.equal(sanitizeConfig({ mascot: 'none' }).mascot, 'off');

    assert.equal(sanitizeConfig({ mascot: 'r:c1,d1+m' }).mascot, 'r:c1,d1+m');
    assert.equal(sanitizeConfig({ mascot: ' r:D2,C3+m ' }).mascot, 'r:c1,d1+m');
    assert.equal(sanitizeConfig({ mascot: 'r:d1' }).mascot, 'r:d1');
    assert.equal(sanitizeConfig({ mascot: 'r:+m' }).mascot, 'r:+m');

    // Custom slots fold into standard presets when matching
    assert.equal(sanitizeConfig({ mascot: 'r:c0,k0' }).mascot, 'off');
    assert.equal(sanitizeConfig({ mascot: 'r:c1,k1' }).mascot, 'crab');
    assert.equal(sanitizeConfig({ mascot: 'r:c1,k1+m' }).mascot, 'minis');
    assert.equal(sanitizeConfig({ mascot: 'r:c1,k1,d1,w1' }).mascot, 'quad');
    assert.equal(sanitizeConfig({ mascot: 'r:c1,k1,d1,w1+m' }).mascot, 'quad-minis');

    // Invalid formats fall back to default ('quad-minis')
    for (const bad of ['unknown', 'r:x1', 'r:c1,c1', 'r:c5', 'r:c2,k2,d2,w1', 'r:c1+x', 123, null]) {
      assert.equal(sanitizeConfig({ mascot: bad }).mascot, 'quad-minis');
    }
    assert.equal('features' in sanitizeConfig({ features: { mascot: false }, mascot: 'dual' }), false);
    assert.equal(sanitizeConfig({ features: { mascot: false }, mascot: 'dual' }).mascot, 'crab');
  });
});
