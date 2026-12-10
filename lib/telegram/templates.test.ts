/**
 * Unit tests for the Telegram template functions added in Stage A.
 * No database, no network — pure function tests only.
 */
import { describe, expect, it } from 'vitest';
import {
  renderHelp,
  renderLanguageSelect,
  renderMainMenu,
  renderSettings,
  renderSettingsMenu,
  renderWelcomeBack,
} from './templates';

// ---------------------------------------------------------------------------
// renderLanguageSelect
// ---------------------------------------------------------------------------
describe('renderLanguageSelect', () => {
  it('returns a non-empty bilingual text', () => {
    const { text } = renderLanguageSelect();
    expect(text).toContain('Wild Atlas');
    expect(text).toContain('வைல்ட் அட்லஸுக்கு');
  });

  it('produces exactly two inline keyboard buttons', () => {
    const { keyboard } = renderLanguageSelect();
    const row = keyboard.inline_keyboard[0];
    expect(row).toHaveLength(2);
  });

  it('uses callback_data lang:en and lang:ta', () => {
    const { keyboard } = renderLanguageSelect();
    const [en, ta] = keyboard.inline_keyboard[0];
    expect(en.callback_data).toBe('lang:en');
    expect(ta.callback_data).toBe('lang:ta');
  });
});

// ---------------------------------------------------------------------------
// renderMainMenu
// ---------------------------------------------------------------------------
describe('renderMainMenu', () => {
  it('shows English text when lang is en', () => {
    const { text } = renderMainMenu('en', false);
    expect(text).toContain('Wild Atlas');
    expect(text).toContain('What would you like to do?');
  });

  it('shows Tamil text when lang is ta', () => {
    const { text } = renderMainMenu('ta', false);
    expect(text).toContain('வைல்ட் அட்லஸ்');
  });

  it('shows Pause button when not paused', () => {
    const { keyboard } = renderMainMenu('en', false);
    const allButtons = keyboard.inline_keyboard.flat();
    const pauseBtn = allButtons.find((b) => b.callback_data === 'menu:pause');
    expect(pauseBtn).toBeDefined();
    expect(pauseBtn?.text).toContain('Pause');
  });

  it('shows Resume button when paused', () => {
    const { keyboard } = renderMainMenu('en', true);
    const allButtons = keyboard.inline_keyboard.flat();
    const resumeBtn = allButtons.find((b) => b.callback_data === 'menu:resume');
    expect(resumeBtn).toBeDefined();
    expect(resumeBtn?.text).toContain('Resume');
  });

  it('includes all five expected callback_data values', () => {
    const { keyboard } = renderMainMenu('en', false);
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).toContain('menu:nearby');
    expect(allData).toContain('menu:settings');
    expect(allData).toContain('menu:lang');
    expect(allData).toContain('menu:pause');
    expect(allData).toContain('menu:help');
  });

  it('does not include menu:resume when not paused', () => {
    const { keyboard } = renderMainMenu('en', false);
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).not.toContain('menu:resume');
  });
});

// ---------------------------------------------------------------------------
// renderSettingsMenu
// ---------------------------------------------------------------------------
const baseSettings = {
  radiusM: 10_000,
  notificationsEnabled: true,
  digestMode: true,
  quietStart: null,
  quietEnd: null,
  pausedUntil: null,
  language: 'en' as const,
  linked: true,
};

describe('renderSettingsMenu', () => {
  it('includes the renderSettings text in the output', () => {
    const plain = renderSettings(baseSettings, 'en');
    const { text } = renderSettingsMenu(baseSettings, 'en');
    expect(text).toBe(plain);
  });

  it('marks the current radius with a checkmark', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const radiusRow = keyboard.inline_keyboard[0];
    const active = radiusRow.find((b) => b.callback_data === 'set:radius:10');
    expect(active?.text).toContain('✓');
    const inactive = radiusRow.find((b) => b.callback_data === 'set:radius:5');
    expect(inactive?.text).not.toContain('✓');
  });

  it('produces set:radius:* buttons for 5, 10, 15, 25', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const radiusData = keyboard.inline_keyboard[0].map((b) => b.callback_data);
    expect(radiusData).toEqual(['set:radius:5', 'set:radius:10', 'set:radius:15', 'set:radius:25']);
  });

  it('produces set:notif:on and set:notif:off buttons', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const notifData = keyboard.inline_keyboard[1].map((b) => b.callback_data);
    expect(notifData).toContain('set:notif:on');
    expect(notifData).toContain('set:notif:off');
  });

  it('marks the current language with a checkmark', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const langRow = keyboard.inline_keyboard[2];
    const enBtn = langRow.find((b) => b.callback_data === 'set:lang:en');
    const taBtn = langRow.find((b) => b.callback_data === 'set:lang:ta');
    expect(enBtn?.text).toContain('✓');
    expect(taBtn?.text).not.toContain('✓');
  });

  it('shows Pause button when not paused', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).toContain('menu:pause');
    expect(allData).not.toContain('menu:resume');
  });

  it('shows Resume button when paused', () => {
    const pausedSettings = {
      ...baseSettings,
      pausedUntil: new Date(Date.now() + 60_000).toISOString(),
    };
    const { keyboard } = renderSettingsMenu(pausedSettings, 'en');
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).toContain('menu:resume');
    expect(allData).not.toContain('menu:pause');
  });

  it('includes a back-to-menu button', () => {
    const { keyboard } = renderSettingsMenu(baseSettings, 'en');
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).toContain('menu:main');
  });

  it('renders Tamil labels when lang is ta', () => {
    const { text } = renderSettingsMenu({ ...baseSettings, language: 'ta' }, 'ta');
    expect(text).toContain('உங்கள் அமைப்புகள்');
  });
});

// ---------------------------------------------------------------------------
// renderWelcomeBack
// ---------------------------------------------------------------------------
describe('renderWelcomeBack', () => {
  it('includes a greeting in English', () => {
    const { text } = renderWelcomeBack('en', false);
    expect(text).toContain('Welcome back');
  });

  it('includes a greeting in Tamil', () => {
    const { text } = renderWelcomeBack('ta', false);
    expect(text).toContain('மீண்டும் வரவேற்கிறோம்');
  });

  it('delegates keyboard to renderMainMenu (has menu:nearby)', () => {
    const { keyboard } = renderWelcomeBack('en', false);
    const allData = keyboard.inline_keyboard.flat().map((b) => b.callback_data);
    expect(allData).toContain('menu:nearby');
  });
});

// ---------------------------------------------------------------------------
// Regression: existing renderSettings and renderHelp are unchanged
// ---------------------------------------------------------------------------
describe('renderSettings regression', () => {
  it('returns the same text as before Stage A for English', () => {
    const text = renderSettings(baseSettings, 'en');
    expect(text).toContain('<b>Your settings</b>');
    expect(text).toContain('Radius: 10 km');
    expect(text).toContain('Language: en');
    expect(text).toContain('Telegram: linked');
  });

  it('returns the same text as before Stage A for Tamil', () => {
    const text = renderSettings({ ...baseSettings, language: 'ta' }, 'ta');
    expect(text).toContain('<b>உங்கள் அமைப்புகள்</b>');
    expect(text).toContain('ஆரம்: 10 கி.மீ');
  });
});

describe('renderHelp regression', () => {
  it('contains all seven commands in English', () => {
    const text = renderHelp('en');
    for (const cmd of ['/nearby', '/radius', '/pause', '/resume', '/settings', '/stop', '/help']) {
      expect(text).toContain(cmd);
    }
  });

  it('contains all seven commands in Tamil', () => {
    const text = renderHelp('ta');
    for (const cmd of ['/nearby', '/radius', '/pause', '/resume', '/settings', '/stop', '/help']) {
      expect(text).toContain(cmd);
    }
  });
});
