import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ChoiceList, Field, SwitchRow } from '../../components/controls';
import { MAX_NAME } from '../../components/NameDialog';
import NextStep from '../../components/NextStep';
import { useSettingsDraft } from '../../hooks/useSettingsDraft';
import SaveBar from './SaveBar';

// The look of the stage used to be two tabs of this page.
const MOVED = { tema: 'gaya', layar: 'layar' };

const Settings = () => {
  const [params] = useSearchParams();
  const { draft, dirty, update, discard, save } = useSettingsDraft();

  const moved = MOVED[params.get('bagian')];
  if (moved) return <Navigate to={`/admin/design?bagian=${moved}`} replace />;

  return (
    <>
      <header className="page-head page-head-action">
        <div>
          <h1>Aturan undian</h1>
          <p>Bagaimana hadiah diundi, dan siapa yang boleh menang.</p>
        </div>
        <NextStep to="/admin/design" label="Tampilan" />
      </header>

      <div className="columns">
        <section className="panel panel-pad form-stack">
          <h2>Putaran</h2>
          <ChoiceList
            label="Cara mengundi"
            value={draft.drawMode}
            onChange={(drawMode) => update({ drawMode })}
            options={[
              { value: 'prize', label: 'Satu per satu hadiah', hint: 'Setiap hadiah punya putarannya sendiri.' },
              { value: 'session', label: 'Semua hadiah dalam satu sesi sekaligus', hint: 'Satu putaran langsung mengeluarkan semua pemenang sesi itu.' },
            ]}
          />
          <Field label="Lama mengacak (detik)" hint="Operator tetap bisa menekan Berhenti lebih cepat.">
            {(props) => <input {...props} type="number" min="1" max="120" value={draft.spinDuration} className="input-short" onChange={(e) => update({ spinDuration: e.target.value === '' ? '' : Number(e.target.value) })} />}
          </Field>
        </section>

        <section className="panel panel-pad form-stack">
          <h2>Peserta dan acara</h2>
          <div>
            <SwitchRow
              title="Pakai nomor BIB"
              hint={draft.useBib ? 'Nomor BIB tampil di peserta, layar undian, dan daftar pemenang.' : 'Hanya nama yang dipakai. Nomor BIB yang sudah tersimpan tidak terhapus.'}
              checked={draft.useBib}
              onChange={(useBib) => update({ useBib })}
            />
            <SwitchRow
              title="Boleh menang lebih dari sekali"
              hint={draft.allowDuplicate ? 'Pemenang masih bisa menang di hadiah lain.' : 'Yang sudah menang tidak ikut diundi lagi.'}
              checked={draft.allowDuplicate}
              onChange={(allowDuplicate) => update({ allowDuplicate })}
            />
          </div>
          <Field label="Nama acara" hint="Hanya tampil di panel admin. Judul di layar undian ada di halaman Tampilan.">
            {(props) => <input {...props} type="text" value={draft.eventName} maxLength={MAX_NAME} onChange={(e) => update({ eventName: e.target.value })} />}
          </Field>
        </section>
      </div>

      <SaveBar dirty={dirty} onSave={save} onDiscard={discard} />
    </>
  );
};

export default Settings;
