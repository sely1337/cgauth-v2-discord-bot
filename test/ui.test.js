import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { MessageFlags } from 'discord.js';

// ui-prefs.json gerçek data/ klasörüne yazılmasın: testler geçici bir klasör kullanır.
// Bu ortam değişkenleri config.js modülü yüklenmeden önce set edilmeli.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'cgauth-ui-'));

const { guessDevice, trackPresence } = await import('../src/discord/presence.js');
const { setUiMode, uiMode, toContainer, sendView } = await import('../src/discord/ui.js');
const { COLORS, errorModel, licenseModel } = await import('../src/discord/embeds.js');

describe('presence → cihaz tahmini', () => {
  it('yalnız mobilde çevrimiçi kullanıcıyı mobile sayar', () => {
    trackPresence('1', { mobile: 'online' });
    assert.equal(guessDevice('1'), 'mobile');
  });

  it('masaüstü açık, mobil kapalıysa desktop sayar', () => {
    trackPresence('2', { desktop: 'online', mobile: 'offline' });
    assert.equal(guessDevice('2'), 'desktop');
  });

  it('ikisi de açıksa karar veremez (unknown)', () => {
    trackPresence('3', { desktop: 'online', mobile: 'online' });
    assert.equal(guessDevice('3'), 'unknown');
  });

  it('veri yoksa (görünmez/çevrimdışı) unknown', () => {
    trackPresence('4', null);
    assert.equal(guessDevice('4'), 'unknown');
    assert.equal(guessDevice('hic-yok'), 'unknown');
  });
});

describe('görünüm tercihi', () => {
  it('tercih yokken cihaza göre seçilir: mobile → embed, diğerleri → v2', () => {
    assert.equal(uiMode('1'), 'embed');
    assert.equal(uiMode('2'), 'v2');
    assert.equal(uiMode('3'), 'v2');
    assert.equal(uiMode('4'), 'v2');
  });

  it('kullanıcı tercihi tahmini yener; auto tekrar otomatiğe döner', () => {
    setUiMode('1', 'v2');
    assert.equal(uiMode('1'), 'v2');
    setUiMode('1', 'embed');
    assert.equal(uiMode('1'), 'embed');
    setUiMode('1', 'auto');
    assert.equal(uiMode('1'), 'embed'); // telefon → otomatik geri embed
    setUiMode('2', 'auto');
    assert.equal(uiMode('2'), 'v2'); // masaüstü → otomatik v2
  });
});

describe('görünüm modelleri', () => {
  const license = {
    lid: '42', app: 'ake', key: 'AAAA-BBBB-CCCC-DDDD', hwid: '-',
    expires: 'Süresiz', duration: '—', status: 'Aktif', statusKind: 'g',
    usage: 3, note: '—', hasHwid: false,
  };

  it('licenseModel alanları kurar', () => {
    const model = licenseModel(license);
    assert.equal(model.title, '🔑 AAAA-BBBB-CCCC-DDDD');
    assert.equal(model.footer, 'ID: 42');
    assert.ok(model.fields.some((f) => f.name === 'HWID' && f.value === 'Yok'));
    assert.ok(!model.fields.some((f) => f.name === 'Not'));
  });

  it('licenseModel notu ve açıklamayı ekler', () => {
    const model = licenseModel({ ...license, note: 'satış', hasHwid: true, hwid: 'ab12' }, { description: 'd' });
    assert.equal(model.description, 'd');
    assert.ok(model.fields.some((f) => f.name === 'Not' && f.value === 'satış'));
    assert.ok(model.fields.some((f) => f.name === 'HWID' && f.value === 'ab12'));
  });

  it('errorModel metni sarar', () => {
    assert.deepEqual(errorModel('x'), { color: COLORS.err, description: '⚠️ x' });
  });
});

describe('görselleştirme (sendView)', () => {
  it('toContainer geçerli Components V2 JSON üretir', () => {
    const json = toContainer(
      { color: 0x1fd87a, title: 'T', description: 'D', fields: [{ name: 'A', value: '1', inline: true }] },
      [],
    ).toJSON();
    assert.equal(json.type, 17); // Container bileşeni
    assert.ok(json.components.length >= 3); // başlık + açıklama + alanlar
  });

  it('sendView tercihe göre CV2 ya da embed gönderir', async () => {
    const sent = [];
    const interaction = { user: { id: '2' }, editReply: async (payload) => (sent.push(payload), payload) };

    await sendView(interaction, '2', { model: { color: 1, description: 'selam' } });
    assert.ok(sent.at(-1).components?.length);
    assert.equal(sent.at(-1).flags, MessageFlags.IsComponentsV2);

    setUiMode('2', 'embed');
    await sendView(interaction, '2', { model: { color: 1, description: 'selam' } });
    assert.ok(sent.at(-1).embeds?.length);
    assert.ok(!sent.at(-1).flags);
  });

  it('CV2 gönderimi başarısız olursa klasik embed ile yedekler', async () => {
    setUiMode('9', 'v2');
    const sent = [];
    const interaction = {
      user: { id: '9' },
      editReply: async (payload) => {
        if (payload.flags) throw new Error('V2 bu istemcide desteklenmiyor');
        sent.push(payload);
        return payload;
      },
    };
    await sendView(interaction, '9', { model: { color: 1, description: 'selam' } });
    assert.ok(sent.at(-1).embeds?.length);
  });

  it('buton satırları hem CV2 hem embed yolunda taşınır', async () => {
    const sent = [];
    setUiMode('10', 'embed');
    const interaction = { user: { id: '10' }, editReply: async (payload) => (sent.push(payload), payload) };
    const fakeRow = { toJSON: () => ({ type: 1, components: [] }) };
    await sendView(interaction, '10', { model: { color: 1, description: 'selam' }, rows: [fakeRow] });
    assert.deepEqual(sent.at(-1).components, [fakeRow]);
  });
});
