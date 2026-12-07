import { describe, expect, it } from 'vitest';
import {
  accessReality,
  accessSummary,
  clockMinutesInZone,
  formatDistanceM,
  formatDuration,
  gateCountdown,
  gateLine,
  parseClockMinutes,
} from './access-reality';

/** 06:00 IST == 00:30 UTC; tests pin the zone explicitly. */
const ist = (hour: number, minute = 0): Date =>
  new Date(Date.UTC(2026, 11, 7, hour - 5, minute - 30));

describe('clock parsing', () => {
  it('parses published HH:MM values', () => {
    expect(parseClockMinutes('06:00')).toBe(360);
    expect(parseClockMinutes('17:00')).toBe(1020);
    expect(parseClockMinutes(' 5:45 ')).toBe(345);
    expect(parseClockMinutes('24:00')).toBe(1440);
  });

  it('rejects malformed or impossible times instead of guessing', () => {
    expect(parseClockMinutes(null)).toBeNull();
    expect(parseClockMinutes('sunrise')).toBeNull();
    expect(parseClockMinutes('25:00')).toBeNull();
    expect(parseClockMinutes('24:30')).toBeNull();
    expect(parseClockMinutes('06:60')).toBeNull();
  });

  it('reads wall-clock minutes in Asia/Kolkata', () => {
    expect(clockMinutesInZone(ist(6, 0), 'Asia/Kolkata')).toBe(360);
    expect(clockMinutesInZone(ist(17, 30), 'Asia/Kolkata')).toBe(1050);
  });
});

describe('gate countdown', () => {
  const window = { opens: '06:00', closes: '17:00' };

  it('reports the time left before closing', () => {
    const gate = gateCountdown(window, ist(16, 30));
    expect(gate.state).toBe('OPEN');
    expect(gate.minutes).toBe(30);
    expect(gateLine(gate)?.en).toBe('Gate closes in 30 min (17:00)');
  });

  it('reports a closed gate with the next opening', () => {
    const gate = gateCountdown(window, ist(18, 0));
    expect(gate.state).toBe('CLOSED');
    expect(gate.minutes).toBe(12 * 60);
    expect(gateLine(gate)?.en).toBe('Gate closed; opens in 12 h (06:00)');
  });

  it('reports before-opening minutes', () => {
    const gate = gateCountdown(window, ist(5, 0));
    expect(gate.state).toBe('BEFORE_OPEN');
    expect(gate.minutes).toBe(60);
    expect(gateLine(gate)?.en).toBe('Gate opens in 1 h (06:00)');
  });

  it('handles a window that crosses midnight', () => {
    const gate = gateCountdown({ opens: '18:00', closes: '02:00' }, ist(23, 0));
    expect(gate.state).toBe('OPEN');
    expect(gate.minutes).toBe(180);
  });

  it('never invents a closing time when only the opening is published', () => {
    const gate = gateCountdown({ opens: '06:00' }, ist(9, 0));
    expect(gate.state).toBe('OPEN');
    expect(gate.minutes).toBeNull();
    expect(gateLine(gate)?.en).toBe('Gate open now');
  });

  it('marks missing windows as unknown', () => {
    const gate = gateCountdown({}, ist(9, 0));
    expect(gate.state).toBe('UNKNOWN');
    expect(gateLine(gate)).toBeNull();
  });
});

describe('access reality copy', () => {
  const siruvani = {
    window: {
      opens: '06:00',
      closes: '17:00',
      permitRequired: true,
      nightDrivingBanned: true,
    },
    lastMile: { surface: 'JEEP' as const, km: 4.2, minutes: 25 },
  };

  it('builds one bilingual line with gate, permit and last mile', () => {
    const reality = accessReality(siruvani, ist(16, 30));
    expect(reality.line.en).toContain('Gate closes in 30 min (17:00)');
    expect(reality.line.en).toContain('permit at the checkpost');
    expect(reality.line.en).toContain('last 4.2 km rough jeep track (25 min)');
    expect(reality.line.en).toContain('no night driving');
    expect(reality.line.ta).toContain('சாவடி');
    expect(reality.line.ta).toContain('அனுமதி');
  });

  it('prints the published window in the share-safe summary', () => {
    expect(accessSummary(siruvani, 'en')).toContain('Gate 06:00–17:00');
    expect(accessSummary(siruvani, 'en')).not.toContain('closes in');
  });

  it('does not fabricate access details when nothing is published', () => {
    expect(accessSummary({ window: null, lastMile: null }, 'en')).toBe('');
  });
});

describe('formatting helpers', () => {
  it('formats durations compactly', () => {
    expect(formatDuration(0).en).toBe('0 min');
    expect(formatDuration(90).en).toBe('1 h 30 min');
    expect(formatDuration(120).en).toBe('2 h');
  });

  it('formats arrival distances', () => {
    expect(formatDistanceM(404, 'en')).toBe('400 m');
    expect(formatDistanceM(1240, 'en')).toBe('1.2 km');
    expect(formatDistanceM(32_000, 'en')).toBe('32 km');
    expect(formatDistanceM(404, 'ta')).toBe('400 மீ');
  });
});
