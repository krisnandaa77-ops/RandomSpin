import React from 'react';
import { Link } from 'react-router-dom';
import { ChoiceList, Field, Segmented, SwitchRow } from '../../../components/controls';
import { SCREEN_PRESETS, MIN_SCREEN, MAX_SCREEN, isValidScreenSide } from '../../../config/settings';
import { buildRounds } from '../../../utils/rounds';

const PresetShape = ({ width, height }) => {
  const scale = 28 / Math.max(width, height);
  return <span className="preset-shape"><span style={{ width: Math.max(6, width * scale), height: Math.max(6, height * scale) }} /></span>;
};

const Preset = ({ label, detail, width, height, active, onClick }) => (
  <button type="button" className="preset" aria-pressed={active} onClick={onClick}>
    <PresetShape width={width} height={height} />
    <span><strong>{label}</strong><small>{detail}</small></span>
  </button>
);

const ScreenTab = ({ draft, update, sizeValid, prizes, onColumns }) => {
  const custom = draft.screenMode === 'custom';
  const columns = Number(draft.gridColumns) || 0;
  const mostWinners = Math.max(0, ...buildRounds(prizes, [], draft.drawMode).map((r) => r.slots.length));
  const setSide = (key) => (e) => update({ screenMode: 'custom', [key]: e.target.value === '' ? '' : Number(e.target.value) });
  return (
    <>
      <div className="field">
        <span className="field-label">Ukuran layar</span>
        <div className="preset-grid">
          <Preset label="Otomatis" detail="Ikuti layar" width={16} height={10} active={!custom} onClick={() => update({ screenMode: 'auto' })} />
          {SCREEN_PRESETS.map((p) => (
            <Preset
              key={p.label}
              {...p}
              detail={`${p.width} × ${p.height}`}
              active={custom && draft.screenWidth === p.width && draft.screenHeight === p.height}
              onClick={() => update({ screenMode: 'custom', screenWidth: p.width, screenHeight: p.height })}
            />
          ))}
        </div>
      </div>
      <div className="form-grid">
        <Field label="Lebar (piksel)" error={custom && !isValidScreenSide(draft.screenWidth) ? `Isi angka ${MIN_SCREEN} sampai ${MAX_SCREEN}.` : ''}>
          {(props) => <input {...props} type="number" name="screenWidth" value={draft.screenWidth} onChange={setSide('screenWidth')} min={MIN_SCREEN} max={MAX_SCREEN} />}
        </Field>
        <Field label="Tinggi (piksel)" error={custom && !isValidScreenSide(draft.screenHeight) ? `Isi angka ${MIN_SCREEN} sampai ${MAX_SCREEN}.` : ''}>
          {(props) => <input {...props} type="number" name="screenHeight" value={draft.screenHeight} onChange={setSide('screenHeight')} min={MIN_SCREEN} max={MAX_SCREEN} />}
        </Field>
      </div>
      {custom && sizeValid && (
        <ChoiceList
          label="Penempatan di monitor"
          value={draft.screenFit}
          onChange={(screenFit) => update({ screenFit })}
          options={[
            { value: 'fit', label: 'Skala otomatis', hint: 'Diperbesar atau diperkecil sampai pas di monitor.' },
            { value: 'native', label: 'Piksel asli 1:1', hint: 'Mulai dari pojok kiri atas, untuk videotron yang mengambil sebagian monitor. Tekan F11.' },
          ]}
        />
      )}
      <Segmented
        label="Nama per baris"
        value={columns}
        onChange={(gridColumns) => { update({ gridColumns }); onColumns(gridColumns); }}
        hint={mostWinners > 0 && columns > mostWinners ? (
          <>Ini hanya mengatur susunan nama. Sekali acak paling banyak {mostWinners} pemenang, jadi di layar undian barisnya belum penuh. <Link to="/admin/prizes">Ubah jumlah pemenang di Hadiah</Link></>
        ) : (
          <>Berapa nama yang berjajar ke samping. Jumlah pemenang diatur di <Link to="/admin/prizes">Hadiah</Link>.</>
        )}
        options={[{ value: 0, label: 'Otomatis' }, ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => ({ value: n, label: String(n) }))]}
      />
      <SwitchRow
        title="Nomor urut pemenang"
        hint="Angka 1, 2, 3 di depan nama. Membantu saat pemenangnya banyak."
        checked={draft.numbered}
        onChange={(numbered) => update({ numbered })}
      />
    </>
  );
};

export default ScreenTab;
