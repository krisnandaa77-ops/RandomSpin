import React, { useState } from 'react';
import Modal from '../../components/Modal';
import { Field } from '../../components/controls';
import { columnLabel, guessColumns, peopleFromSheet, splitDuplicates } from '../../utils/people';

const EXAMPLES = 3;

// Choose sheets and columns of a spreadsheet. Every sheet has its own mapping, because layouts
// often differ between tabs.
const ImportDialog = ({ fileName, sheets: source, useBib, existing, onImport, onClose }) => {
  const [sheets, setSheets] = useState(() => source.map((sheet, i) => ({ ...sheet, ...guessColumns(sheet), included: i === 0 })));
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const update = (index, patch) => setSheets((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const included = sheets.filter((s) => s.included);
  const incomplete = included.some((s) => s.nameIndex === -1);
  const people = included.flatMap((s) => peopleFromSheet(s, useBib));
  const { fresh, duplicates } = splitDuplicates(people, existing);
  const result = skipDuplicates ? fresh : people;

  return (
    <Modal title="Ambil peserta dari file" onClose={onClose} wide>
      <p>
        <strong>{fileName}</strong>.{' '}
        {sheets.length > 1
          ? `File ini punya ${sheets.length} sheet. Centang yang mau dipakai, lalu cek kolomnya.`
          : 'Cek apakah kolom yang dipilih sudah benar.'}
      </p>

      <div className="sheet-list">
        {sheets.map((sheet, index) => {
          const columns = Array.from({ length: sheet.width }, (_, i) => <option key={i} value={i}>{columnLabel(sheet, i)}</option>);
          const examples = peopleFromSheet(sheet, useBib).slice(0, EXAMPLES);
          return (
            <section key={sheet.name} className="sheet">
              {sheets.length > 1 && (
                <label className="check">
                  <input type="checkbox" checked={sheet.included} onChange={(e) => update(index, { included: e.target.checked })} />
                  <strong>{sheet.name}</strong>
                  <span className="muted">{sheet.rows.length} baris</span>
                </label>
              )}
              {sheet.included && (
                <>
                  <div className="form-grid">
                    <Field label="Kolom nama" error={sheet.nameIndex === -1 ? 'Pilih kolom yang berisi nama.' : ''}>
                      {(props) => (
                        <select {...props} value={sheet.nameIndex} onChange={(e) => update(index, { nameIndex: Number(e.target.value) })}>
                          <option value={-1}>Pilih kolom</option>
                          {columns}
                        </select>
                      )}
                    </Field>
                    {useBib && (
                      <Field label="Kolom nomor BIB">
                        {(props) => (
                          <select {...props} value={sheet.bibIndex} onChange={(e) => update(index, { bibIndex: Number(e.target.value) })}>
                            <option value={-1}>Tidak ada</option>
                            {columns}
                          </select>
                        )}
                      </Field>
                    )}
                  </div>
                  <label className="check">
                    <input type="checkbox" checked={sheet.hasHeader} onChange={(e) => update(index, { hasHeader: e.target.checked })} />
                    Baris pertama adalah judul kolom, bukan peserta
                  </label>
                  {examples.length > 0 && (
                    <p className="sheet-example">
                      Contoh hasil: {examples.map((p) => [p.bibNumber, p.name].filter(Boolean).join(' ')).join(', ')}
                    </p>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>

      {duplicates.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
          Lewati {duplicates.length} data yang sama
        </label>
      )}

      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>Batal</button>
        <button type="button" className="btn btn-primary" disabled={incomplete || result.length === 0} onClick={() => onImport(result)}>
          Tambahkan {result.length} peserta
        </button>
      </div>
    </Modal>
  );
};

export default ImportDialog;
