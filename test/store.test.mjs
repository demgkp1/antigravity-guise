import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CONFIG_ENUMS,
  CONFIG_RANGES,
  DEFAULT_CONFIG,
  HABITAT_MODES,
  normalizeCustomAccent,
  sanitizeConfig,
} from '../src/config/store.mjs';

describe('store extended config schema', () => {
  it('exposes 30 DEFAULT_CONFIG keys and expected defaults for extended and ripple keys', () => {
    assert.equal(Object.keys(DEFAULT_CONFIG).length, 30);
    assert.deepEqual(
      {
        customAccent: DEFAULT_CONFIG.customAccent,
        fontFamily: DEFAULT_CONFIG.fontFamily,
        chatFontScale: DEFAULT_CONFIG.chatFontScale,
        readingWidth: DEFAULT_CONFIG.readingWidth,
        surfaceBlur: DEFAULT_CONFIG.surfaceBlur,
        auraScope: DEFAULT_CONFIG.auraScope,
        auraSpeed: DEFAULT_CONFIG.auraSpeed,
        rippleCharset: DEFAULT_CONFIG.rippleCharset,
        ripplePointer: DEFAULT_CONFIG.ripplePointer,
        reducedMotion: DEFAULT_CONFIG.reducedMotion,
        pulseCompact: DEFAULT_CONFIG.pulseCompact,
        mascotHabitat: DEFAULT_CONFIG.mascotHabitat,
      },
      {
        customAccent: '',
        fontFamily: 'default',
        chatFontScale: 100,
        readingWidth: 'full',
        surfaceBlur: 'standard',
        auraScope: 'all',
        auraSpeed: 'normal',
        rippleCharset: 'alnum',
        ripplePointer: true,
        reducedMotion: 'system',
        pulseCompact: false,
        mascotHabitat: 'auto',
      },
    );
  });

  it('accepts valid values for all 11 new keys in sanitizeConfig', () => {
    const sanitized = sanitizeConfig({
      customAccent: '#10b981',
      fontFamily: 'mono',
      chatFontScale: 112,
      readingWidth: 'focused',
      surfaceBlur: 'rich',
      auraScope: 'chat',
      auraSpeed: 'lively',
      rippleCharset: 'kana',
      reducedMotion: 'on',
      pulseCompact: true,
      mascotHabitat: 'campfire',
    });

    assert.equal(sanitized.customAccent, '#10B981');
    assert.equal(sanitized.fontFamily, 'mono');
    assert.equal(sanitized.chatFontScale, 112);
    assert.equal(sanitized.readingWidth, 'focused');
    assert.equal(sanitized.surfaceBlur, 'rich');
    assert.equal(sanitized.auraScope, 'chat');
    assert.equal(sanitized.auraSpeed, 'lively');
    assert.equal(sanitized.rippleCharset, 'kana');
    assert.equal(sanitized.reducedMotion, 'on');
    assert.equal(sanitized.pulseCompact, true);
    assert.equal(sanitized.mascotHabitat, 'campfire');
  });

  it('clamps chatFontScale within 90..120 and falls back on non-numeric values', () => {
    assert.deepEqual(CONFIG_RANGES.chatFontScale, { min: 90, max: 120, default: 100 });
    assert.equal(sanitizeConfig({ chatFontScale: 50 }).chatFontScale, 90);
    assert.equal(sanitizeConfig({ chatFontScale: 90 }).chatFontScale, 90);
    assert.equal(sanitizeConfig({ chatFontScale: 105.6 }).chatFontScale, 106);
    assert.equal(sanitizeConfig({ chatFontScale: 120 }).chatFontScale, 120);
    assert.equal(sanitizeConfig({ chatFontScale: 200 }).chatFontScale, 120);
    assert.equal(sanitizeConfig({ chatFontScale: 'not-a-number' }).chatFontScale, 100);
  });

  it('normalizes customAccent (#RGB, #RRGGBB, clear/null/off/none, and invalid fallback)', () => {
    assert.equal(normalizeCustomAccent('#abc'), '#AABBCC');
    assert.equal(normalizeCustomAccent(' #10b981 '), '#10B981');
    assert.equal(normalizeCustomAccent(''), '');
    assert.equal(normalizeCustomAccent(null), '');
    assert.equal(normalizeCustomAccent('off'), '');
    assert.equal(normalizeCustomAccent('NONE'), '');
    assert.equal(normalizeCustomAccent('invalid'), '');
    assert.equal(normalizeCustomAccent('invalid', '#112233'), '#112233');
    assert.equal(normalizeCustomAccent('#12345'), '');

    assert.equal(sanitizeConfig({ customAccent: '#abc' }).customAccent, '#AABBCC');
    assert.equal(sanitizeConfig({ customAccent: '#10b981' }).customAccent, '#10B981');
    assert.equal(sanitizeConfig({ customAccent: 'not-a-color' }).customAccent, '');
    assert.equal(
      sanitizeConfig({ customAccent: 'not-a-color' }, { customAccent: '#3B82F6' }).customAccent,
      '#3B82F6',
    );
    assert.equal(
      sanitizeConfig({ customAccent: 'off' }, { customAccent: '#3B82F6' }).customAccent,
      '',
    );
  });

  it('validates mascotHabitat modes including off and campfire and falls back on invalid enums', () => {
    assert.ok(HABITAT_MODES.includes('off'));
    assert.ok(HABITAT_MODES.includes('campfire'));
    assert.equal(CONFIG_ENUMS.mascotHabitat, HABITAT_MODES);

    for (const mode of HABITAT_MODES) {
      assert.equal(sanitizeConfig({ mascotHabitat: mode }).mascotHabitat, mode);
    }

    const fallback = sanitizeConfig({
      fontFamily: 'comic-sans',
      readingWidth: 'giant',
      surfaceBlur: 'ultra',
      auraScope: 'sidebar',
      auraSpeed: 'turbo',
      rippleCharset: 'emoji',
      reducedMotion: 'maybe',
      pulseCompact: 'invalid-bool',
      mascotHabitat: 'volcano',
    });

    assert.equal(fallback.fontFamily, DEFAULT_CONFIG.fontFamily);
    assert.equal(fallback.readingWidth, DEFAULT_CONFIG.readingWidth);
    assert.equal(fallback.surfaceBlur, DEFAULT_CONFIG.surfaceBlur);
    assert.equal(fallback.auraScope, DEFAULT_CONFIG.auraScope);
    assert.equal(fallback.auraSpeed, DEFAULT_CONFIG.auraSpeed);
    assert.equal(fallback.rippleCharset, DEFAULT_CONFIG.rippleCharset);
    assert.equal(fallback.reducedMotion, DEFAULT_CONFIG.reducedMotion);
    assert.equal(fallback.pulseCompact, DEFAULT_CONFIG.pulseCompact);
    assert.equal(fallback.mascotHabitat, DEFAULT_CONFIG.mascotHabitat);
  });

  it('validates rippleStyle, rippleScope, rippleDensity, rippleSpeed, ripplePointer, and rippleInteractiveOnly defaults, valid values, and invalid fallbacks', () => {
    assert.deepEqual(
      {
        rippleStyle: DEFAULT_CONFIG.rippleStyle,
        rippleScope: DEFAULT_CONFIG.rippleScope,
        rippleDensity: DEFAULT_CONFIG.rippleDensity,
        rippleSpeed: DEFAULT_CONFIG.rippleSpeed,
        ripplePointer: DEFAULT_CONFIG.ripplePointer,
        rippleInteractiveOnly: DEFAULT_CONFIG.rippleInteractiveOnly,
      },
      {
        rippleStyle: 'ripple',
        rippleScope: 'all',
        rippleDensity: 'normal',
        rippleSpeed: 'normal',
        ripplePointer: true,
        rippleInteractiveOnly: false,
      },
    );

    assert.deepEqual(CONFIG_ENUMS.rippleStyle, ['ripple', 'stardust', 'rain', 'constellation']);
    assert.deepEqual(CONFIG_ENUMS.rippleScope, ['all', 'home', 'chat']);
    assert.deepEqual(CONFIG_ENUMS.rippleDensity, ['sparse', 'normal', 'dense']);
    assert.deepEqual(CONFIG_ENUMS.rippleSpeed, ['calm', 'normal', 'lively']);

    for (const style of CONFIG_ENUMS.rippleStyle) {
      assert.equal(sanitizeConfig({ rippleStyle: ` ${style.toUpperCase()} ` }).rippleStyle, style);
    }
    for (const scope of CONFIG_ENUMS.rippleScope) {
      assert.equal(sanitizeConfig({ rippleScope: ` ${scope.toUpperCase()} ` }).rippleScope, scope);
    }
    for (const density of CONFIG_ENUMS.rippleDensity) {
      assert.equal(sanitizeConfig({ rippleDensity: ` ${density.toUpperCase()} ` }).rippleDensity, density);
    }
    for (const speed of CONFIG_ENUMS.rippleSpeed) {
      assert.equal(sanitizeConfig({ rippleSpeed: ` ${speed.toUpperCase()} ` }).rippleSpeed, speed);
    }

    assert.equal(sanitizeConfig({ ripplePointer: true }).ripplePointer, true);
    assert.equal(sanitizeConfig({ ripplePointer: false }).ripplePointer, false);
    assert.equal(sanitizeConfig({ ripplePointer: 'yes' }).ripplePointer, true);
    assert.equal(sanitizeConfig({ ripplePointer: null }).ripplePointer, true);
    assert.equal(sanitizeConfig({ ripplePointer: 1 }).ripplePointer, true);
    assert.equal(sanitizeConfig({ ripplePointer: 0 }).ripplePointer, true);
    assert.equal(sanitizeConfig({ ripplePointer: 'yes' }, { ripplePointer: false }).ripplePointer, false);
    assert.equal(sanitizeConfig({ ripplePointer: null }, { ripplePointer: false }).ripplePointer, false);
    assert.equal(sanitizeConfig({ ripplePointer: 42 }, { ripplePointer: false }).ripplePointer, false);

    assert.equal(sanitizeConfig({ rippleInteractiveOnly: true }).rippleInteractiveOnly, true);
    assert.equal(sanitizeConfig({ rippleInteractiveOnly: 'on' }).rippleInteractiveOnly, true);
    assert.equal(sanitizeConfig({ rippleInteractiveOnly: '1' }).rippleInteractiveOnly, true);
    assert.equal(sanitizeConfig({ rippleInteractiveOnly: false }).rippleInteractiveOnly, false);
    assert.equal(sanitizeConfig({ rippleInteractiveOnly: 'off' }).rippleInteractiveOnly, false);
    assert.equal(sanitizeConfig({ rippleInteractiveOnly: '0' }).rippleInteractiveOnly, false);

    const invalid = sanitizeConfig({
      rippleStyle: 'fireworks',
      rippleScope: 'sidebar',
      rippleDensity: 'extreme',
      rippleSpeed: 'turbo',
      ripplePointer: 'yes',
      rippleInteractiveOnly: 'maybe',
    });
    assert.equal(invalid.rippleStyle, DEFAULT_CONFIG.rippleStyle);
    assert.equal(invalid.rippleScope, DEFAULT_CONFIG.rippleScope);
    assert.equal(invalid.rippleDensity, DEFAULT_CONFIG.rippleDensity);
    assert.equal(invalid.rippleSpeed, DEFAULT_CONFIG.rippleSpeed);
    assert.equal(invalid.ripplePointer, DEFAULT_CONFIG.ripplePointer);
    assert.equal(invalid.rippleInteractiveOnly, DEFAULT_CONFIG.rippleInteractiveOnly);

    const withBase = sanitizeConfig(
      {
        rippleStyle: 123,
        rippleScope: null,
        rippleDensity: 'invalid',
        rippleSpeed: false,
        ripplePointer: 99,
        rippleInteractiveOnly: 42,
      },
      {
        rippleStyle: 'constellation',
        rippleScope: 'chat',
        rippleDensity: 'dense',
        rippleSpeed: 'lively',
        ripplePointer: false,
        rippleInteractiveOnly: true,
      },
    );
    assert.equal(withBase.rippleStyle, 'constellation');
    assert.equal(withBase.rippleScope, 'chat');
    assert.equal(withBase.rippleDensity, 'dense');
    assert.equal(withBase.rippleSpeed, 'lively');
    assert.equal(withBase.ripplePointer, false);
    assert.equal(withBase.rippleInteractiveOnly, true);
  });

  it('keeps tokens.css and surfaces.css free of unconditional font and smoothing overrides in default mode', () => {
    const testDir = path.dirname(fileURLToPath(import.meta.url));
    const rootDir = path.resolve(testDir, '..');
    const tokensCss = fs.readFileSync(path.join(rootDir, 'src/browser/skin/tokens.css'), 'utf8');
    const surfacesCss = fs.readFileSync(path.join(rootDir, 'src/browser/skin/surfaces.css'), 'utf8');

    const baseTokensEnd = tokensCss.indexOf('[data-guise-font="system"]');
    assert.ok(baseTokensEnd > 0);
    const baseTokensBlock = tokensCss.slice(0, baseTokensEnd);
    assert.doesNotMatch(baseTokensBlock, /--font-sans\s*:/);
    assert.doesNotMatch(baseTokensBlock, /--font-mono\s*:/);
    assert.doesNotMatch(baseTokensBlock, /--guise-font-sans\s*:/);
    assert.doesNotMatch(baseTokensBlock, /--guise-font-mono\s*:/);

    const bodyMatch = surfacesCss.match(
      /html\[data-agy-guise="1"\]\s+body:not\(\[data-has-browser-hole="true"\]\)\s*\{([^}]*)\}/,
    );
    assert.ok(bodyMatch, 'expected base body surface rule');
    assert.doesNotMatch(bodyMatch[1], /font-family\s*:/);
    assert.doesNotMatch(bodyMatch[1], /-webkit-font-smoothing\s*:/);
    assert.doesNotMatch(surfacesCss, /-webkit-font-smoothing\s*:\s*antialiased/);

    assert.match(
      surfacesCss,
      /html\[data-agy-guise="1"\]\[data-guise-font\]:not\(\[data-guise-font="default"\]\)\s+body:not\(\[data-has-browser-hole="true"\]\)\s*\{[^}]*font-family:\s*var\(--guise-font-sans\)\s*!important;/,
    );
    assert.match(
      surfacesCss,
      /html\[data-agy-guise="1"\]\[data-guise-font="mono"\]\s+code,\s*[\r\n]+\s*html\[data-agy-guise="1"\]\[data-guise-font="mono"\]\s+kbd,\s*[\r\n]+\s*html\[data-agy-guise="1"\]\[data-guise-font="mono"\]\s+samp\s*\{[^}]*font-family:\s*var\(--guise-font-mono\);/,
    );
    assert.doesNotMatch(
      surfacesCss,
      /html\[data-agy-guise="1"\]\s+code,/,
    );

    const preBaseMatch = surfacesCss.match(
      /html\[data-agy-guise="1"\]\s+pre:not\(\[data-has-browser-hole="true"\]\):not\(:has\(> div:is\(\.border,\s*\.bg-muted\)\)\),\s*[\r\n]+\s*html\[data-agy-guise="1"\]\s+\.code-block:not\(\[data-has-browser-hole="true"\]\)\s*\{([^}]*)\}/,
    );
    assert.ok(preBaseMatch, 'expected base pre/.code-block surface rule');
    assert.doesNotMatch(preBaseMatch[1], /font-family\s*:/);
    assert.match(
      surfacesCss,
      /html\[data-agy-guise="1"\]\[data-guise-font="mono"\]\s+pre:not\(\[data-has-browser-hole="true"\]\):not\(:has\(> div:is\(\.border,\s*\.bg-muted\)\)\),\s*[\r\n]+\s*html\[data-agy-guise="1"\]\[data-guise-font="mono"\]\s+\.code-block:not\(\[data-has-browser-hole="true"\]\)\s*\{[^}]*font-family:\s*var\(--guise-font-mono\);/,
    );

    const projectHeaderMatch = surfacesCss.match(
      /html\[data-agy-guise="1"\]\s+button\[data-testid="project-header"\]:not\(\[data-has-browser-hole="true"\]\)\s*\{([^}]*)\}/,
    );
    assert.ok(projectHeaderMatch, 'expected project-header surface rule');
    assert.doesNotMatch(projectHeaderMatch[1], /font-size\s*:/);
  });
});
