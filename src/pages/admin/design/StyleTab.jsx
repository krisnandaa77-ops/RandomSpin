import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Field, Segmented } from '../../../components/controls';
import { getTheme } from '../../../config/stageThemes';
import { STAGE_FONTS, getFont } from '../../../config/stageFonts';
import { COLOR_KEYS } from '../../../config/settings';
import { paletteColors, shownColors } from '../../../config/looks';

const MAIN_COLORS = [
  ['colorMain', 'Warna utama'],
  ['colorBase', 'Latar'],
  ['slotBg', 'Kotak nama'],
  ['slotText', 'Nama pemenang'],
];
const MORE_COLORS = [
  ['titleColor', 'Judul'],
  ['prizeTextColor', 'Nama hadiah'],
  ['slotBorder', 'Garis kotak'],
  ['btnColor', 'Tombol mulai'],
];

const ColorInput = ({ label, value, shown, onChange }) => (
  <div className="swatch">
    <label>
      {/* The picker only understands #rrggbb; older saves may contain any CSS colour. */}
      <input type="color" value={/^#[0-9a-f]{6}$/i.test(shown) ? shown : '#000000'} onChange={(e) => onChange(e.target.value)} />
      <span><strong>{label}</strong><small>{value || 'Bawaan'}</small></span>
    </label>
    {value && (
      <button type="button" className="btn btn-icon" onClick={() => onChange('')} aria-label={`Kembalikan warna ${label.toLowerCase()}`} title="Kembalikan"><RotateCcw size={16} /></button>
    )}
  </div>
);

const StyleTab = ({ draft, update }) => {
  const theme = getTheme(draft.theme);
  const font = getFont(draft.font, theme);
  const shown = shownColors(draft);
  const palettes = [{ name: 'Asli' }, ...theme.palettes].map((palette) => ({ name: palette.name, colors: paletteColors(palette) }));
  const isActive = (colors) => COLOR_KEYS.every((key) => draft[key] === colors[key]);

  const renderColors = (fields) => (
    <div className="swatches">
      {fields.map(([key, label]) => (
        <ColorInput key={key} label={label} value={draft[key]} shown={shown[key]} onChange={(value) => update({ [key]: value })} />
      ))}
    </div>
  );

  return (
    <>
      <Field label="Judul di layar" hint="Boleh dikosongkan.">
        {(props) => <input {...props} type="text" value={draft.title} onChange={(e) => update({ title: e.target.value })} placeholder="Contoh: UNDIAN DOORPRIZE" />}
      </Field>

      <section className="subsection">
        <h3>Warna</h3>
        <div className="palettes" role="group" aria-label="Paduan warna">
          {palettes.map(({ name, colors }) => {
            const c = shownColors({ theme: draft.theme, ...colors });
            return (
              <button key={name} type="button" className="palette" aria-pressed={isActive(colors)} onClick={() => update(colors)}>
                <span className="palette-chips" aria-hidden="true">
                  {[c.colorMain, c.colorBase, c.slotBg, c.btnColor].map((color, i) => <i key={i} style={{ background: color }} />)}
                </span>
                {name}
              </button>
            );
          })}
        </div>
        {renderColors(MAIN_COLORS)}
        {theme.background && !draft.backgroundUrl && !draft.colorBase && (
          <small className="field-note">Memilih warna latar mengganti gambar latar bawaan template ini.</small>
        )}
        {draft.backgroundUrl && (
          <small className="field-note">Latar tertutup gambar yang Anda upload.</small>
        )}
        <details className="more">
          <summary>Warna lainnya</summary>
          {renderColors(MORE_COLORS)}
        </details>
      </section>

      <section className="subsection">
        <h3>Huruf</h3>
        <div className="fonts" role="group" aria-label="Huruf">
          {Object.entries(STAGE_FONTS).map(([id, face]) => (
            <button
              key={id}
              type="button"
              className="font"
              aria-pressed={font === id}
              onClick={() => update({ font: id === theme.font ? '' : id })}
            >
              <span style={{ fontFamily: `'${face.family}'`, fontWeight: face.weight, letterSpacing: `${face.tracking}em` }} aria-hidden="true">PEMENANG</span>
              <small>{face.label}{id === theme.font && ', bawaan'}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="subsection">
        <Segmented
          label="Animasi saat mengacak"
          value={draft.progressStyle}
          onChange={(progressStyle) => update({ progressStyle })}
          options={[{ value: 'bar', label: 'Garis berjalan' }, { value: 'runner', label: 'Pelari ke garis finis' }]}
        />
      </section>
    </>
  );
};

export default StyleTab;
