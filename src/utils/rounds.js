// A round is everything that comes out of one spin: a single prize, or (drawMode 'session') all
// prizes of a session together. Each winner gets a slot; `record` is null until it is drawn.

export const quotaOf = (prize) => Math.max(1, Math.floor(Number(prize.quota)) || 1);

export const buildRounds = (prizes, winners, drawMode) => {
  const records = new Map();
  for (const winner of winners) {
    if (!records.has(winner.prizeId)) records.set(winner.prizeId, []);
    records.get(winner.prizeId).push(winner);
  }

  const groups = new Map();
  for (const prize of prizes) {
    const id = drawMode === 'session' ? `sesi:${prize.session}` : `hadiah:${prize.id}`;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(prize);
  }

  return [...groups].map(([id, members]) => {
    const slots = members.flatMap((prize) => {
      const drawn = records.get(prize.id) || [];
      const size = Math.max(quotaOf(prize), drawn.length);
      return Array.from({ length: size }, (_, i) => ({ prize, record: drawn[i] || null }));
    });
    const drawn = slots.filter((slot) => slot.record).length;
    return {
      id,
      session: members[0].session,
      prizes: members,
      title: members.map((p) => p.name).join(', '),
      slots,
      drawn,
      done: drawn === slots.length,
    };
  });
};

// Winners somebody should look at: two screens drew without a connection, or the quota was lowered.
// The earlier draw stands, so this goes by time and not by place in the list.
export const findIssues = (prizes, winners, allowDuplicate) => {
  const issues = new Map(); // winner id -> what is wrong
  const perPrize = new Map();
  const people = new Set();
  for (const winner of [...winners].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || 0)) {
    const place = (perPrize.get(winner.prizeId) || 0) + 1;
    perPrize.set(winner.prizeId, place);
    const prize = prizes.find((p) => p.id === winner.prizeId);
    if (prize && place > quotaOf(prize)) issues.set(winner.id, `Melebihi jumlah, hadiah ini untuk ${quotaOf(prize)} orang`);
    if (!allowDuplicate && people.has(winner.participantId)) issues.set(winner.id, 'Sudah menang hadiah lain');
    people.add(winner.participantId);
  }
  return issues;
};

// `count` different entries in random order (partial Fisher-Yates, every entry equally likely).
export const pickRandom = (pool, count) => {
  const items = [...pool];
  const size = Math.min(count, items.length);
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(Math.random() * (items.length - i));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items.slice(0, size);
};
