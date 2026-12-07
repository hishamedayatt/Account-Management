import { useEffect, useState } from 'react';

const noSections = { acc: false, proc: false };

export function PermissionsPanel({ access, sections }) {
  const { database, directory, permissions, person } = access;
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [profiles, setProfiles] = useState({});
  const [matches, setMatches] = useState([]);
  const [status, setStatus] = useState('');
  const [confirmRemoval, setConfirmRemoval] = useState(null);
  const members = Object.entries(permissions).filter(([, member]) => member?.sections);
  const ids = members.map(([id]) => id).join(',');

  useEffect(() => {
    let active = true;
    if (ids) directory.profiles(ids.split(',')).then((data) => active && setProfiles(data)).catch(() => {});
    return () => { active = false; };
  }, [directory, ids]);

  useEffect(() => {
    if (!query.trim()) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const results = await directory.search(query.trim());
        if (active) setMatches(results.filter(({ id }) => id && id !== person.id).slice(0, 8));
      } catch {
        if (active) setMatches([]);
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [directory, person.id, query]);

  async function save(id, sectionValues, memberEmail) {
    try {
      const record = { sections: sectionValues, updatedAt: new Date().toISOString() };
      if (memberEmail) record.email = memberEmail;
      await database.collection('perms').doc(id).set(record);
      setStatus('تم حفظ الصلاحيات');
      return true;
    } catch {
      setStatus('تعذّر حفظ الصلاحيات.');
      return false;
    }
  }

  async function addByEmail(event) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    const id = `em_${address.replace(/[^a-z0-9]/g, '_')}`;
    if (permissions[id]) return setStatus('الإيميل مضاف مسبقاً');
    if (await save(id, noSections, address)) setEmail('');
  }

  async function remove(id) {
    if (confirmRemoval !== id) return setConfirmRemoval(id);
    try {
      await database.collection('perms').doc(id).delete();
      setStatus('تمت الإزالة');
    } catch {
      setStatus('تعذّرت الإزالة.');
    } finally {
      setConfirmRemoval(null);
    }
  }

  return (
    <section className="admin" aria-labelledby="permission-heading">
      <h2 id="permission-heading">إدارة الصلاحيات</h2>
      <p>ابحث عن الموظف بالاسم، ثم حدّد الأقسام المسموح له بها. يُضبط الوصول للبيانات بمشاركة كل لوحة مع الموظف.</p>
      <div className="search">
        <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setMatches([]); }} placeholder="ابحث باسم الموظف…" aria-label="ابحث باسم الموظف" autoComplete="off" />
        {query.trim() && matches.length > 0 && (
          <div className="hits">
            {matches.map((match) => (
              <button key={match.id} type="button" className="hit" onClick={() => {
                setQuery('');
                if (permissions[match.id]) setStatus('الموظف مضاف مسبقاً');
                else save(match.id, noSections, match.email);
              }}>
                {match.avatarUrl && <img src={match.avatarUrl} alt="" />}
                <span><span className="nm">{match.name || 'موظف'}</span><small className="em">{match.email}</small></span>
              </button>
            ))}
          </div>
        )}
      </div>
      <form className="addem" onSubmit={addByEmail}>
        <input type="email" dir="ltr" placeholder="name@washnah.com" aria-label="إضافة موظف بالإيميل" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <button type="submit" className="tg">+ إضافة بالإيميل</button>
      </form>
      <div className="rows">
        {members.length === 0 && <p className="empty">لم تُضف أي موظف بعد.</p>}
        {members.map(([id, member]) => (
          <div className="row" key={id}>
            {profiles[id]?.avatarUrl && <img src={profiles[id].avatarUrl} alt="" />}
            <span className="row-n"><span className="nm">{profiles[id]?.name || member.email || 'موظف'}</span><small className="em">{profiles[id]?.email || member.email}</small></span>
            {sections.map((section) => (
              <button key={section.id} type="button" className="tg" aria-pressed={Boolean(member.sections[section.id])} onClick={() => save(id, { ...member.sections, [section.id]: !member.sections[section.id] }, member.email)}>
                <span className="tg-dot" />{section.title}
              </button>
            ))}
            <button type="button" className="rm" onBlur={() => setConfirmRemoval(null)} onClick={() => remove(id)}>{confirmRemoval === id ? 'اضغط مجدداً للتأكيد' : 'إزالة'}</button>
          </div>
        ))}
      </div>
      {status && <p className="note" role="status">{status}</p>}
    </section>
  );
}
