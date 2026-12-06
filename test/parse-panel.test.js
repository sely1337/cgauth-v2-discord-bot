import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeKey, parsePanel } from '../src/cgauth/client.js';

// Lisans sayfasının kritik parçalarını içeren küçük bir örnek sayfa.
const html = `<!doctype html><html><body><div id="main">
<div class="flash-err">Bu lisans zaten banlı.</div>
<div class="sidebar-bottom"><div class="user-tile"><div class="avatar">T</div><div class="u-email">op@example.com</div></div></div>
<form action="/user/?p=licenses" method="post"><input type="hidden" name="_csrf" value="tok123"><input type="hidden" name="do" value="create_license"><select name="app_id"><option value="ake_f8411e76">ake</option><option value="jantiapp_76d43cf3">jantiapp</option></select></form>
<table><tbody>
<tr>
<td><input type="checkbox" name="selected_ids[]" value="3747" class="lic-chk"></td>
<td>ake</td>
<td><div class="key-row"><span class="key-val mono">2HYR-ZRC3-YKM8-TPZG</span></div></td>
<td><span class="mono">78a0c2352684…</span></td>
<td style="font-size:12px">01.12.2026 18:47</td>
<td>2 gün</td>
<td><span class="badge badge-g">Aktif</span></td>
<td style="text-align:center">679</td>
<td title="gameplay">gameplay</td>
<td>
<form method="post"><input type="hidden" name="_csrf" value="tok123"><input type="hidden" name="do" value="freeze_license"><input type="hidden" name="lid" value="3747"></form>
<form method="post"><input type="hidden" name="_csrf" value="tok123"><input type="hidden" name="do" value="hwid_reset"><input type="hidden" name="lid" value="3747"></form>
<form method="post"><input type="hidden" name="_csrf" value="tok123"><input type="hidden" name="do" value="delete_license"><input type="hidden" name="lid" value="3747"></form>
</td>
</tr>
<tr>
<td><input type="checkbox" name="selected_ids[]" value="2076" class="lic-chk"></td>
<td>jantiapp</td>
<td><div class="key-row"><span class="key-val mono">HU2S-DB7Q-KR68-VWSX</span></div></td>
<td>-</td>
<td>Süresiz</td>
<td>—</td>
<td><span class="badge badge-a">Süresi Doldu</span></td>
<td style="text-align:center">154</td>
<td>—</td>
<td>
<form method="post"><input type="hidden" name="_csrf" value="tok123"><input type="hidden" name="do" value="freeze_license"><input type="hidden" name="lid" value="2076"></form>
</td>
</tr>
</tbody></table>
</div></body></html>`;

describe('parsePanel', () => {
  const panel = parsePanel(html);

  it('csrf, hesap ve uygulamaları okur', () => {
    assert.equal(panel.csrf, 'tok123');
    assert.equal(panel.account, 'op@example.com');
    assert.deepEqual(panel.apps.map((a) => a.id), ['ake_f8411e76', 'jantiapp_76d43cf3']);
    assert.deepEqual(panel.apps.map((a) => a.name), ['ake', 'jantiapp']);
  });

  it('satırları tüm alanlarıyla okur', () => {
    assert.equal(panel.licenses.length, 2);
    const first = panel.licenses[0];
    assert.equal(first.lid, '3747');
    assert.equal(first.key, '2HYR-ZRC3-YKM8-TPZG');
    assert.equal(first.app, 'ake');
    assert.equal(first.hwid, '78a0c2352684…');
    assert.equal(first.expires, '01.12.2026 18:47');
    assert.equal(first.duration, '2 gün');
    assert.equal(first.status, 'Aktif');
    assert.equal(first.statusKind, 'g');
    assert.equal(first.usage, 679);
    assert.equal(first.note, 'gameplay');
    assert.equal(first.hasHwid, true);

    const second = panel.licenses[1];
    assert.equal(second.lid, '2076');
    assert.equal(second.hasHwid, false);
    assert.equal(second.statusKind, 'a');
    assert.equal(second.status, 'Süresi Doldu');
  });

  it('flash mesajını okur', () => {
    assert.deepEqual(panel.flash, { type: 'err', text: 'Bu lisans zaten banlı.' });
  });
});

describe('normalizeKey', () => {
  it('boşluklu / tireli / küçük harfli girdiyi panel biçimine çevirir', () => {
    assert.equal(normalizeKey('2hyr zrc3 ykm8 tpzg'), '2HYR-ZRC3-YKM8-TPZG');
    assert.equal(normalizeKey('2hyrzrc3ykm8tpzg'), '2HYR-ZRC3-YKM8-TPZG');
    assert.equal(normalizeKey('2HYR-ZRC3-YKM8-TPZG'), '2HYR-ZRC3-YKM8-TPZG');
  });

  it('diğer girdilere dokunmaz (lid, bozuk key)', () => {
    assert.equal(normalizeKey('3747'), '3747');
    assert.equal(normalizeKey('XX'), 'XX');
    assert.equal(normalizeKey(''), '');
  });
});
