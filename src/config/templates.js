import { DEFAULT_SETTINGS } from './settings';
import { themeLook } from './looks';

const build = (settings) => ({
  ...DEFAULT_SETTINGS,
  ...themeLook(settings.theme),
  ...settings,
});

// A template only decides the starting settings of an event; everything stays editable afterwards.
export const TEMPLATES = [
  {
    id: 'run',
    name: 'Merdeka Run',
    data: 'Nomor BIB dan nama',
    description: 'Nomor BIB tampil besar, nama di bawahnya. Hadiah diundi satu per satu.',
    sampleCount: 3,
    settings: build({ theme: 'bib', useBib: true }),
  },
  {
    id: 'cfd',
    name: 'CFD',
    data: 'Nama saja',
    description: '10 sampai 20 pemenang keluar sekaligus, dengan satu hadiah yang sama atau hadiah berbeda-beda.',
    sampleCount: 15,
    settings: build({ title: 'UNDIAN CFD', theme: 'kupon', drawMode: 'session', numbered: true }),
  },
  {
    id: 'raffle',
    name: 'Undian Biasa',
    data: 'Nama saja',
    description: 'Nama pemenang tampil sangat besar. Cocok untuk 1 sampai 5 pemenang tiap hadiah.',
    sampleCount: 1,
    settings: build({ theme: 'lampu' }),
  },
];

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[2];
